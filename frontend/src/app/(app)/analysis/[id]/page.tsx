"use client";
import { use, useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ReportView } from "@/components/report/report-view";
import { LiveRun } from "@/components/report/live-run";
import { createClient } from "@/lib/supabase/client";
import { loadAnalysis, loadAnalysisRow, loadEvents, type EventRow } from "@/lib/data";
import { agentFetch } from "@/lib/api";
import type { Analysis } from "@/lib/types";

export default function AnalysisPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [run, setRun] = useState<{ title: string; status: string; error: string | null; events: EventRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    try {
      const row = await loadAnalysisRow(supabase, id);
      if (row.status === "done") {
        setAnalysis(await loadAnalysis(supabase, id));
        setRun(null);
        return true;
      }
      setRun({ title: row.idea_versions.projects.title, status: row.status, error: row.error, events: await loadEvents(supabase, id) });
      return row.status === "error";
    } catch (e) {
      setError((e as { message?: string }).message ?? "Không tải được phân tích");
      return true;
    }
  }, [id]);

  // Cập nhật qua Supabase Realtime (agent_events INSERT, analyses UPDATE) thay vì hỏi liên tục.
  // Polling 15s chỉ là dự phòng nếu kết nối Realtime rớt; dừng hẳn khi phân tích xong hoặc lỗi.
  useEffect(() => {
    const supabase = createClient();
    let stop = false;
    let busy = false;
    let again = false;
    let fallback: ReturnType<typeof setInterval> | undefined;

    const cleanup = () => {
      stop = true;
      clearInterval(fallback);
      supabase.removeChannel(channel);
    };
    // Gộp các sự kiện tới dồn dập thành 1 lần tải, không chạy chồng request
    const sync = async () => {
      if (stop) return;
      if (busy) return void (again = true);
      busy = true;
      const finished = await refresh();
      busy = false;
      if (finished) return cleanup();
      if (again) {
        again = false;
        sync();
      }
    };

    const channel = supabase
      .channel(`analysis-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "agent_events", filter: `analysis_id=eq.${id}` }, sync)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "analyses", filter: `id=eq.${id}` }, sync)
      .subscribe();

    sync();
    fallback = setInterval(() => document.visibilityState === "visible" && sync(), 15000);
    return cleanup;
  }, [id, refresh]);

  if (error) return <div className="p-10 font-mono text-sm text-bad">{error}</div>;
  if (analysis) return <ReportView a={analysis} onChanged={refresh} />;
  if (run)
    return (
      <LiveRun
        {...run}
        onRetry={async () => {
          try {
            await agentFetch(`/analyses/${id}/run`);
            setRun({ ...run, status: "running", error: null, events: [] });
            setTimeout(() => location.reload(), 500);
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      />
    );
  return (
    <div className="flex items-center gap-2 p-10 font-mono text-xs text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> Đang tải…
    </div>
  );
}
