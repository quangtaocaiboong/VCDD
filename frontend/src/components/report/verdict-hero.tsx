"use client";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import type { Analysis } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { ByMode, ConfidencePill, ScoreGauge, verdictMeta, Term } from "@/components/shared";

const toneIcon = { good: CheckCircle2, warn: AlertTriangle, bad: XCircle };
const toneClass = { good: "text-good", warn: "text-warn", bad: "text-bad" };

export function VerdictHero({ a, live }: { a: Analysis; live: { overall: number; confidence: number; verified: number } }) {
  const vm = verdictMeta[a.verdict];
  const delta = live.overall - a.overall;
  return (
    <Card className="grid overflow-hidden lg:grid-cols-[260px_1fr_320px]">
      <div className="flex flex-col items-center justify-center gap-2 border-b p-6 lg:border-b-0 lg:border-r" style={{ background: `color-mix(in oklch, ${vm.color} 8%, transparent)` }}>
        <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Kết luận hội đồng</div>
        <div className="font-mono text-3xl font-black tracking-widest" style={{ color: vm.color }}>
          <ByMode simple={vm.simple.toUpperCase()} expert={vm.label} />
        </div>
        <ScoreGauge value={live.overall} color={vm.color} />
        <div className="font-mono text-[10px] text-muted-foreground">
          dải {a.scoreRange[0]}–{a.scoreRange[1]} qua {a.quality.runs.length} lần chạy
        </div>
        {live.verified > 0 && delta !== 0 && (
          <div className={`font-mono text-[11px] font-bold ${delta > 0 ? "text-good" : "text-bad"}`}>
            {delta > 0 ? "▲" : "▼"} {Math.abs(delta)} điểm sau {live.verified} thí nghiệm
          </div>
        )}
        <ConfidencePill value={live.confidence} />
      </div>

      <div className="space-y-3 border-b p-6 lg:border-b-0 lg:border-r">
        <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          <ByMode simple="Tóm tắt cho người mới" expert="Executive summary" />
        </div>
        <p className="text-[15px] leading-relaxed">
          <ByMode simple={a.summarySimple} expert={a.summaryExpert} />
        </p>
        <ByMode
          simple={
            <p className="font-mono text-[11px] text-muted-foreground">
              Điểm 0–100 tổng hợp 6 trụ cột. Trên 70 = nên làm, 50–70 = cần kiểm chứng thêm, dưới 50 = chưa nên làm.
            </p>
          }
          expert={
            <p className="font-mono text-[11px] text-muted-foreground">
              Weighted score: Problem 25 · Market 20 · Business 20 · Competition 15 · Moat 10 · Team 10. <Term explain="Mức đồng thuận giữa các agent và chất lượng nguồn dữ liệu do Fact Checker đánh giá.">Confidence</Term>{" "}
              = agreement × evidence quality.
            </p>
          }
        />
      </div>

      <div className="p-6">
        <div className="mb-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">3 điều quan trọng nhất</div>
        <ul className="space-y-3">
          {a.keyTakeaways.map((k, i) => {
            const Icon = toneIcon[k.tone];
            return (
              <li key={i} className="flex gap-2.5 text-sm leading-snug">
                <Icon className={`mt-0.5 size-4 shrink-0 ${toneClass[k.tone]}`} />
                {k.text}
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}
