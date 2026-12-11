"use client";
import { use, useEffect, useState } from "react";
import { Eye, Loader2 } from "lucide-react";
import { ViewModeProvider, ViewModeToggle } from "@/components/view-mode";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ReportView } from "@/components/report/report-view";
import { createClient } from "@/lib/supabase/client";
import { toComment, type CommentRow } from "@/lib/data";
import type { Analysis } from "@/lib/types";

/** Trang công khai cho người nhận link (mentor, giảng viên) — không cần đăng nhập. Đọc qua RPC security definer theo token. */
export default function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [a, setA] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    Promise.all([supabase.rpc("shared_analysis", { p_token: token }), supabase.rpc("shared_comments", { p_token: token })]).then(([an, cm]) => {
      const row = (an.data as { id: string; verdict: Analysis["verdict"]; overall: number; confidence: number; report: Partial<Analysis> & { brief: Analysis["brief"] }; title?: string }[] | null)?.[0];
      if (an.error || !row) return setError("Link không tồn tại hoặc đã bị thu hồi.");
      const r = row.report;
      setA({
        ...(r as Analysis),
        id: row.id,
        projectId: "",
        versionId: "",
        title: row.title ?? "Báo cáo",
        createdAt: new Date().toISOString(),
        verdict: row.verdict,
        overall: row.overall,
        confidence: row.confidence,
        trace: [],
        versions: [],
        comments: ((cm.data ?? []) as CommentRow[]).map(toComment),
        ueAssumed: (r.ueAssumed as string[]) ?? [],
        comps: r.comps ?? [],
        killCriteria: r.killCriteria ?? [],
      });
    });
  }, [token]);

  return (
    <ViewModeProvider>
      <TooltipProvider delayDuration={150}>
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/90 px-6 backdrop-blur">
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-bold tracking-widest">▲ VCDD</span>
            <span className="flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <Eye className="size-3" /> Chỉ xem
            </span>
          </div>
          <ViewModeToggle />
        </header>
        {error ? (
          <div className="p-10 font-mono text-sm">{error}</div>
        ) : a ? (
          <ReportView a={a} readOnly shareToken={token} />
        ) : (
          <div className="flex items-center gap-2 p-10 font-mono text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Đang tải…
          </div>
        )}
      </TooltipProvider>
    </ViewModeProvider>
  );
}
