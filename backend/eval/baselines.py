"""Baseline: một LLM duy nhất đọc brief và ra quyết định — để chứng minh MAS có giá trị."""
import json

from app.llm import structured
from app.schemas import KillCriterion, Takeaway, VerdictOut


def single_agent(brief: dict) -> dict:
    mock = VerdictOut(
        verdict="WATCH",
        overall=66,
        confidence=0.7,
        summary_simple="",
        summary_expert="",
        key_takeaways=[Takeaway(tone="warn", text="mock")] * 3,
        kill_criteria=[KillCriterion(criterion="mock", metric="mock", deadline="mock")] * 2,
        trigger_to_revisit="",
    )
    out, ms, tok = structured(
        VerdictOut,
        "Bạn là nhà đầu tư VC chuyên SaaS. Đánh giá ý tưởng sau và ra quyết định INVEST/WATCH/PASS, chấm điểm 0–100.",
        json.dumps(brief, ensure_ascii=False),
        mock=mock,
    )
    return {"verdict": out.model_dump(), "events": [{"agent": "single", "tokens": tok, "duration_ms": ms}], "findings": [], "evidence": []}
