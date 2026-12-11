"use client";
import { AlertTriangle, Check, Loader2, RotateCcw } from "lucide-react";
import type { EventRow } from "@/lib/data";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

const PHASES = [
  { key: "0", label: "Intake & Supervisor", expect: 2 },
  { key: "1", label: "Research · 6 agent song song", expect: 6 },
  { key: "2", label: "Fact Checker", expect: 1 },
  { key: "3", label: "GTM & Financial Modeler", expect: 2 },
  { key: "4", label: "Investment Committee", expect: 4 },
  { key: "5", label: "Strategy Lab & Kế hoạch kiểm chứng", expect: 2 },
];

/** Màn hình theo dõi pipeline đang chạy — đọc bảng agent_events */
export function LiveRun({ title, events, status, error, onRetry }: { title: string; events: EventRow[]; status: string; error: string | null; onRetry: () => void }) {
  // Committee = số vòng tranh luận + Managing Partner. Chế độ nhanh: 1 vòng; tranh luận hội tụ thì dừng sớm.
  const fast = events.some((e) => e.summary?.includes("chế độ nhanh"));
  const debateEvents = events.filter((e) => e.phase.startsWith("4") && e.agent.startsWith("Champion")).length;
  const stoppedEarly = events.some((e) => e.summary?.includes("dừng sớm"));
  const committee = fast ? 2 : stoppedEarly ? debateEvents + 1 : 4;
  const phases = PHASES.map((p) => (p.key === "4" ? { ...p, expect: committee } : p));
  const done = events.length;
  const pct = Math.min(98, (done / phases.reduce((s, p) => s + p.expect, 0)) * 100);
  const currentPhase = events.length ? events[events.length - 1].phase[0] : "0";
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6 md:p-10">
      <div>
        <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{status === "error" ? "Phân tích bị lỗi" : "Hội đồng đang làm việc"}</div>
        <h1 className="text-2xl font-bold">{title}</h1>
      </div>

      {status === "error" ? (
        <Card className="space-y-3 border-bad/40 bg-bad-soft p-5">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-bad">
            <AlertTriangle className="size-4" /> Lỗi
          </div>
          <p className="font-mono text-xs">{error ?? "Không rõ lỗi"}</p>
          <p className="text-xs text-muted-foreground">Thường do hết quota free tier hoặc thiếu API key. Kiểm tra log của backend rồi chạy lại.</p>
          <Button size="sm" onClick={onRetry}>
            <RotateCcw /> Chạy lại
          </Button>
        </Card>
      ) : (
        <>
          <Progress value={pct} />
          <p className="font-mono text-[11px] text-muted-foreground">
            {done} bước đã xong · trang tự cập nhật · có thể rời trang, phân tích vẫn chạy ở backend.
          </p>
        </>
      )}

      <Card>
        {phases.map((ph) => {
          const evs = events.filter((e) => e.phase.startsWith(ph.key));
          const active = status !== "error" && ph.key === currentPhase && evs.length < ph.expect;
          const finished = evs.length >= ph.expect || Number(ph.key) < Number(currentPhase);
          return (
            <div key={ph.key} className="border-b last:border-b-0">
              <div className="flex items-center gap-3 px-5 py-3">
                {finished ? <Check className="size-4 text-good" /> : active ? <Loader2 className="size-4 animate-spin" /> : <span className="size-4" />}
                <span className={`font-mono text-xs font-semibold uppercase tracking-wider ${!finished && !active ? "text-muted-foreground" : ""}`}>{ph.label}</span>
              </div>
              {evs.length > 0 && (
                <div className="space-y-1 pb-3 pl-12 pr-5">
                  {evs.map((e) => (
                    <div key={e.id} className="flex items-center gap-2 text-xs">
                      <span className="w-40 shrink-0 font-mono">{e.agent}</span>
                      {e.status === "retry" && <Badge variant="warn">loop</Badge>}
                      <span className="text-muted-foreground">{e.summary}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </Card>
    </div>
  );
}
