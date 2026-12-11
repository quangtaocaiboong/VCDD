"""Ghép state của graph thành báo cáo đúng cấu trúc frontend (`Analysis` trong frontend/src/lib/types.ts).
Các trường id, title, createdAt, trace, comments, versions do frontend đọc thẳng từ Supabase."""
from __future__ import annotations

import json
import statistics
from concurrent.futures import ThreadPoolExecutor

from app.agents.common import latest_findings
from app.agents.research import AGENT_NAMES

PILLAR_NAMES = {
    "problem": "Vấn đề",
    "market": "Thị trường",
    "competition": "Cạnh tranh",
    "business": "Mô hình kinh doanh",
    "moat": "Lợi thế phòng thủ",
    "team": "Đội ngũ",
}
PILLAR_ORDER = ["problem", "market", "competition", "business", "moat", "team"]


def _conf(state: dict, e: dict) -> float:
    return float((state.get("evidence_conf") or {}).get(f"{e['agent']}|{e['claim']}", e.get("confidence", 0.5)))


def _url_alive(url: str) -> bool:
    import httpx

    try:
        r = httpx.head(url, follow_redirects=True, timeout=5)
        if r.status_code >= 400:
            r = httpx.get(url, follow_redirects=True, timeout=6)
        return r.status_code < 400
    except Exception:
        return False


def quality(state: dict, evidence: list[dict], events: list[dict], check_urls: bool = True) -> dict:
    urls = list({e["url"] for e in evidence if e.get("url")})[:20]
    alive = 0
    if urls and check_urls:
        with ThreadPoolExecutor(8) as ex:
            alive = sum(ex.map(_url_alive, urls))
    with_url = sum(1 for e in evidence if e.get("url"))
    # Citation validity: tỉ lệ bằng chứng có link sống. Bằng chứng không link tính là chưa kiểm chứng được.
    citation_validity = (alive / len(urls)) * (with_url / max(1, len(evidence))) if urls else 0.0
    try:
        if (state.get("profile") or "full") == "fast":
            raise RuntimeError("bỏ qua ở chế độ nhanh")
        from eval.metrics import groundedness

        g = groundedness({"verdict": state.get("verdict"), "findings": latest_findings(state), "evidence": evidence})["rate"]
    except Exception:
        g = None
    runs = state.get("score_runs") or [state.get("verdict", {}).get("overall", 0)]
    return {
        "runs": runs,
        "citationValidity": round(citation_validity, 3),
        "groundedness": round(g, 3) if g is not None else None,
        "multiSourceCoverage": round(sum(1 for e in evidence if e["confidence"] >= 0.7) / max(1, len(evidence)), 3),
        "tokens": sum(e.get("tokens", 0) for e in events),
        "costUSD": 0,
        "latencySec": round(sum(e.get("duration_ms", 0) for e in events) / 1000),
    }


def build_report(state: dict, events: list[dict], check_urls: bool = True) -> dict:
    findings = {f["pillar"]: f for f in latest_findings(state)}
    v = state.get("verdict") or {}
    fin = state.get("financials") or {}
    inputs = fin.get("inputs") or {}
    runs = state.get("score_runs") or [v.get("overall", 0)]

    evidence_all = []
    pillars = []
    for k in PILLAR_ORDER:
        f = findings.get(k)
        if not f:
            continue
        ev = [{"claim": e["claim"], "source": e["source"], "url": e.get("url"), "confidence": round(_conf(state, e), 2)} for e in f["evidence"]]
        evidence_all += ev
        pillars.append(
            {
                "key": k,
                "name": PILLAR_NAMES[k],
                "score": round(float(f["score"]), 1),
                "range": [round(float(f["score"]), 1), round(float(f["score"]), 1)],
                "expert": f["expert"],
                "simple": f["simple"],
                "evidence": ev,
                "agent": AGENT_NAMES.get(f["agent"], f["agent"]),
            }
        )

    m = (findings.get("market") or {}).get("extra") or {}
    c = (findings.get("competition") or {}).get("extra") or {}
    brief = state["brief"]
    own_price = inputs.get("price", 0)
    competitors = [{"name": "Sản phẩm của bạn", "type": "direct", "price": own_price, "specialization": c.get("own_specialization", 7), "note": (brief.get("solution") or {}).get("differentiation") or "", "self": True}] + [
        {**x, "self": False} for x in c.get("competitors", [])
    ]

    assumptions = [
        {
            "id": f"A{i + 1}",
            "statement": e["statement"],
            "pillar": e["pillar"],
            "onPass": e["on_pass"],
            "onFail": e["on_fail"],
            "risk": e["risk"],
            "uncertainty": e["uncertainty"],
            "test": e["test"],
            "success_criteria": e["success_criteria"],
            "status": "todo",
        }
        for i, e in enumerate(state.get("validation_plan") or [])
    ]
    risks = [{"id": f"R{i + 1}", **r} for i, r in enumerate(state.get("risks") or [])]

    base_scores = {p["key"]: p["score"] for p in pillars}
    pivots = [
        {"id": "v1", "type": "Hiện tại", "title": "Ý tưởng gốc", "description": brief.get("one_liner", ""), "scores": {PILLAR_NAMES[k]: base_scores.get(k, 0) for k in PILLAR_ORDER[:5]}, "total": v.get("overall", 0), "tradeoff": "—"}
    ] + [
        {"id": f"p{i + 1}", "type": p["type"], "title": p["title"], "description": p["description"], "scores": {PILLAR_NAMES[k]: p["scores"][k] for k in PILLAR_ORDER[:5]}, "total": p["total"], "tradeoff": p["tradeoff"]}
        for i, p in enumerate(state.get("pivots") or [])
    ]

    report = {
        "brief": brief,
        "verdict": v.get("verdict", "WATCH"),
        "overall": v.get("overall", 0),
        "confidence": v.get("confidence", 0.5),
        "summarySimple": v.get("summary_simple", ""),
        "summaryExpert": v.get("summary_expert", ""),
        "keyTakeaways": v.get("key_takeaways", []),
        "killCriteria": v.get("kill_criteria", []),
        "pillars": pillars,
        "market": {"tam": m.get("tam", 0), "sam": m.get("sam", 0), "som": m.get("som", 0), "method": m.get("method", ""), "simple": m.get("simple_market", ""), "evidence": next((p["evidence"] for p in pillars if p["key"] == "market"), [])},
        "competitors": competitors,
        "comps": c.get("comps", []),
        "ue": {
            "price": inputs.get("price", 0),
            "grossMargin": inputs.get("gross_margin", 0.8),
            "monthlyChurn": inputs.get("monthly_churn", 0.03),
            "cac": inputs.get("cac", 0),
            "newCustomersPerMonth": inputs.get("new_customers_per_month", 5),
            "expansion": inputs.get("expansion", 0),
        },
        "ueAssumed": fin.get("assumed", []),
        "fixedCostsMonthly": fin.get("fixed_costs_monthly", 5000),
        "cashOnHand": fin.get("cash_on_hand", 50000),
        "risks": risks,
        "assumptions": assumptions,
        "debate": state.get("debate", []),
        "votes": state.get("votes", []),
        "pivots": pivots,
        "gtm": state.get("gtm"),
        "scoreRange": [min(runs), max(runs)],
    }
    report["quality"] = quality(state, evidence_all, events, check_urls)
    json.dumps(report)  # đảm bảo serialize được
    return report


def score_std(runs: list[int]) -> float:
    return statistics.pstdev(runs) if len(runs) > 1 else 0.0
