"""Fact Checker: chấm độ tin cậy evidence, gắn cờ agent có nhận định quan trọng nhưng yếu → quay lại agent đó kèm phản hồi.

Tối ưu lượt gọi:
- Chấm bằng luật trước (không tốn lượt gọi). Chỉ evidence ở vùng lưng chừng mới gửi LLM, trong 1 lượt gọi.
- Vòng kiểm tra lại chỉ chấm evidence của các agent vừa chạy lại.
- Gắn cờ tối đa MAX_FLAGGED agent, ưu tiên trụ cột có trọng số cao.
"""
import json
import os

from app.agents.common import event, is_fast, latest_findings
from app.llm import structured
from app.schemas import FactCheckOut
from app.state import DDState

MAX_RETRIES = int(os.getenv("MAX_FACTCHECK_RETRIES", "1"))
MAX_FLAGGED = int(os.getenv("MAX_FLAGGED_AGENTS", "2"))
MAX_LLM_EVIDENCE = 30
RESEARCH_AGENTS = ("market", "competitor", "voc", "moat", "pricing", "team")
# Trọng số trụ cột của từng agent (khớp committee.WEIGHTS) — dùng để chọn agent đáng chạy lại nhất
AGENT_WEIGHT = {"voc": 0.25, "market": 0.2, "pricing": 0.2, "competitor": 0.15, "moat": 0.1, "team": 0.1}
WEAK = 0.45

SYSTEM = """Bạn là Fact Checker. Với mỗi evidence (theo đúng thứ tự), gán độ tin cậy 0–1:
- Ước lượng của chính agent, không nguồn → ≤ 0.4.
- 1 nguồn có tên nhưng không link → ≤ 0.55. Có link cụ thể và hợp lý → 0.6–0.75.
- 2+ evidence độc lập cùng ủng hộ một nhận định → ≥ 0.75.
- Nhận định mâu thuẫn với evidence khác → ≤ 0.3.
Gắn cờ agent (market, competitor, voc, moat, pricing, team) có nhận định quan trọng cho điểm số mà độ tin cậy < 0.45, để họ tìm thêm nguồn."""


def _key(e: dict) -> str:
    return f"{e['agent']}|{e['claim']}"


def rule_confidence(e: dict, all_ev: list[dict]) -> float:
    """Chấm độ tin cậy bằng luật (không tốn lượt gọi LLM), theo đúng thang của Fact Checker."""
    src = (e.get("source") or "").lower()
    own = not src or any(k in src for k in ("ước lượng", "uoc luong", "estimate", "giả định", "agent", e["agent"]))
    if own and not e.get("url"):
        return 0.35
    words = {w for w in e["claim"].lower().split() if len(w) > 4}
    support = sum(1 for o in all_ev if o is not e and o["agent"] != e["agent"] and len(words & {w for w in o["claim"].lower().split() if len(w) > 4}) >= 3)
    base = 0.7 if e.get("url") else 0.5
    return min(0.85, base + 0.1 * min(support, 1))


def _clear_cut(c: float) -> bool:
    """Luật đã đủ chắc: ước lượng suông (0.35) hoặc có link + nguồn ủng hộ (≥0.8). Còn lại để LLM xem."""
    return c <= 0.35 or c >= 0.8


def fact_checker(state: DDState) -> dict:
    ev = [e for f in latest_findings(state) for e in f["evidence"]]
    rule = {_key(e): rule_confidence(e, ev) for e in ev}
    if is_fast(state):
        return {
            "flagged": [],
            "factcheck_round": 1,
            "evidence_conf": rule,
            "events": [event("Fact Checker", "2 · Verify", 1, 0, f"{len(ev)} bằng chứng · chấm theo luật (chế độ nhanh)")],
        }

    rnd = state.get("factcheck_round", 0) + 1
    rechecked = set(state.get("flagged") or []) if rnd > 1 else None  # vòng kiểm lại: chỉ agent vừa chạy lại
    conf = dict(state.get("evidence_conf") or {})
    conf.update({k: v for k, v in rule.items() if k not in conf or (rechecked and k.split("|", 1)[0] in rechecked)})

    pending = [e for e in ev if (rechecked is None or e["agent"] in rechecked) and not _clear_cut(rule[_key(e)])][:MAX_LLM_EVIDENCE]
    ms = tok = 0
    llm_flags: list[str] = []
    if pending:
        mock = FactCheckOut(confidences=[0.6] * len(pending), flagged_agents=[], notes="mock")
        payload = {
            "can_cham": [{k: e[k] for k in ("agent", "claim", "source", "url")} for e in pending],
            "boi_canh_bang_chung_khac": [f"{e['agent']}: {e['claim']}" for e in ev if e not in pending][:40],
        }
        out, ms, tok = structured(FactCheckOut, SYSTEM + "\nChỉ chấm các evidence trong 'can_cham', theo đúng thứ tự.", json.dumps(payload, ensure_ascii=False), mock=mock)
        for e, c in zip(pending, out.confidences):
            conf[_key(e)] = max(0.0, min(1.0, float(c)))
        llm_flags = [a for a in out.flagged_agents if a in RESEARCH_AGENTS]

    # Agent đáng chạy lại: LLM gắn cờ, hoặc quá nửa evidence của agent dưới ngưỡng
    weak_agents = set()
    for a in RESEARCH_AGENTS:
        mine = [conf.get(_key(e), 1) for e in ev if e["agent"] == a]
        if mine and sum(c < WEAK for c in mine) * 2 > len(mine):
            weak_agents.add(a)
    candidates = set(llm_flags) | weak_agents
    flagged = sorted(candidates, key=lambda a: -AGENT_WEIGHT.get(a, 0))[:MAX_FLAGGED] if rnd <= MAX_RETRIES else []
    feedback = {a: [e["claim"] for e in ev if e["agent"] == a and conf.get(_key(e), 1) < WEAK][:4] for a in flagged}
    summary = f"{len(ev)} bằng chứng · LLM xem {len(pending)} · gắn cờ: {', '.join(flagged) or 'không'}"
    return {
        "flagged": flagged,
        "factcheck_feedback": feedback,
        "factcheck_round": rnd,
        "evidence_conf": conf,
        "events": [event("Fact Checker", "2 · Verify", ms or 1, tok, summary, "retry" if flagged else "done")],
    }


def route_after_factcheck(state: DDState):
    """Vòng phản hồi: có agent bị gắn cờ → quay lại research cho đúng agent đó, kèm các nhận định cần thêm nguồn."""
    from langgraph.types import Send

    if state.get("flagged"):
        fb = state.get("factcheck_feedback") or {}
        return [Send("research", {"kind": k, "brief": state["brief"], "profile": state.get("profile", "full"), "feedback": fb.get(k, [])}) for k in state["flagged"]]
    return "gtm"
