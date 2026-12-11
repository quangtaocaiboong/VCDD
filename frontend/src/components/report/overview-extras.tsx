"use client";
import { OctagonX } from "lucide-react";
import type { Analysis, Pillar } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ByMode, Term } from "@/components/shared";

const buckets = [
  { key: "strong", label: "≥ 70%", simple: "Chắc chắn", test: (c: number) => c >= 0.7, color: "var(--good)" },
  { key: "medium", label: "50–70%", simple: "Khá", test: (c: number) => c >= 0.5 && c < 0.7, color: "var(--warn)" },
  { key: "weak", label: "< 50%", simple: "Phỏng đoán", test: (c: number) => c < 0.5, color: "var(--bad)" },
];

/** Heatmap: trụ cột × chất lượng bằng chứng — chỗ nào đang "đoán" nhiều nhất */
export function EvidenceHeatmap({ a, pillars }: { a: Analysis; pillars: Pillar[] }) {
  const max = Math.max(1, ...pillars.flatMap((p) => buckets.map((b) => p.evidence.filter((e) => b.test(e.confidence)).length)));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Độ phủ bằng chứng</CardTitle>
        <CardDescription>
          <ByMode
            simple="Ô càng đậm càng nhiều bằng chứng. Hàng trống = trụ cột đó đang dựa vào suy đoán."
            expert={`Evidence count by pillar × Fact-Checker confidence. Multi-source coverage: ${Math.round(a.quality.multiSourceCoverage * 100)}%.`}
          />
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div className="grid grid-cols-[150px_repeat(3,1fr)_90px] border-b bg-muted/50 px-5 py-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          <div>Trụ cột</div>
          {buckets.map((b) => (
            <div key={b.key} className="text-center">
              <ByMode simple={b.simple} expert={`Tin cậy ${b.label}`} />
            </div>
          ))}
          <div className="text-right">Tổng</div>
        </div>
        {pillars.map((p) => {
          const n = p.evidence.length;
          return (
            <div key={p.key} className="grid grid-cols-[150px_repeat(3,1fr)_90px] items-center gap-1 border-b px-5 py-1.5 last:border-b-0">
              <div className="font-mono text-xs">{p.name}</div>
              {buckets.map((b) => {
                const c = p.evidence.filter((e) => b.test(e.confidence)).length;
                return (
                  <div
                    key={b.key}
                    className="flex h-8 items-center justify-center font-mono text-xs font-bold"
                    style={{ background: c ? `color-mix(in oklch, ${b.color} ${20 + (c / max) * 60}%, transparent)` : "var(--muted)" }}
                  >
                    {c || ""}
                  </div>
                );
              })}
              <div className="text-right font-mono text-xs">{n === 0 ? <Badge variant="bad">trống</Badge> : n}</div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

/** Dải điểm qua nhiều lần chạy hội đồng độc lập */
const zone = (v: number) => (v >= 70 ? "INVEST" : v >= 50 ? "WATCH" : "PASS");

export function ScoreRuns({ a, live }: { a: Analysis; live: number }) {
  const runs = a.quality.runs;
  const mean = runs.reduce((s, x) => s + x, 0) / runs.length;
  const std = Math.sqrt(runs.reduce((s, x) => s + (x - mean) ** 2, 0) / runs.length);
  const pos = (v: number) => `${v}%`;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Độ ổn định của điểm</CardTitle>
        <CardDescription>
          <ByMode
            simple={`Hội đồng được chạy ${runs.length} lần độc lập. Điểm dao động từ ${Math.min(...runs)} đến ${Math.max(...runs)} — đừng coi 1 con số là tuyệt đối.`}
            expert={`n=${runs.length} independent runs · mean ${mean.toFixed(1)} · σ ${std.toFixed(1)}. Verdict stable if band doesn't cross a threshold.`}
          />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="relative h-14">
          <div className="absolute inset-x-0 top-6 flex h-3">
            <div className="h-full" style={{ width: "50%", background: "var(--bad-soft)" }} />
            <div className="h-full" style={{ width: "20%", background: "var(--warn-soft)" }} />
            <div className="h-full" style={{ width: "30%", background: "var(--good-soft)" }} />
          </div>
          <div className="absolute top-[30px] h-[2px] bg-foreground" style={{ left: pos(Math.min(...runs)), width: `${Math.max(...runs) - Math.min(...runs)}%` }} />
          {runs.map((r, i) => (
            <div key={i} className="absolute top-[26px] size-2.5 -translate-x-1/2 border border-background bg-foreground" style={{ left: pos(r) }} title={`Lần ${i + 1}: ${r}`} />
          ))}
          <div className="absolute top-0 -translate-x-1/2 font-mono text-[10px] font-bold" style={{ left: pos(live) }}>
            ▼ {live}
          </div>
          <div className="absolute top-10 flex w-full justify-between font-mono text-[10px] text-muted-foreground">
            <span>0</span>
            <span style={{ marginLeft: "44%" }}>50 · PASS | WATCH</span>
            <span>70 · INVEST</span>
            <span>100</span>
          </div>
        </div>
        <p className="pt-2 font-mono text-[11px] text-muted-foreground">
          <Term explain="Độ lệch chuẩn của điểm tổng qua các lần chạy. Dưới 5 là ổn định.">σ = {std.toFixed(1)}</Term> · dải {Math.min(...runs)}–{Math.max(...runs)}{" "}
          {zone(Math.min(...runs)) === zone(Math.max(...runs)) ? `nằm trọn trong vùng ${zone(Math.min(...runs))} → kết luận ổn định.` : "vắt qua ngưỡng kết luận → kết luận chưa ổn định, cần thêm bằng chứng."}
        </p>
      </CardContent>
    </Card>
  );
}

export function KillCriteria({ a }: { a: Analysis }) {
  return (
    <Card className="border-bad/40">
      <CardHeader className="bg-bad-soft/50">
        <CardTitle className="flex items-center gap-2 text-bad">
          <OctagonX className="size-4" /> Điều kiện dừng
        </CardTitle>
        <CardDescription>Nếu một trong các điều sau xảy ra, nên dừng hoặc pivot — đừng tiếp tục đốt tiền.</CardDescription>
      </CardHeader>
      <div>
        {a.killCriteria.map((k, i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] gap-3 border-b px-5 py-3 last:border-b-0">
            <div>
              <div className="text-sm font-medium">{k.criterion}</div>
              <div className="font-mono text-[11px] text-muted-foreground">Đo bằng: {k.metric}</div>
            </div>
            <Badge variant="outline" className="self-start">
              {k.deadline}
            </Badge>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function Comps({ a }: { a: Analysis }) {
  if (!a.comps.length) return null;
  const v = { alive: "good", acquired: "brand", dead: "bad" } as const;
  const l = { alive: "Đang sống", acquired: "Được mua lại", dead: "Đã đóng cửa" };
  return (
    <Card>
      <CardHeader>
        <CardTitle>Công ty tương tự (comps)</CardTitle>
        <CardDescription>
          <ByMode simple="Những người đi trước đã làm gì, và vì sao họ thành công hoặc thất bại." expert="Comparable companies — outcome-labelled, with transferable lesson." />{" "}
          Lấy từ kiến thức của model — hãy tự kiểm chứng trước khi trích dẫn.
        </CardDescription>
      </CardHeader>
      <div className="grid md:grid-cols-2">
        {a.comps.map((c) => (
          <div key={c.name} className="space-y-2 border-b p-5 md:odd:border-r">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-medium">{c.name}</div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  {c.founded} · {c.similarity}
                </div>
              </div>
              <Badge variant={v[c.outcome]}>{l[c.outcome]}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">{c.detail}</p>
            <p className="border-l-2 border-foreground/30 pl-2 text-sm">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Bài học · </span>
              {c.lesson}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}
