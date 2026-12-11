import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const phases = [
  ["0", "Intake", "Intake Agent, Supervisor", "Chuẩn hóa Idea Brief, hỏi thêm ≤ 3 câu, chọn bộ phân tích theo giai đoạn."],
  ["1", "Research (song song)", "Market, Competitor, Voice of Customer, Tech & Moat, Pricing", "Thu thập bằng chứng có nguồn, ghi vào blackboard."],
  ["2", "Verify", "Fact Checker", "Đối chiếu ≥ 2 nguồn, gán độ tin cậy, trả việc về agent nghiên cứu khi thiếu (tối đa 2 vòng)."],
  ["3", "Model", "Financial Modeler (Python), GTM Strategist", "Unit economics, dự phóng 3 kịch bản, kênh tăng trưởng."],
  ["4", "Committee", "Champion ⇄ Skeptic, Domain Expert, Managing Partner", "Tranh luận 3 vòng có trích dẫn, biểu quyết, chấm điểm."],
  ["5", "Strategy Lab", "Diagnostician, Pivot Generators, Judge độc lập, Validation Planner", "Đề xuất pivot, chấm lại, lập kế hoạch kiểm chứng."],
];

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6 md:p-10">
      <div>
        <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Phương pháp</div>
        <h1 className="text-3xl font-bold">Hội đồng hoạt động thế nào</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Pipeline · Supervisor + fan-out + debate + blackboard</CardTitle>
        </CardHeader>
        <div>
          {phases.map(([n, name, agents, desc]) => (
            <div key={n} className="grid grid-cols-[48px_180px_1fr] gap-4 border-b px-5 py-4 last:border-b-0">
              <div className="font-mono text-2xl font-bold text-muted-foreground">{n}</div>
              <div>
                <div className="font-mono text-xs font-bold uppercase tracking-wider">{name}</div>
                <div className="text-xs text-muted-foreground">{agents}</div>
              </div>
              <div className="text-sm">{desc}</div>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <CardContent className="grid gap-4 text-sm md:grid-cols-3">
          <div>
            <div className="mb-1 font-mono text-xs font-bold uppercase">Chống nịnh</div>
            Skeptic độc lập; Managing Partner được phép kết luận PASS.
          </div>
          <div>
            <div className="mb-1 font-mono text-xs font-bold uppercase">Chống tự chấm</div>
            Judge dùng model và prompt khác, không thấy lập luận của Generator.
          </div>
          <div>
            <div className="mb-1 font-mono text-xs font-bold uppercase">Số liệu thật</div>
            Mọi phép tính chạy bằng code; LLM chỉ diễn giải.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
