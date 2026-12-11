"""Đọc/ghi Supabase bằng service role key (chỉ ở backend). Quyền của user được kiểm tra ở main.py trước khi gọi các hàm này."""
import os
from datetime import datetime, timezone

_client = None


def client():
    global _client
    if _client is None:
        url, key = os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        if not (url and key):
            raise RuntimeError("Thiếu SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY trong backend/.env")
        from supabase import create_client

        _client = create_client(url, key)
    return _client


def user_from_jwt(jwt: str) -> str | None:
    try:
        r = client().auth.get_user(jwt)
        return r.user.id if r and r.user else None
    except Exception as e:
        # In lý do thật ra log server (thiếu env, sai project, key sai…) thay vì chỉ trả 401 câm
        print(f"[auth] Xác thực JWT thất bại: {type(e).__name__}: {e}", flush=True)
        return None


def get_analysis(analysis_id: str) -> dict | None:
    r = client().table("analyses").select("id, owner_id, status, version_id, report, overall, confidence, verdict").eq("id", analysis_id).limit(1).execute()
    return r.data[0] if r.data else None


def get_brief(version_id: str) -> dict:
    r = client().table("idea_versions").select("brief").eq("id", version_id).single().execute()
    return r.data["brief"]


def set_status(analysis_id: str, status: str, error: str | None = None) -> None:
    client().table("analyses").update({"status": status, "error": error}).eq("id", analysis_id).execute()


def clear_events(analysis_id: str) -> None:
    client().table("agent_events").delete().eq("analysis_id", analysis_id).execute()


def save_event(analysis_id: str, ev: dict) -> None:
    client().table("agent_events").insert(
        {"analysis_id": analysis_id, **{k: ev[k] for k in ("agent", "phase", "status", "duration_ms", "tokens", "summary")}}
    ).execute()


def save_report(analysis_id: str, report: dict, model_config: dict) -> None:
    c = client()
    c.table("analyses").update(
        {
            "status": "done",
            "error": None,
            "verdict": report["verdict"],
            "overall": report["overall"],
            "confidence": report["confidence"],
            "score_runs": report["quality"]["runs"],
            "report": report,
            "model_config": model_config,
        }
    ).eq("id", analysis_id).execute()
    c.table("evidence").delete().eq("analysis_id", analysis_id).execute()
    rows = [
        {"analysis_id": analysis_id, "agent": p["agent"], "claim": e["claim"], "source": e["source"], "url": e.get("url"), "confidence": e["confidence"]}
        for p in report["pillars"]
        for e in p["evidence"]
    ]
    if rows:
        c.table("evidence").insert(rows).execute()
    c.table("experiments").delete().eq("analysis_id", analysis_id).execute()
    exps = [
        {"analysis_id": analysis_id, "assumption_id": a["id"], "assumption": a["statement"], "test": a["test"], "success_criteria": a["success_criteria"], "status": "todo"}
        for a in report["assumptions"]
    ]
    if exps:
        c.table("experiments").insert(exps).execute()


def get_experiments(analysis_id: str) -> list[dict]:
    return client().table("experiments").select("*").eq("analysis_id", analysis_id).execute().data


def save_rescore(analysis_id: str, report: dict, verdict: dict) -> None:
    report = {**report, "overall": verdict["overall"], "confidence": verdict["confidence"], "verdict": verdict["verdict"], "summaryExpert": verdict.get("summary_expert", report.get("summaryExpert"))}
    client().table("analyses").update(
        {"overall": verdict["overall"], "confidence": verdict["confidence"], "verdict": verdict["verdict"], "report": report, "rescored_at": datetime.now(timezone.utc).isoformat()}
    ).eq("id", analysis_id).execute()
