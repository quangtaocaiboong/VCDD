"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Bot, CircleHelp, GitBranch, Loader2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { agentFetch } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import type { IdeaBrief, Pivot, Stage } from "@/lib/types";

type Field = { id: string; label: string; why: string; placeholder: string; long?: boolean; allowUnknown?: boolean; numeric?: boolean };

const steps: { title: string; fields: Field[] }[] = [
  {
    title: "Sản phẩm",
    fields: [
      { id: "title", label: "Tên dự án", why: "Để bạn tìm lại trong danh sách dự án.", placeholder: "Ví dụ: ShiftFlow" },
      {
        id: "one_liner",
        label: "Mô tả sản phẩm trong 1–2 câu",
        why: "Ép giá trị cốt lõi thành một câu — mọi agent đều dùng.",
        placeholder: "[Tên] giúp [ai] [làm việc gì] trong [bao lâu / tốt hơn thế nào] thay vì [cách hiện tại].",
        long: true,
      },
    ],
  },
  {
    title: "Khách hàng",
    fields: [
      { id: "customer", label: "Ai là khách hàng cụ thể nhất?", why: "Không có tệp khách rõ thì không tính được thị trường.", placeholder: "Vai trò, quy mô công ty, ngành — càng hẹp càng tốt" },
      { id: "geography", label: "Thị trường mục tiêu", why: "Ảnh hưởng quy mô, giá và đối thủ.", placeholder: "Việt Nam / Đông Nam Á / toàn cầu" },
    ],
  },
  {
    title: "Vấn đề",
    fields: [
      { id: "alternative", label: "Hiện họ đang giải quyết bằng cách nào?", why: "Đây là đối thủ thật sự. 'Bỏ qua' = vấn đề chưa đủ đau.", placeholder: "Excel, thuê người, công cụ X, hoặc bỏ qua" },
      { id: "pain", label: "Vì sao cách hiện tại chưa ổn? Họ mất gì?", why: "Phân biệt 'thuốc giảm đau' với 'vitamin'.", placeholder: "Mất bao nhiêu giờ, bao nhiêu tiền, rủi ro gì — càng có số càng tốt", long: true, allowUnknown: true },
    ],
  },
  {
    title: "Kinh doanh",
    fields: [
      { id: "pricing", label: "Dự định thu tiền thế nào, khoảng bao nhiêu?", why: "Cơ sở cho unit economics.", placeholder: "Ví dụ: $29 / người dùng / tháng, công ty trả", allowUnknown: true },
      { id: "new_customers_per_month", label: "Kỳ vọng có bao nhiêu khách mới mỗi tháng?", why: "Dùng cho dự phóng doanh thu và 'ngược từ mục tiêu'.", placeholder: "Ví dụ: 5", allowUnknown: true, numeric: true },
      { id: "fixed_costs_monthly", label: "Chi phí cố định mỗi tháng (USD)", why: "Lương, server, văn phòng — dùng để tính hòa vốn.", placeholder: "Ví dụ: 4000", allowUnknown: true, numeric: true },
      { id: "cash_on_hand", label: "Tiền mặt hiện có (USD)", why: "Dùng để tính runway.", placeholder: "Ví dụ: 30000", allowUnknown: true, numeric: true },
    ],
  },
  {
    title: "Đội ngũ",
    fields: [{ id: "team", label: "Đội ngũ có lợi thế gì?", why: "Founder–market fit và rủi ro thực thi.", placeholder: "Kinh nghiệm ngành, kỹ thuật, mạng lưới khách hàng", long: true, allowUnknown: true }],
  },
];

const stages: { id: Stage; label: string; hint: string }[] = [
  { id: "idea", label: "Ý tưởng", hint: "Chưa có sản phẩm" },
  { id: "mvp", label: "MVP", hint: "Đang làm / có bản thử" },
  { id: "users", label: "Có người dùng", hint: "Chưa thu tiền" },
  { id: "revenue", label: "Có doanh thu", hint: "Đã có khách trả tiền" },
];

type IntakeResp = { brief: IdeaBrief; completeness_score: number; follow_up_questions: string[]; follow_up_reasons: string[] };

const schema = z.object({
  title: z.string().trim().min(2, "Đặt tên cho dự án"),
  one_liner: z.string().trim().min(20, "Mô tả quá ngắn — thêm ai, làm gì, khác gì"),
});

export default function NewAnalysisPage() {
  return (
    <Suspense>
      <NewAnalysis />
    </Suspense>
  );
}

function NewAnalysis() {
  const router = useRouter();
  const params = useSearchParams();
  const fromId = params.get("from");
  const pivotId = params.get("pivot");

  const total = steps.length + 2;
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [unknown, setUnknown] = useState<Record<string, boolean>>({});
  const [stage, setStage] = useState<Stage>("idea");
  const [traction, setTraction] = useState({ users: "", mrr: "", churn: "", cac: "" });
  const [intake, setIntake] = useState<IntakeResp | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<"fast" | "full">("fast");
  const [parent, setParent] = useState<{ projectId: string; versionId: string; version: number; title: string; pivot?: Pivot } | null>(null);

  // Phiên bản mới từ một báo cáo cũ (nút "Tạo phiên bản v2" trong Strategy Lab)
  useEffect(() => {
    if (!fromId) return;
    const supabase = createClient();
    supabase
      .from("analyses")
      .select("report, idea_versions!inner(id, version, project_id, brief, projects!inner(title))")
      .eq("id", fromId)
      .single()
      .then(({ data }) => {
        if (!data) return;
        const iv = data.idea_versions as unknown as { id: string; version: number; project_id: string; brief: IdeaBrief; projects: { title: string } };
        const pivot = ((data.report as { pivots?: Pivot[] })?.pivots ?? []).find((p) => p.id === pivotId);
        const b = iv.brief;
        setParent({ projectId: iv.project_id, versionId: iv.id, version: iv.version, title: iv.projects.title, pivot });
        setStage(b.stage);
        setValues({
          title: iv.projects.title,
          one_liner: b.one_liner ?? "",
          customer: [b.target_customer?.role, b.target_customer?.company_size, b.target_customer?.industry].filter(Boolean).join(", "),
          geography: b.target_customer?.geography ?? "",
          alternative: b.problem?.current_alternative ?? "",
          pain: [b.problem?.description, b.problem?.pain_cost].filter(Boolean).join(". "),
          pricing: [b.business_model?.price_point, b.business_model?.pricing_model].filter(Boolean).join(", "),
          new_customers_per_month: b.finance?.new_customers_per_month?.toString() ?? "",
          fixed_costs_monthly: b.finance?.fixed_costs_monthly?.toString() ?? "",
          cash_on_hand: b.finance?.cash_on_hand?.toString() ?? "",
          team: b.team_advantage ?? "",
        });
        setTraction({
          users: b.traction?.users?.toString() ?? "",
          mrr: b.traction?.mrr?.toString() ?? "",
          churn: b.traction?.churn?.toString() ?? "",
          cac: b.traction?.cac?.toString() ?? "",
        });
      });
  }, [fromId, pivotId]);

  const filled = useMemo(() => {
    const all = steps.flatMap((s) => s.fields);
    return all.filter((f) => (values[f.id] ?? "").trim().length > 0 || unknown[f.id]).length / all.length;
  }, [values, unknown]);

  function rawAnswers(extra?: Record<string, unknown>) {
    const v = (k: string) => (unknown[k] ? "Chưa biết" : values[k]?.trim() || null);
    return {
      one_liner: v("one_liner"),
      customer: v("customer"),
      geography: v("geography"),
      alternative: v("alternative"),
      pain: v("pain"),
      pricing: v("pricing"),
      new_customers_per_month: v("new_customers_per_month"),
      fixed_costs_monthly: v("fixed_costs_monthly"),
      cash_on_hand: v("cash_on_hand"),
      team: v("team"),
      stage,
      traction: stage === "users" || stage === "revenue" ? traction : null,
      pivot_huong_moi: parent?.pivot ? { loai: parent.pivot.type, mo_ta: parent.pivot.description } : undefined,
      ...extra,
    };
  }

  async function next() {
    setError(null);
    if (step === 0) {
      const r = schema.safeParse({ title: values.title ?? "", one_liner: values.one_liner ?? "" });
      if (!r.success) return setError(r.error.issues[0].message);
    }
    if (step === steps.length) {
      // vào bước follow-up: gọi Intake Agent thật
      setBusy("Intake Agent đang đọc câu trả lời…");
      try {
        const res = await agentFetch<IntakeResp>("/intake", { answers: rawAnswers() });
        setIntake(res);
        setAnswers(res.follow_up_questions.map(() => ""));
      } catch (e) {
        setBusy(null);
        return setError((e as Error).message);
      }
      setBusy(null);
    }
    setStep((s) => Math.min(s + 1, total - 1));
  }

  async function run() {
    setError(null);
    try {
      let brief = intake!.brief;
      const qa = intake!.follow_up_questions.map((q, i) => ({ hoi: q, tra_loi: answers[i] })).filter((x) => x.tra_loi?.trim());
      if (qa.length) {
        setBusy("Cập nhật brief với câu trả lời bổ sung…");
        const res = await agentFetch<IntakeResp>("/intake", { answers: rawAnswers({ cau_hoi_bo_sung: qa }) });
        brief = { ...res.brief, completeness_score: res.completeness_score };
      } else {
        brief = { ...brief, completeness_score: intake!.completeness_score };
      }
      setBusy("Tạo phân tích…");
      const supabase = createClient();
      let projectId = parent?.projectId;
      if (!projectId) {
        const { data, error } = await supabase.from("projects").insert({ title: values.title.trim() }).select("id").single();
        if (error) throw error;
        projectId = data.id;
      } else {
        await supabase.from("projects").update({ updated_at: new Date().toISOString() }).eq("id", projectId);
      }
      const { data: last } = await supabase.from("idea_versions").select("version").eq("project_id", projectId).order("version", { ascending: false }).limit(1);
      const version = (last?.[0]?.version ?? 0) + 1;
      const { data: iv, error: e2 } = await supabase
        .from("idea_versions")
        .insert({ project_id: projectId, version, brief, parent_id: parent?.versionId ?? null, pivot_type: parent?.pivot?.title ?? null })
        .select("id")
        .single();
      if (e2) throw e2;
      const { data: an, error: e3 } = await supabase.from("analyses").insert({ version_id: iv.id, status: "queued" }).select("id").single();
      if (e3) throw e3;
      setBusy("Khởi động hội đồng…");
      await agentFetch(`/analyses/${an.id}/run`, { profile });
      router.push(`/analysis/${an.id}`);
    } catch (e) {
      setBusy(null);
      setError((e as { message?: string }).message ?? String(e));
    }
  }

  const isStageStep = step === steps.length;
  const isFollowUp = step === steps.length + 1;

  return (
    <div className="mx-auto grid max-w-6xl gap-8 p-6 md:p-10 lg:grid-cols-[1fr_280px]">
      <div className="space-y-6">
        {parent && (
          <div className="flex items-start gap-3 border border-brand/40 bg-brand-soft p-4 text-sm">
            <GitBranch className="mt-0.5 size-4 shrink-0 text-brand" />
            <div>
              <b>Phiên bản v{parent.version + 1} của “{parent.title}”</b>
              {parent.pivot && (
                <p className="mt-1">
                  Hướng pivot: <b>{parent.pivot.title}</b> — {parent.pivot.description}. Sửa câu trả lời bên dưới cho khớp với hướng mới.
                </p>
              )}
            </div>
          </div>
        )}
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            Bước {step + 1} / {total}
          </div>
          <h1 className="text-3xl font-bold">{isStageStep ? "Giai đoạn & số liệu" : isFollowUp ? "Agent hỏi thêm" : steps[step].title}</h1>
        </div>

        <div className="flex gap-1">
          {Array.from({ length: total }).map((_, i) => (
            <div key={i} className={cn("h-1 flex-1", i <= step ? "bg-primary" : "bg-secondary")} />
          ))}
        </div>

        {!isStageStep && !isFollowUp && (
          <div className="space-y-6">
            {steps[step].fields.map((f) => (
              <div key={f.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor={f.id}>{f.label}</Label>
                  {f.allowUnknown && (
                    <button
                      onClick={() => setUnknown((u) => ({ ...u, [f.id]: !u[f.id] }))}
                      className={cn("flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider", unknown[f.id] ? "border-warn bg-warn-soft" : "text-muted-foreground")}
                    >
                      <CircleHelp className="size-3" /> Chưa biết
                    </button>
                  )}
                </div>
                {!f.numeric ? (
                  // Ô chữ: tự giãn theo nội dung, tới giới hạn dòng thì cuộn. Tên dự án 1 dòng, không cho xuống dòng.
                  <Textarea
                    id={f.id}
                    minRows={f.id === "title" ? 1 : f.long ? 3 : 2}
                    maxRows={f.id === "title" ? 2 : f.long ? 8 : 5}
                    disabled={unknown[f.id] || (f.id === "title" && !!parent)}
                    placeholder={f.placeholder}
                    value={values[f.id] ?? ""}
                    onKeyDown={f.id === "title" ? (e) => e.key === "Enter" && e.preventDefault() : undefined}
                    onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                  />
                ) : (
                  <Input
                    id={f.id}
                    inputMode="decimal"
                    disabled={unknown[f.id]}
                    placeholder={f.placeholder}
                    value={values[f.id] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                  />
                )}
                <p className="font-mono text-[11px] text-muted-foreground">{unknown[f.id] ? "→ Sẽ được ghi là giả định chưa kiểm chứng và đưa vào Kế hoạch kiểm chứng." : `Vì sao hỏi: ${f.why}`}</p>
              </div>
            ))}
          </div>
        )}

        {isStageStep && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-px border bg-border md:grid-cols-4">
              {stages.map((s) => (
                <button key={s.id} onClick={() => setStage(s.id)} className={cn("bg-card p-4 text-left transition-colors", stage === s.id && "bg-primary text-primary-foreground")}>
                  <div className="font-mono text-xs font-bold uppercase tracking-wider">{s.label}</div>
                  <div className={cn("text-xs", stage === s.id ? "opacity-70" : "text-muted-foreground")}>{s.hint}</div>
                </button>
              ))}
            </div>
            {(stage === "users" || stage === "revenue") && (
              <div className="grid gap-4 border p-5 md:grid-cols-2">
                {(
                  [
                    ["users", "Số khách / người dùng", "120"],
                    ["mrr", "MRR (USD)", "2400"],
                    ["churn", "Churn tháng (%)", "3"],
                    ["cac", "CAC (USD)", "300"],
                  ] as const
                ).map(([k, l, ph]) => (
                  <div key={k} className="space-y-2">
                    <Label>{l}</Label>
                    <Input inputMode="decimal" placeholder={ph} value={traction[k]} onChange={(e) => setTraction((t) => ({ ...t, [k]: e.target.value }))} />
                  </div>
                ))}
              </div>
            )}
            <p className="font-mono text-[11px] text-muted-foreground">Supervisor dùng giai đoạn để chọn bộ phân tích phù hợp — ý tưởng sẽ không bị chấm theo số liệu doanh thu.</p>
          </div>
        )}

        {isFollowUp && intake && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 border bg-muted/40 p-4">
              <Bot className="mt-0.5 size-4 shrink-0" />
              <p className="text-sm">
                Brief đạt <b className="font-mono">{intake.completeness_score.toFixed(2)}</b> độ hoàn chỉnh.{" "}
                {intake.follow_up_questions.length
                  ? `Intake Agent cần làm rõ ${intake.follow_up_questions.length} điểm trước khi chạy hội đồng (có thể bỏ trống).`
                  : "Đủ thông tin để chạy hội đồng."}
              </p>
            </div>
            {intake.follow_up_questions.map((q, i) => (
              <div key={i} className="space-y-2">
                {intake.follow_up_reasons?.[i] && <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{intake.follow_up_reasons[i]}</div>}
                <Label className="text-sm font-medium normal-case tracking-normal">{q}</Label>
                <Textarea minRows={3} maxRows={8} value={answers[i] ?? ""} onChange={(e) => setAnswers((a) => a.map((x, j) => (j === i ? e.target.value : x)))} placeholder="Trả lời bằng một ví dụ cụ thể gần đây…" />
              </div>
            ))}
            <div className="space-y-2 border-t pt-5">
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Chế độ chạy</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ["fast", "Nhanh · demo", "~15 lượt gọi LLM, 1 vòng tranh luận, Fact Checker theo luật, chấm điểm 1 lần."],
                    ["full", "Đầy đủ", "~20–25 lượt gọi LLM, Fact Checker có vòng phản hồi, tranh luận 2–3 vòng (dừng khi hội tụ), chấm điểm 3 lần để đo độ ổn định."],
                  ] as const
                ).map(([k, t, d]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setProfile(k)}
                    className={cn("border p-3 text-left text-sm transition-colors", profile === k ? "border-foreground bg-muted" : "hover:bg-muted/50")}
                  >
                    <div className="font-mono text-xs font-bold uppercase">{t}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{d}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {error && <p className="border border-bad/40 bg-bad-soft p-3 font-mono text-xs">{error}</p>}

        <div className="flex justify-between border-t pt-5">
          <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || !!busy}>
            <ArrowLeft /> Quay lại
          </Button>
          {isFollowUp ? (
            <Button variant="brand" onClick={run} disabled={!!busy}>
              {busy ? <Loader2 className="animate-spin" /> : null} {busy ?? "Chạy hội đồng đầu tư"} {!busy && <ArrowRight />}
            </Button>
          ) : (
            <Button onClick={next} disabled={!!busy}>
              {busy ? <Loader2 className="animate-spin" /> : null} {busy ?? "Tiếp"} {!busy && <ArrowRight />}
            </Button>
          )}
        </div>
      </div>

      <aside className="space-y-4">
        <Card>
          <CardContent className="space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Đã trả lời</div>
            <div className="font-mono text-3xl font-bold">{Math.round(filled * 100)}%</div>
            <Progress value={filled * 100} indicatorClassName={filled >= 0.75 ? "bg-good" : "bg-warn"} />
            <p className="text-xs text-muted-foreground">Trước khi chạy, Intake Agent chấm độ hoàn chỉnh và hỏi thêm tối đa 3 câu.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 text-xs">
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Mẹo trả lời</div>
            <p>
              Nói về <b>hành vi đã xảy ra</b>, không phải dự đoán. &quot;Tuần trước quản lý mất 5 giờ&quot; tốt hơn &quot;khách sẽ thích&quot;.
            </p>
            <p>
              Không biết thì bấm <b>Chưa biết</b> — đừng đoán. Hệ thống sẽ biến nó thành thí nghiệm cần làm.
            </p>
            <p>Một lượt phân tích gọi LLM khoảng 15–25 lần tùy chế độ, mất vài phút trên free tier.</p>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
