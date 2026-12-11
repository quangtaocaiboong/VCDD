"use client";
import { useMemo, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RotateCcw } from "lucide-react";
import type { Analysis, Health, UnitEconomicsInput } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { ByMode, HealthDot, healthColor, healthLabel, Term } from "@/components/shared";
import { BreakEvenRunway, ReverseGoal, Tornado } from "./finance-extras";
import { benchmarks, computeUnitEconomics, fmtPct, fmtUSD, healthHigherBetter, healthLowerBetter, projectMRR } from "@/lib/finance";

type Kpi = { key: string; label: string; term: string; value: string; health: Health; bench: string; simple: string };

export function UnitEconomics({ a }: { a: Analysis }) {
  const [ue, setUe] = useState<UnitEconomicsInput>(a.ue);
  const r = useMemo(() => computeUnitEconomics(ue), [ue]);
  const proj = useMemo(() => projectMRR(ue), [ue]);
  const changed = JSON.stringify(ue) !== JSON.stringify(a.ue);

  const kpis: Kpi[] = [
    {
      key: "ltvcac",
      label: "LTV / CAC",
      term: "Lifetime Value chia Customer Acquisition Cost — mỗi $1 bỏ ra kéo khách thu về bao nhiêu $ lợi nhuận gộp.",
      value: `${r.ltvCac.toFixed(1)}x`,
      health: healthHigherBetter(r.ltvCac, benchmarks.ltvCac.good, benchmarks.ltvCac.warn),
      bench: benchmarks.ltvCac.label,
      simple: `Bỏ $1 tìm khách, thu về $${r.ltvCac.toFixed(1)}`,
    },
    {
      key: "payback",
      label: "CAC Payback",
      term: "Số tháng để lợi nhuận gộp từ một khách bù lại chi phí kéo khách đó.",
      value: isFinite(r.paybackMonths) ? `${r.paybackMonths.toFixed(1)} th` : "∞",
      health: healthLowerBetter(r.paybackMonths, benchmarks.payback.good, benchmarks.payback.warn),
      bench: benchmarks.payback.label,
      simple: `Sau ${r.paybackMonths.toFixed(0)} tháng mới hoàn vốn mỗi khách`,
    },
    {
      key: "churn",
      label: "Churn / tháng",
      term: "Tỉ lệ khách rời bỏ mỗi tháng.",
      value: fmtPct(ue.monthlyChurn, 1),
      health: healthLowerBetter(ue.monthlyChurn, benchmarks.churn.good, benchmarks.churn.warn),
      bench: benchmarks.churn.label,
      simple: `Khách ở lại trung bình ${(r.lifetimeMonths / 12).toFixed(1)} năm`,
    },
    {
      key: "gm",
      label: "Gross Margin",
      term: "Biên lợi nhuận gộp: doanh thu trừ chi phí phục vụ (server, hỗ trợ).",
      value: fmtPct(ue.grossMargin),
      health: healthHigherBetter(ue.grossMargin, benchmarks.grossMargin.good, benchmarks.grossMargin.warn),
      bench: benchmarks.grossMargin.label,
      simple: `Mỗi $1 doanh thu giữ lại ${Math.round(ue.grossMargin * 100)}¢`,
    },
    {
      key: "nrr",
      label: "NRR (năm)",
      term: "Net Revenue Retention — doanh thu năm nay từ nhóm khách năm ngoái, đã tính rời bỏ và mua thêm.",
      value: fmtPct(r.nrr),
      health: healthHigherBetter(r.nrr, benchmarks.nrr.good, benchmarks.nrr.warn),
      bench: benchmarks.nrr.label,
      simple: `Nhóm khách cũ còn mang lại ${Math.round(r.nrr * 100)}% doanh thu sau 1 năm`,
    },
  ];

  const sliders: { key: keyof UnitEconomicsInput; label: string; min: number; max: number; step: number; fmt: (v: number) => string }[] = [
    { key: "price", label: "Giá / khách / tháng", min: 1, max: Math.max(100, Math.ceil(a.ue.price * 3)), step: 1, fmt: (v) => `$${v}` },
    { key: "monthlyChurn", label: "Churn / tháng", min: 0.005, max: 0.08, step: 0.005, fmt: (v) => fmtPct(v, 1) },
    { key: "cac", label: "CAC (chi phí kéo 1 khách)", min: 10, max: Math.max(1500, Math.ceil(a.ue.cac * 3)), step: 10, fmt: (v) => `$${v}` },
    { key: "newCustomersPerMonth", label: "Khách mới / tháng", min: 1, max: Math.max(30, Math.ceil(a.ue.newCustomersPerMonth * 3)), step: 1, fmt: (v) => `${v}` },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 border bg-card md:grid-cols-5">
        {kpis.map((k) => (
          <div key={k.key} className="space-y-1.5 border-b border-r p-4 md:border-b-0 [&:nth-child(5)]:border-r-0" style={{ boxShadow: `inset 0 3px 0 ${healthColor[k.health]}` }}>
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <Term explain={k.term}>{k.label}</Term>
            </div>
            <div className="font-mono text-2xl font-bold">{k.value}</div>
            <div className="flex items-center gap-1.5 font-mono text-[10px]" style={{ color: healthColor[k.health] }}>
              <HealthDot health={k.health} className="size-1.5" /> {healthLabel[k.health]}
            </div>
            <div className="text-[11px] leading-snug text-muted-foreground">
              <ByMode simple={k.simple} expert={`Benchmark: ${k.bench}`} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>What-if</CardTitle>
              <CardDescription>Kéo để thử giả định khác</CardDescription>
            </div>
            {changed && (
              <Button variant="ghost" size="icon" onClick={() => setUe(a.ue)} title="Về giả định gốc">
                <RotateCcw />
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-6">
            {sliders.map((s) => (
              <div key={s.key} className="space-y-2.5">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="uppercase tracking-wider text-muted-foreground">{s.label}</span>
                  <span className="font-bold">{s.fmt(ue[s.key])}</span>
                </div>
                <Slider min={s.min} max={s.max} step={s.step} value={[ue[s.key]]} onValueChange={([v]) => setUe((u) => ({ ...u, [s.key]: v }))} />
              </div>
            ))}
            <p className="border-t pt-3 font-mono text-[10px] leading-relaxed text-muted-foreground">
              Phép tính chạy bằng công thức, không qua LLM (Financial Modeler).
            </p>
            {a.ueAssumed.length > 0 && (
              <p className="border-l-2 border-warn pl-2 text-[11px] leading-relaxed">
                Bạn chưa cung cấp: <b>{a.ueAssumed.map((k) => ({ churn: "churn", cac: "CAC", gross_margin: "gross margin", new_customers_per_month: "khách mới/tháng" })[k] ?? k).join(", ")}</b> — đang dùng ước lượng của GTM Strategist theo benchmark.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dự phóng MRR 36 tháng</CardTitle>
            <CardDescription>
              <ByMode
                simple="Doanh thu hằng tháng theo 3 kịch bản: tốt, cơ sở và xấu. Vùng mờ là khoảng có thể xảy ra."
                expert="Cohort model: churn-adjusted customers × ARPA with expansion. Bull = 1.5× acquisition, 0.7× churn; Bear = 0.6×, 1.5×."
              />
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[340px] p-2 pr-4">
            <ResponsiveContainer>
              <ComposedChart data={proj} margin={{ top: 10, left: 10, right: 10, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tickLine={false} stroke="var(--muted-foreground)" interval={5} tickFormatter={(m) => `T${m}`} />
                <YAxis tickLine={false} axisLine={false} stroke="var(--muted-foreground)" tickFormatter={(v) => fmtUSD(v)} />
                <Tooltip
                  contentStyle={{ borderRadius: 0, fontFamily: "var(--font-mono)", fontSize: 11, border: "1px solid var(--border)" }}
                  formatter={(v: number) => fmtUSD(v)}
                  labelFormatter={(m) => `Tháng ${m}`}
                />
                <Legend
                  wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }}
                  payload={[
                    { value: "Tốt", type: "square", color: "var(--good)" },
                    { value: "Cơ sở", type: "square", color: "var(--foreground)" },
                    { value: "Xấu", type: "square", color: "var(--bad)" },
                  ]}
                />
                <Area dataKey="bull" name="Vùng tốt" stroke="none" fill="var(--good)" fillOpacity={0.1} legendType="none" />
                <Line dataKey="bull" name="Tốt" stroke="var(--good)" dot={false} strokeDasharray="4 3" />
                <Line dataKey="base" name="Cơ sở" stroke="var(--foreground)" strokeWidth={2} dot={false} />
                <Line dataKey="bear" name="Xấu" stroke="var(--bad)" dot={false} strokeDasharray="4 3" />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <ReverseGoal ue={ue} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Tornado ue={ue} />
        <BreakEvenRunway ue={ue} fixedCosts={a.fixedCostsMonthly} cash={a.cashOnHand} />
      </div>
    </div>
  );
}
