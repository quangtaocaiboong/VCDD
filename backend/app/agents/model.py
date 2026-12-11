"""GTM Strategist (LLM) ước lượng kênh & CAC khi founder chưa biết → Financial Modeler (Python thuần) tính unit economics."""
import json
import re

from pydantic import BaseModel, Field

from app.agents.common import Timer, event, latest_findings
from app.finance import project_mrr, sensitivity, unit_economics
from app.llm import structured
from app.state import DDState


def _num(s, default=None):
    if s is None:
        return default
    if isinstance(s, (int, float)):
        return float(s)
    m = re.search(r"[\d]+(?:[.,]\d+)?", str(s).replace(",", ""))
    return float(m.group()) if m else default


class GTMOut(BaseModel):
    motion: str = Field(description="PLG / sales-led / partner-led / hỗn hợp")
    channels: list[str]
    buyer_is_user: bool
    cac_estimate_usd: float = Field(description="Ước lượng CAC cho kênh chính")
    new_customers_per_month: float = Field(description="Ước lượng khả thi với nguồn lực hiện tại trong 12 tháng đầu")
    monthly_churn_estimate: float = Field(description="Ước lượng churn/tháng (0–1) theo benchmark phân khúc")
    gross_margin_estimate: float = Field(ge=0, le=1)
    notes: str


def gtm_strategist(state: DDState) -> dict:
    ctx = json.dumps({"brief": state["brief"], "pricing": next((f for f in latest_findings(state) if f["agent"] == "pricing"), None)}, ensure_ascii=False)
    out, ms, tok = structured(
        GTMOut,
        "Bạn là GTM Strategist cho SaaS. Đề xuất motion và kênh, ước lượng CAC, số khách mới/tháng, churn và gross margin theo benchmark của đúng phân khúc. Thận trọng, không lạc quan.",
        ctx,
        tier="light",
        mock=GTMOut(motion="sales-led", channels=["giới thiệu"], buyer_is_user=False, cac_estimate_usd=450, new_customers_per_month=6, monthly_churn_estimate=0.035, gross_margin_estimate=0.8, notes="mock"),
    )
    return {"gtm": out.model_dump(), "events": [event("GTM Strategist", "3 · Model", ms, tok, f"{out.motion} · CAC ~${out.cac_estimate_usd:.0f}")]}


def financial_modeler(state: DDState) -> dict:
    """Python thuần — không LLM. Ưu tiên số của founder; thiếu thì dùng ước lượng của GTM và ghi rõ là giả định."""
    b = state["brief"]
    t = b.get("traction") or {}
    fin = b.get("finance") or {}
    g = state.get("gtm") or {}
    assumed = []

    def pick(founder, gtm_key, default, label):
        if founder is not None:
            return founder
        assumed.append(label)
        return g.get(gtm_key, default)

    with Timer() as tm:
        churn_pct = _num(t.get("churn"))
        inputs = {
            "price": _num((b.get("business_model") or {}).get("price_point"), 29.0),
            "gross_margin": pick(None, "gross_margin_estimate", 0.8, "gross_margin"),
            "monthly_churn": pick(churn_pct / 100 if churn_pct is not None else None, "monthly_churn_estimate", 0.035, "churn"),
            "cac": pick(_num(t.get("cac")), "cac_estimate_usd", 400.0, "cac"),
            "expansion": 0.005,
        }
        new_pm = pick(_num(fin.get("new_customers_per_month")), "new_customers_per_month", 5.0, "new_customers_per_month")
        ue = unit_economics(**inputs)
        proj = project_mrr(inputs["price"], inputs["monthly_churn"], new_pm, inputs["expansion"])
        sens = {k: sensitivity(inputs, k) for k in ("price", "monthly_churn", "cac", "gross_margin")}
    return {
        "financials": {
            "inputs": {**inputs, "new_customers_per_month": new_pm},
            "fixed_costs_monthly": _num(fin.get("fixed_costs_monthly"), 5000.0),
            "cash_on_hand": _num(fin.get("cash_on_hand"), 50000.0),
            "unit_economics": ue,
            "projection": proj,
            "sensitivity": sens,
            "assumed": assumed,
        },
        "events": [event("Financial Modeler", "3 · Model", tm.ms, 0, f"LTV/CAC {ue['ltv_cac']}x · payback {ue['payback_months']} tháng")],
    }
