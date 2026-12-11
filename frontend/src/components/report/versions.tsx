"use client";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import type { Analysis } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ByMode, VerdictBadge } from "@/components/shared";
import { WEIGHTS } from "@/lib/scoring";

/** So sánh phiên bản: waterfall đóng góp của từng trụ cột vào thay đổi điểm tổng */
export function Versions({ a }: { a: Analysis }) {
  if (a.versions.length < 2) {
    return (
      <Card>
        <CardContent className="space-y-2 py-10 text-center">
          <p className="font-medium">Dự án này mới có một phiên bản.</p>
          <p className="text-sm text-muted-foreground">Vào tab Strategy Lab, chọn một hướng pivot và bấm “Tạo phiên bản v2” để so sánh điểm số giữa các phiên bản.</p>
        </CardContent>
      </Card>
    );
  }
  const idx = a.versions.findIndex((v) => v.analysisId === a.id);
  const [v1, v2] = idx > 0 ? [a.versions[idx - 1], a.versions[idx]] : [a.versions[0], a.versions[1]];
  const names = Object.fromEntries(a.pillars.map((p) => [p.key, p.name]));
  const short: Record<string, string> = { problem: "Vấn đề", market: "Thị trường", business: "Mô hình KD", competition: "Cạnh tranh", moat: "Moat", team: "Đội ngũ" };
  const contribs = Object.keys(WEIGHTS).map((k) => ({ key: k, name: short[k], delta: ((v2.pillars[k] ?? 0) - (v1.pillars[k] ?? 0)) * WEIGHTS[k] * 10 }));
  const explained = contribs.reduce((s, c) => s + c.delta, 0);
  const other = v2.overall - v1.overall - explained;
  let run = v1.overall;
  const data = [
    { name: "v1", base: 0, value: v1.overall, kind: "total" as const },
    ...[...contribs, { key: "judge", name: "Judge", delta: other }]
      .filter((c) => Math.abs(c.delta) >= 0.05)
      .map((c) => {
        const start = run;
        run += c.delta;
        return { name: c.name, base: Math.min(start, run), value: Math.abs(c.delta), delta: c.delta, kind: c.delta >= 0 ? ("up" as const) : ("down" as const) };
      }),
    { name: "v2", base: 0, value: v2.overall, kind: "total" as const },
  ];
  const color = { total: "var(--foreground)", up: "var(--good)", down: "var(--bad)" };
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {[v1, v2].map((v, i) => (
          <Card key={v.id} style={{ boxShadow: i === 1 ? "inset 0 3px 0 var(--brand)" : undefined }}>
            <CardContent className="flex items-center justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{v.createdAt}</div>
                <div className="font-medium">{v.label}</div>
              </div>
              <div className="flex items-center gap-3">
                <VerdictBadge verdict={v.overall >= 70 ? "INVEST" : v.overall >= 50 ? "WATCH" : "PASS"} />
                <span className="font-mono text-3xl font-bold">{v.overall}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle>Vì sao điểm thay đổi</CardTitle>
            <CardDescription>
              <ByMode
                simple={`Điểm tăng ${v2.overall - v1.overall}. Cột xanh = trụ cột kéo điểm lên, cột đỏ = kéo xuống.`}
                expert="Waterfall of weighted pillar deltas (Δscore × weight × 10) plus Managing-Partner adjustment residual."
              />
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[320px] p-2 pr-4">
            <ResponsiveContainer>
              <BarChart data={data} margin={{ top: 20, left: 0, right: 0 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tickLine={false} interval={0} fontSize={10} />
                <YAxis domain={[Math.floor(Math.min(v1.overall, v2.overall) / 10) * 10 - 10, Math.ceil((Math.max(v1.overall, v2.overall) + 5) / 10) * 10]} allowDataOverflow tickLine={false} axisLine={false} width={30} />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={{ borderRadius: 0, fontFamily: "var(--font-mono)", fontSize: 11 }}
                  formatter={(_v, n, p) => (n === "base" ? [null, null] : [p.payload.kind === "total" ? p.payload.value : `${p.payload.delta > 0 ? "+" : ""}${p.payload.delta.toFixed(1)}`, "điểm"])}
                />
                <Bar dataKey="base" stackId="w" fill="transparent" />
                <Bar dataKey="value" stackId="w">
                  {data.map((d, i) => (
                    <Cell key={i} fill={color[d.kind]} />
                  ))}
                  <LabelList
                    dataKey="value"
                    position="top"
                    fontSize={10}
                    formatter={(v: number) => v}
                    content={(props) => {
                      const { x, y, width, index } = props as { x: number; y: number; width: number; index: number };
                      const d = data[index];
                      const t = d.kind === "total" ? String(d.value) : `${(d.delta ?? 0) > 0 ? "+" : ""}${(d.delta ?? 0).toFixed(1)}`;
                      return (
                        <text x={x + width / 2} y={y - 5} textAnchor="middle" fontSize={10} fill="var(--foreground)" style={{ fontFamily: "var(--font-mono)" }}>
                          {t}
                        </text>
                      );
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mô tả hai phiên bản</CardTitle>
            <CardDescription>
              {v1.id} → {v2.id}
            </CardDescription>
          </CardHeader>
          <div>
            {[v1, v2].map((v, i) => (
              <div key={v.id} className="flex gap-2 border-b px-5 py-2.5 text-sm last:border-b-0">
                <span className={`font-mono ${i ? "text-good" : "text-muted-foreground"}`}>{v.id}</span>
                {v.changes[0]}
              </div>
            ))}
          </div>
          <div className="border-t">
            {Object.keys(WEIGHTS).map((k) => {
              const d = (v2.pillars[k] ?? 0) - (v1.pillars[k] ?? 0);
              return (
                <div key={k} className="grid grid-cols-[1fr_48px_48px_56px] items-center border-b px-5 py-1.5 font-mono text-xs last:border-b-0">
                  <span>{names[k]}</span>
                  <span className="text-right text-muted-foreground">{v1.pillars[k] ?? "—"}</span>
                  <span className="text-right">{v2.pillars[k] ?? "—"}</span>
                  <span className="text-right">
                    <Badge variant={d > 0 ? "good" : d < 0 ? "bad" : "outline"}>{d > 0 ? `+${d.toFixed(1)}` : d.toFixed(1)}</Badge>
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
