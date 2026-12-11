import type { Analysis, Assumption, Pillar } from "./types";

/** Trọng số trụ cột — khớp với backend (committee.py) */
export const WEIGHTS: Record<string, number> = { problem: 0.25, market: 0.2, business: 0.2, competition: 0.15, moat: 0.1, team: 0.1 };

export function weighted(pillars: Record<string, number>) {
  return Object.entries(WEIGHTS).reduce((s, [k, w]) => s + (pillars[k] ?? 0) * w * 10, 0);
}

const clamp = (v: number) => Math.max(0, Math.min(10, v));

/**
 * Vòng lặp thí nghiệm khép kín: kết quả kiểm chứng điều chỉnh điểm trụ cột,
 * điểm tổng giữ nguyên phần điều chỉnh của Managing Partner (judge adjustment).
 * Bản thật: backend chạy lại Managing Partner với evidence mới.
 */
export function rescore(a: Analysis, assumptions: Assumption[]) {
  const base = Object.fromEntries(a.pillars.map((p) => [p.key, p.score]));
  const judgeAdjust = a.overall - weighted(base);
  const adj: Record<string, number> = { ...base };
  for (const x of assumptions) {
    if (x.status === "passed") adj[x.pillar] = clamp(adj[x.pillar] + x.onPass);
    if (x.status === "failed") adj[x.pillar] = clamp(adj[x.pillar] + x.onFail);
  }
  const overall = Math.round(Math.max(0, Math.min(100, weighted(adj) + judgeAdjust)));
  const verified = assumptions.filter((x) => x.status === "passed" || x.status === "failed").length;
  // độ tin cậy tăng khi càng nhiều giả định được kiểm chứng
  const confidence = Math.min(0.95, a.confidence + verified * 0.04);
  const pillars: Pillar[] = a.pillars.map((p) => ({ ...p, score: Math.round(adj[p.key] * 10) / 10 }));
  return { pillars, overall, confidence, verified };
}
