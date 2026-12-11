"use client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import type { Analysis } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ByMode } from "@/components/shared";

const colors = ["var(--chart-5)", "var(--chart-1)", "var(--chart-2)", "var(--chart-4)"];

export function StrategyLab({ a, readOnly = false }: { a: Analysis; readOnly?: boolean }) {
  const pillars = Object.keys(a.pivots[0].scores);
  const chartData = pillars.map((p) => ({ pillar: p, ...Object.fromEntries(a.pivots.map((v) => [v.id, v.scores[p]])) }));
  const base = a.pivots[0];
  const best = a.pivots.slice(1).sort((x, y) => y.total - x.total)[0];
  if (!best) return <p className="text-sm text-muted-foreground">Chưa có đề xuất pivot.</p>;
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 border border-brand/40 bg-brand-soft p-4">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" />
        <div className="text-sm">
          <ByMode
            simple={
              <>
                Hướng tốt nhất: <b>{best.title}</b> — điểm tăng từ {base.total} lên <b>{best.total}</b>. Đổi lại: {best.tradeoff.toLowerCase()}.
              </>
            }
            expert={
              <>
                Best variant: <b>{best.type}</b> (+{best.total - base.total} pts). Re-scored by an independent Judge (different model, no access to generator rationale) to limit self-grading bias.
              </>
            }
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {a.pivots.map((p, i) => {
          const delta = p.total - base.total;
          return (
            <Card key={p.id} className={p.id === best.id ? "border-foreground" : ""} style={{ boxShadow: `inset 0 3px 0 ${colors[i]}` }}>
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant={i === 0 ? "outline" : "brand"}>{p.type}</Badge>
                  {p.id === best.id && <Badge variant="good">Đề xuất</Badge>}
                </div>
                <div className="font-medium leading-snug">{p.title}</div>
                <p className="text-xs text-muted-foreground">{p.description}</p>
                <div className="flex items-baseline gap-2 border-t pt-3">
                  <span className="font-mono text-3xl font-bold">{p.total}</span>
                  {i > 0 && <span className={`font-mono text-sm font-bold ${delta >= 0 ? "text-good" : "text-bad"}`}>{delta >= 0 ? `+${delta}` : delta}</span>}
                </div>
                {i > 0 && <p className="font-mono text-[10px] text-muted-foreground">⇄ {p.tradeoff}</p>}
                {i > 0 && !readOnly && (
                  <Button variant="outline" size="sm" className="w-full" asChild>
                    <Link href={`/new?from=${a.id}&pivot=${p.id}`}>
                      Tạo phiên bản mới <ArrowUpRight />
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>So sánh theo trụ cột</CardTitle>
          <CardDescription>Mỗi hướng pivot cải thiện chỗ này nhưng có thể làm yếu chỗ khác.</CardDescription>
        </CardHeader>
        <CardContent className="h-[300px] p-2 pr-4">
          <ResponsiveContainer>
            <BarChart data={chartData} barGap={1} margin={{ top: 10, left: 0, right: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="pillar" tickLine={false} />
              <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tickLine={false} axisLine={false} width={28} />
              <Tooltip contentStyle={{ borderRadius: 0, fontFamily: "var(--font-mono)", fontSize: 11 }} cursor={{ fill: "var(--muted)" }} />
              <Legend iconType="square" wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
              {a.pivots.map((p, i) => (
                <Bar key={p.id} dataKey={p.id} name={p.title} fill={colors[i]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
