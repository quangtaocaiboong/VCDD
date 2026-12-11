"""API cho frontend. Mọi endpoint yêu cầu JWT Supabase của user (header Authorization: Bearer <access_token>).

POST /intake                    chuẩn hóa câu trả lời → Idea Brief + câu hỏi follow-up
POST /analyses/{id}/run         chạy pipeline ở nền; tiến độ ghi vào bảng agent_events
POST /analyses/{id}/ask         hỏi hội đồng về báo cáo
POST /analyses/{id}/rescore     chấm lại sau khi founder cập nhật kết quả thí nghiệm
"""
import os
import traceback

from dotenv import load_dotenv

load_dotenv()

from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from pydantic import BaseModel  # noqa: E402

from app import persist  # noqa: E402

app = FastAPI(title="VCDD Agents")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("FRONTEND_ORIGIN", "http://localhost:3000").split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)


def current_user(authorization: str = Header(default="")) -> str:
    token = authorization.removeprefix("Bearer ").strip()
    uid = persist.user_from_jwt(token) if token else None
    if not uid:
        raise HTTPException(401, "Phiên đăng nhập không hợp lệ")
    return uid


def owned_analysis(analysis_id: str, uid: str) -> dict:
    a = persist.get_analysis(analysis_id)
    if not a or a["owner_id"] != uid:
        raise HTTPException(404, "Không tìm thấy phân tích")
    return a


class IntakeRequest(BaseModel):
    answers: dict


class RunRequest(BaseModel):
    profile: str | None = None  # "fast" | "full"; mặc định theo RUN_PROFILE


class AskRequest(BaseModel):
    question: str
    pillar: str | None = None


@app.get("/health")
def health():
    from app.llm import STATS

    return {"ok": True, "mock": os.getenv("MOCK_LLM", "false").lower() == "true", "profile": os.getenv("RUN_PROFILE", "fast"), "llm": STATS}


@app.post("/intake")
def intake(req: IntakeRequest, uid: str = Depends(current_user)):
    from app.agents.intake import run_intake

    out = run_intake(req.answers)
    return out.model_dump()


def run_pipeline(analysis_id: str, brief: dict, profile: str = "full") -> None:
    from app.graph import graph
    from app.report import build_report

    from app.llm import STATS, models_in_use

    calls0, hits0 = STATS["calls"], STATS["cache_hits"]
    events: list[dict] = []
    state: dict = {}
    try:
        persist.set_status(analysis_id, "running")
        persist.clear_events(analysis_id)
        for chunk in graph.stream({"brief": brief, "analysis_id": analysis_id, "profile": profile}, stream_mode="values"):
            state = chunk
            new = chunk.get("events", [])[len(events):]
            for ev in new:
                persist.save_event(analysis_id, ev)
            events = list(chunk.get("events", []))
        report = build_report(state, events)
        persist.save_report(
            analysis_id,
            report,
            {
                "profile": profile,
                "models": models_in_use(),
                "debate_rounds": state.get("debate_round", 0),
                "score_runs": 1 if profile == "fast" else os.getenv("SCORE_RUNS", "3"),
                "llm_calls": STATS["calls"] - calls0,
                "cache_hits": STATS["cache_hits"] - hits0,
            },
        )
    except Exception as e:
        traceback.print_exc()
        persist.set_status(analysis_id, "error", f"{type(e).__name__}: {e}"[:500])


@app.post("/analyses/{analysis_id}/run")
def run(analysis_id: str, bg: BackgroundTasks, req: RunRequest | None = None, uid: str = Depends(current_user)):
    a = owned_analysis(analysis_id, uid)
    if a["status"] == "running":
        raise HTTPException(409, "Phân tích đang chạy")
    brief = persist.get_brief(a["version_id"])
    persist.set_status(analysis_id, "running")
    profile = (req.profile if req and req.profile else os.getenv("RUN_PROFILE", "fast")).lower()
    profile = "fast" if profile == "fast" else "full"
    bg.add_task(run_pipeline, analysis_id, brief, profile)
    return {"status": "running", "profile": profile}


@app.post("/analyses/{analysis_id}/ask")
def ask_committee(analysis_id: str, req: AskRequest, uid: str = Depends(current_user)):
    from app.agents.ask import ask

    a = owned_analysis(analysis_id, uid)
    return ask(a.get("report") or {}, req.question, req.pillar)


@app.post("/analyses/{analysis_id}/rescore")
def rescore_analysis(analysis_id: str, uid: str = Depends(current_user)):
    from app.agents.rescore import rescore

    a = owned_analysis(analysis_id, uid)
    report = a.get("report") or {}
    verdict = rescore(report, persist.get_experiments(analysis_id))
    persist.save_rescore(analysis_id, report, verdict)
    return verdict
