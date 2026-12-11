"use client";
import { Info } from "lucide-react";
import type { Health, Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { useViewMode } from "./view-mode";

export const verdictMeta: Record<Verdict, { label: string; simple: string; variant: "good" | "warn" | "bad"; color: string }> = {
  INVEST: { label: "INVEST", simple: "Nên làm", variant: "good", color: "var(--good)" },
  WATCH: { label: "WATCH", simple: "Theo dõi thêm", variant: "warn", color: "var(--warn)" },
  PASS: { label: "PASS", simple: "Chưa nên làm", variant: "bad", color: "var(--bad)" },
};

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const { mode } = useViewMode();
  const m = verdictMeta[verdict];
  return (
    <Badge variant={m.variant} className={className}>
      {mode === "expert" ? m.label : m.simple}
    </Badge>
  );
}

export const healthColor: Record<Health, string> = { good: "var(--good)", warn: "var(--warn)", bad: "var(--bad)" };
export const healthLabel: Record<Health, string> = { good: "Tốt", warn: "Cần chú ý", bad: "Đáng lo" };

export function HealthDot({ health, className }: { health: Health; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0", className)} style={{ background: healthColor[health] }} />;
}

export function scoreHealth(score10: number): Health {
  return score10 >= 7 ? "good" : score10 >= 5 ? "warn" : "bad";
}

/** Đồng hồ điểm tổng — vuông vức theo style Lyra */
export function ScoreGauge({ value, size = 140, color }: { value: number; size?: number; color: string }) {
  const r = size / 2 - 10;
  const c = Math.PI * r; // nửa vòng
  const off = c * (1 - value / 100);
  return (
    <svg width={size} height={size / 2 + 14} viewBox={`0 0 ${size} ${size / 2 + 14}`}>
      <path d={`M 10 ${size / 2} A ${r} ${r} 0 0 1 ${size - 10} ${size / 2}`} fill="none" stroke="var(--secondary)" strokeWidth={12} />
      <path
        d={`M 10 ${size / 2} A ${r} ${r} 0 0 1 ${size - 10} ${size / 2}`}
        fill="none"
        stroke={color}
        strokeWidth={12}
        strokeDasharray={c}
        strokeDashoffset={off}
      />
      <text x={size / 2} y={size / 2 - 4} textAnchor="middle" className="fill-foreground font-mono" fontSize={size / 4.2} fontWeight={700}>
        {value}
      </text>
      <text x={size / 2} y={size / 2 + 12} textAnchor="middle" className="fill-muted-foreground font-mono" fontSize={9}>
        / 100
      </text>
    </svg>
  );
}

/** Thuật ngữ có tooltip giải nghĩa — cầu nối giữa 2 nhóm người đọc */
export function Term({ children, explain }: { children: React.ReactNode; explain: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex cursor-help items-center gap-1 border-b border-dotted border-muted-foreground">
          {children}
          <Info className="size-3 text-muted-foreground" />
        </span>
      </TooltipTrigger>
      <TooltipContent>{explain}</TooltipContent>
    </Tooltip>
  );
}

/** Hiện nội dung theo chế độ xem */
export function ByMode({ simple, expert }: { simple: React.ReactNode; expert: React.ReactNode }) {
  const { mode } = useViewMode();
  return <>{mode === "expert" ? expert : simple}</>;
}

export function SectionHeading({ index, title, subtitle }: { index: string; title: string; subtitle?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 border-b pb-2">
      <div>
        <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{index}</div>
        <h2 className="text-lg font-bold uppercase tracking-wider">{title}</h2>
      </div>
      {subtitle && <div className="max-w-xl text-right text-xs text-muted-foreground">{subtitle}</div>}
    </div>
  );
}

export function ConfidencePill({ value }: { value: number }) {
  const h: Health = value >= 0.7 ? "good" : value >= 0.5 ? "warn" : "bad";
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
      <HealthDot health={h} className="size-1.5" />
      tin cậy {Math.round(value * 100)}%
    </span>
  );
}
