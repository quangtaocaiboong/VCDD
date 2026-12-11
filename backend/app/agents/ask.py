"""Hỏi hội đồng: trả lời câu hỏi về báo cáo, chỉ dựa trên blackboard, kèm trích dẫn."""
import json

from pydantic import BaseModel

from app.llm import structured

AGENT_FOR = {
    "problem": "Voice of Customer",
    "market": "Market Analyst",
    "competition": "Competitor Analyst",
    "business": "Pricing Analyst",
    "moat": "Tech & Moat",
    "team": "Managing Partner",
}


class Answer(BaseModel):
    answer: str
    citations: list[str]


def ask(report: dict, question: str, pillar: str | None = None) -> dict:
    agent = AGENT_FOR.get(pillar or "", "Managing Partner")
    system = (
        f"Bạn là {agent} trong hội đồng đã viết báo cáo này. Trả lời câu hỏi CHỈ dựa trên dữ liệu báo cáo được cung cấp. "
        "Nếu báo cáo không có thông tin, nói rõ là chưa có và gợi ý cách kiểm chứng. Tối đa 120 từ, tiếng Việt, kèm danh sách nguồn đã dùng."
    )
    out, _, _ = structured(Answer, system, json.dumps({"question": question, "report": report}, ensure_ascii=False), mock=Answer(answer="[mock] câu trả lời", citations=[]))
    return {"agent": agent, **out.model_dump()}
