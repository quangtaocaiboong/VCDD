"use client";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import type { Analysis } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { computeUnitEconomics, fmtPct, fmtUSD } from "@/lib/finance";
import { verdictMeta } from "@/components/shared";

/** Bản in: Investment Memo + Lean Canvas + One-pager. Xuất PDF bằng Print → Save as PDF. */
export function MemoView({ a }: { a: Analysis }) {
  const ue = computeUnitEconomics(a.ue);
  const vm = verdictMeta[a.verdict];
  const b = a.brief;
  const risks = a.risks.slice().sort((x, y) => y.likelihood * y.impact - x.likelihood * x.impact).slice(0, 3);
  const best = a.pivots.slice(1).sort((x, y) => y.total - x.total)[0];

  const canvas: { k: string; title: string; body: React.ReactNode; cls?: string }[] = [
    { k: "problem", title: "Vấn đề", body: <><p>{b.problem.description}</p><p className="mt-2 text-[11px] text-muted-foreground">Cách hiện tại: {b.problem.current_alternative}</p></>, cls: "row-span-2" },
    { k: "solution", title: "Giải pháp", body: <ul className="list-inside list-disc">{b.solution.core_features.map((f) => <li key={f}>{f}</li>)}</ul> },
    { k: "uvp", title: "Giá trị độc nhất", body: b.one_liner, cls: "row-span-2" },
    { k: "advantage", title: "Lợi thế không thể sao chép", body: <>{b.team_advantage}<p className="mt-2 text-[11px] text-bad">Điểm Moat: {a.pillars.find((p) => p.key === "moat")?.score}/10 — còn yếu</p></> },
    { k: "segments", title: "Phân khúc khách hàng", body: <>{b.target_customer.role}<br />{b.target_customer.company_size}<br />{b.target_customer.industry}</>, cls: "row-span-2" },
    { k: "metrics", title: "Chỉ số then chốt", body: <>LTV/CAC {ue.ltvCac.toFixed(1)}x · Payback {ue.paybackMonths.toFixed(0)} tháng · Churn {fmtPct(a.ue.monthlyChurn, 1)}</> },
    { k: "channels", title: "Kênh", body: "Giới thiệu giữa chủ chuỗi; đối tác POS (đang kiểm chứng)" },
    { k: "cost", title: "Cấu trúc chi phí", body: <>Cố định {fmtUSD(a.fixedCostsMonthly)}/tháng · CAC ${a.ue.cac}</>, cls: "col-span-5 md:col-span-2" },
    { k: "revenue", title: "Dòng doanh thu", body: <>{b.business_model.pricing_model} · {b.business_model.price_point} · Gross margin {fmtPct(a.ue.grossMargin)}</>, cls: "col-span-5 md:col-span-3" },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-10 p-6 md:p-10 print:max-w-none print:p-0">
      <div className="flex items-center justify-between print:hidden">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/analysis/${a.id}`}>
            <ArrowLeft /> Báo cáo
          </Link>
        </Button>
        <Button size="sm" onClick={() => window.print()}>
          <Printer /> In / Lưu PDF
        </Button>
      </div>

      {/* ───────── ONE-PAGER ───────── */}
      <section className="border bg-card p-8 print:break-after-page print:border-0">
        <div className="flex items-start justify-between border-b pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">One-pager · {new Date(a.createdAt).toLocaleDateString("vi-VN")}</div>
            <h1 className="text-2xl font-bold">{a.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{b.one_liner}</p>
          </div>
          <div className="text-right">
            <div className="font-mono text-3xl font-black" style={{ color: vm.color }}>{a.overall}</div>
            <div className="font-mono text-[10px] uppercase" style={{ color: vm.color }}>{vm.simple}</div>
          </div>
        </div>
        <div className="grid gap-6 pt-5 md:grid-cols-2 print:grid-cols-2">
          {[
            ["Vấn đề", `${b.problem.description}. Chi phí: ${b.problem.pain_cost}.`],
            ["Khách hàng", `${b.target_customer.role} — ${b.target_customer.company_size}.`],
            ["Thị trường", `SAM ${fmtUSD(a.market.sam)}/năm (VN), SOM 3 năm ${fmtUSD(a.market.som)}/năm.`],
            ["Mô hình", `${b.business_model.price_point}. LTV/CAC ${ue.ltvCac.toFixed(1)}x, hoàn vốn CAC ${ue.paybackMonths.toFixed(0)} tháng.`],
            ["Đội ngũ", b.team_advantage],
            ["Bước tiếp theo", a.assumptions.slice(0, 2).map((x) => x.test).join("; ") + "."],
          ].map(([k, v]) => (
            <div key={k}>
              <div className="font-mono text-[10px] font-bold uppercase tracking-widest">{k}</div>
              <p className="text-sm leading-relaxed">{v}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── INVESTMENT MEMO ───────── */}
      <section className="space-y-6 border bg-card p-8 print:break-after-page print:border-0">
        <div className="border-b pb-4">
          <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Investment Memo</div>
          <h1 className="text-2xl font-bold">{a.title}</h1>
          <div className="mt-2 flex gap-6 font-mono text-xs">
            <span>Kết luận: <b style={{ color: vm.color }}>{a.verdict}</b></span>
            <span>Điểm: <b>{a.overall}/100</b> (dải {a.scoreRange[0]}–{a.scoreRange[1]})</span>
            <span>Tin cậy: <b>{Math.round(a.confidence * 100)}%</b></span>
          </div>
        </div>
        <MemoSection n="1" title="Tóm tắt">{a.summaryExpert}</MemoSection>
        <MemoSection n="2" title="Đánh giá theo trụ cột">
          <table className="w-full text-sm">
            <tbody>
              {a.pillars.map((p) => (
                <tr key={p.key} className="border-b last:border-b-0">
                  <td className="w-40 py-1.5 font-mono text-xs font-bold uppercase">{p.name}</td>
                  <td className="w-14 py-1.5 font-mono">{p.score.toFixed(1)}</td>
                  <td className="py-1.5 text-xs">{p.expert}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </MemoSection>
        <MemoSection n="3" title="Thị trường & cạnh tranh">
          TAM {fmtUSD(a.market.tam)} · SAM {fmtUSD(a.market.sam)} · SOM {fmtUSD(a.market.som)}. {a.market.method} Đối thủ chính:{" "}
          {a.competitors.filter((c) => c.type !== "status-quo" && !c.self).map((c) => `${c.name} ($${c.price})`).join(", ")}.
        </MemoSection>
        <MemoSection n="4" title="Unit economics">
          Giá ${a.ue.price} · GM {fmtPct(a.ue.grossMargin)} · churn {fmtPct(a.ue.monthlyChurn, 1)}/tháng · CAC ${a.ue.cac} → LTV {fmtUSD(ue.ltv)}, LTV/CAC {ue.ltvCac.toFixed(1)}x, payback {ue.paybackMonths.toFixed(1)} tháng, NRR {fmtPct(ue.nrr)}.
        </MemoSection>
        <MemoSection n="5" title="Rủi ro chính">
          <ol className="list-inside list-decimal space-y-1">
            {risks.map((r) => (
              <li key={r.id}>
                <b>{r.title}</b> — giảm thiểu: {r.mitigation}
              </li>
            ))}
          </ol>
        </MemoSection>
        <MemoSection n="6" title="Khuyến nghị">
          {a.votes.find((v) => v.member === "Managing Partner")?.reason}. Hướng pivot đề xuất: <b>{best.title}</b> ({best.total}/100). Điều kiện dừng:{" "}
          {a.killCriteria.map((k) => `${k.metric} (${k.deadline})`).join("; ")}.
        </MemoSection>
        <p className="border-t pt-3 font-mono text-[10px] text-muted-foreground">Tạo bởi hệ thống multi-agent VCDD. Tài liệu tham khảo, không phải tư vấn đầu tư.</p>
      </section>

      {/* ───────── LEAN CANVAS ───────── */}
      <section className="space-y-3 print:break-after-page">
        <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Lean Canvas · điền tự động từ Idea Brief</div>
        <div className="grid grid-cols-5 grid-rows-[auto_auto_auto] gap-px border bg-border text-sm">
          {canvas.map((c) => (
            <div key={c.k} className={`bg-card p-3 ${c.cls ?? ""}`}>
              <div className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-widest">{c.title}</div>
              <div className="text-xs leading-relaxed">{c.body}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function MemoSection({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[32px_1fr] gap-2">
      <div className="font-mono text-sm font-bold text-muted-foreground">{n}.</div>
      <div>
        <h2 className="mb-1 font-mono text-sm font-bold uppercase tracking-wider">{title}</h2>
        <div className="text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
