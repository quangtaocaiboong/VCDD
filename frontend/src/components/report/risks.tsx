"use client";
import { useState } from "react";
import type { Analysis } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ByMode } from "@/components/shared";
import { cn } from "@/lib/utils";

function cellColor(l: number, i: number) {
  const s = l * i;
  if (s >= 15) return "var(--bad-soft)";
  if (s >= 8) return "var(--warn-soft)";
  return "var(--good-soft)";
}

export function RiskMatrix({ a }: { a: Analysis }) {
  const [active, setActive] = useState<string | null>(a.risks[0]?.id ?? null);
  const sel = a.risks.find((r) => r.id === active);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ma trận rủi ro</CardTitle>
        <CardDescription>
          <ByMode simple="Góc trên-phải (đỏ) = dễ xảy ra VÀ hậu quả lớn → xử lý trước. Bấm vào ô để xem cách giảm rủi ro." expert="Likelihood × Impact (1–5). Score ≥ 15 critical, 8–14 elevated." />
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <div className="flex gap-2">
          <div className="flex items-center">
            <span className="-rotate-90 whitespace-nowrap font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Hậu quả →</span>
          </div>
          <div>
            <div className="grid grid-cols-5 gap-px border bg-border">
              {[5, 4, 3, 2, 1].map((impact) =>
                [1, 2, 3, 4, 5].map((lik) => {
                  const here = a.risks.filter((r) => r.impact === impact && r.likelihood === lik);
                  return (
                    <div key={`${impact}-${lik}`} className="flex size-14 flex-wrap content-center items-center justify-center gap-1 md:size-16" style={{ background: cellColor(lik, impact) }}>
                      {here.map((r) => (
                        <button
                          key={r.id}
                          onClick={() => setActive(r.id)}
                          className={cn("border bg-background px-1 font-mono text-[10px] font-bold", active === r.id && "bg-primary text-primary-foreground")}
                        >
                          {r.id}
                        </button>
                      ))}
                    </div>
                  );
                }),
              )}
            </div>
            <div className="mt-1 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Khả năng xảy ra →</div>
          </div>
        </div>
        <div className="space-y-px border bg-border">
          {a.risks
            .slice()
            .sort((x, y) => y.likelihood * y.impact - x.likelihood * x.impact)
            .map((r) => {
              const s = r.likelihood * r.impact;
              return (
                <button key={r.id} onClick={() => setActive(r.id)} className={cn("grid w-full grid-cols-[40px_1fr_auto] items-start gap-3 bg-card p-3 text-left", active === r.id && "bg-accent")}>
                  <span className="font-mono text-xs font-bold">{r.id}</span>
                  <div className="space-y-1">
                    <div className="text-sm font-medium">{r.title}</div>
                    {active === r.id && <div className="text-xs text-muted-foreground">↳ Giảm thiểu: {r.mitigation}</div>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={s >= 15 ? "bad" : s >= 8 ? "warn" : "good"}>{s}</Badge>
                    <span className="font-mono text-[10px] text-muted-foreground">{r.category}</span>
                  </div>
                </button>
              );
            })}
          {!sel && null}
        </div>
      </CardContent>
    </Card>
  );
}
