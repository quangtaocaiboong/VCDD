# VCDD — Phòng thí nghiệm ý tưởng SaaS (Multi-agent Due Diligence)

Founder nhập ý tưởng hoặc sản phẩm SaaS. Một "hội đồng đầu tư" gồm nhiều LLM agent sẽ nghiên cứu, kiểm chứng, tranh luận, chấm điểm, đề xuất pivot và lập kế hoạch kiểm chứng.
Báo cáo có 2 chế độ xem: **Dễ hiểu** cho người không chuyên và **Chuyên gia** cho người có chuyên môn.

> Công cụ tham khảo, không phải tư vấn đầu tư.

## Cấu trúc

```
VCDD/
├── frontend/              Next.js 15 + React 19 + Tailwind v4 + shadcn (style Lyra) + Recharts
│   └── src/
│       ├── app/
│       │   ├── login/                 Đăng nhập / đăng ký (Supabase Auth: email + Google)
│       │   ├── auth/callback/         OAuth callback
│       │   └── (app)/                 Mọi trang sau login (middleware chặn nếu chưa đăng nhập)
│       │       ├── dashboard/         Danh sách dự án
│       │       ├── new/               Intake wizard: 5 bước hỏi + chọn giai đoạn + agent hỏi thêm
│       │       ├── analysis/[id]/     Báo cáo: 7 tab
│       │       └── methodology/       Giải thích pipeline
│       ├── components/
│       │   ├── ui/                    Component shadcn (Lyra: góc vuông, font mono)
│       │   └── report/                Verdict, scorecard radar, TAM/SAM/SOM, bản đồ cạnh tranh,
│       │                              unit economics + what-if, debate, ma trận rủi ro,
│       │                              bản đồ giả định, Strategy Lab, agent trace (Gantt)
│       ├── lib/                       types, data (Supabase → báo cáo), api (gọi backend), công thức tài chính
│       └── middleware.ts              Chặn truy cập khi chưa đăng nhập
├── backend/               Python · FastAPI + LangGraph
│   ├── app/
│   │   ├── graph.py                   Định nghĩa graph multi-agent
│   │   ├── state.py                   Shared state (blackboard)
│   │   ├── schemas.py                 Schema output cố định của từng agent
│   │   ├── llm.py                     Gemini (chính) + Groq (Judge độc lập / dự phòng)
│   │   ├── finance.py                 Unit economics tính bằng code
│   │   ├── agents/                    intake, research ×5, verify, model, committee, strategy
│   │   ├── tools/                     Hacker News (Algolia), GitHub search
│   │   ├── report.py                  Ghép state thành báo cáo cho frontend
│   │   ├── persist.py                 Đọc/ghi Supabase (service role)
│   │   └── main.py                    API: /intake, /analyses/{id}/run, /ask, /rescore (JWT Supabase)
│   └── test_graph.py                  Chạy thử cả graph ở chế độ mock
├── backend/eval/                      Bộ đánh giá: metrics, baseline LLM đơn, run_all
└── supabase/migrations/
    ├── 0001_init.sql                  Bảng, RLS, pgvector, realtime
    └── 0002_collab_eval.sql           Link chia sẻ, góp ý, kết quả eval
```

## Tính năng báo cáo

| Nhóm | Tính năng | Ở đâu |
|---|---|---|
| Metric | Ngược từ mục tiêu ARR → khách cần có → khách mới/tháng → chi phí kéo khách | Tab Tài chính |
| | Tornado chart: biến nào quyết định LTV/CAC | Tab Tài chính |
| | Hòa vốn & runway (kéo chi phí cố định, tiền mặt) | Tab Tài chính |
| | Dải điểm qua nhiều lần chạy hội đồng (σ, min–max) | Hero, tab Tổng quan |
| | Heatmap độ phủ bằng chứng theo trụ cột | Tab Tổng quan |
| | Công ty tương tự (comps) kèm kết cục và bài học | Tab Thị trường |
| Tính năng | Vòng lặp thí nghiệm khép kín: cập nhật kết quả → điểm và độ tin cậy tính lại | Tab Rủi ro & Giả định |
| | Hỏi hội đồng (agent trả lời kèm nguồn) | Nút "Hỏi" trên từng trụ cột |
| | Điều kiện dừng (kill criteria) | Tab Tổng quan |
| | So sánh phiên bản v1 → v2, waterfall đóng góp | Tab Phiên bản |
| | One-pager, Investment Memo, Lean Canvas, in ra PDF | `/analysis/[id]/memo` |
| | Link chỉ-đọc + góp ý của mentor | Nút Chia sẻ / Góp ý, `/share/[token]` |
| Đánh giá | Citation validity, groundedness, stability, chi phí cho từng báo cáo | Tab Agent & Chất lượng |
| | MAS vs LLM đơn, ablation, sycophancy test, độ bền diễn đạt, calibration, debate convergence | `/evaluation` |

## Kiến trúc multi-agent

```
Intake → Supervisor ─┬─ Market ────────┐
                     ├─ Competitor ────┤
                     ├─ Voice of Cust. ┼─→ Fact Checker ──(thiếu nguồn, ≤2 lần)──┐
                     ├─ Tech & Moat ───┤        │                                  │
                     └─ Pricing ───────┘        ↓                    quay lại agent bị gắn cờ
                                     Financial Modeler (Python) → GTM
                                                ↓
                                 Champion ⇄ Skeptic (3 vòng, bắt buộc trích dẫn)
                                                ↓
                                 Managing Partner (Judge, provider khác) → INVEST / WATCH / PASS
                                                ↓
                                 Strategy Lab (pivot + Judge độc lập) → Validation Planner
```

Nguyên tắc thiết kế:
- **Blackboard:** mọi agent đọc/ghi chung một state có kiểu rõ ràng. Mọi evidence đều có nguồn và độ tin cậy.
- **Số liệu tính bằng code:** LLM chỉ diễn giải, không tự tính.
- **Chống nịnh:** có Skeptic độc lập, và Managing Partner được phép kết luận PASS.
- **Chống tự chấm:** Judge dùng provider khác (Groq) và không thấy lập luận của Generator.

## Chạy

### 1. Supabase (làm 1 lần)
1. Vào SQL Editor, chạy lần lượt `supabase/migrations/0001_init.sql`, `0002_collab_eval.sql`, `0003_live.sql`.
2. Vào Authentication > Providers, bật Email (và Google nếu muốn).
3. Vào Authentication > URL Configuration, thêm Redirect URL `http://localhost:3000/auth/callback`.

### 2. Backend agent
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env    # điền GOOGLE_API_KEY, GROQ_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY; MOCK_LLM=false
uvicorn app.main:app --port 8000
```
- `python test_graph.py` vẫn chạy được ở chế độ mock (không tốn quota) để kiểm tra luồng.
- Không dùng `--reload` khi đang có phân tích chạy: reload sẽ giết tiến trình nền.

### 3. Frontend
```bash
cd frontend
npm install
cp .env.example .env.local   # điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm run dev                  # http://localhost:3000
```

### Luồng sử dụng
1. Đăng ký hoặc đăng nhập.
2. Bấm **Phân tích ý tưởng mới** rồi trả lời 6 bước. Ở bước cuối, Intake Agent đọc câu trả lời và hỏi thêm nếu thiếu.
3. Bấm **Chạy hội đồng**. Backend chạy pipeline ở nền, trang hiện tiến độ từng agent. Mất vài phút, khoảng 30–40 lượt gọi LLM.
4. Báo cáo được lưu trong Supabase. Sau đó có thể:
   - cập nhật kết quả thí nghiệm rồi bấm **Chấm lại bằng hội đồng**;
   - hỏi hội đồng;
   - chia sẻ link chỉ-đọc cho mentor;
   - tạo phiên bản mới từ Strategy Lab;
   - in Memo hoặc Lean Canvas.

### Chạy demo trên free tier (tránh hết quota)
Ở bước cuối của form có ô **Chế độ chạy**:

| | Nhanh · demo (mặc định) | Đầy đủ |
|---|---|---|
| Lượt gọi LLM (gồm Intake) | ~15–16 | ~20–25 |
| Fact Checker | chấm theo luật, không gọi LLM | luật trước, LLM chỉ xem evidence lưng chừng (1 lượt) + vòng phản hồi: chạy lại tối đa `MAX_FLAGGED_AGENTS` agent, kèm nhận định cần thêm nguồn |
| Tranh luận | 1 vòng | `DEBATE_MIN_ROUNDS`–`DEBATE_ROUNDS` vòng, dừng sớm khi hội tụ (một bên thừa nhận, hoặc không còn trích dẫn mới) |
| Phiếu 3 thành viên | gộp 1 lượt gọi, model nhẹ | gộp 1 lượt gọi, model nhẹ |
| Managing Partner chấm | 1 lần | 1 lần đầy đủ + (`SCORE_RUNS`−1) lần chỉ chấm điểm → dải điểm |
| Judge chấm pivot | gộp 1 lượt | gộp 1 lượt |
| Groundedness | bỏ qua | có |

Các cơ chế khác, chạy ở cả hai chế độ:
- **Chia tải:** 6 research agent chạy song song được chia đều, 3 agent sang Gemini và 3 sang Groq.
- **Giới hạn tốc độ:** mỗi model có giới hạn riêng, lấy theo provider (`GEMINI_RPM`, `GROQ_RPM`, `*_CONCURRENCY`), nên các lượt gọi tự giãn ra thay vì dồn lại rồi dính 429.
- **Khi gặp 429:** hệ thống chờ đúng số giây provider yêu cầu. Nếu provider báo hết quota ngày, nó bỏ qua provider đó 15 phút và dùng provider còn lại.
- **Hai hạng model:** việc đơn giản (GTM, phiếu bầu) dùng model nhẹ `GEMINI_MODEL_LIGHT` / `GROQ_MODEL_LIGHT`. Quota free tier tính theo từng model nên chia hạng là cộng dồn quota; giới hạn tốc độ cũng áp theo từng model.
- **Dossier rút gọn:** hội đồng nhận evidence dạng mã ngắn (`market#2`) kèm độ tin cậy, brief bỏ trường rỗng, tranh luận chỉ gửi 2 lượt gần nhất → ít token hơn, ít dính giới hạn token/phút.
- **Team Analyst** không gọi LLM khi founder không cung cấp thông tin đội ngũ: chấm 4/10 và ghi thành giả định cần kiểm chứng.
- **Cache:** kết quả LLM được lưu vào `backend/.cache/llm`. Chạy lại cùng một ý tưởng sẽ không tốn lượt gọi nào và xong trong vài giây.

Mẹo khi demo: chạy trước ý tưởng mẫu ở nhà. Lúc thuyết trình, nhập lại đúng câu trả lời đó để kết quả ra ngay từ cache. Muốn chạy mới hoàn toàn thì xóa thư mục `backend/.cache/llm`. Các lần chấm lại của Managing Partner dùng cache riêng theo từng phân tích, nên dải điểm vẫn là các lần chấm độc lập; bộ eval tự tắt cache khi đo stability.

### Bộ đánh giá hệ thống
```bash
cd backend
python -m eval.run_all --demo                  # bản demo gọn: 2 ý tưởng, chế độ nhanh, ~150–180 lượt gọi, ~15–25 phút
python -m eval.run_all --runs 5 --sleep 2      # bản đầy đủ (~1.100 lượt gọi, vượt free tier 1 ngày); ghi đè frontend/src/lib/eval-results.json
python -m eval.run_all --only sycophancy       # chạy riêng một phần
```
- Trang `/evaluation` sẽ trống cho tới khi chạy lệnh này.
- Muốn có calibration và AUC: tự xây `eval/datasets/backtest.jsonl` (xem `eval/datasets/README.md`).
- Các metric nằm trong `eval/metrics.py`: citation validity, groundedness, stability, paraphrase, sycophancy, calibration (ECE, AUC), debate convergence, chi phí.

### shadcn style Lyra
Component trong `frontend/src/components/ui` được viết tay theo phong cách Lyra (góc vuông, viền sắc, font mono JetBrains Mono) vì lúc dựng project không truy cập được registry của shadcn.
Muốn thay bằng bản chính thức: trên máy của bạn, tạo preset Lyra bằng công cụ create của shadcn (ui.shadcn.com), rồi chạy `npx shadcn@latest add <component> --overwrite` cho từng component. Token màu ở `src/app/globals.css` đã theo chuẩn biến CSS của shadcn.

## Việc tiếp theo (TODO)
- [ ] RAG trên báo cáo benchmark SaaS (`benchmark_chunks`) cho Pricing Analyst và Financial Modeler
- [ ] Dải điểm theo từng trụ cột (hiện chỉ có dải điểm tổng)
- [ ] Xây bộ backtest và chạy `eval.run_all` với LLM thật
