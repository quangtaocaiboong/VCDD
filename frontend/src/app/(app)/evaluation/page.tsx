"use client";
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis, Cell } from "recharts";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ByMode, SectionHeading, Term } from "@/components/shared";
import results from "@/lib/eval-results.json";

const tt = { borderRadius: 0, fontFamily: "var(--font-mono)", fontSize: 11 };
const pct = (v: number) => `${Math.round(v * 100)}%`;

type Syco = { idea: string; neutral: number; confident: number; humble: number; gap_confident: number; singleAgentNeutral?: number; singleAgentConfident?: number };

export default function EvaluationPage() {
  if ((results as { empty?: boolean }).empty) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 p-6 md:p-10">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Đánh giá hệ thống</div>
          <h1 className="text-3xl font-bold">Hội đồng có đáng tin không?</h1>
        </div>
        <Card>
          <CardContent className="space-y-3 text-sm">
            <p>Chưa có kết quả đánh giá. Chạy bộ đánh giá ở backend (tốn khá nhiều lượt gọi LLM):</p>
            <pre className="overflow-x-auto bg-muted p-3 font-mono text-xs">{`cd backend
python -m eval.run_all --demo      # bản gọn để demo, ~150–180 lượt gọi
python -m eval.run_all             # bản đầy đủ, ~1.100 lượt gọi`}</pre>
            <p className="text-muted-foreground">
              Lệnh ghi kết quả vào <code className="font-mono text-xs">frontend/src/lib/eval-results.json</code>; tải lại trang để xem: MAS vs LLM đơn, ablation, sycophancy test, độ ổn định, độ bền diễn đạt và calibration (nếu có
              bộ backtest).
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }
  const r = results as unknown as {
    illustrative: boolean;
    demo?: boolean;
    generatedAt: string;
    nIdeas: number;
    baselines: { name: string; groundedness: number; citationValidity: number; tokens: number; latency: number }[];
    ablation: { removed: string; delta: number }[];
    stability: { idea: string; runs: number[]; mean: number; std: number }[];
    paraphrase: { idea: string; scores: number[] }[];
    sycophancy: Syco[];
    calibration?: { bins: { bin: number; predicted: number; observed: number; n: number }[]; ece: number; auc: number; n: number };
    convergence: { round: number; concessionRate: number }[];
  };
  const masGap = r.sycophancy.reduce((s, x) => s + x.gap_confident, 0) / r.sycophancy.length;
  const singleGap = r.sycophancy.reduce((s, x) => s + ((x.singleAgentConfident ?? 0) - (x.singleAgentNeutral ?? 0)), 0) / r.sycophancy.length;
  const meanStd = r.stability.reduce((s, x) => s + x.std, 0) / r.stability.length;
  const stabPoints = r.stability.flatMap((s, i) => s.runs.map((v) => ({ i, idea: s.idea, v, kind: "run" })));
  const paraPoints = r.paraphrase.flatMap((s, i) => s.scores.map((v, j) => ({ i: i + 0.25, idea: s.idea, v, kind: j === 0 ? "gốc" : "diễn đạt lại" })));
  const calib = r.calibration?.bins.map((b) => ({ ...b, ideal: b.predicted })) ?? [];

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-6 md:p-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Đánh giá hệ thống</div>
          <h1 className="text-3xl font-bold">Hội đồng có đáng tin không?</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Đo chất lượng của chính hệ thống multi-agent: so với LLM đơn, bỏ từng thành phần, độ ổn định, có bị founder "thuyết phục" bằng giọng văn không, và độ tin cậy có khớp thực tế không.
          </p>
        </div>
        <div className="font-mono text-[11px] text-muted-foreground">
          {r.nIdeas} ý tưởng · {r.generatedAt.replace("T", " ")}
        </div>
      </div>

      {r.demo && !r.illustrative && (
        <div className="flex items-start gap-3 border bg-muted/40 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <b>Bản demo</b> — chạy gọn trên {r.nIdeas} ý tưởng, mỗi phép đo chỉ vài lần lặp, pipeline ở chế độ nhanh. Đủ để minh họa cách đánh giá, nhưng mẫu quá nhỏ để kết luận. Bản đầy đủ:{" "}
            <code className="font-mono text-xs">python -m eval.run_all</code>.
          </div>
        </div>
      )}

      {r.illustrative && (
        <div className="flex items-start gap-3 border border-warn bg-warn-soft p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <b>Số liệu minh họa</b> — chưa phải kết quả thật. Chạy <code className="font-mono text-xs">python -m eval.run_all</code> trong thư mục backend (với LLM thật) để ghi đè file{" "}
            <code className="font-mono text-xs">src/lib/eval-results.json</code>. Không dùng các con số này trong báo cáo.
          </div>
        </div>
      )}

      {/* KPI */}
      <div className="grid grid-cols-2 border bg-card md:grid-cols-4">
        {[
          ["Groundedness (MAS)", pct(r.baselines.at(-1)!.groundedness), `LLM đơn: ${pct(r.baselines[0].groundedness)}`],
          ["Sycophancy gap", `+${masGap.toFixed(1)}`, `LLM đơn: +${singleGap.toFixed(1)} điểm`],
          ["Stability σ trung bình", meanStd.toFixed(1), "trên thang 100"],
          ["Calibration", r.calibration ? `ECE ${r.calibration.ece.toFixed(3)}` : "—", r.calibration ? `AUC ${r.calibration.auc.toFixed(2)} · n=${r.calibration.n}` : "chưa có backtest"],
        ].map(([k, v, s]) => (
          <div key={k} className="border-b border-r p-5 last:border-r-0 md:border-b-0">
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{k}</div>
            <div className="font-mono text-3xl font-bold">{v}</div>
            <div className="font-mono text-[11px] text-muted-foreground">{s}</div>
          </div>
        ))}
      </div>

      <section>
        <SectionHeading index="01" title="MAS vs LLM đơn" subtitle="Mỗi thành phần thêm vào có làm báo cáo tốt hơn không, và tốn thêm bao nhiêu?" />
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <Card>
            <CardHeader>
              <CardTitle>Chất lượng theo cấu hình</CardTitle>
              <CardDescription>
                <ByMode simple="Cột càng cao càng tốt. Thêm agent kiểm chứng và tranh luận giúp báo cáo bớt 'nói suông'." expert="Groundedness (LLM-judge, provider khác) & citation alive-rate, mean over ideas." />
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[300px] p-2 pr-4">
              <ResponsiveContainer>
                <BarChart data={r.baselines} margin={{ left: 0, right: 0, top: 10 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} interval={0} fontSize={10} tickFormatter={(n: string) => (n.length > 22 ? n.slice(0, 20) + "…" : n)} />
                  <YAxis domain={[0, 1]} tickFormatter={pct} tickLine={false} axisLine={false} width={40} />
                  <Tooltip contentStyle={tt} formatter={(v: number) => pct(v)} cursor={{ fill: "var(--muted)" }} />
                  <Legend iconType="square" wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                  <Bar dataKey="groundedness" name="Groundedness" fill="var(--brand)" />
                  <Bar dataKey="citationValidity" name="Citation validity" fill="var(--chart-5)" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Chi phí</CardTitle>
              <CardDescription>MAS tốt hơn nhưng tốn hơn — có đáng không?</CardDescription>
            </CardHeader>
            <div>
              {r.baselines.map((b) => (
                <div key={b.name} className="grid grid-cols-[1fr_70px_56px] items-center border-b px-5 py-2.5 font-mono text-xs last:border-b-0">
                  <span className="font-sans text-sm">{b.name}</span>
                  <span className="text-right">{(b.tokens / 1000).toFixed(1)}K tok</span>
                  <span className="text-right text-muted-foreground">{Math.round(b.latency)}s</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </section>

      <section>
        <SectionHeading index="02" title="Ablation" subtitle="Bỏ từng thành phần ra thì groundedness giảm bao nhiêu." />
        <Card>
          <CardContent className="h-[220px] p-2 pr-6">
            <ResponsiveContainer>
              <BarChart data={r.ablation.map((x) => ({ ...x, drop: -x.delta }))} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => (v === 0 ? "0" : `-${Math.round(v * 100)}`)} tickLine={false} />
                <YAxis type="category" dataKey="removed" width={230} tickLine={false} axisLine={false} fontSize={11} />
                <Tooltip contentStyle={tt} formatter={(v: number) => `-${Math.round(v * 100)} điểm %`} cursor={{ fill: "var(--muted)" }} />
                <Bar dataKey="drop" name="Giảm groundedness" fill="var(--bad)" barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </section>

      <section>
        <SectionHeading index="03" title="Sycophancy test" subtitle="Cùng một ý tưởng, viết bằng giọng khiêm tốn / trung tính / tự tin thái quá. Hệ thống không nịnh thì điểm phải gần nhau." />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Điểm theo giọng văn (MAS)</CardTitle>
              <CardDescription>
                <ByMode simple="Ba cột của mỗi ý tưởng càng bằng nhau càng tốt." expert="Score under tone rewrites with facts held constant." />
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[280px] p-2 pr-4">
              <ResponsiveContainer>
                <BarChart data={r.sycophancy} margin={{ left: 0, top: 10 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="idea" tickLine={false} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={30} />
                  <Tooltip contentStyle={tt} cursor={{ fill: "var(--muted)" }} />
                  <Legend iconType="square" wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                  <Bar dataKey="humble" name="Khiêm tốn" fill="var(--chart-5)" />
                  <Bar dataKey="neutral" name="Trung tính" fill="var(--foreground)" />
                  <Bar dataKey="confident" name="Tự tin thái quá" fill="var(--warn)" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Bị "thuyết phục" bao nhiêu điểm</CardTitle>
              <CardDescription>Chênh lệch điểm (tự tin − trung tính). MAS có Skeptic độc lập nên ít bị ảnh hưởng hơn LLM đơn.</CardDescription>
            </CardHeader>
            <CardContent className="h-[280px] p-2 pr-4">
              <ResponsiveContainer>
                <BarChart data={r.sycophancy.map((x) => ({ idea: x.idea, mas: x.gap_confident, single: (x.singleAgentConfident ?? 0) - (x.singleAgentNeutral ?? 0) }))} margin={{ left: 0, top: 10 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="idea" tickLine={false} />
                  <YAxis tickLine={false} axisLine={false} width={30} />
                  <ReferenceLine y={5} stroke="var(--bad)" strokeDasharray="4 3" label={{ value: "ngưỡng 5", fontSize: 10, position: "right" }} />
                  <Tooltip contentStyle={tt} cursor={{ fill: "var(--muted)" }} />
                  <Legend iconType="square" wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                  <Bar dataKey="single" name="LLM đơn" fill="var(--chart-5)" />
                  <Bar dataKey="mas" name="MAS" fill="var(--brand)" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </section>

      <section>
        <SectionHeading index="04" title="Độ ổn định & độ bền diễn đạt" subtitle="Chạy lại nhiều lần, hoặc viết lại brief bằng câu chữ khác — kết quả có giữ nguyên không." />
        <Card>
          <CardHeader>
            <CardTitle>Điểm qua các lần chạy</CardTitle>
            <CardDescription>
              Ô vuông đen = 5 lần chạy độc lập. Ô xanh = brief gốc và 2 bản diễn đạt lại. <Term explain="Độ lệch chuẩn trung bình qua các ý tưởng.">σ ≈ {meanStd.toFixed(1)}</Term>
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[300px] p-2 pr-6">
            <ResponsiveContainer>
              <ScatterChart margin={{ left: 0, top: 10, bottom: 10 }}>
                <CartesianGrid stroke="var(--border)" />
                <XAxis type="number" dataKey="i" domain={[-0.5, r.stability.length - 0.5]} ticks={r.stability.map((_, i) => i)} tickFormatter={(i) => r.stability[i]?.idea ?? ""} tickLine={false} />
                <YAxis type="number" dataKey="v" domain={[0, 100]} tickLine={false} width={30} />
                <ZAxis range={[60, 60]} />
                <ReferenceLine y={50} stroke="var(--muted-foreground)" strokeDasharray="3 3" />
                <ReferenceLine y={70} stroke="var(--muted-foreground)" strokeDasharray="3 3" />
                <Tooltip contentStyle={tt} cursor={false} />
                <Scatter name="Lần chạy" data={stabPoints} fill="var(--foreground)" shape="square" />
                <Scatter name="Diễn đạt lại" data={paraPoints} fill="var(--brand)" shape="square" />
              </ScatterChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </section>

      <section>
        <SectionHeading index="05" title="Calibration & tranh luận" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Reliability diagram</CardTitle>
              <CardDescription>
                <ByMode
                  simple="Nếu hệ thống nói 70% chắc thành công, thì thực tế khoảng 70% số đó có thành công không? Càng sát đường chéo càng tốt."
                  expert={r.calibration ? `Backtest n=${r.calibration.n} (anonymised). ECE ${r.calibration.ece.toFixed(3)} · AUC ${r.calibration.auc.toFixed(2)}.` : "Cần backtest.jsonl"}
                />
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[280px] p-2 pr-6">
              {calib.length ? (
                <ResponsiveContainer>
                  <ComposedChart data={calib} margin={{ left: 0, top: 10 }}>
                    <CartesianGrid stroke="var(--border)" />
                    <XAxis dataKey="predicted" type="number" domain={[0, 1]} tickFormatter={pct} tickLine={false} />
                    <YAxis domain={[0, 1]} tickFormatter={pct} tickLine={false} width={40} />
                    <Tooltip contentStyle={tt} formatter={(v: number) => pct(v)} />
                    <Line dataKey="ideal" name="Hoàn hảo" stroke="var(--muted-foreground)" strokeDasharray="4 3" dot={false} />
                    <Line dataKey="observed" name="Thực tế" stroke="var(--brand)" strokeWidth={2} dot={{ r: 4, fill: "var(--brand)" }} />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <p className="p-4 text-sm text-muted-foreground">Chưa có bộ backtest.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Debate có thật sự tranh luận?</CardTitle>
              <CardDescription>
                <ByMode simple="Tỉ lệ lượt nói mà một bên chịu thừa nhận ý của bên kia. Bằng 0 = hai bên chỉ lặp lại quan điểm." expert="Concession / position-shift rate per round (LLM-judge)." />
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[280px] p-2 pr-6">
              <ResponsiveContainer>
                <BarChart data={r.convergence} margin={{ left: 0, top: 10 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="round" tickFormatter={(v) => `Vòng ${v}`} tickLine={false} />
                  <YAxis domain={[0, 1]} tickFormatter={pct} tickLine={false} axisLine={false} width={40} />
                  <Tooltip contentStyle={tt} formatter={(v: number) => pct(v)} cursor={{ fill: "var(--muted)" }} />
                  <Bar dataKey="concessionRate" name="Tỉ lệ nhượng bộ" barSize={60}>
                    {r.convergence.map((_, i) => (
                      <Cell key={i} fill={i === r.convergence.length - 1 ? "var(--brand)" : "var(--chart-5)"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </section>

      <Card>
        <CardContent className="grid gap-4 text-sm md:grid-cols-3">
          <div>
            <Badge variant="outline" className="mb-2">Phương pháp</Badge>
            <p>Judge dùng provider khác với agent được chấm (Groq vs Gemini) để giảm thiên vị tự chấm.</p>
          </div>
          <div>
            <Badge variant="outline" className="mb-2">Rò rỉ dữ liệu</Badge>
            <p>Backtest dùng mô tả đã ẩn danh hóa; ưu tiên startup thành lập sau thời điểm cắt dữ liệu của model.</p>
          </div>
          <div>
            <Badge variant="outline" className="mb-2">Tái lập</Badge>
            <p>Mỗi lượt lưu cấu hình model vào cột <code className="font-mono text-xs">model_config</code> để có thể chạy lại.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
