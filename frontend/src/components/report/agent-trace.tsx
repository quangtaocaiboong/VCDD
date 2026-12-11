"use client";
import type { Analysis } from "@/lib/types";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const phaseColor: Record<string, string> = {
  "0": "var(--chart-5)",
  "1": "var(--chart-1)",
  "2": "var(--chart-4)",
  "3": "var(--chart-2)",
  "4": "var(--chart-3)",
  "5": "var(--foreground)",
};

/** Gantt các agent — chứng minh hệ thống thực sự là multi-agent (song song, vòng lặp, debate) */
export function AgentTrace({ a }: { a: Analysis }) {
  if (!a.trace.length) return null;
  const end = Math.max(...a.trace.map((t) => t.startedAt + t.duration));
  const tokens = a.trace.reduce((s, t) => s + t.tokens, 0);
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-end justify-between gap-4">
        <div>
          <CardTitle>Agent trace</CardTitle>
          <CardDescription>Ai làm gì, lúc nào. Thanh vàng có viền = Fact Checker trả việc lại để tìm thêm nguồn.</CardDescription>
        </div>
        <div className="flex gap-6 font-mono text-xs">
          <div>
            <div className="text-[10px] uppercase text-muted-foreground">Thời gian</div>
            <b>{end}s</b>
          </div>
          <div>
            <div className="text-[10px] uppercase text-muted-foreground">Lượt gọi</div>
            <b>{a.trace.length}</b>
          </div>
          <div>
            <div className="text-[10px] uppercase text-muted-foreground">Tokens</div>
            <b>{(tokens / 1000).toFixed(1)}K</b>
          </div>
        </div>
      </CardHeader>
      <div className="overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[190px_1fr_280px] border-b bg-muted/50 px-5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            <div>Agent</div>
            <div className="flex justify-between pr-4">
              {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                <span key={f}>{Math.round(end * f)}s</span>
              ))}
            </div>
            <div>Kết quả</div>
          </div>
          {a.trace.map((t, i) => {
            const c = phaseColor[t.phase[0]];
            return (
              <div key={i} className="grid grid-cols-[190px_1fr_280px] items-center border-b px-5 py-2 last:border-b-0">
                <div className="space-y-0.5">
                  <div className="font-mono text-xs font-semibold">{t.agent}</div>
                  <div className="font-mono text-[10px] text-muted-foreground">{t.phase}</div>
                </div>
                <div className="relative h-5 pr-4">
                  <div
                    className="absolute top-0.5 h-4"
                    style={{
                      left: `${(t.startedAt / end) * 100}%`,
                      width: `${Math.max((t.duration / end) * 100, 1)}%`,
                      background: c,
                      outline: t.status === "retry" ? "2px solid var(--warn)" : undefined,
                      outlineOffset: 1,
                    }}
                  />
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {t.status === "retry" && <Badge variant="warn">loop</Badge>}
                  <span className="text-muted-foreground">{t.summary}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
