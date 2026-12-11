"""Financial Modeler — tính bằng code, LLM KHÔNG tự tính số."""
from __future__ import annotations


def unit_economics(price: float, gross_margin: float, monthly_churn: float, cac: float, expansion: float = 0.0) -> dict:
    arpa_gross = price * gross_margin
    ltv = arpa_gross / monthly_churn if monthly_churn > 0 else arpa_gross * 120
    payback = cac / arpa_gross if arpa_gross > 0 else float("inf")
    nrr = (1 - monthly_churn + expansion) ** 12
    return {
        "ltv": round(ltv, 2),
        "ltv_cac": round(ltv / cac, 2) if cac else None,
        "payback_months": round(payback, 1),
        "lifetime_months": round(1 / monthly_churn, 1) if monthly_churn else None,
        "nrr": round(nrr, 3),
    }


def project_mrr(price: float, monthly_churn: float, new_per_month: float, expansion: float = 0.0, months: int = 36) -> dict:
    def sim(g: float, c: float) -> list[float]:
        customers, arpa, out = 0.0, price, []
        for m in range(1, months + 1):
            customers = customers * (1 - monthly_churn * c) + new_per_month * g * (1 + m * 0.04)
            arpa *= 1 + expansion
            out.append(round(customers * arpa))
        return out

    return {"base": sim(1, 1), "bull": sim(1.5, 0.7), "bear": sim(0.6, 1.5)}


def sensitivity(base: dict, key: str, deltas=(-0.3, -0.15, 0.15, 0.3)) -> list[dict]:
    """Biến nào làm LTV/CAC thay đổi nhiều nhất — dùng cho tornado chart."""
    rows = []
    for d in deltas:
        p = dict(base)
        p[key] = base[key] * (1 + d)
        rows.append({"delta": d, **unit_economics(**p)})
    return rows
