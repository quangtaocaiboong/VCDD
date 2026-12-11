from app.agents.common import event
from app.llm import brief_text, structured
from app.schemas import Brief, BusinessModel, Finance, IntakeOut, Problem, Solution, TargetCustomer, Traction
from app.state import DDState

SYSTEM = """Bạn là analyst của một quỹ VC chuyên SaaS. Chuyển câu trả lời của founder thành Idea Brief JSON với các khóa:
one_liner, target_customer{role, company_size, industry, geography}, problem{description, current_alternative, pain_cost},
solution{core_features[], differentiation}, business_model{pricing_model, price_point, buyer}, stage, traction{users, mrr, churn, cac},
finance{fixed_costs_monthly, cash_on_hand, new_customers_per_month}, team_advantage, assumptions[{field, status}].
- KHÔNG tự bịa. Trường thiếu hoặc founder chọn "Chưa biết" → null và ghi vào assumptions với status "unknown" (hoặc "founder_guess" nếu là phỏng đoán).
- Giữ nguyên mọi con số founder đưa.
- Phát hiện: khách hàng quá rộng, vấn đề mơ hồ, mâu thuẫn giữa giá và tệp khách, thiếu khác biệt, người trả tiền khác người dùng.
- Nếu completeness_score < 0.85: sinh tối đa 3 câu follow-up, cụ thể, hỏi về HÀNH VI TRONG QUÁ KHỨ, không hỏi ý kiến; kèm lý do ngắn cho từng câu."""


def _mock_brief(a: dict) -> Brief:
    return Brief(
        one_liner=a.get("one_liner") or "",
        target_customer=TargetCustomer(role=a.get("customer"), geography=a.get("geography")),
        problem=Problem(description=a.get("pain"), current_alternative=a.get("alternative")),
        solution=Solution(),
        business_model=BusinessModel(price_point=a.get("pricing")),
        stage=a.get("stage") or "idea",
        traction=Traction(),
        finance=Finance(),
        team_advantage=a.get("team"),
    )


def run_intake(answers: dict) -> IntakeOut:
    out, _, _ = structured(
        IntakeOut,
        SYSTEM,
        brief_text(answers),
        mock=IntakeOut(brief=_mock_brief(answers), completeness_score=0.8, follow_up_questions=["[mock] Ai là người quyết định mua?"], follow_up_reasons=["mock"]),
    )
    return out


def intake(state: DDState) -> dict:
    """Trong pipeline, brief đã được chuẩn hóa ở bước /intake — chỉ ghi nhận sự kiện."""
    b = state["brief"]
    return {"events": [event("Intake", "0 · Intake", 1, 0, f"Brief đạt {b.get('completeness_score', 0):.2f}")]}


RESEARCH = ["market", "competitor", "voc", "moat", "pricing", "team"]


def supervisor(state: DDState) -> dict:
    """Luôn chạy đủ 6 research agent (mỗi trụ cột một agent). Giai đoạn được truyền qua brief để từng agent tự điều chỉnh,
    ví dụ ý tưởng chưa có giá thì Pricing dựa trên benchmark. Team không gọi LLM nếu founder không cung cấp thông tin đội ngũ."""
    stage = state["brief"].get("stage", "idea")
    plan = RESEARCH
    return {"plan": plan, "factcheck_round": 0, "debate_round": 0, "events": [event("Supervisor", "0 · Intake", 1, 0, f"Stage={stage} → {len(plan)} research agent")]}
