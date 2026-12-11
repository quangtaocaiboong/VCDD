"use client";
import { CartesianGrid, Label as RLabel, ReferenceArea, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import type { Analysis } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ByMode, ConfidencePill, Term } from "@/components/shared";
import { fmtUSD } from "@/lib/finance";

/** TAM/SAM/SOM dạng hình vuông lồng nhau — diện tích tỉ lệ log để vẫn nhìn thấy SOM */
export function MarketSizing({ a }: { a: Analysis }) {
  const { tam, sam, som } = a.market;
  // diện tích ∝ giá trị thật (căn bậc hai), có kích thước tối thiểu để còn nhìn thấy
  const scale = (v: number) => Math.max(Math.sqrt(v / tam), 0.12);
  const rows = [
    { key: "TAM", value: tam, label: "Toàn bộ thị trường", simple: "Nếu MỌI khách hàng có thể đều dùng", term: "Total Addressable Market — tổng doanh thu năm nếu chiếm 100% thị trường.", color: "var(--secondary)" },
    { key: "SAM", value: sam, label: "Thị trường phục vụ được", simple: "Phần bạn thực sự tiếp cận được (VN, đúng tệp)", term: "Serviceable Available Market — phần TAM khớp với sản phẩm, địa lý, kênh.", color: "color-mix(in oklch, var(--brand) 25%, white)" },
    { key: "SOM", value: som, label: "Mục tiêu 3 năm", simple: "Phần thực tế có thể giành trong 3 năm", term: "Serviceable Obtainable Market — phần SAM giành được với năng lực hiện tại.", color: "var(--brand)" },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quy mô thị trường</CardTitle>
        <CardDescription>
          <ByMode simple="Mỗi ô vuông là một vòng thị trường, từ rộng nhất đến thực tế nhất." expert="Bottom-up primary, top-down cross-check. Area ∝ log scale." />
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-[240px_1fr]">
        <div className="relative mx-auto aspect-square w-full max-w-[240px]">
          {rows.map((r) => {
            const s = scale(r.value) * 100;
            return (
              <div
                key={r.key}
                className="absolute bottom-0 left-0 flex items-start justify-end border border-foreground/20 p-1.5 font-mono text-[10px] font-bold"
                style={{ width: `${s}%`, height: `${s}%`, background: r.color, color: r.key === "SOM" ? "white" : "var(--foreground)" }}
              >
                {r.key}
              </div>
            );
          })}
        </div>
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.key} className="grid grid-cols-[52px_1fr_auto] items-baseline gap-3 border-b pb-3 last:border-b-0">
              <Term explain={r.term}>
                <span className="font-mono text-xs font-bold">{r.key}</span>
              </Term>
              <div className="text-sm">
                <ByMode simple={r.simple} expert={r.label} />
              </div>
              <div className="font-mono text-xl font-bold">
                {fmtUSD(r.value)}
                <span className="text-xs font-normal text-muted-foreground">/năm</span>
              </div>
            </div>
          ))}
          <div className="bg-muted/50 p-3 text-xs leading-relaxed">
            <ByMode simple={a.market.simple} expert={<><b className="font-mono">Method:</b> {a.market.method}</>} />
          </div>
          <div className="space-y-1">
            {a.market.evidence.map((e, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-muted-foreground">
                [{i + 1}] {e.claim} — {e.source} <ConfidencePill value={e.confidence} />
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const typeColor = { direct: "var(--bad)", indirect: "var(--warn)", "status-quo": "var(--muted-foreground)" } as const;

export function CompetitorMap({ a }: { a: Analysis }) {
  const data = a.competitors.map((c) => ({ ...c, self: !!c.self }));
  const maxPrice = Math.max(10, ...a.competitors.map((c) => c.price));
  const yMax = Math.ceil((maxPrice * 1.2) / 10) * 10;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Bản đồ định vị cạnh tranh</CardTitle>
        <CardDescription>
          <ByMode
            simple="Càng sang phải = càng chuyên cho đúng ngách. Càng lên cao = càng đắt. Góc phải-dưới là vị trí lý tưởng: chuyên sâu mà giá hợp lý."
            expert="Positioning: vertical specialization × price/location/month. Bubble = player; target quadrant = high-spec / mid-price."
          />
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="h-[380px]">
          <ResponsiveContainer>
            <ScatterChart margin={{ top: 10, right: 110, bottom: 30, left: 10 }}>
              <CartesianGrid stroke="var(--border)" />
              <ReferenceArea x1={7} x2={10} y1={0} y2={yMax * 0.45} fill="var(--good)" fillOpacity={0.08} stroke="var(--good)" strokeDasharray="3 3" />
              <XAxis type="number" dataKey="specialization" domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tickLine={false} stroke="var(--muted-foreground)">
                <RLabel value="Mức chuyên sâu cho ngách →" position="insideBottom" offset={-18} className="font-mono" fontSize={11} />
              </XAxis>
              <YAxis type="number" dataKey="price" domain={[0, yMax]} tickLine={false} stroke="var(--muted-foreground)" tickFormatter={(v) => `$${v}`}>
                <RLabel value="Giá / tháng (USD)" angle={-90} position="insideLeft" fontSize={11} style={{ textAnchor: "middle" }} />
              </YAxis>
              <ZAxis range={[140, 140]} />
              <Tooltip
                cursor={false}
                content={({ payload }) =>
                  payload?.[0] ? (
                    <div className="border bg-card p-2 font-mono text-[11px]">
                      <div className="font-bold">{payload[0].payload.name}</div>
                      <div>${payload[0].payload.price} · {payload[0].payload.note}</div>
                    </div>
                  ) : null
                }
              />
              <Scatter
                data={data}
                shape={(props: unknown) => {
                  const { cx, cy, payload } = props as { cx: number; cy: number; payload: (typeof data)[number] };
                  const fill = payload.self ? "var(--brand)" : typeColor[payload.type];
                  const s = payload.self ? 14 : 11;
                  return (
                    <g>
                      <rect x={cx - s / 2} y={cy - s / 2} width={s} height={s} fill={fill} stroke={payload.self ? "var(--foreground)" : "none"} strokeWidth={2} />
                      <text x={cx + s / 2 + 6} y={cy + 4} fontSize={11} fontWeight={payload.self ? 700 : 400} fill="var(--foreground)" style={{ fontFamily: "var(--font-mono)" }}>
                        {payload.name}
                      </text>
                    </g>
                  );
                }}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-px border bg-border">
          {a.competitors.map((c) => (
            <div key={c.name} className="space-y-1 bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{c.name}</span>
                <span className="font-mono text-xs">${c.price}</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={c.self ? "brand" : c.type === "direct" ? "bad" : c.type === "indirect" ? "warn" : "outline"}>
                  {c.self ? "bạn" : c.type === "direct" ? "trực tiếp" : c.type === "indirect" ? "gián tiếp" : "cách cũ"}
                </Badge>
                <span className="text-xs text-muted-foreground">{c.note}</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
