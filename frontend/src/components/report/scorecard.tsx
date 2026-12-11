"use client";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer } from "recharts";
import { MessageCircleQuestion } from "lucide-react";
import type { Analysis, Pillar } from "@/lib/types";
import { useAsk } from "./ask-panel";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ByMode, ConfidencePill, HealthDot, healthColor, healthLabel, scoreHealth } from "@/components/shared";

const benchmark: Record<string, number> = { problem: 7, market: 6.5, competition: 6, business: 6.5, moat: 5.5, team: 7 };

export function Scorecard({ pillars }: { a: Analysis; pillars: Pillar[] }) {
  const ask = useAsk();
  const data = pillars.map((p) => ({ name: p.name, score: p.score, bench: benchmark[p.key] ?? 6 }));
  return (
    <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Hồ sơ 6 trụ cột</CardTitle>
          <CardDescription>
            <ByMode simple="Vùng màu xanh càng phủ rộng càng tốt. Đường nét đứt là mức của startup SaaS gọi vốn seed thành công." expert="Scores 0–10 vs. median of seed-funded SMB SaaS (dashed)." />
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] p-2">
          <ResponsiveContainer>
            <RadarChart data={data} outerRadius="72%">
              <PolarGrid gridType="polygon" stroke="var(--border)" />
              <PolarAngleAxis dataKey="name" tick={{ fill: "var(--foreground)", fontSize: 11 }} />
              <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
              <Radar dataKey="bench" stroke="var(--muted-foreground)" strokeDasharray="4 3" fill="none" />
              <Radar dataKey="score" stroke="var(--brand)" strokeWidth={2} fill="var(--brand)" fillOpacity={0.18} />
            </RadarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Chi tiết từng trụ cột</CardTitle>
          <CardDescription>Mỗi điểm số đều kèm lập luận và nguồn — bấm chế độ "Chuyên gia" để xem phân tích kỹ thuật.</CardDescription>
        </CardHeader>
        <div>
          {pillars.map((p) => {
            const h = scoreHealth(p.score);
            return (
              <div key={p.key} className="grid grid-cols-[130px_1fr] gap-4 border-b px-5 py-3.5 last:border-b-0 md:grid-cols-[150px_120px_1fr]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider">
                    <HealthDot health={h} /> {p.name}
                  </div>
                  <div className="font-mono text-[10px] uppercase" style={{ color: healthColor[h] }}>
                    {healthLabel[h]}
                  </div>
                </div>
                <div className="hidden flex-col justify-center gap-1 md:flex">
                  <div className="flex items-center gap-2">
                    <span className="w-8 font-mono text-lg font-bold">{p.score.toFixed(1)}</span>
                    <div className="relative flex h-2 flex-1 gap-px">
                      {Array.from({ length: 10 }).map((_, i) => (
                        <div key={i} className="flex-1" style={{ background: i < Math.round(p.score) ? healthColor[h] : "var(--secondary)" }} />
                      ))}
                    </div>
                  </div>
                  {p.range[1] > p.range[0] && <><div className="relative ml-10 h-1.5" title={`Dải qua nhiều lần chạy: ${p.range[0]}–${p.range[1]}`}>
                    <div className="absolute top-0.5 h-px bg-foreground/60" style={{ left: `${p.range[0] * 10}%`, width: `${(p.range[1] - p.range[0]) * 10}%` }} />
                    <div className="absolute top-0 h-1.5 w-px bg-foreground/60" style={{ left: `${p.range[0] * 10}%` }} />
                    <div className="absolute top-0 h-1.5 w-px bg-foreground/60" style={{ left: `${p.range[1] * 10}%` }} />
                  </div>
                  <span className="ml-10 font-mono text-[9px] text-muted-foreground">
                    {p.range[0]}–{p.range[1]}
                  </span></>}
                </div>
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span>
                      <ByMode simple={p.simple} expert={p.expert} />
                    </span>
                    {ask.enabled && <button
                      onClick={() => ask.open(`Vì sao trụ cột "${p.name}" được ${p.score.toFixed(1)} điểm?`, p.key)}
                      className="flex shrink-0 items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <MessageCircleQuestion className="size-3" /> Hỏi
                    </button>}
                  </div>
                  {p.evidence.length > 0 && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {p.evidence.map((e, i) => (
                        <span key={i} className="font-mono text-[10px] text-muted-foreground">
                          [{i + 1}] {e.source} · <ConfidencePill value={e.confidence} />
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
