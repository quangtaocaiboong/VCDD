import time

from app.state import AgentEvent


def event(agent: str, phase: str, ms: int, tokens: int, summary: str, status: str = "done") -> AgentEvent:
    return {"agent": agent, "phase": phase, "status": status, "duration_ms": ms, "tokens": tokens, "summary": summary}


def is_fast(state) -> bool:
    return (state.get("profile") or "full") == "fast"


def latest_findings(state) -> list[dict]:
    """Một agent có thể chạy lại sau Fact Checker — chỉ giữ kết quả mới nhất của mỗi agent."""
    by_agent: dict[str, dict] = {}
    for f in state.get("findings", []):
        by_agent[f["agent"]] = f
    return list(by_agent.values())


class Timer:
    def __enter__(self):
        self.t0 = time.time()
        return self

    def __exit__(self, *a):
        self.ms = int((time.time() - self.t0) * 1000)
