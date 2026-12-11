"""Chạy thử toàn bộ graph với MOCK_LLM=true (không tốn quota) và dựng báo cáo hoàn chỉnh."""
import json
import os

os.environ.setdefault("MOCK_LLM", "true")
from app.graph import graph  # noqa: E402
from app.report import build_report  # noqa: E402

brief = {"one_liner": "ShiftFlow giúp quản lý chuỗi F&B xếp ca", "stage": "mvp", "business_model": {"price_point": "$39"}, "traction": {}, "finance": {}}
for profile in ("fast", "full"):
    print(f"\n===== profile={profile} =====")
    out = graph.invoke({"brief": brief, "profile": profile})
    for e in out["events"]:
        print(f"{e['phase']:<16} {e['agent']:<20} {e['status']:<6} {e['summary']}")
    report = build_report(out, out["events"], check_urls=False)
    print("VERDICT:", report["verdict"], report["overall"], "runs", report["quality"]["runs"], "votes", len(out["votes"]), "pivots", len(out["pivots"]))
    json.dumps(report)
