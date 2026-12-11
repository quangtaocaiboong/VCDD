# Dataset đánh giá

- `ideas.jsonl`: ý tưởng dùng cho stability, paraphrase, sycophancy, ablation. Trường `label` để trống.
- `backtest.jsonl` (bạn tự xây): mô tả ban đầu của startup SaaS đã biết kết cục.
  - Mỗi dòng: `{"id", "brief", "label": 1 nếu thành công (gọi vốn Series A / còn hoạt động ≥5 năm), 0 nếu thất bại}`.
  - **Ẩn danh hóa** tên công ty, người sáng lập, năm, chi tiết nhận dạng → giảm rò rỉ do LLM đã biết kết cục.
  - Ưu tiên công ty thành lập sau thời điểm cắt dữ liệu của model.
- Ghi rõ nguồn và tiêu chí gán nhãn trong báo cáo.
