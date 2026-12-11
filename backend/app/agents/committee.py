"""Investment Committee: Champion ⇄ Skeptic tranh luận (tối đa N vòng, dừng sớm khi hội tụ) → 3 thành viên biểu quyết →
Managing Partner (Judge, provider khác) ra quyết định, chấm thêm vài lần để lấy dải điểm.

Tối ưu lượt gọi / token:
- Dossier rút gọn: mỗi evidence chỉ gửi mã + nhận định + nguồn + độ tin cậy; tranh luận chỉ gửi 2 lượt gần nhất.
- Debate dừng sớm từ vòng MIN_ROUNDS khi một bên thừa nhận đối phương đúng hoặc không còn trích dẫn mới.
- 3 phiếu bầu gộp 1 lượt gọi (mỗi thành viên vẫn có persona riêng).
- Các lần chấm lại của Managing Partner chỉ trả điểm (schema nhỏ), không sinh lại cả báo cáo.
"""
import json
import os

from pydantic import BaseModel, Field

from app.agents.common import event, is_fast, latest_findings
from app.llm import structured
from app.schemas import DebateTurn, KillCriterion, Takeaway, VerdictOut, Vote
from app.state import DDState

ROUNDS = int(os.getenv("DEBATE_ROUNDS", "3"))
MIN_ROUNDS = int(os.getenv("DEBATE_MIN_ROUNDS", "2"))
SCORE_RUNS = int(os.getenv("SCORE_RUNS", "3"))

WEIGHTS = {"problem": 0.25, "market": 0.2, "business": 0.2, "competition": 0.15, "moat": 0.1, "team": 0.1}

BRIEF_KEYS = ("one_liner", "target_customer", "problem", "solution", "business_model", "stage", "traction", "finance", "team_advantage")


def weighted_score(state: DDState) -> float:
    by = {f["pillar"]: f["score"] for f in latest_findings(state)}
    return sum(w * by.get(k, 5) * 10 for k, w in WEIGHTS.items())


def _compact_brief(brief: dict) -> dict:
    """Bỏ trường rỗng và phần meta (assumptions, completeness) — agent hội đồng không cần."""

    def clean(v):
        if isinstance(v, dict):
            v = {k: clean(x) for k, x in v.items()}
            return {k: x for k, x in v.items() if x not in (None, "", [], {})}
        return v

    return {k: clean(brief.get(k)) for k in BRIEF_KEYS if brief.get(k) not in (None, "", [], {})}


def _dossier(state: DDState, *, debate_tail: int | None = 2) -> dict:
    """Hồ sơ gửi cho hội đồng. Evidence có mã (vd market#2) để trích dẫn ngắn gọn."""
    conf = state.get("evidence_conf") or {}
    fin = state.get("financials") or {}
    findings = []
    for f in latest_findings(state):
        ev = []
        for i, e in enumerate(f["evidence"]):
            c = conf.get(e["agent"] + "|" + e["claim"], e.get("confidence", 0.5))
            ev.append(f"{f['agent']}#{i + 1}: {e['claim']} — {e['source']} (tin cậy {c:.2f})")
        findings.append({"pillar": f["pillar"], "score": f["score"], "expert": f["expert"], "evidence": ev, "assumptions": f["assumptions"]})
    debate = state.get("debate", [])
    return {
        "brief": _compact_brief(state["brief"]),
        "findings": findings,
        "unit_economics": fin.get("unit_economics"),
        "financial_inputs": fin.get("inputs"),
        "assumed_inputs": fin.get("assumed"),
        "gtm": {k: v for k, v in (state.get("gtm") or {}).items() if k != "notes"},
        "debate_recent": [{k: d[k] for k in ("side", "round", "text", "citations")} for d in (debate[-debate_tail:] if debate_tail else debate)],
    }


def _turn(side: str, state: DDState) -> dict:
    stance = (
        "Champion Partner: tìm lý do MẠNH NHẤT để đầu tư."
        if side == "bull"
        else "Skeptic Partner (red team): tìm lý do MẠNH NHẤT để KHÔNG đầu tư. Không nhượng bộ nếu chưa có bằng chứng, nhưng thừa nhận khi đối phương đúng."
    )
    system = (
        f"Bạn là {stance} Phản hồi trực tiếp lập luận gần nhất của phía bên kia. "
        "BẮT BUỘC trích dẫn evidence trong dossier bằng mã của nó (vd market#2), không nói suông. "
        "concedes=true nếu bạn thừa nhận luận điểm chính của đối phương là đúng. Tối đa 60 từ, tiếng Việt."
    )
    out, ms, tok = structured(
        DebateTurn,
        system,
        json.dumps(_dossier(state), ensure_ascii=False),
        mock=DebateTurn(text=f"[mock {side}]", citations=["mock"], concedes=False),
    )
    return {"turn": {"side": side, "round": state.get("debate_round", 0) + 1, **out.model_dump()}, "ms": ms, "tok": tok}


def debate_round(state: DDState) -> dict:
    bull = _turn("bull", state)
    bear = _turn("bear", {**state, "debate": state.get("debate", []) + [bull["turn"]]})
    rnd = state.get("debate_round", 0) + 1
    prior_cites = {c for d in state.get("debate", []) for c in d.get("citations", [])}
    new_cites = {c for t in (bull["turn"], bear["turn"]) for c in t.get("citations", [])} - prior_cites
    conceded = bull["turn"].get("concedes") or bear["turn"].get("concedes")
    max_rounds = 1 if is_fast(state) else ROUNDS
    # Hội tụ: có bên thừa nhận, hoặc vòng này không đưa ra bằng chứng nào mới → tranh luận thêm chỉ lặp lại
    converged = rnd >= MIN_ROUNDS and (conceded or not new_cites)
    stop = rnd >= max_rounds or converged
    note = f"Vòng {rnd}" + (" · hội tụ, dừng sớm" if converged and rnd < max_rounds else "")
    return {
        "debate": [bull["turn"], bear["turn"]],
        "debate_round": rnd,
        "debate_done": stop,
        "events": [event("Champion ⇄ Skeptic", "4 · Committee", bull["ms"] + bear["ms"], bull["tok"] + bear["tok"], note)],
    }


def route_debate(state: DDState) -> str:
    return "managing_partner" if state.get("debate_done") else "debate"


class Votes(BaseModel):
    items: list[Vote] = Field(min_length=3, max_length=3)


class ScoreOnly(BaseModel):
    overall: int = Field(ge=0, le=100)
    confidence: float = Field(ge=0, le=1)


MEMBERS = {
    "Champion Partner": "Bạn là Champion Partner, thiên về cơ hội.",
    "Skeptic Partner": "Bạn là Skeptic Partner, thiên về rủi ro.",
    "Domain Expert": "Bạn là chuyên gia ngành của sản phẩm này, đánh giá tính khả thi thực tế với khách hàng.",
}


def managing_partner(state: DDState) -> dict:
    """Judge dùng provider khác (role='judge'), chỉ thấy dossier và tranh luận."""
    dossier = _dossier(state, debate_tail=None)
    dossier_json = json.dumps(dossier, ensure_ascii=False)
    fast = is_fast(state)

    # 3 phiếu độc lập trong 1 lượt gọi, model nhẹ
    personas = "\n".join(f"{i + 1}. {m}: {p}" for i, (m, p) in enumerate(MEMBERS.items()))
    vs, ms_total, tok_total = structured(
        Votes,
        f"Đóng vai lần lượt 3 thành viên hội đồng sau, mỗi người đọc dossier và tranh luận rồi bỏ phiếu ĐỘC LẬP INVEST / WATCH / PASS kèm lý do ngắn, đúng thứ tự:\n{personas}",
        dossier_json,
        tier="light",
        mock=Votes(items=[Vote(vote="WATCH", reason="mock")] * 3),
    )
    votes = [{"member": m, **v.model_dump()} for m, v in zip(MEMBERS, vs.items)]

    base = weighted_score(state)
    rules = (
        "INVEST (≥70) / WATCH (50–69) / PASS (<50). Bạn ĐƯỢC PHÉP và NÊN kết luận PASS nếu bằng chứng yếu. Không nịnh founder. "
        f"Điểm trọng số tính sẵn bằng code: {base:.0f}/100 — chỉ điều chỉnh ±10 nếu có lý do rõ. "
        "Confidence phản ánh chất lượng bằng chứng và mức đồng thuận."
    )
    system = f"Bạn là Managing Partner. Đọc dossier, tranh luận và phiếu bầu, ra quyết định {rules} Viết tiếng Việt."
    user = json.dumps({"dossier": dossier, "votes": votes}, ensure_ascii=False)
    mock = VerdictOut(
        verdict="WATCH",
        overall=round(base),
        confidence=0.6,
        summary_simple="[mock]",
        summary_expert="[mock]",
        key_takeaways=[Takeaway(tone="good", text="[mock]"), Takeaway(tone="warn", text="[mock]"), Takeaway(tone="bad", text="[mock]")],
        kill_criteria=[KillCriterion(criterion="[mock]", metric="[mock]", deadline="Tuần 4"), KillCriterion(criterion="[mock]", metric="[mock]", deadline="Tháng 3")],
        trigger_to_revisit="[mock]",
    )
    out, ms, tok = structured(VerdictOut, system, user, role="judge", mock=mock)
    verdict = out.model_dump()
    verdict["overall"] = max(0, min(100, verdict["overall"]))

    # Dải điểm: chấm độc lập thêm (SCORE_RUNS-1) lần, chỉ trả điểm. salt theo phân tích → mẫu mới cho mỗi phân tích,
    # nhưng bấm "Chạy lại" sau lỗi vẫn dùng lại được cache.
    runs = [verdict["overall"]]
    score_sys = f"Bạn là Managing Partner. Đọc dossier, tranh luận và phiếu bầu rồi chấm điểm tổng 0–100 theo thang {rules}"
    for i in range(0 if fast else max(0, SCORE_RUNS - 1)):
        try:
            r, ms2, tok2 = structured(
                ScoreOnly, score_sys, user, role="judge", salt=f"{state.get('analysis_id', '')}:run{i + 2}", mock=ScoreOnly(overall=round(base), confidence=0.6)
            )
            runs.append(max(0, min(100, r.overall)))
            ms_total += ms2
            tok_total += tok2
        except Exception:
            break
    votes.append({"member": "Managing Partner", "vote": verdict["verdict"], "reason": verdict["trigger_to_revisit"][:80]})
    return {
        "verdict": verdict,
        "votes": votes,
        "score_runs": runs,
        "events": [event("Managing Partner", "4 · Committee", ms + ms_total, tok + tok_total, f"{out.verdict} · {out.overall}/100 · {len(runs)} lần chấm")],
    }
