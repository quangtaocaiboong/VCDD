"""Vòng lặp thí nghiệm khép kín: kết quả kiểm chứng thực tế (dữ liệu sơ cấp, độ tin cậy cao) → Managing Partner chấm lại."""
import json
from typing import Literal

from pydantic import BaseModel, Field

from app.llm import structured


class RescoreOut(BaseModel):
    verdict: Literal["INVEST", "WATCH", "PASS"]
    overall: int = Field(ge=0, le=100)
    confidence: float = Field(ge=0, le=1)
    summary_expert: str
    what_changed: str


def rescore(report: dict, experiments: list[dict]) -> dict:
    done = [e for e in experiments if e.get("status") in ("passed", "failed")]
    by_id = {a["id"]: a for a in report.get("assumptions", [])}
    results = [
        {
            "assumption": e["assumption"],
            "pillar": by_id.get(e.get("assumption_id"), {}).get("pillar"),
            "status": e["status"],
            "result": e.get("result_note"),
            "success_criteria": e["success_criteria"],
        }
        for e in done
    ]
    system = (
        "Bạn là Managing Partner. Founder vừa chạy các thí nghiệm kiểm chứng ngoài thực tế — đây là dữ liệu sơ cấp, đáng tin hơn ước lượng ban đầu. "
        "Chấm lại điểm (0–100), kết luận (INVEST ≥70, WATCH 50–69, PASS <50) và độ tin cậy. Thí nghiệm thất bại ở giả định cốt lõi phải kéo điểm xuống rõ rệt. "
        "Không nịnh. Tiếng Việt."
    )
    payload = {
        "bao_cao_cu": {k: report.get(k) for k in ("verdict", "overall", "confidence", "summaryExpert")},
        "tru_cot": [{k: p[k] for k in ("key", "score", "expert")} for p in report.get("pillars", [])],
        "ket_qua_thi_nghiem": results,
    }
    out, _, _ = structured(
        RescoreOut,
        system,
        json.dumps(payload, ensure_ascii=False),
        role="judge",
        mock=RescoreOut(verdict=report.get("verdict", "WATCH"), overall=report.get("overall", 50), confidence=min(0.95, report.get("confidence", 0.5) + 0.05 * len(done)), summary_expert="[mock]", what_changed="[mock]"),
    )
    return out.model_dump()
