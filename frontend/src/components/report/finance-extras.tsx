"use client";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Target } from "lucide-react";
import type { UnitEconomicsInput } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { ByMode, HealthDot } from "@/components/shared";
import { breakEven, fmtUSD, reverseGoal, runway, tornado } from "@/lib/finance";

/** Ngược từ mục tiêu — câu chuyện dễ hiểu nhất cho người không chuyên */
export function ReverseGoal({ ue }: { ue: UnitEconomicsInput }) {
  const [arr, setArr] = useState(1_000_000);
  const [months, setMonths] = useState(36);
  const r = useMemo(() => reverseGoal(ue, arr, months), [ue, arr, months]);
  const h = r.feasibleVsCurrent <= 1.5 ? "good" : r.feasibleVsCurrent <= 4 ? "warn" : "bad";
  const steps = [
    { k: "Mục tiêu", v: `${fmtUSD(arr)} ARR`, sub: `trong ${months} tháng` },
    { k: "Khách trả tiền cần có", v: Math.ceil(r.customersNeeded).toLocaleString("vi-VN"), sub: `khách × $${ue.price}/tháng` },
    { k: "Khách mới mỗi tháng", v: Math.ceil(r.newPerMonth).toLocaleString("vi-VN"), sub: `đã tính churn ${(ue.monthlyChurn * 100).toFixed(1)}%/tháng` },
    { k: "Chi kéo khách / tháng", v: fmtUSD(r.acquisitionPerMonth), sub: `CAC $${ue.cac} · tổng ${fmtUSD(r.totalAcquisition)}` },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="size-4" /> Ngược từ mục tiêu
        </CardTitle>
        <CardDescription>
          <ByMode simple="Muốn đạt doanh thu X thì phải làm được những gì mỗi tháng?" expert="Required acquisition velocity given churn-adjusted steady state." />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2.5">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="uppercase tracking-wider text-muted-foreground">Mục tiêu ARR</span>
              <b>{fmtUSD(arr)}</b>
            </div>
            <Slider min={100_000} max={5_000_000} step={100_000} value={[arr]} onValueChange={([v]) => setArr(v)} />
          </div>
          <div className="space-y-2.5">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="uppercase tracking-wider text-muted-foreground">Trong vòng</span>
              <b>{months} tháng</b>
            </div>
            <Slider min={12} max={60} step={6} value={[months]} onValueChange={([v]) => setMonths(v)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px border bg-border md:grid-cols-4">
          {steps.map((s, i) => (
            <div key={s.k} className="relative bg-card p-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {i + 1}. {s.k}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold">{s.v}</div>
              <div className="text-[11px] text-muted-foreground">{s.sub}</div>
              {i < steps.length - 1 && <span className="absolute -right-2 top-1/2 z-10 hidden -translate-y-1/2 bg-card font-mono text-xs md:block">→</span>}
            </div>
          ))}
        </div>
        <div className="flex items-start gap-2 border-l-2 pl-3 text-sm" style={{ borderColor: `var(--${h})` }}>
          <HealthDot health={h} className="mt-1.5" />
          <span>
            Cần <b className="font-mono">{Math.ceil(r.newPerMonth)}</b> khách mới/tháng — gấp <b className="font-mono">{r.feasibleVsCurrent.toFixed(1)}x</b> tốc độ hiện tại ({ue.newCustomersPerMonth}/tháng).{" "}
            {h === "good" ? "Khả thi với kênh hiện tại." : h === "warn" ? "Cần thêm kênh hoặc người bán hàng." : "Không khả thi nếu không đổi mô hình tăng trưởng."}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/** Tornado: biến nào quyết định số phận unit economics */
export function Tornado({ ue }: { ue: UnitEconomicsInput }) {
  const rows = useMemo(() => tornado(ue), [ue]);
  const base = rows[0]?.base ?? 0;
  const data = rows.map((r) => ({ label: r.label, range: [r.lowVal, r.highVal] as [number, number], low: r.lowVal, high: r.highVal }));
  const max = Math.max(...rows.map((r) => r.highVal), 3.5);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Độ nhạy LTV/CAC (±25%)</CardTitle>
        <CardDescription>
          <ByMode
            simple={`Thanh càng dài, biến đó càng quyết định thành bại. Ưu tiên kiểm chứng "${rows[0]?.label}" trước.`}
            expert={`One-at-a-time sensitivity, ±25% around base ${base.toFixed(2)}x. Dashed = 3x health threshold.`}
          />
        </CardDescription>
      </CardHeader>
      <CardContent className="h-[230px] p-2 pr-6">
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ left: 10, right: 10 }}>
            <CartesianGrid stroke="var(--border)" horizontal={false} />
            <XAxis type="number" domain={[0, Math.ceil(max)]} tickFormatter={(v) => `${v}x`} tickLine={false} />
            <YAxis type="category" dataKey="label" width={90} tickLine={false} axisLine={false} />
            <ReferenceLine x={base} stroke="var(--foreground)" />
            <ReferenceLine x={3} stroke="var(--good)" strokeDasharray="4 3" />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              contentStyle={{ borderRadius: 0, fontFamily: "var(--font-mono)", fontSize: 11 }}
              formatter={(_v, _n, p) => [`${p.payload.low.toFixed(2)}x → ${p.payload.high.toFixed(2)}x`, "LTV/CAC"]}
            />
            <Bar dataKey="range" barSize={22}>
              {data.map((d, i) => (
                <Cell key={d.label} fill={i === 0 ? "var(--brand)" : "var(--chart-5)"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function BreakEvenRunway({ ue, fixedCosts, cash }: { ue: UnitEconomicsInput; fixedCosts: number; cash: number }) {
  const [fc, setFc] = useState(fixedCosts);
  const [c, setC] = useState(cash);
  const be = useMemo(() => breakEven(ue, fc), [ue, fc]);
  const rw = useMemo(() => runway(ue, fc, c), [ue, fc, c]);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Hòa vốn & Runway</CardTitle>
        <CardDescription>
          <ByMode simple="Cần bao nhiêu khách để không lỗ, và tiền hiện có đủ sống bao lâu." expert="Contribution break-even incl. acquisition spend; cash runway on base case." />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="uppercase tracking-wider text-muted-foreground">Chi phí cố định/tháng</span>
              <b>{fmtUSD(fc)}</b>
            </div>
            <Slider min={1000} max={30000} step={500} value={[fc]} onValueChange={([v]) => setFc(v)} />
          </div>
          <div className="space-y-2">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="uppercase tracking-wider text-muted-foreground">Tiền mặt</span>
              <b>{fmtUSD(c)}</b>
            </div>
            <Slider min={10000} max={500000} step={5000} value={[c]} onValueChange={([v]) => setC(v)} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-px border bg-border">
          {[
            ["Khách để hòa vốn", Math.ceil(be.customers).toLocaleString("vi-VN"), `(${Math.ceil(be.customersNoGrowth)} nếu ngừng tăng trưởng)`],
            ["Hòa vốn tháng", rw.breakEvenMonth ? `T${rw.breakEvenMonth}` : "> 36", "kịch bản cơ sở"],
            ["Runway", rw.runwayMonths ? `${rw.runwayMonths} th` : "> 36 th", rw.runwayMonths ? "hết tiền trước khi hòa vốn" : "đủ tới hòa vốn"],
          ].map(([k, v, s]) => (
            <div key={k} className="bg-card p-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{k}</div>
              <div className="font-mono text-xl font-bold" style={{ color: k === "Runway" && rw.runwayMonths && (!rw.breakEvenMonth || rw.runwayMonths < rw.breakEvenMonth) ? "var(--bad)" : undefined }}>
                {v}
              </div>
              <div className="text-[10px] text-muted-foreground">{s}</div>
            </div>
          ))}
        </div>
        <div className="h-[130px]">
          <ResponsiveContainer>
            <AreaChart data={rw.series} margin={{ left: 0, right: 8, top: 4 }}>
              <XAxis dataKey="month" tickLine={false} interval={5} tickFormatter={(m) => `T${m}`} />
              <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={(v) => fmtUSD(v)} />
              <ReferenceLine y={0} stroke="var(--bad)" />
              <Tooltip contentStyle={{ borderRadius: 0, fontFamily: "var(--font-mono)", fontSize: 11 }} formatter={(v: number) => fmtUSD(v)} labelFormatter={(m) => `Tháng ${m}`} />
              <Area dataKey="cash" name="Tiền mặt" stroke="var(--foreground)" fill="var(--chart-5)" fillOpacity={0.12} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
