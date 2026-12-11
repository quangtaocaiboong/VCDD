"use client";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { Analysis } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ByMode, VerdictBadge } from "@/components/shared";

export function Committee({ a }: { a: Analysis }) {
  const rounds = Array.from(new Set(a.debate.map((d) => d.round)));
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Biểu quyết của hội đồng</CardTitle>
          <CardDescription>
            <ByMode simple="4 'thành viên' AI với góc nhìn khác nhau cùng bỏ phiếu." expert="Champion and Skeptic run on different prompts; Judge does not see generator reasoning." />
          </CardDescription>
        </CardHeader>
        <div className="grid md:grid-cols-4">
          {a.votes.map((v) => (
            <div key={v.member} className="space-y-2 border-b p-4 md:border-b-0 md:border-r md:last:border-r-0">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider">{v.member}</div>
              <VerdictBadge verdict={v.vote} />
              <p className="text-xs text-muted-foreground">{v.reason}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tranh luận Bull ⇄ Bear</CardTitle>
          <CardDescription>
            <ByMode simple="Một bên tìm lý do nên làm, một bên tìm lý do không nên. Mỗi lập luận phải dẫn nguồn." expert="3-round adversarial debate; each argument must cite blackboard evidence." />
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid grid-cols-2 border-b bg-muted/50 font-mono text-[11px] uppercase tracking-wider">
            <div className="flex items-center gap-2 border-r px-5 py-2 text-good">
              <TrendingUp className="size-3.5" /> Bull · lý do nên làm
            </div>
            <div className="flex items-center gap-2 px-5 py-2 text-bad">
              <TrendingDown className="size-3.5" /> Bear · lý do lo ngại
            </div>
          </div>
          {rounds.map((r) => (
            <div key={r} className="relative grid grid-cols-2 border-b last:border-b-0">
              <span className="absolute left-1/2 top-3 -translate-x-1/2 border bg-background px-1.5 font-mono text-[10px]">V{r}</span>
              {(["bull", "bear"] as const).map((side) => {
                const d = a.debate.find((x) => x.round === r && x.side === side);
                if (!d) return <div key={side} />;
                return (
                  <div key={side} className={`space-y-2 p-5 pt-8 text-sm leading-relaxed ${side === "bull" ? "border-r" : ""}`}>
                    <p>{d.text}</p>
                    <div className="flex flex-wrap gap-1">
                      {d.citations.map((c) => (
                        <span key={c} className="border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                          ↳ {c}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
