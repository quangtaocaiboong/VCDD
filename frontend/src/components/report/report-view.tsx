"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FileText, GitBranch, Loader2, MessageCircleQuestion, Scale } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { agentFetch } from "@/lib/api";
import type { Assumption } from "@/lib/types";
import { rescore } from "@/lib/scoring";
import { AskProvider, useAsk } from "./ask-panel";
import { CommentsButton, ShareButton } from "./collaboration";
import { Comps, EvidenceHeatmap, KillCriteria, ScoreRuns } from "./overview-extras";
import { Versions } from "./versions";
import { QualityStrip } from "./quality";
import type { Analysis } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SectionHeading, ByMode } from "@/components/shared";
import { VerdictHero } from "./verdict-hero";
import { Scorecard } from "./scorecard";
import { CompetitorMap, MarketSizing } from "./market";
import { UnitEconomics } from "./unit-economics";
import { Committee } from "./committee";
import { RiskMatrix } from "./risks";
import { Assumptions } from "./assumptions";
import { StrategyLab } from "./strategy-lab";
import { AgentTrace } from "./agent-trace";

const stageLabel = { idea: "Ý tưởng", mvp: "MVP", users: "Có người dùng", revenue: "Có doanh thu" };

type Props = { a: Analysis; readOnly?: boolean; shareToken?: string; onChanged?: () => void };

export function ReportView({ a, readOnly = false, shareToken, onChanged }: Props) {
  return (
    <AskProvider a={a} disabled={readOnly}>
      <Report a={a} readOnly={readOnly} shareToken={shareToken} onChanged={onChanged} />
    </AskProvider>
  );
}

function Report({ a, readOnly, shareToken, onChanged }: Props) {
  const [tab, setTab] = useState("overview");
  const [assumptions, setAssumptions] = useState<Assumption[]>(a.assumptions);
  const [rescoring, setRescoring] = useState(false);
  const [rescoreMsg, setRescoreMsg] = useState<string | null>(null);
  const live = useMemo(() => rescore(a, assumptions), [a, assumptions]);
  const ask = useAsk();
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Lưu kết quả thí nghiệm vào Supabase (bảng experiments); ô kết quả được lưu sau 600ms ngừng gõ
  const update = (id: string, patch: Partial<Assumption>) => {
    setAssumptions((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    if (readOnly) return;
    clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(
      async () => {
        const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (patch.status) row.status = patch.status;
        if (patch.result !== undefined) row.result_note = patch.result;
        await createClient().from("experiments").update(row).eq("analysis_id", a.id).eq("assumption_id", id);
      },
      patch.result !== undefined ? 600 : 0,
    );
  };

  async function rescoreWithCommittee() {
    setRescoring(true);
    setRescoreMsg(null);
    try {
      const v = await agentFetch<{ overall: number; verdict: string; what_changed: string }>(`/analyses/${a.id}/rescore`);
      setRescoreMsg(`Hội đồng chấm lại: ${v.verdict} · ${v.overall}/100. ${v.what_changed}`);
      onChanged?.();
    } catch (e) {
      setRescoreMsg((e as Error).message);
    }
    setRescoring(false);
  }
  const versionLabel = a.versions.find((v) => v.analysisId === a.id)?.label.split(" · ")[0] ?? "v1";
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6 md:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Báo cáo · {versionLabel}</Badge>
            <Badge variant="outline">{stageLabel[a.brief.stage]}</Badge>
            {a.brief.target_customer?.geography && <Badge variant="outline">{a.brief.target_customer.geography}</Badge>}
            <span className="font-mono text-[11px] text-muted-foreground">
              {new Date(a.createdAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })} · {a.trace.length} bước agent
            </span>
          </div>
          <h1 className="text-2xl font-bold md:text-3xl">{a.title}</h1>
          <p className="max-w-3xl text-sm text-muted-foreground">{a.brief.one_liner}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!readOnly && (
            <Button variant="outline" size="sm" onClick={() => ask.open()}>
              <MessageCircleQuestion /> Hỏi hội đồng
            </Button>
          )}
          {!readOnly && (
            <Button variant="outline" size="sm" onClick={() => setTab("versions")}>
              <GitBranch /> Phiên bản
            </Button>
          )}
          <CommentsButton analysisId={a.id} shareToken={shareToken} initial={a.comments} sections={["Tổng quan", "Thị trường", "Tài chính", "Hội đồng", "Rủi ro & Giả định", "Strategy Lab"]} />
          {!readOnly && <ShareButton id={a.id} />}
          {!readOnly && (
          <Button size="sm" asChild>
            <Link href={`/analysis/${a.id}/memo`}>
              <FileText /> Memo · Canvas
            </Link>
          </Button>
          )}
        </div>
      </div>

      <VerdictHero a={a} live={live} />

      <Tabs value={tab} onValueChange={setTab}>
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="overview">Tổng quan</TabsTrigger>
            <TabsTrigger value="market">Thị trường</TabsTrigger>
            <TabsTrigger value="finance">Tài chính</TabsTrigger>
            <TabsTrigger value="committee">Hội đồng</TabsTrigger>
            <TabsTrigger value="risk">Rủi ro & Giả định</TabsTrigger>
            <TabsTrigger value="strategy">Strategy Lab</TabsTrigger>
            <TabsTrigger value="versions">Phiên bản</TabsTrigger>
            <TabsTrigger value="trace">Agent & Chất lượng</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview">
          <SectionHeading index="01" title="Scorecard" subtitle={<ByMode simple="Điểm mạnh, điểm yếu của ý tưởng trên 6 tiêu chí mà nhà đầu tư thường xem." expert="Six-pillar diligence framework, evidence-linked." />} />
          <div className="space-y-4">
            <Scorecard a={a} pillars={live.pillars} />
            <div className="grid gap-4 lg:grid-cols-2">
              <ScoreRuns a={a} live={live.overall} />
              <KillCriteria a={a} />
            </div>
            <EvidenceHeatmap a={a} pillars={a.pillars} />
          </div>
        </TabsContent>

        <TabsContent value="market" className="space-y-6">
          <SectionHeading index="02" title="Thị trường & Cạnh tranh" />
          <MarketSizing a={a} />
          <CompetitorMap a={a} />
          <Comps a={a} />
        </TabsContent>

        <TabsContent value="finance">
          <SectionHeading index="03" title="Unit Economics" subtitle={<ByMode simple="Mỗi khách hàng mang lại bao nhiêu tiền so với chi phí để có được họ." expert="Computed in code (Financial Modeler); LLM only narrates." />} />
          <UnitEconomics a={a} />
        </TabsContent>

        <TabsContent value="committee">
          <SectionHeading index="04" title="Investment Committee" />
          <Committee a={a} />
        </TabsContent>

        <TabsContent value="risk" className="space-y-6">
          <SectionHeading index="05" title="Rủi ro & Giả định" />
          <RiskMatrix a={a} />
          {!readOnly && assumptions.some((x) => x.status === "passed" || x.status === "failed") && (
            <div className="flex flex-wrap items-center justify-between gap-3 border bg-muted/40 p-4">
              <p className="text-sm">
                Điểm phía trên được ước tính tức thì theo công thức. Muốn hội đồng đọc kết quả thí nghiệm và <b>chấm lại chính thức</b>:
              </p>
              <Button size="sm" onClick={rescoreWithCommittee} disabled={rescoring}>
                {rescoring ? <Loader2 className="animate-spin" /> : <Scale />} Chấm lại bằng hội đồng
              </Button>
              {rescoreMsg && <p className="w-full font-mono text-xs">{rescoreMsg}</p>}
            </div>
          )}
          <Assumptions assumptions={assumptions} pillars={a.pillars} onChange={readOnly ? () => {} : update} />
        </TabsContent>

        <TabsContent value="strategy">
          <SectionHeading index="06" title="Strategy Lab" subtitle="Đề xuất pivot theo khung Lean Startup, mỗi phương án được hội đồng chấm lại độc lập." />
          <StrategyLab a={a} readOnly={readOnly} />
        </TabsContent>

        <TabsContent value="versions">
          <SectionHeading index="07" title="So sánh phiên bản" subtitle="Mỗi lần sửa ý tưởng hoặc chọn một hướng pivot là một phiên bản mới." />
          <Versions a={a} />
        </TabsContent>

        <TabsContent value="trace" className="space-y-4">
          <SectionHeading index="08" title="Agent & Chất lượng" subtitle="Hệ thống tự đánh giá độ tin cậy của chính báo cáo này." />
          <QualityStrip a={a} />
          <AgentTrace a={a} />
        </TabsContent>
      </Tabs>

      <p className="border-t pt-4 font-mono text-[10px] text-muted-foreground">
        Báo cáo do hệ thống multi-agent tạo ra, chỉ mang tính tham khảo — không phải tư vấn đầu tư. Số liệu có độ tin cậy dưới 60% được đánh dấu và cần kiểm chứng.
      </p>
    </div>
  );
}
