"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, GitBranch, Loader2, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { HealthDot, VerdictBadge, scoreHealth } from "@/components/shared";
import { createClient } from "@/lib/supabase/client";
import type { AnalysisStatus, Verdict } from "@/lib/types";

interface ProjectRow {
  id: string;
  title: string;
  updated_at: string;
  idea_versions: {
    version: number;
    brief: { stage?: string };
    analyses: { id: string; status: AnalysisStatus; verdict: Verdict | null; overall: number | null; created_at: string }[];
  }[];
}

const stageLabel: Record<string, string> = { idea: "Ý tưởng", mvp: "MVP", users: "Có người dùng", revenue: "Có doanh thu" };
const statusLabel: Record<AnalysisStatus, string> = { queued: "Đang chờ", running: "Đang phân tích", done: "Xong", error: "Lỗi" };

export default function DashboardPage() {
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("projects")
      .select("id, title, updated_at, idea_versions(version, brief, analyses(id, status, verdict, overall, created_at))")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        // Bảng chưa tồn tại (chưa chạy migration) → coi như chưa có dự án, không hiện lỗi thô cho người dùng.
        const tableMissing = error?.code === "PGRST205" || error?.code === "42P01" || /schema cache|does not exist/i.test(error?.message ?? "");
        if (error && tableMissing) console.warn("[dashboard] Bảng projects chưa tồn tại — hãy chạy supabase/migrations.", error.message);
        else if (error) setError("Không tải được danh sách dự án. Vui lòng thử lại.");
        setProjects((data ?? []) as ProjectRow[]);
      });
  }, []);

  const rows = (projects ?? []).map((p) => {
    const versions = [...p.idea_versions].sort((a, b) => b.version - a.version);
    const latestVersion = versions[0];
    const analyses = versions.flatMap((v) => v.analyses).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const latest = analyses[0];
    const lastDone = analyses.find((a) => a.status === "done");
    return { p, latestVersion, latest, lastDone, versions: versions.length };
  });
  const done = rows.filter((r) => r.lastDone);
  const avg = done.length ? Math.round(done.reduce((s, r) => s + (r.lastDone!.overall ?? 0), 0) / done.length) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6 md:p-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Workspace</div>
          <h1 className="text-3xl font-bold">Dự án của bạn</h1>
        </div>
        <Button asChild>
          <Link href="/new">
            <Plus /> Phân tích ý tưởng mới
          </Link>
        </Button>
      </div>

      {error && <div className="border border-bad/40 bg-bad-soft p-3 font-mono text-xs">{error}</div>}

      {projects === null ? (
        <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Đang tải…
        </div>
      ) : projects.length === 0 ? (
        <Card className="grid-bg flex flex-col items-center gap-4 px-6 py-20 text-center">
          <Sparkles className="size-6" />
          <div>
            <h2 className="text-xl font-bold">Chưa có dự án nào</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Trả lời vài câu hỏi về ý tưởng hoặc sản phẩm SaaS của bạn — hội đồng gồm 15+ agent sẽ nghiên cứu, kiểm chứng, tranh luận và đề xuất bước tiếp theo.
            </p>
          </div>
          <Button asChild>
            <Link href="/new">
              <Plus /> Phân tích ý tưởng đầu tiên
            </Link>
          </Button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 border bg-card md:grid-cols-4">
            {[
              [String(projects.length), "Dự án"],
              [String(rows.reduce((s, r) => s + r.versions, 0)), "Phiên bản"],
              [avg === null ? "—" : String(avg), "Điểm trung bình"],
              [String(rows.filter((r) => r.latest?.status === "running").length), "Đang phân tích"],
            ].map(([n, l]) => (
              <div key={l} className="border-b border-r p-5 last:border-r-0 md:border-b-0">
                <div className="font-mono text-3xl font-bold">{n}</div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>

          <Card>
            <div className="grid grid-cols-12 border-b bg-muted/50 px-5 py-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              <div className="col-span-6">Ý tưởng</div>
              <div className="col-span-2">Giai đoạn</div>
              <div className="col-span-2">Điểm</div>
              <div className="col-span-2 text-right">Kết luận</div>
            </div>
            {rows.map(({ p, latestVersion, latest, lastDone, versions }) => {
              const target = latest?.id;
              const score = lastDone?.overall ?? null;
              const h = score !== null ? scoreHealth(score / 10) : "warn";
              const inner = (
                <>
                  <div className="col-span-6 space-y-1 pr-4">
                    <div className="flex items-center gap-2 font-medium">
                      {p.title}
                      <ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
                      <span>Cập nhật {new Date(p.updated_at).toLocaleDateString("vi-VN")}</span>
                      <span className="flex items-center gap-1">
                        <GitBranch className="size-3" /> v{versions}
                      </span>
                      {latest && latest.status !== "done" && <Badge variant={latest.status === "error" ? "bad" : "brand"}>{statusLabel[latest.status]}</Badge>}
                    </div>
                  </div>
                  <div className="col-span-2 font-mono text-xs">{stageLabel[latestVersion?.brief?.stage ?? ""] ?? "—"}</div>
                  <div className="col-span-2 flex items-center gap-2 pr-6">
                    {score !== null ? (
                      <>
                        <HealthDot health={h} />
                        <span className="w-7 font-mono text-sm font-bold">{score}</span>
                        <Progress value={score} className="h-1" indicatorClassName={h === "good" ? "bg-good" : h === "warn" ? "bg-warn" : "bg-bad"} />
                      </>
                    ) : (
                      <span className="font-mono text-xs text-muted-foreground">—</span>
                    )}
                  </div>
                  <div className="col-span-2 text-right">{lastDone?.verdict ? <VerdictBadge verdict={lastDone.verdict} /> : null}</div>
                </>
              );
              return target ? (
                <Link key={p.id} href={`/analysis/${target}`} className="group grid grid-cols-12 items-center border-b px-5 py-4 transition-colors last:border-b-0 hover:bg-accent/60">
                  {inner}
                </Link>
              ) : (
                <div key={p.id} className="grid grid-cols-12 items-center border-b px-5 py-4 last:border-b-0">
                  {inner}
                </div>
              );
            })}
          </Card>
        </>
      )}
    </div>
  );
}
