# VCDD — Hội đồng đầu tư AI cho ý tưởng SaaS

> **Multi-agent Due Diligence.** Bạn mô tả ý tưởng SaaS, một "hội đồng đầu tư" gồm hơn 15 AI agent sẽ nghiên cứu, kiểm chứng, tranh luận rồi kết luận **INVEST / WATCH / PASS**. Kèm theo đó là kế hoạch kiểm chứng cụ thể cho bước tiếp theo.

![Báo cáo tổng quan](screenshots/v2-01-overview.png)

<p align="center"><sub>Công cụ tham khảo, không phải tư vấn đầu tư.</sub></p>

---

## Vì sao có VCDD?

Founder thường tự đánh giá ý tưởng bằng cảm tính, hoặc hỏi một chatbot rồi nhận về một câu trả lời **nghe hợp lý nhưng không có nguồn và dễ "nịnh"**.
Quỹ đầu tư thật làm khác: nhiều người cùng nghiên cứu, có người chuyên phản biện, số liệu được tính toán, và kết luận phải dựa trên bằng chứng.

VCDD mô phỏng quy trình đó bằng một hệ thống multi-agent:

- **Mỗi nhận định đều có bằng chứng và độ tin cậy.** Phần nào là phỏng đoán thì được ghi rõ là phỏng đoán.
- **Có phản biện thật.** Một Skeptic độc lập tranh luận với Champion, và Managing Partner được phép kết luận PASS.
- **Số liệu tài chính do code tính**, không để LLM tự nhẩm.
- **Báo cáo không dừng ở điểm số.** Hệ thống chỉ ra trụ cột yếu, đề xuất hướng pivot và thí nghiệm rẻ nhất để kiểm chứng.
- **Có hai chế độ đọc:** *Dễ hiểu* cho người mới và *Chuyên gia* cho nhà đầu tư.

## Cách hoạt động

1. **Kể về ý tưởng.** Bạn trả lời 5 bước hỏi ngắn. Câu nào chưa biết thì bấm "Chưa biết": hệ thống ghi nó thành giả định cần kiểm chứng thay vì tự đoán. Intake Agent đọc câu trả lời và hỏi thêm tối đa 3 câu nếu còn thiếu.
2. **Hội đồng làm việc.** 6 agent nghiên cứu chạy song song. Fact Checker chấm độ tin cậy bằng chứng, Champion và Skeptic tranh luận, Managing Partner ra quyết định. Tiến độ của từng agent hiện trực tiếp trên màn hình.
3. **Đọc báo cáo và hành động.** Báo cáo gồm 7 tab: điểm theo 6 trụ cột, thị trường, tài chính, hội đồng, rủi ro, Strategy Lab và chất lượng. Bạn chạy thí nghiệm ngoài đời, nhập kết quả, và hội đồng **chấm lại** dựa trên dữ liệu thật.

## Tính năng nổi bật

| | |
|---|---|
| **Scorecard 6 trụ cột** | Vấn đề, Thị trường, Cạnh tranh, Mô hình kinh doanh, Lợi thế phòng thủ, Đội ngũ. Mỗi điểm có lập luận, nguồn và dải điểm qua nhiều lần chấm. |
| **Tài chính** | Unit economics (LTV/CAC, payback), hòa vốn và runway, tornado chart chỉ ra biến nào quyết định kết quả, tính ngược từ mục tiêu ARR ra số khách cần có. |
| **Thị trường & đối thủ** | TAM/SAM/SOM theo cả bottom-up lẫn top-down, bản đồ cạnh tranh, các công ty tương tự đã biết kết cục kèm bài học. |
| **Hội đồng** | Toàn văn tranh luận Champion ⇄ Skeptic có trích dẫn, phiếu bầu của từng thành viên, điều kiện dừng (kill criteria). |
| **Strategy Lab** | 3 hướng pivot khác loại nhau, được một Judge độc lập chấm lại. Từ đó tạo **phiên bản v2** và so sánh với v1. |
| **Vòng lặp kiểm chứng** | Ma trận rủi ro, bản đồ giả định, thí nghiệm rẻ nhất (Mom Test, landing page, concierge MVP). Nhập kết quả là hội đồng chấm lại. |
| **Hỏi hội đồng** | Hỏi trực tiếp agent phụ trách từng trụ cột; câu trả lời chỉ dựa trên báo cáo và có nguồn. |
| **Cộng tác** | Link chỉ-đọc cho mentor kèm góp ý; Memo, One-pager và Lean Canvas in được ra PDF. |
| **Minh bạch** | Timeline từng agent (Gantt), số token và độ trễ, citation validity, groundedness. |

<details>
<summary><b>Xem thêm ảnh chụp màn hình</b></summary>

| | |
|---|---|
| ![Tài chính](screenshots/v2-02-finance.png) | ![Thị trường & comps](screenshots/v2-06-market-comps.png) |
| Tài chính: unit economics, what-if | Thị trường & công ty tương tự |
| ![Hội đồng](screenshots/07-committee.png) | ![Strategy Lab](screenshots/09-strategy.png) |
| Tranh luận của hội đồng | Strategy Lab: pivot |
| ![Thí nghiệm](screenshots/v2-04-experiments.png) | ![Phiên bản](screenshots/v2-03-versions.png) |
| Vòng lặp kiểm chứng | So sánh phiên bản |
| ![Hỏi hội đồng](screenshots/v2-07-ask.png) | ![Đánh giá hệ thống](screenshots/v2-10-evaluation.png) |
| Hỏi hội đồng | Đánh giá hệ thống |

</details>

## Kiến trúc multi-agent

```
Intake → Supervisor ─┬─ Market Analyst ─────┐
                     ├─ Competitor Analyst ─┤
                     ├─ Voice of Customer ──┤
                     ├─ Tech & Moat ────────┼─→ Fact Checker ──(bằng chứng yếu)──┐
                     ├─ Pricing Analyst ────┤        │                          │
                     └─ Team Analyst ───────┘        │        chạy lại agent bị gắn cờ,
                                                     ↓        kèm nhận định cần thêm nguồn
                                       GTM Strategist → Financial Modeler (Python)
                                                     ↓
                                Champion ⇄ Skeptic (2–3 vòng, dừng khi hội tụ, bắt buộc trích dẫn)
                                                     ↓
                                3 phiếu bầu → Managing Partner (Judge, provider khác) → INVEST / WATCH / PASS
                                                     ↓
                                Strategy Lab (3 pivot + Judge độc lập) → Risk & Validation Planner
```

**Nguyên tắc thiết kế**

- **Blackboard:** mọi agent đọc và ghi chung một state có kiểu rõ ràng. Output của từng agent theo schema Pydantic cố định.
- **Bằng chứng trước, kết luận sau:** mọi evidence có nguồn và độ tin cậy. Fact Checker kết hợp luật với LLM và có vòng phản hồi về đúng agent bị gắn cờ.
- **Số liệu tính bằng code:** LLM chỉ ước lượng đầu vào còn thiếu và diễn giải kết quả.
- **Chống nịnh:** có Skeptic độc lập, Managing Partner được khuyến khích kết luận PASS khi bằng chứng yếu, và bộ eval đo riêng mức độ bị giọng văn của founder thuyết phục.
- **Chống tự chấm:** Judge dùng provider khác (Groq) với các agent sinh nội dung (Gemini) và không thấy lập luận của bên sinh.

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Frontend | Next.js 15, React 19, Tailwind CSS v4, shadcn/ui (style Lyra), Recharts |
| Backend | Python, FastAPI, LangGraph, LangChain |
| LLM | Google Gemini (agent chính), Groq (Judge độc lập và dự phòng) |
| Dữ liệu & Auth | Supabase: Postgres, Row Level Security, Realtime, pgvector, Auth |
| Công cụ của agent | Hacker News (Algolia), GitHub Search: miễn phí, không cần key |

## Chạy thử

**Cần có:** Node.js 20+, Python 3.11+, một project Supabase, API key của [Google AI Studio](https://aistudio.google.com) và [Groq](https://console.groq.com). Gói miễn phí của cả hai là đủ.

### 1. Supabase (làm 1 lần)

1. Trong **SQL Editor**, chạy lần lượt `supabase/migrations/0001_init.sql`, `0002_collab_eval.sql`, `0003_live.sql`.
2. Vào **Authentication → Providers**, bật Email (và Google nếu muốn).
3. Vào **Authentication → URL Configuration**, thêm Redirect URL `http://localhost:3000/auth/callback`.

### 2. Backend

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env    # điền GOOGLE_API_KEY, GROQ_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
uvicorn app.main:app --port 8000
```

- Không có API key? Đặt `MOCK_LLM=true` để chạy cả luồng bằng dữ liệu giả, hoặc chạy `python test_graph.py`.
- Không dùng `--reload` khi đang có phân tích chạy, vì reload sẽ dừng luôn tiến trình nền.

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm run dev                  # http://localhost:3000
```

Nếu backend không chạy ở cổng 8000, đặt thêm `NEXT_PUBLIC_AGENT_API_URL` trong `.env.local`, ví dụ `http://127.0.0.1:8001`.

## Chạy trên free tier

Ở bước cuối của form có ô **Chế độ chạy**:

| | Nhanh · demo (mặc định) | Đầy đủ |
|---|---|---|
| Lượt gọi LLM (gồm Intake) | ~15–16 | ~20–25 |
| Fact Checker | Chấm theo luật | Luật trước, LLM xem phần lưng chừng, có vòng phản hồi |
| Tranh luận | 1 vòng | 2–3 vòng, dừng sớm khi hội tụ |
| Managing Partner chấm | 1 lần | 3 lần → dải điểm |
| Groundedness | Bỏ qua | Có |

Các cơ chế tiết kiệm quota, chạy ở cả hai chế độ:

- **Giới hạn tốc độ theo từng model** (`GEMINI_RPM`, `GROQ_RPM`, `*_CONCURRENCY`). Khi gặp lỗi 429, hệ thống chờ đúng số giây provider yêu cầu. Nếu hết quota ngày, nó tạm bỏ model đó và chuyển sang provider còn lại.
- **Hai hạng model:** việc đơn giản dùng model nhẹ (`GEMINI_MODEL_LIGHT`, `GROQ_MODEL_LIGHT`). Quota tính theo từng model nên chia hạng là cộng dồn quota.
- **Dossier rút gọn:** evidence được gửi dưới dạng mã ngắn (`market#2`), tranh luận chỉ gửi 2 lượt gần nhất.
- **Cache:** kết quả LLM lưu trong `backend/.cache/llm`, nên chạy lại cùng một ý tưởng gần như không tốn lượt gọi. Các lần chấm lại của Managing Partner có cache riêng cho từng phân tích, nên dải điểm vẫn là các lần chấm độc lập.

> **Mẹo khi demo:** chạy trước ý tưởng mẫu ở nhà. Lúc thuyết trình, nhập lại đúng câu trả lời đó thì kết quả ra gần như ngay lập tức từ cache.

## Đánh giá hệ thống

Trang `/evaluation` trả lời câu hỏi *"hội đồng có đáng tin không?"* bằng số liệu:

- **MAS vs LLM đơn** và **ablation**: bỏ Fact Checker hoặc bỏ debate thì chất lượng giảm bao nhiêu.
- **Sycophancy test**: viết lại cùng một ý tưởng bằng giọng tự tin hoặc khiêm tốn, xem điểm có bị kéo theo không.
- **Stability** và **độ bền diễn đạt**: chạy lại nhiều lần, hoặc diễn đạt khác đi, thì điểm có ổn định không.
- **Debate convergence**: hai bên có thật sự tranh luận, hay chỉ lặp lại quan điểm.
- **Calibration** (ECE, AUC): cần tự xây bộ backtest, xem `backend/eval/datasets/README.md`.

```bash
cd backend
python -m eval.run_all --demo     # bản gọn: 2 ý tưởng, ~150–180 lượt gọi, ~20–30 phút
python -m eval.run_all            # bản đầy đủ: ~1.100 lượt gọi, nên chia ra nhiều ngày bằng --only
python -m eval.run_all --only sycophancy
```

Kết quả được ghi vào `frontend/src/lib/eval-results.json`.

## Cấu trúc thư mục

```
VCDD/
├── frontend/                 Next.js app
│   └── src/
│       ├── app/(app)/        dashboard, new (intake wizard), analysis/[id] (báo cáo 7 tab),
│       │                     evaluation, methodology
│       ├── app/share/        Link chỉ-đọc cho mentor
│       ├── components/report Scorecard, TAM/SAM/SOM, unit economics, debate, ma trận rủi ro,
│       │                     Strategy Lab, agent trace…
│       └── lib/              Types, đọc dữ liệu Supabase, gọi backend, công thức tài chính
├── backend/
│   ├── app/
│   │   ├── graph.py          Graph multi-agent (LangGraph)
│   │   ├── agents/           intake, research ×6, verify, model, committee, strategy, ask, rescore
│   │   ├── llm.py            Gemini + Groq: giới hạn tốc độ, fallback, cache
│   │   ├── finance.py        Unit economics tính bằng code
│   │   ├── report.py         Ghép state thành báo cáo cho frontend
│   │   └── main.py           API: /intake, /analyses/{id}/run, /ask, /rescore
│   └── eval/                 Bộ đánh giá: metrics, baseline LLM đơn, run_all
└── supabase/migrations/      Schema, RLS, Realtime, chia sẻ, góp ý
```

## Hướng phát triển

- [ ] RAG trên báo cáo benchmark SaaS (`benchmark_chunks`) cho Pricing Analyst và Financial Modeler
- [ ] Dải điểm theo từng trụ cột (hiện chỉ có dải điểm tổng)
- [ ] Xây bộ backtest từ các startup SaaS đã biết kết cục để đo calibration

---

<sub>VCDD là công cụ tham khảo, giúp founder nhìn ý tưởng của mình như một nhà đầu tư. Kết quả do AI tạo ra, có thể sai và không phải tư vấn đầu tư.</sub>
