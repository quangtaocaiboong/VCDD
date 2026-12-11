"use client";
import type { Analysis, Health } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { ByMode, HealthDot, Term, healthColor } from "@/components/shared";

export function QualityStrip({ a }: { a: Analysis }) {
  const q = a.quality;
  const mean = q.runs.reduce((s, x) => s + x, 0) / q.runs.length;
  const std = Math.sqrt(q.runs.reduce((s, x) => s + (x - mean) ** 2, 0) / q.runs.length);
  const h = (v: number, g: number, w: number): Health => (v >= g ? "good" : v >= w ? "warn" : "bad");
  const items: { label: string; term: string; value: string; health: Health; simple: string }[] = [
    { label: "Citation validity", term: "Tỉ lệ bằng chứng có đường link còn truy cập được. Bằng chứng không có link bị tính là chưa kiểm chứng.", value: `${Math.round(q.citationValidity * 100)}%`, health: h(q.citationValidity, 0.9, 0.75), simple: "Có link nguồn kiểm tra được" },
    { label: "Groundedness", term: "Tỉ lệ nhận định trong báo cáo được bằng chứng trên blackboard hỗ trợ (LLM-judge kiểm).", value: q.groundedness === null ? "—" : `${Math.round(q.groundedness * 100)}%`, health: q.groundedness === null ? "warn" : h(q.groundedness, 0.9, 0.75), simple: "Nhận định có căn cứ" },
    { label: "Multi-source", term: "Tỉ lệ nhận định có từ 2 nguồn độc lập trở lên.", value: `${Math.round(q.multiSourceCoverage * 100)}%`, health: h(q.multiSourceCoverage, 0.7, 0.5), simple: "Được kiểm chéo ≥2 nguồn" },
    { label: "Stability σ", term: "Độ lệch chuẩn điểm tổng qua nhiều lần chạy độc lập.", value: std.toFixed(1), health: std <= 3 ? "good" : std <= 6 ? "warn" : "bad", simple: "Chạy lại ra kết quả gần giống" },
    { label: "Tokens", term: "Tổng token của mọi agent trong lượt phân tích.", value: `${(q.tokens / 1000).toFixed(1)}K`, health: "good", simple: "Lượng xử lý" },
    { label: "Chi phí", term: "Chi phí API — free tier Gemini/Groq.", value: `$${q.costUSD.toFixed(2)}`, health: "good", simple: "Tiền API" },
    { label: "Thời gian", term: "Thời gian chạy toàn pipeline.", value: `${q.latencySec}s`, health: q.latencySec <= 180 ? "good" : "warn", simple: "Chờ bao lâu" },
  ];
  return (
    <Card className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
      {items.map((it) => (
        <div key={it.label} className="space-y-1 border-b border-r p-4" style={{ boxShadow: `inset 0 3px 0 ${healthColor[it.health]}` }}>
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            <Term explain={it.term}>{it.label}</Term>
          </div>
          <div className="flex items-center gap-2 font-mono text-xl font-bold">
            <HealthDot health={it.health} className="size-1.5" /> {it.value}
          </div>
          <div className="text-[11px] text-muted-foreground">
            <ByMode simple={it.simple} expert="" />
          </div>
        </div>
      ))}
    </Card>
  );
}
