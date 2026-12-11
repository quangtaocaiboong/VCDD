import type { Health, UnitEconomicsInput } from "./types";

/**
 * Các công thức SaaS cơ bản. Ở production, phép tính chạy ở backend (Python)
 * — LLM chỉ diễn giải, không tự tính. Bản TS này để What-if chạy tức thì trên UI.
 */
export function computeUnitEconomics(i: UnitEconomicsInput) {
  const arpaGross = i.price * i.grossMargin;
  const lifetimeMonths = i.monthlyChurn > 0 ? 1 / i.monthlyChurn : 120;
  const ltv = i.monthlyChurn > 0 ? arpaGross / i.monthlyChurn : arpaGross * 120;
  const ltvCac = i.cac > 0 ? ltv / i.cac : 0;
  const paybackMonths = arpaGross > 0 ? i.cac / arpaGross : Infinity;
  // NRR năm xấp xỉ: (1 - churn + expansion)^12
  const nrr = Math.pow(1 - i.monthlyChurn + i.expansion, 12);
  return { ltv, ltvCac, paybackMonths, lifetimeMonths, nrr, arpaGross };
}

export function projectMRR(i: UnitEconomicsInput, months = 36) {
  const rows: { month: number; base: number; bull: number; bear: number }[] = [];
  const sim = (growthMul: number, churnMul: number) => {
    let customers = 0;
    let arpa = i.price;
    const out: number[] = [];
    for (let m = 1; m <= months; m++) {
      const newC = i.newCustomersPerMonth * growthMul * (1 + m * 0.04); // kênh tăng trưởng dần
      customers = customers * (1 - i.monthlyChurn * churnMul) + newC;
      arpa = arpa * (1 + i.expansion);
      out.push(customers * arpa);
    }
    return out;
  };
  const base = sim(1, 1);
  const bull = sim(1.5, 0.7);
  const bear = sim(0.6, 1.5);
  for (let m = 0; m < months; m++) {
    rows.push({ month: m + 1, base: Math.round(base[m]), bull: Math.round(bull[m]), bear: Math.round(bear[m]) });
  }
  return rows;
}

/** Ngưỡng benchmark SaaS SMB phổ biến — đưa vào RAG ở bản thật */
export const benchmarks = {
  ltvCac: { good: 3, warn: 1.5, label: "≥ 3x là khỏe" },
  payback: { good: 12, warn: 24, label: "≤ 12 tháng là tốt (SMB)" },
  churn: { good: 0.02, warn: 0.04, label: "≤ 2%/tháng là tốt (SMB)" },
  grossMargin: { good: 0.75, warn: 0.6, label: "≥ 75% là chuẩn SaaS" },
  nrr: { good: 1.0, warn: 0.85, label: "≥ 100% là tốt (SMB)" },
};

export function healthHigherBetter(v: number, good: number, warn: number): Health {
  if (v >= good) return "good";
  if (v >= warn) return "warn";
  return "bad";
}
export function healthLowerBetter(v: number, good: number, warn: number): Health {
  if (v <= good) return "good";
  if (v <= warn) return "warn";
  return "bad";
}

export const fmtUSD = (n: number, digits = 0): string => {
  if (n < 0) return `-${fmtUSD(-n, digits)}`;
  return n >= 1_000_000_000
    ? `$${(n / 1_000_000_000).toFixed(1)}B`
    : n >= 1_000_000
      ? `$${(n / 1_000_000).toFixed(1)}M`
      : n >= 10_000
        ? `$${(n / 1_000).toFixed(0)}K`
        : `$${n.toLocaleString("en-US", { maximumFractionDigits: digits })}`;
};

export const fmtPct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;

/** Ngược từ mục tiêu ARR: cần bao nhiêu khách, bao nhiêu khách mới/tháng, tốn bao nhiêu cho acquisition */
export function reverseGoal(i: UnitEconomicsInput, targetARR: number, months: number) {
  const customersNeeded = targetARR / 12 / i.price;
  // với churn c/tháng, trạng thái dừng: N = new / c → new/tháng để đạt N trong `months` tháng (xấp xỉ)
  const c = i.monthlyChurn;
  const newPerMonth = c > 0 ? (customersNeeded * c) / (1 - Math.pow(1 - c, months)) : customersNeeded / months;
  const acquisitionPerMonth = newPerMonth * i.cac;
  const totalAcquisition = acquisitionPerMonth * months;
  return { customersNeeded, newPerMonth, acquisitionPerMonth, totalAcquisition, feasibleVsCurrent: newPerMonth / i.newCustomersPerMonth };
}

/** Hòa vốn: số khách cần để lợi nhuận gộp bù chi phí cố định + chi phí kéo khách mới */
export function breakEven(i: UnitEconomicsInput, fixedCosts: number) {
  const marginPerCustomer = i.price * i.grossMargin;
  const acquisition = i.newCustomersPerMonth * i.cac;
  return { customers: (fixedCosts + acquisition) / marginPerCustomer, customersNoGrowth: fixedCosts / marginPerCustomer };
}

/** Runway: tiền mặt còn đủ bao nhiêu tháng theo kịch bản cơ sở */
export function runway(i: UnitEconomicsInput, fixedCosts: number, cash: number, months = 36) {
  const proj = projectMRR(i, months);
  let balance = cash;
  const series: { month: number; cash: number }[] = [];
  let out: number | null = null;
  for (const r of proj) {
    const burn = fixedCosts + i.newCustomersPerMonth * (1 + r.month * 0.04) * i.cac - r.base * i.grossMargin;
    balance -= burn;
    series.push({ month: r.month, cash: Math.round(balance) });
    if (balance < 0 && out === null) out = r.month;
  }
  const breakEvenMonth = proj.find((r) => r.base * i.grossMargin >= fixedCosts + i.newCustomersPerMonth * (1 + r.month * 0.04) * i.cac)?.month ?? null;
  return { runwayMonths: out, breakEvenMonth, series };
}

/** Tornado: mỗi biến ±25% làm LTV/CAC đổi bao nhiêu */
export function tornado(i: UnitEconomicsInput, delta = 0.25) {
  const base = computeUnitEconomics(i).ltvCac;
  const vars: { key: keyof UnitEconomicsInput; label: string }[] = [
    { key: "price", label: "Giá" },
    { key: "monthlyChurn", label: "Churn" },
    { key: "cac", label: "CAC" },
    { key: "grossMargin", label: "Gross margin" },
  ];
  return vars
    .map((v) => {
      const lo = computeUnitEconomics({ ...i, [v.key]: i[v.key] * (1 - delta) }).ltvCac;
      const hi = computeUnitEconomics({ ...i, [v.key]: i[v.key] * (1 + delta) }).ltvCac;
      return { label: v.label, low: Math.min(lo, hi) - base, high: Math.max(lo, hi) - base, lowVal: Math.min(lo, hi), highVal: Math.max(lo, hi), swing: Math.abs(hi - lo) };
    })
    .sort((a, b) => b.swing - a.swing)
    .map((r) => ({ ...r, base }));
}
