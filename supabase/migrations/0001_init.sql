-- VCDD — schema khởi tạo
-- Chạy: Supabase Dashboard > SQL Editor, hoặc `supabase db push`

create extension if not exists vector;

-- ───────────── Dự án & phiên bản ý tưởng ─────────────
create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title       text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Mỗi lần founder sửa ý tưởng hoặc chọn một hướng pivot = một phiên bản mới
create table public.idea_versions (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects(id) on delete cascade,
  version      int  not null,
  parent_id    uuid references public.idea_versions(id),
  pivot_type   text,                      -- null = bản gốc; 'customer' | 'model' | 'channel' ...
  brief        jsonb not null,            -- Idea Brief (output của Intake Agent)
  created_at   timestamptz not null default now(),
  unique (project_id, version)
);

-- ───────────── Lượt phân tích ─────────────
create type public.analysis_status as enum ('queued', 'running', 'done', 'error');
create type public.verdict as enum ('INVEST', 'WATCH', 'PASS');

create table public.analyses (
  id           uuid primary key default gen_random_uuid(),
  version_id   uuid not null references public.idea_versions(id) on delete cascade,
  owner_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  status       public.analysis_status not null default 'queued',
  verdict      public.verdict,
  overall      int check (overall between 0 and 100),
  confidence   real check (confidence between 0 and 1),
  report       jsonb,                     -- toàn bộ output pipeline (findings, financials, debate, pivots...)
  model_config jsonb,                     -- model nào cho agent nào — phục vụ ablation / tái lập thí nghiệm
  created_at   timestamptz not null default now()
);

-- Sự kiện từng agent — UI subscribe realtime để vẽ timeline
create table public.agent_events (
  id           bigint generated always as identity primary key,
  analysis_id  uuid not null references public.analyses(id) on delete cascade,
  agent        text not null,
  phase        text not null,
  status       text not null,
  duration_ms  int,
  tokens       int,
  summary      text,
  created_at   timestamptz not null default now()
);
create index on public.agent_events (analysis_id, created_at);

create table public.evidence (
  id           bigint generated always as identity primary key,
  analysis_id  uuid not null references public.analyses(id) on delete cascade,
  agent        text not null,
  claim        text not null,
  source       text not null,
  url          text,
  confidence   real
);

-- Kết quả thí nghiệm kiểm chứng founder tự cập nhật
create table public.experiments (
  id               uuid primary key default gen_random_uuid(),
  analysis_id      uuid not null references public.analyses(id) on delete cascade,
  assumption       text not null,
  test             text not null,
  success_criteria text not null,
  status           text not null default 'todo' check (status in ('todo', 'running', 'passed', 'failed')),
  result_note      text,
  updated_at       timestamptz not null default now()
);

-- ───────────── RAG: báo cáo benchmark SaaS ─────────────
create table public.benchmark_chunks (
  id         bigint generated always as identity primary key,
  source     text not null,
  content    text not null,
  metadata   jsonb default '{}',
  embedding  vector(768)          -- text-embedding-004 của Gemini: 768 chiều
);
create index on public.benchmark_chunks using hnsw (embedding vector_cosine_ops);

create or replace function public.match_benchmarks(query_embedding vector(768), match_count int default 6)
returns table (id bigint, source text, content text, similarity float)
language sql stable as $$
  select id, source, content, 1 - (embedding <=> query_embedding) as similarity
  from public.benchmark_chunks
  order by embedding <=> query_embedding
  limit match_count;
$$;

-- ───────────── Row Level Security: mỗi user chỉ thấy dữ liệu của mình ─────────────
alter table public.projects        enable row level security;
alter table public.idea_versions   enable row level security;
alter table public.analyses        enable row level security;
alter table public.agent_events    enable row level security;
alter table public.evidence        enable row level security;
alter table public.experiments     enable row level security;
alter table public.benchmark_chunks enable row level security;

create policy "own projects" on public.projects
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "own versions" on public.idea_versions
  for all using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

create policy "own analyses" on public.analyses
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "read own events" on public.agent_events
  for select using (exists (select 1 from public.analyses a where a.id = analysis_id and a.owner_id = auth.uid()));

create policy "read own evidence" on public.evidence
  for select using (exists (select 1 from public.analyses a where a.id = analysis_id and a.owner_id = auth.uid()));

create policy "own experiments" on public.experiments
  for all using (exists (select 1 from public.analyses a where a.id = analysis_id and a.owner_id = auth.uid()))
  with check (exists (select 1 from public.analyses a where a.id = analysis_id and a.owner_id = auth.uid()));

-- benchmark là dữ liệu chung: user đã đăng nhập được đọc, chỉ backend (service role) được ghi
create policy "authenticated read benchmarks" on public.benchmark_chunks
  for select to authenticated using (true);

-- Realtime cho timeline agent
alter publication supabase_realtime add table public.agent_events;
