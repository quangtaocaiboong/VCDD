export type Stage = "idea" | "mvp" | "users" | "revenue";
export type Verdict = "INVEST" | "WATCH" | "PASS";
export type Health = "good" | "warn" | "bad";

/** Output của Intake Agent — "hợp đồng dữ liệu" cho mọi agent phía sau (khớp backend/app/schemas.py: Brief) */
export interface IdeaBrief {
  one_liner: string;
  target_customer: { role: string | null; company_size: string | null; industry: string | null; geography: string | null };
  problem: { description: string | null; current_alternative: string | null; pain_cost: string | null };
  solution: { core_features: string[]; differentiation: string | null };
  business_model: { pricing_model: string | null; price_point: string | null; buyer: string | null };
  stage: Stage;
  traction: { users: number | null; mrr: number | null; churn: number | null; cac: number | null };
  finance: { fixed_costs_monthly: number | null; cash_on_hand: number | null; new_customers_per_month: number | null };
  team_advantage: string | null;
  assumptions: { field: string; status: "unknown" | "founder_guess" | "verified" }[];
  completeness_score?: number;
}

export interface Evidence {
  claim: string;
  source: string;
  url?: string;
  confidence: number; // 0–1, do Fact Checker gán
}

export interface Pillar {
  key: string;
  name: string;
  score: number; // 0–10
  range: [number, number]; // min–max qua nhiều lần chạy hội đồng
  expert: string; // giải thích cho người có chuyên môn
  simple: string; // giải thích cho người không chuyên
  evidence: Evidence[];
  agent?: string;
}

export interface Competitor {
  self?: boolean;
  name: string;
  type: "direct" | "indirect" | "status-quo";
  price: number; // USD / tháng / cửa hàng
  specialization: number; // 0–10: mức chuyên sâu cho F&B
  note: string;
}

export interface Risk {
  id: string;
  title: string;
  category: "Thị trường" | "Thực thi" | "Công nghệ" | "Pháp lý" | "Nền tảng";
  likelihood: 1 | 2 | 3 | 4 | 5;
  impact: 1 | 2 | 3 | 4 | 5;
  mitigation: string;
}

export type ExperimentStatus = "todo" | "running" | "passed" | "failed";

export interface Assumption {
  id: string;
  statement: string;
  pillar: string; // trụ cột bị ảnh hưởng khi có kết quả
  onPass: number; // điểm cộng cho trụ cột nếu thí nghiệm đạt
  onFail: number; // điểm trừ nếu không đạt
  status: ExperimentStatus;
  result?: string;
  risk: number; // 1–5: nếu sai thì hậu quả lớn thế nào
  uncertainty: number; // 1–5: hiện tại mù mờ thế nào
  test: string;
  success_criteria: string;
}

export interface DebateArg {
  side: "bull" | "bear";
  round: number;
  text: string;
  citations: string[];
}

export interface Pivot {
  id: string;
  type: string;
  title: string;
  description: string;
  scores: Record<string, number>;
  total: number;
  tradeoff: string;
}

export interface AgentStep {
  agent: string;
  phase: string;
  status: "done" | "running" | "pending" | "retry" | "error";
  startedAt: number; // giây kể từ khi bắt đầu
  duration: number; // giây
  tokens: number;
  summary: string;
}

export interface UnitEconomicsInput {
  price: number; // USD / tháng / khách
  grossMargin: number; // 0–1
  monthlyChurn: number; // 0–1
  cac: number; // USD
  newCustomersPerMonth: number;
  expansion: number; // tăng doanh thu / khách mỗi tháng, 0–1
}

export interface Comp {
  name: string;
  founded: number;
  similarity: string;
  outcome: "alive" | "acquired" | "dead";
  detail: string;
  lesson: string;
}

export interface KillCriterion {
  criterion: string;
  metric: string;
  deadline: string;
}

export interface Version {
  id: string;
  analysisId: string;
  label: string;
  createdAt: string;
  overall: number;
  pillars: Record<string, number>; // key -> score
  changes: string[];
}

export interface QualityMetrics {
  runs: number[]; // điểm tổng của các lần chạy độc lập
  citationValidity: number; // % bằng chứng có link còn sống
  groundedness: number | null; // % nhận định bám evidence (LLM-judge)
  multiSourceCoverage: number; // % nhận định có ≥2 nguồn
  tokens: number;
  costUSD: number;
  latencySec: number;
}

export interface CommentItem {
  id: string;
  author: string;
  role: string;
  section: string;
  text: string;
  at: string;
}

export type AnalysisStatus = "queued" | "running" | "done" | "error";

export interface Analysis {
  id: string;
  projectId: string;
  versionId: string;
  title: string;
  createdAt: string;
  ueAssumed: string[];
  brief: IdeaBrief;
  verdict: Verdict;
  overall: number; // 0–100
  confidence: number; // 0–1
  summarySimple: string;
  summaryExpert: string;
  keyTakeaways: { tone: Health; text: string }[];
  pillars: Pillar[];
  market: { tam: number; sam: number; som: number; method: string; simple: string; evidence: Evidence[] };
  competitors: Competitor[];
  ue: UnitEconomicsInput;
  risks: Risk[];
  assumptions: Assumption[];
  debate: DebateArg[];
  votes: { member: string; vote: Verdict; reason: string }[];
  pivots: Pivot[];
  trace: AgentStep[];
  scoreRange: [number, number];
  comps: Comp[];
  killCriteria: KillCriterion[];
  versions: Version[];
  quality: QualityMetrics;
  comments: CommentItem[];
  fixedCostsMonthly: number;
  cashOnHand: number;
}
