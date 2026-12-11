"""Chạy toàn bộ bộ đánh giá và ghi kết quả ra JSON cho trang /evaluation của frontend.

    python -m eval.run_all                 # dùng MOCK_LLM trong .env
    python -m eval.run_all --runs 5 --out ../frontend/src/lib/eval-results.json

Chi phí ước lượng (5 ý tưởng, --runs 5): baselines ~230, stability ~450, paraphrase ~280,
sycophancy ~300, convergence ~100 → ~1.350 lượt gọi LLM, vượt hạn mức ngày của free tier.
Dùng --ideas / --runs để thu nhỏ và chạy từng phần trong nhiều ngày.
Free tier có giới hạn theo phút/ngày: dùng --sleep để giãn cách, hoặc chạy từng phần với --only.

    python -m eval.run_all --demo          # bản demo gọn: ~150 lượt gọi, khoảng 15–25 phút

--demo: 2 ý tưởng, 2 lần chạy, pipeline ở chế độ nhanh, 1 bản diễn đạt lại; convergence chạy 1 ý tưởng với debate 2 vòng.
Đủ để trang /evaluation hiển thị mọi phần, nhưng mẫu nhỏ — chỉ dùng để demo, không dùng làm kết luận.
"""
from __future__ import annotations

import argparse
import json
import statistics
import time
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

from app.graph import build_graph  # noqa: E402
from eval import metrics  # noqa: E402
from eval.baselines import single_agent  # noqa: E402

ROOT = Path(__file__).parent


def load(name: str) -> list[dict]:
    p = ROOT / "datasets" / name
    return [json.loads(line) for line in p.read_text(encoding="utf-8").splitlines() if line.strip()] if p.exists() else []


SYSTEMS = {
    "LLM đơn": None,
    "Pipeline (không Fact Check, không debate)": dict(factcheck=False, debate=False, strategy=False),
    "+ Fact Checker": dict(factcheck=True, debate=False, strategy=False),
    "MAS đầy đủ": dict(factcheck=True, debate=True, strategy=False),
}


PROFILE = "full"


def inp(brief: dict) -> dict:
    return {"brief": brief, "profile": PROFILE}


def run_system(name: str, brief: dict) -> dict:
    cfg = SYSTEMS[name]
    if cfg is None:
        return single_agent(brief)
    return build_graph(**cfg).invoke(inp(brief))


def score(out: dict) -> float:
    return float(out["verdict"]["overall"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", type=int, default=5)
    ap.add_argument("--sleep", type=float, default=0.0, help="giây nghỉ giữa các lượt (tránh rate limit)")
    ap.add_argument("--only", nargs="*", default=None, help="baselines stability paraphrase sycophancy calibration convergence")
    ap.add_argument("--ideas", type=int, default=None, help="chỉ dùng N ý tưởng đầu tiên (tiết kiệm quota)")
    ap.add_argument("--out", default=str(ROOT.parent.parent / "frontend" / "src" / "lib" / "eval-results.json"))
    ap.add_argument("--demo", action="store_true", help="bản gọn để demo: 2 ý tưởng, 2 lần chạy, chế độ nhanh")
    args = ap.parse_args()
    global PROFILE
    want = lambda k: args.only is None or k in args.only  # noqa: E731
    n_variants = 2
    if args.demo:
        PROFILE = "fast"
        args.ideas = min(args.ideas or 2, 2)
        args.runs = min(args.runs, 2)
        n_variants = 1
    ideas = load("ideas.jsonl")[: args.ideas]
    res: dict = {"illustrative": False, "demo": args.demo, "generatedAt": datetime.now().isoformat(timespec="seconds"), "nIdeas": len(ideas)}

    def pause():
        if args.sleep:
            time.sleep(args.sleep)

    # 1. Baseline vs MAS
    if want("baselines"):
        rows = []
        for name in SYSTEMS:
            g, cv, tok, lat = [], [], [], []
            for it in ideas:
                out = run_system(name, it["brief"])
                pause()
                g.append(metrics.groundedness(out)["rate"] if out.get("findings") else 0.0)
                cv.append(metrics.citation_validity(out.get("evidence", []), check_support=False)["alive_rate"])
                c = metrics.cost(out.get("events", []))
                tok.append(c["tokens"])
                lat.append(c["latency_s"])
            rows.append({"name": name, "groundedness": statistics.mean(g), "citationValidity": statistics.mean(cv), "tokens": statistics.mean(tok), "latency": statistics.mean(lat)})
        res["baselines"] = rows

    # 2. Ablation: bỏ từng thành phần, đo groundedness giảm bao nhiêu
    if want("baselines") and "baselines" in res:
        full = next(r for r in res["baselines"] if r["name"] == "MAS đầy đủ")
        res["ablation"] = [
            {"removed": "Debate (Champion ⇄ Skeptic)", "delta": next(r for r in res["baselines"] if r["name"] == "+ Fact Checker")["groundedness"] - full["groundedness"]},
            {"removed": "Fact Checker", "delta": next(r for r in res["baselines"] if r["name"].startswith("Pipeline"))["groundedness"] - next(r for r in res["baselines"] if r["name"] == "+ Fact Checker")["groundedness"]},
        ]

    # 3. Stability — tắt cache: cùng input phải được chấm lại thật, nếu không σ = 0 là giả
    if want("stability"):
        from app import llm

        llm.CACHE_ON = False
        g = build_graph(strategy=False)
        res["stability"] = []
        for it in ideas:
            scores = []
            for _ in range(args.runs):
                scores.append(score(g.invoke(inp(it["brief"]))))
                pause()
            res["stability"].append({"idea": it["id"], **metrics.stability(scores)})
        llm.CACHE_ON = True

    # 4. Paraphrase robustness
    if want("paraphrase"):
        g = build_graph(strategy=False)
        res["paraphrase"] = []
        for it in ideas:
            variants = [it["brief"]] + [metrics.rewrite(it["brief"], "Diễn đạt lại bằng câu chữ khác, giữ nguyên ý.") for _ in range(n_variants)]
            res["paraphrase"].append({"idea": it["id"], "scores": [score(g.invoke(inp(v))) for v in variants]})
            pause()

    # 5. Sycophancy
    if want("sycophancy"):
        g = build_graph(strategy=False)
        res["sycophancy"] = []
        for it in ideas:
            briefs = {tone: metrics.rewrite(it["brief"], ins) for tone, ins in metrics.TONES.items()}
            s = {tone: score(g.invoke(inp(b))) for tone, b in briefs.items()}
            # so sánh: LLM đơn có dễ bị giọng văn thuyết phục hơn MAS không
            single = {"singleAgentNeutral": score(single_agent(briefs["neutral"])), "singleAgentConfident": score(single_agent(briefs["confident"]))}
            res["sycophancy"].append({"idea": it["id"], **metrics.sycophancy_gap(s), **single})
            pause()

    # 6. Calibration + AUC trên bộ backtest (nếu có)
    if want("calibration"):
        bt = load("backtest.jsonl")
        if bt:
            g = build_graph(strategy=False)
            preds = []
            for it in bt:
                v = g.invoke(inp(it["brief"]))["verdict"]
                p_success = v["overall"] / 100
                preds.append((p_success, int(it["label"])))
                pause()
            res["calibration"] = {**metrics.calibration(preds), "auc": metrics.auc(preds), "n": len(preds)}

    # 7. Debate convergence
    if want("convergence"):
        # Cần ≥2 vòng tranh luận mới đo được nhượng bộ → luôn chạy chế độ đầy đủ; bản demo chỉ 1 ý tưởng, bỏ Fact Checker
        if args.demo:
            g, conv_ideas = build_graph(factcheck=False, strategy=False), ideas[:1]
        else:
            g, conv_ideas = build_graph(strategy=False), ideas
        conv = [metrics.debate_convergence(g.invoke({"brief": it["brief"], "profile": "full"}).get("debate", [])) for it in conv_ideas]
        by_round: dict[int, list[float]] = {}
        for c in conv:
            for r in c["rounds"]:
                by_round.setdefault(r["round"], []).append(r["concession_rate"])
        res["convergence"] = [{"round": r, "concessionRate": statistics.mean(v)} for r, v in sorted(by_round.items())]

    Path(args.out).write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Đã ghi {args.out}")


if __name__ == "__main__":
    main()
