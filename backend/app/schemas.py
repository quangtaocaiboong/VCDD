"""Schema output cố định cho từng agent — không cho LLM viết văn tự do.
Mọi trường hiển thị trên UI đều đến từ đây, report.py ghép lại thành báo cáo."""
from typing import Literal

from pydantic import BaseModel, Field

PILLAR_KEYS = Literal["problem", "market", "competition", "business", "moat", "team"]


class EvidenceOut(BaseModel):
    claim: str
    source: str = Field(description="Tên nguồn cụ thể. Nếu là ước lượng của chính agent, ghi 'Ước lượng của agent'.")
    url: str | None = None


class FindingOut(BaseModel):
    score: float = Field(ge=0, le=10)
    expert: str = Field(description="Giải thích cho người có chuyên môn, dùng thuật ngữ, 1–2 câu")
    simple: str = Field(description="Giải thích cho người không chuyên, 1–2 câu, không thuật ngữ")
    evidence: list[EvidenceOut]
    assumptions: list[str] = Field(description="Những gì đang giả định, chưa có bằng chứng")


class MarketFinding(FindingOut):
    tam: float = Field(description="USD/năm")
    sam: float = Field(description="USD/năm")
    som: float = Field(description="USD/năm, mục tiêu 3 năm")
    method: str = Field(description="Cách tính, nêu rõ phép nhân bottom-up")
    simple_market: str = Field(description="Giải thích TAM/SAM/SOM bằng lời thường, 2 câu")


class CompetitorOut(BaseModel):
    name: str
    type: Literal["direct", "indirect", "status-quo"]
    price: float = Field(description="USD/tháng cho đơn vị tính giá tương đương với sản phẩm của founder; 0 nếu miễn phí")
    specialization: float = Field(ge=0, le=10, description="Mức chuyên sâu cho đúng ngách của founder")
    note: str


class CompOut(BaseModel):
    name: str
    founded: int
    similarity: str
    outcome: Literal["alive", "acquired", "dead"]
    detail: str
    lesson: str


class CompetitorFinding(FindingOut):
    competitors: list[CompetitorOut] = Field(description="3–6 đối thủ, BAO GỒM 'cách cũ' (status-quo). Không đưa sản phẩm của founder vào.")
    comps: list[CompOut] = Field(description="2–4 công ty tương tự đã biết kết cục, kèm bài học. Chỉ nêu công ty bạn chắc chắn có thật.")
    own_specialization: float = Field(ge=0, le=10, description="Mức chuyên sâu của sản phẩm founder trên cùng thang")


class TargetCustomer(BaseModel):
    role: str | None = None
    company_size: str | None = None
    industry: str | None = None
    geography: str | None = None


class Problem(BaseModel):
    description: str | None = None
    current_alternative: str | None = None
    pain_cost: str | None = None


class Solution(BaseModel):
    core_features: list[str] = Field(default_factory=list)
    differentiation: str | None = None


class BusinessModel(BaseModel):
    pricing_model: str | None = None
    price_point: str | None = None
    buyer: str | None = None


class Traction(BaseModel):
    users: float | None = None
    mrr: float | None = None
    churn: float | None = Field(default=None, description="% mỗi tháng, ví dụ 3 nghĩa là 3%")
    cac: float | None = None


class Finance(BaseModel):
    fixed_costs_monthly: float | None = None
    cash_on_hand: float | None = None
    new_customers_per_month: float | None = None


class BriefAssumption(BaseModel):
    field: str
    status: Literal["unknown", "founder_guess", "verified"]


class Brief(BaseModel):
    one_liner: str
    target_customer: TargetCustomer = Field(default_factory=TargetCustomer)
    problem: Problem = Field(default_factory=Problem)
    solution: Solution = Field(default_factory=Solution)
    business_model: BusinessModel = Field(default_factory=BusinessModel)
    stage: Literal["idea", "mvp", "users", "revenue"] = "idea"
    traction: Traction = Field(default_factory=Traction)
    finance: Finance = Field(default_factory=Finance)
    team_advantage: str | None = None
    assumptions: list[BriefAssumption] = Field(default_factory=list)


class IntakeOut(BaseModel):
    brief: Brief
    completeness_score: float = Field(ge=0, le=1)
    follow_up_questions: list[str] = Field(max_length=3)
    follow_up_reasons: list[str] = Field(default_factory=list, description="Vì sao hỏi từng câu, cùng thứ tự")


class FactCheckOut(BaseModel):
    confidences: list[float] = Field(description="Độ tin cậy 0–1 cho từng evidence theo thứ tự")
    flagged_agents: list[str] = Field(description="Agent cần tìm thêm nguồn (market, competitor, voc, moat, pricing, team)")
    notes: str


class DebateTurn(BaseModel):
    text: str
    citations: list[str] = Field(description="Mã evidence đã trích dẫn, vd market#2")
    concedes: bool = Field(default=False, description="true nếu thừa nhận luận điểm chính của đối phương là đúng")


class Vote(BaseModel):
    vote: Literal["INVEST", "WATCH", "PASS"]
    reason: str = Field(description="Tối đa 12 từ")


class Takeaway(BaseModel):
    tone: Literal["good", "warn", "bad"]
    text: str


class KillCriterion(BaseModel):
    criterion: str
    metric: str = Field(description="Đo bằng con số cụ thể")
    deadline: str = Field(description="Ví dụ 'Tuần 3', 'Tháng 4'")


class VerdictOut(BaseModel):
    verdict: Literal["INVEST", "WATCH", "PASS"]
    overall: int = Field(ge=0, le=100)
    confidence: float = Field(ge=0, le=1)
    summary_simple: str = Field(description="3–4 câu cho người không chuyên")
    summary_expert: str = Field(description="3–5 câu cho nhà đầu tư, có số liệu")
    key_takeaways: list[Takeaway] = Field(min_length=3, max_length=3)
    kill_criteria: list[KillCriterion] = Field(min_length=2, max_length=4)
    trigger_to_revisit: str


class PivotOut(BaseModel):
    type: str
    title: str
    description: str
    tradeoff: str


class PivotScore(BaseModel):
    problem: float = Field(ge=0, le=10)
    market: float = Field(ge=0, le=10)
    competition: float = Field(ge=0, le=10)
    business: float = Field(ge=0, le=10)
    moat: float = Field(ge=0, le=10)


class RiskOut(BaseModel):
    title: str
    category: Literal["Thị trường", "Thực thi", "Công nghệ", "Pháp lý", "Nền tảng"]
    likelihood: int = Field(ge=1, le=5)
    impact: int = Field(ge=1, le=5)
    mitigation: str


class Experiment(BaseModel):
    statement: str = Field(description="Giả định cần kiểm chứng")
    pillar: PILLAR_KEYS
    on_pass: float = Field(ge=0, le=2, description="Điểm cộng cho trụ cột nếu đạt")
    on_fail: float = Field(le=0, ge=-3, description="Điểm trừ nếu không đạt")
    risk: int = Field(ge=1, le=5)
    uncertainty: int = Field(ge=1, le=5)
    test: str = Field(description="Thí nghiệm rẻ nhất: Mom Test interview, landing page, concierge MVP...")
    success_criteria: str = Field(description="Ngưỡng định lượng")
