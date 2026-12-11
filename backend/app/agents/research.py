"""6 research agent chạy song song (fan-out bằng Send). Mỗi agent có góc nhìn, công cụ và schema output riêng."""
import os

from app.agents.common import event
from app.llm import brief_text, structured
from app.schemas import CompetitorFinding, CompetitorOut, CompOut, EvidenceOut, FindingOut, MarketFinding
from app.state import DDState

# kind: (pillar key, tên agent, nhiệm vụ, schema)
PROMPTS = {
    "market": (
        "market",
        "Market Analyst",
        "Ước lượng TAM/SAM/SOM (USD/năm) bằng CẢ bottom-up (số khách × giá × 12) và top-down, rồi đối chiếu. Ghi rõ từng giả định. "
        "Chấm trụ cột 'Thị trường' theo quy mô SAM và tốc độ tăng trưởng.",
        MarketFinding,
    ),
    "competitor": (
        "competition",
        "Competitor Analyst",
        "Liệt kê đối thủ trực tiếp, gián tiếp và 'cách cũ' (status quo). Định vị theo giá × mức chuyên sâu. Đánh giá chi phí chuyển đổi. "
        "Thêm vài công ty tương tự đã biết kết cục làm bài học. Chấm trụ cột 'Cạnh tranh' (cao = dễ thắng).",
        CompetitorFinding,
    ),
    "voc": (
        "problem",
        "Voice of Customer",
        "Từ các trích đoạn thảo luận được cung cấp và brief, đếm tín hiệu đau thật (hành vi, chi phí, tần suất). Phân biệt painkiller vs vitamin. Chấm trụ cột 'Vấn đề'.",
        FindingOut,
    ),
    "moat": (
        "moat",
        "Tech & Moat",
        "Đánh giá network effect, dữ liệu độc quyền, switching cost, tích hợp. Với sản phẩm AI: rủi ro model lớn làm thành tính năng. "
        "Xem các dự án open-source được cung cấp. Chấm trụ cột 'Lợi thế phòng thủ'.",
        FindingOut,
    ),
    "pricing": (
        "business",
        "Pricing Analyst",
        "So giá với đối thủ và benchmark SaaS SMB (churn, CAC, gross margin). Người trả tiền có phải người chịu đau không? Chấm trụ cột 'Mô hình kinh doanh'.",
        FindingOut,
    ),
    "team": (
        "team",
        "Team Analyst",
        "Đánh giá founder–market fit, năng lực thực thi (kỹ thuật, bán hàng B2B), lỗ hổng đội ngũ. Chỉ dựa vào thông tin founder cung cấp. Chấm trụ cột 'Đội ngũ'.",
        FindingOut,
    ),
}

# Chia tải 2 provider khi 6 agent chạy song song → mỗi provider chỉ gánh 3 lượt gọi cùng lúc
PROVIDER = {"market": "gemini", "competitor": "gemini", "voc": "gemini", "moat": "groq", "pricing": "groq", "team": "groq"}

AGENT_NAMES = {k: v[1] for k, v in PROMPTS.items()}


def _context(kind: str, brief: dict) -> str:
    """Gọi công cụ thật (free, không cần key) khi không ở MOCK mode."""
    if os.getenv("MOCK_LLM", "false").lower() == "true":
        return ""
    try:
        if kind == "voc":
            from app.tools.hn import search_hn

            q = (brief.get("problem") or {}).get("description") or brief.get("one_liner", "")
            hits = search_hn(q[:120])
            return "\n".join(f"- {h['text']} ({h['url']})" for h in hits)
        if kind == "moat":
            from app.tools.github import search_repos

            repos = search_repos(brief.get("one_liner", "")[:80])
            return "\n".join(f"- {r['name']} ★{r['stars']}: {r['desc']} ({r['url']})" for r in repos)
    except Exception as e:
        return f"(công cụ lỗi: {e})"
    return ""


def _mock(kind: str, name: str):
    base = dict(score=6.0, expert=f"[mock] {name}", simple="[mock]", evidence=[EvidenceOut(claim="mock", source=name)], assumptions=[f"[mock] giả định của {name}"])
    if kind == "market":
        return MarketFinding(**base, tam=100_000_000, sam=8_000_000, som=500_000, method="mock", simple_market="mock")
    if kind == "competitor":
        return CompetitorFinding(
            **base,
            competitors=[CompetitorOut(name="Excel", type="status-quo", price=0, specialization=2, note="mock")],
            comps=[CompOut(name="mock", founded=2015, similarity="mock", outcome="alive", detail="mock", lesson="mock")],
            own_specialization=8,
        )
    return FindingOut(**base)


_UNKNOWN = {"", "chưa biết", "chua biet", "không biết", "unknown", "n/a", "null", "none"}


def _no_team_info(brief: dict) -> bool:
    return str(brief.get("team_advantage") or "").strip().lower() in _UNKNOWN


def _team_unknown() -> dict:
    """Founder không cung cấp thông tin đội ngũ → không gọi LLM (agent chỉ đọc đúng trường này, không có công cụ).
    Không bịa: điểm dưới trung bình vì thiếu thông tin là rủi ro, và biến nó thành giả định cần kiểm chứng."""
    name = PROMPTS["team"][1]
    finding = {
        "agent": "team",
        "pillar": "team",
        "score": 4.0,
        "expert": "Founder chưa cung cấp thông tin đội ngũ nên chưa đánh giá được founder–market fit và năng lực thực thi; thiếu thông tin được tính là rủi ro.",
        "simple": "Bạn chưa kể về đội ngũ, nên hội đồng chưa biết nhóm có đủ sức làm sản phẩm và bán hàng hay không.",
        "evidence": [],
        "assumptions": ["Đội ngũ đủ năng lực kỹ thuật và bán hàng B2B để thực thi", "Có người hiểu sâu ngành của khách hàng mục tiêu"],
        "extra": {},
    }
    return {"findings": [finding], "evidence": [], "events": [event(name, "1 · Research", 1, 0, "4.0/10 · thiếu thông tin đội ngũ, không gọi LLM")]}


def research(state: DDState) -> dict:
    kind = state["kind"]  # truyền qua Send
    if kind == "team" and _no_team_info(state["brief"]):
        return _team_unknown()
    pillar, name, task, schema = PROMPTS[kind]
    system = (
        f"Bạn là {name} trong một quỹ VC chuyên SaaS. {task}\n"
        "Mọi nhận định phải có evidence kèm nguồn; nếu là ước lượng của bạn, ghi rõ. Không bịa URL. Viết tiếng Việt. Điểm 0–10."
    )
    user = f"IDEA BRIEF:\n{brief_text(state['brief'])}\n\nDỮ LIỆU CÔNG CỤ:\n{_context(kind, state['brief']) or '(không có)'}"
    feedback = state.get("feedback")
    if feedback:
        # Chạy lại sau Fact Checker: prompt khác lần đầu nên không trùng cache, và agent biết cần sửa gì
        user += (
            "\n\nPHẢN HỒI TỪ FACT CHECKER — các nhận định sau có độ tin cậy thấp:\n"
            + "\n".join(f"- {c}" for c in feedback)
            + "\nHãy bổ sung nguồn cụ thể hơn, hoặc hạ mức chắc chắn / bỏ nhận định nếu không có nguồn. Ghi rõ đâu là ước lượng."
        )
    out, ms, tok = structured(schema, system, user, prefer=PROVIDER[kind], mock=_mock(kind, name))
    data = out.model_dump()
    ev = [{"claim": e["claim"], "source": e["source"], "url": e.get("url"), "confidence": 0.5, "agent": kind} for e in data.pop("evidence")]
    common = {k: data.pop(k) for k in ("score", "expert", "simple", "assumptions")}
    finding = {"agent": kind, "pillar": pillar, **common, "evidence": ev, "extra": data}
    return {"findings": [finding], "evidence": ev, "events": [event(name, "1 · Research", ms, tok, f"{common['score']:.1f}/10 · {len(ev)} bằng chứng")]}
