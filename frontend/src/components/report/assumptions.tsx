"use client";
import { CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, XAxis, YAxis, ZAxis, Label as RLabel, Cell } from "recharts";
import { FlaskConical } from "lucide-react";
import type { Assumption, ExperimentStatus, Pillar } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ByMode } from "@/components/shared";

const statusMeta: Record<ExperimentStatus, { label: string; cls: string }> = {
  todo: { label: "Chưa làm", cls: "" },
  running: { label: "Đang chạy", cls: "bg-brand-soft text-brand" },
  passed: { label: "Đạt", cls: "bg-good-soft text-good" },
  failed: { label: "Không đạt", cls: "bg-bad-soft text-bad" },
};

export function Assumptions({
  assumptions,
  pillars,
  onChange,
}: {
  assumptions: Assumption[];
  pillars: Pillar[];
  onChange: (id: string, patch: Partial<Assumption>) => void;
}) {
  const names = Object.fromEntries(pillars.map((p) => [p.key, p.name]));
  const a = { assumptions };
  const sorted = a.assumptions.slice().sort((x, y) => y.risk * y.uncertainty - x.risk * x.uncertainty);
  const data = a.assumptions.map((x) => ({ ...x, ux: x.uncertainty, ry: x.risk, crit: x.risk >= 4 && x.uncertainty >= 4 && x.status !== "passed" }));
  return (
    <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>Bản đồ giả định</CardTitle>
          <CardDescription>
            <ByMode simple="Góc trên-phải: nếu sai thì chết, mà hiện chưa ai biết đúng sai → kiểm chứng TRƯỚC TIÊN." expert="Riskiest-assumption-first prioritisation (impact × uncertainty)." />
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[320px] p-2">
          <ResponsiveContainer>
            <ScatterChart margin={{ top: 16, right: 16, bottom: 28, left: 0 }}>
              <CartesianGrid stroke="var(--border)" />
              <ReferenceLine x={3.5} stroke="var(--muted-foreground)" strokeDasharray="3 3" />
              <ReferenceLine y={3.5} stroke="var(--muted-foreground)" strokeDasharray="3 3" />
              <XAxis type="number" dataKey="ux" domain={[0.5, 5.5]} ticks={[1, 2, 3, 4, 5]} tickLine={false}>
                <RLabel value="Mức chưa chắc chắn →" position="insideBottom" offset={-16} fontSize={11} />
              </XAxis>
              <YAxis type="number" dataKey="ry" domain={[0.5, 5.5]} ticks={[1, 2, 3, 4, 5]} tickLine={false} width={30} />
              <ZAxis range={[200, 200]} />
              <Scatter data={data} shape="square">
                {data.map((d) => (
                  <Cell key={d.id} fill={d.status === "passed" ? "var(--good)" : d.status === "failed" ? "var(--foreground)" : d.crit ? "var(--bad)" : "var(--muted-foreground)"} />
                ))}
                <LabelList dataKey="id" position="center" fill="white" fontSize={9} className="font-mono" />
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="size-4" /> Kế hoạch kiểm chứng
          </CardTitle>
          <CardDescription>Cập nhật kết quả → điểm và độ tin cậy được tính lại ngay. Đây là vòng lặp khép kín giữa báo cáo và thực tế.</CardDescription>
        </CardHeader>
        <div>
          {sorted.map((x, i) => {
            const crit = x.risk >= 4 && x.uncertainty >= 4;
            return (
              <div key={x.id} className="grid grid-cols-[36px_1fr] gap-3 border-b px-5 py-3.5 last:border-b-0">
                <div className="font-mono text-xs font-bold text-muted-foreground">#{i + 1}</div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={crit ? "bad" : "outline"}>{x.id}</Badge>
                    <span className="text-sm font-medium">{x.statement}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex border font-mono text-[10px] uppercase tracking-wider">
                      {(Object.keys(statusMeta) as ExperimentStatus[]).map((st) => (
                        <button
                          key={st}
                          onClick={() => onChange(x.id, { status: st })}
                          className={cn("border-r px-2 py-1 last:border-r-0", x.status === st ? statusMeta[st].cls || "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}
                        >
                          {statusMeta[st].label}
                        </button>
                      ))}
                    </div>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      → {names[x.pillar]}: <span className="text-good">+{x.onPass}</span> nếu đạt · <span className="text-bad">{x.onFail}</span> nếu không
                    </span>
                  </div>
                  {(x.status === "passed" || x.status === "failed") && (
                    <Input
                      value={x.result ?? ""}
                      onChange={(e) => onChange(x.id, { result: e.target.value })}
                      placeholder="Kết quả thực tế, ví dụ: 6% click ở mức $29"
                      className="h-8 text-xs"
                    />
                  )}
                  <div className="grid gap-2 text-xs md:grid-cols-2">
                    <div className="border-l-2 border-foreground/30 pl-2">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Thí nghiệm</div>
                      {x.test}
                    </div>
                    <div className="border-l-2 border-good pl-2">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Đạt nếu</div>
                      {x.success_criteria}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
