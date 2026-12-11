"""Kiến trúc: Supervisor → fan-out Research (song song) → Fact Checker (vòng phản hồi)
→ GTM → Financial Modeler → Debate (subloop N vòng) → Managing Partner → Strategy Lab → Validation Planner."""
from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

from app.agents.committee import debate_round, managing_partner, route_debate
from app.agents.intake import intake, supervisor
from app.agents.model import financial_modeler, gtm_strategist
from app.agents.research import research
from app.agents.strategy import strategy_lab, validation_planner
from app.agents.verify import fact_checker, route_after_factcheck
from app.state import DDState


def fan_out(state: DDState):
    return [Send("research", {"kind": k, "brief": state["brief"], "profile": state.get("profile", "full")}) for k in state["plan"]]


def build_graph(*, factcheck: bool = True, debate: bool = True, strategy: bool = True):
    """Các cờ dùng cho ablation study: tắt từng thành phần để đo đóng góp của nó."""
    g = StateGraph(DDState)
    g.add_node("intake", intake)
    g.add_node("supervisor", supervisor)
    g.add_node("research", research)
    g.add_node("fact_checker", fact_checker)
    g.add_node("gtm", gtm_strategist)
    g.add_node("financial", financial_modeler)
    g.add_node("debate", debate_round)
    g.add_node("managing_partner", managing_partner)
    g.add_node("strategy_lab", strategy_lab)
    g.add_node("validation_planner", validation_planner)

    g.add_edge(START, "intake")
    g.add_edge("intake", "supervisor")
    g.add_conditional_edges("supervisor", fan_out, ["research"])
    if factcheck:
        g.add_edge("research", "fact_checker")
        g.add_conditional_edges("fact_checker", route_after_factcheck, ["research", "gtm"])
    else:
        g.add_edge("research", "gtm")
    g.add_edge("gtm", "financial")
    if debate:
        g.add_edge("financial", "debate")
        g.add_conditional_edges("debate", route_debate, ["debate", "managing_partner"])
    else:
        g.add_edge("financial", "managing_partner")
    if strategy:
        g.add_edge("managing_partner", "strategy_lab")
        g.add_edge("strategy_lab", "validation_planner")
        g.add_edge("validation_planner", END)
    else:
        g.add_edge("managing_partner", END)
    return g.compile()


graph = build_graph()
