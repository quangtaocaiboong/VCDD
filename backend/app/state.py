"""Shared state (blackboard) của toàn bộ graph. Mọi agent đọc/ghi qua đây."""
from __future__ import annotations

import operator
from typing import Annotated, Any, Literal, TypedDict


class Evidence(TypedDict):
    claim: str
    source: str
    url: str | None
    confidence: float  # do Fact Checker gán (0–1)
    agent: str


class AgentEvent(TypedDict):
    agent: str
    phase: str
    status: Literal["done", "retry", "error"]
    duration_ms: int
    tokens: int
    summary: str


class Finding(TypedDict, total=False):
    agent: str
    pillar: str  # key: problem | market | competition | business | moat | team
    score: float  # 0–10
    expert: str
    simple: str
    evidence: list[Evidence]
    assumptions: list[str]
    extra: dict[str, Any]  # dữ liệu riêng của từng agent (TAM/SAM/SOM, đối thủ, comps...)


class DDState(TypedDict, total=False):
    analysis_id: str
    profile: str  # "fast" (demo, ít lượt gọi LLM) | "full"
    brief: dict[str, Any]  # Idea Brief từ Intake
    plan: list[str]  # agent nghiên cứu Supervisor chọn chạy
    # reducer `operator.add` để gộp kết quả từ các nhánh song song
    findings: Annotated[list[Finding], operator.add]
    evidence: Annotated[list[Evidence], operator.add]
    events: Annotated[list[AgentEvent], operator.add]
    flagged: list[str]  # agent cần làm lại (từ Fact Checker)
    factcheck_feedback: dict[str, list[str]]  # agent -> nhận định cần thêm nguồn
    evidence_conf: dict[str, float]  # 'agent|claim' -> độ tin cậy
    factcheck_round: int
    financials: dict[str, Any]
    gtm: dict[str, Any]
    debate: Annotated[list[dict[str, Any]], operator.add]
    debate_round: int
    debate_done: bool  # debate đã đủ vòng hoặc hội tụ
    votes: list[dict[str, Any]]
    verdict: dict[str, Any]
    pivots: list[dict[str, Any]]
    validation_plan: list[dict[str, Any]]
    risks: list[dict[str, Any]]
    score_runs: list[int]
