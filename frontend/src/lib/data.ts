import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgentStep, Analysis, AnalysisStatus, Assumption, CommentItem, ExperimentStatus, Version, Verdict } from "./types";

export interface AnalysisRow {
  id: string;
  version_id: string;
  status: AnalysisStatus;
  verdict: Verdict | null;
  overall: number | null;
  confidence: number | null;
  report: Record<string, unknown> | null;
  error: string | null;
  created_at: string;
}

export interface EventRow {
  id: number;
  agent: string;
  phase: string;
  status: string;
  duration_ms: number | null;
  tokens: number | null;
  summary: string | null;
  created_at: string;
}

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });

/** Sự kiện agent → các thanh trên biểu đồ Gantt (giây tính từ sự kiện đầu tiên) */
export function toTrace(events: EventRow[]): AgentStep[] {
  if (!events.length) return [];
  const t0 = new Date(events[0].created_at).getTime() - (events[0].duration_ms ?? 0);
  return events.map((e) => {
    const end = (new Date(e.created_at).getTime() - t0) / 1000;
    const duration = Math.max((e.duration_ms ?? 0) / 1000, 0.5);
    return {
      agent: e.agent,
      phase: e.phase,
      status: (e.status as AgentStep["status"]) ?? "done",
      startedAt: Math.max(0, Math.round((end - duration) * 10) / 10),
      duration: Math.round(duration * 10) / 10,
      tokens: e.tokens ?? 0,
      summary: e.summary ?? "",
    };
  });
}

export async function loadAnalysisRow(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase
    .from("analyses")
    .select("id, version_id, status, verdict, overall, confidence, report, error, created_at, idea_versions!inner(id, version, project_id, pivot_type, brief, projects!inner(id, title))")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as unknown as AnalysisRow & {
    idea_versions: { id: string; version: number; project_id: string; pivot_type: string | null; brief: Analysis["brief"]; projects: { id: string; title: string } };
  };
}

export async function loadEvents(supabase: SupabaseClient, id: string): Promise<EventRow[]> {
  const { data } = await supabase.from("agent_events").select("*").eq("analysis_id", id).order("created_at");
  return (data ?? []) as EventRow[];
}

/** Đọc đầy đủ một báo cáo đã xong: analysis + sự kiện + thí nghiệm + góp ý + các phiên bản cùng dự án */
export async function loadAnalysis(supabase: SupabaseClient, id: string): Promise<Analysis> {
  const row = await loadAnalysisRow(supabase, id);
  const projectId = row.idea_versions.project_id;
  const [events, exps, comments, versions] = await Promise.all([
    loadEvents(supabase, id),
    supabase.from("experiments").select("assumption_id, status, result_note").eq("analysis_id", id),
    supabase.from("comments").select("*").eq("analysis_id", id).order("created_at"),
    supabase
      .from("idea_versions")
      .select("id, version, pivot_type, created_at, brief, analyses(id, overall, status, report, created_at)")
      .eq("project_id", projectId)
      .order("version"),
  ]);
  return toAnalysis(row, events, exps.data ?? [], (comments.data ?? []) as CommentRow[], (versions.data ?? []) as VersionRow[]);
}

export interface CommentRow {
  id: number;
  section: string;
  author_name: string;
  author_role: string | null;
  body: string;
  created_at: string;
}

interface VersionRow {
  id: string;
  version: number;
  pivot_type: string | null;
  created_at: string;
  brief: Analysis["brief"];
  analyses: { id: string; overall: number | null; status: string; report: { pillars?: { key: string; score: number }[] } | null; created_at: string }[];
}

export const toComment = (c: CommentRow): CommentItem => ({
  id: String(c.id),
  author: c.author_name,
  role: c.author_role ?? "",
  section: c.section,
  text: c.body,
  at: fmtTime(c.created_at),
});

function toVersions(rows: VersionRow[]): Version[] {
  return rows
    .map((v) => {
      const a = v.analyses.filter((x) => x.status === "done").sort((x, y) => y.created_at.localeCompare(x.created_at))[0];
      if (!a) return null;
      const pillars = Object.fromEntries((a.report?.pillars ?? []).map((p) => [p.key, p.score]));
      return {
        id: `v${v.version}`,
        analysisId: a.id,
        label: `v${v.version} · ${v.pivot_type ?? (v.version === 1 ? "Ý tưởng gốc" : "Phiên bản mới")}`,
        createdAt: new Date(v.created_at).toLocaleDateString("vi-VN"),
        overall: a.overall ?? 0,
        pillars,
        changes: [v.brief?.one_liner ?? ""].filter(Boolean),
      } satisfies Version;
    })
    .filter((x): x is Version => x !== null);
}

export function toAnalysis(
  row: Awaited<ReturnType<typeof loadAnalysisRow>>,
  events: EventRow[],
  exps: { assumption_id: string | null; status: string; result_note: string | null }[],
  comments: CommentRow[],
  versions: VersionRow[],
): Analysis {
  const r = (row.report ?? {}) as Record<string, unknown> & Partial<Analysis>;
  const byId = Object.fromEntries(exps.map((e) => [e.assumption_id, e]));
  const assumptions: Assumption[] = ((r.assumptions ?? []) as Assumption[]).map((a) => ({
    ...a,
    status: (byId[a.id]?.status as ExperimentStatus) ?? a.status ?? "todo",
    result: byId[a.id]?.result_note ?? undefined,
  }));
  return {
    ...(r as unknown as Analysis),
    id: row.id,
    projectId: row.idea_versions.project_id,
    versionId: row.version_id,
    title: row.idea_versions.projects.title,
    createdAt: row.created_at,
    // điểm hiện tại lấy từ cột (có thể đã được chấm lại sau thí nghiệm)
    verdict: row.verdict ?? (r.verdict as Verdict),
    overall: row.overall ?? (r.overall as number),
    confidence: row.confidence ?? (r.confidence as number),
    brief: row.idea_versions.brief,
    assumptions,
    trace: toTrace(events),
    comments: comments.map(toComment),
    versions: toVersions(versions),
    ueAssumed: (r.ueAssumed as string[]) ?? [],
    comps: (r.comps as Analysis["comps"]) ?? [],
    killCriteria: (r.killCriteria as Analysis["killCriteria"]) ?? [],
  };
}
