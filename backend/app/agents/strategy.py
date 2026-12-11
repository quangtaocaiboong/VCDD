"""Strategy Lab: chẩn đoán trụ cột yếu → sinh pivot theo khung Lean Startup → Judge độc lập chấm lại →
Risk & Validation Planner: ma trận rủi ro + kế hoạch kiểm chứng."""
import json

from pydantic import BaseModel, Field

from app.agents.common import event, latest_findings
from app.agents.committee import WEIGHTS
from app.llm import structured
from app.schemas import Experiment, PivotOut, PivotScore, RiskOut
from app.state import DDState

PIVOT_TYPES = {
    "Zoom-in khách hàng": "thu hẹp vào phân khúc đau nhất",
    "Đổi nhu cầu": "bài toán liền kề đau hơn",
    "Đổi cách thu tiền": "value capture khác",
    "Zoom-in / zoom-out sản phẩm": "tính năng lõi hoặc nền tảng",
    "Đổi kênh": "kênh tiếp cận khác",
}


class Pivots(BaseModel):
    items: list[PivotOut] = Field(min_length=3, max_length=3)


class PivotScores(BaseModel):
    items: list[PivotScore] = Field(min_length=3, max_length=3)


class Plan(BaseModel):
    risks: list[RiskOut] = Field(min_length=4, max_length=7)
    experiments: list[Experiment] = Field(min_length=3, max_length=7)


def strategy_lab(state: DDState) -> dict:
    findings = latest_findings(state)
    weakest = sorted(findings, key=lambda f: f["score"])[:3]
    ctx = json.dumps({"brief": state["brief"], "weakest": [{k: f[k] for k in ("pillar", "score", "expert")} for f in weakest], "verdict": state.get("verdict")}, ensure_ascii=False)
    pivots, ms1, t1 = structured(
        Pivots,
        f"Bạn là Strategist. Đề xuất đúng 3 hướng pivot KHÁC LOẠI nhau, chọn từ: {PIVOT_TYPES}. Trường type ghi đúng tên loại. "
        "Mỗi hướng nhắm vào trụ cột yếu nhất, mô tả cụ thể (ai, làm gì, giá), nêu rõ đánh đổi. Tiếng Việt.",
        ctx,
        mock=Pivots(items=[PivotOut(type="Zoom-in khách hàng", title=f"[mock] {i}", description="mock", tradeoff="mock") for i in range(3)]),
    )
    base_scores = {f["pillar"]: f["score"] for f in findings}
    judge_sys = "Bạn là giám khảo độc lập, hoài nghi mặc định. Chấm phương án đã sửa đổi theo 5 trụ cột 0–10 (problem, market, competition, business, moat), so với brief gốc."
    mock_score = PivotScore(**{k: base_scores.get(k, 5) + 0.5 for k in ("problem", "market", "competition", "business", "moat")})
    # 1 lượt Judge (provider khác) chấm cả 3 phương án; Judge chỉ thấy mô tả phương án, không thấy lập luận của Strategist
    ss, ms2, _ = structured(
        PivotScores,
        judge_sys + " Chấm lần lượt từng phương án, đúng thứ tự, mỗi phương án độc lập, không so sánh các phương án với nhau.",
        json.dumps({"brief_goc": state["brief"], "diem_goc": base_scores, "phuong_an": [p.model_dump() for p in pivots.items]}, ensure_ascii=False),
        role="judge",
        mock=PivotScores(items=[mock_score] * 3),
    )
    judged = list(ss.items)
    scored = []
    for p, s in zip(pivots.items, judged):
        scores = {**s.model_dump(), "team": base_scores.get("team", 5)}
        total = round(sum(WEIGHTS[k] * scores[k] * 10 for k in WEIGHTS) + (state["verdict"]["overall"] - sum(WEIGHTS[k] * base_scores.get(k, 5) * 10 for k in WEIGHTS)))
        scored.append({**p.model_dump(), "scores": scores, "total": max(0, min(100, total))})
    return {"pivots": scored, "events": [event("Strategy Lab", "5 · Strategy", ms1 + ms2, t1, f"{len(scored)} hướng pivot, chấm bởi Judge độc lập")]}


def validation_planner(state: DDState) -> dict:
    findings = latest_findings(state)
    ctx = json.dumps(
        {
            "brief": state["brief"],
            "assumptions": {f["pillar"]: f["assumptions"] for f in findings},
            "assumed_financial_inputs": (state.get("financials") or {}).get("assumed"),
            "verdict": state.get("verdict"),
            "debate": state.get("debate", [])[-2:],
        },
        ensure_ascii=False,
    )
    plan, ms, tok = structured(
        Plan,
        "Bạn là Risk & Validation Planner. (1) Liệt kê rủi ro chính với khả năng xảy ra và mức tác động 1–5, kèm cách giảm thiểu. "
        "(2) Chọn các giả định rủi ro nhất, chấm risk & uncertainty 1–5, gán trụ cột bị ảnh hưởng, ước lượng điểm cộng/trừ cho trụ cột nếu đạt/không đạt, "
        "đề xuất thí nghiệm rẻ nhất (Mom Test interview, landing page smoke test, concierge MVP) với tiêu chí đạt định lượng. Tiếng Việt.",
        ctx,
        mock=Plan(
            risks=[RiskOut(title=f"[mock] rủi ro {i}", category="Thị trường", likelihood=3, impact=3, mitigation="mock") for i in range(4)],
            experiments=[Experiment(statement=f"[mock] giả định {i}", pillar="business", on_pass=1, on_fail=-1, risk=4, uncertainty=4, test="mock", success_criteria="mock") for i in range(3)],
        ),
    )
    return {
        "risks": [r.model_dump() for r in plan.risks],
        "validation_plan": [e.model_dump() for e in plan.experiments],
        "events": [event("Risk & Validation", "5 · Strategy", ms, tok, f"{len(plan.risks)} rủi ro · {len(plan.experiments)} thí nghiệm")],
    }
