-- VCDD — chia sẻ chỉ-đọc, góp ý của mentor, lưu kết quả đánh giá hệ thống

create extension if not exists pgcrypto with schema extensions;

-- Link chia sẻ chỉ-đọc theo token
create table public.shares (
  id              uuid primary key default gen_random_uuid(),
  analysis_id     uuid not null references public.analyses(id) on delete cascade,
  token           text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  allow_comments  boolean not null default true,
  revoked         boolean not null default false,
  created_at      timestamptz not null default now()
);

-- Góp ý: chủ sở hữu hoặc người có token (qua RPC bên dưới)
create table public.comments (
  id           bigint generated always as identity primary key,
  analysis_id  uuid not null references public.analyses(id) on delete cascade,
  section      text not null,
  author_name  text not null,
  author_role  text,
  author_id    uuid references auth.users(id),
  body         text not null check (length(body) between 1 and 2000),
  created_at   timestamptz not null default now()
);

-- Lưu điểm của mỗi lần chạy hội đồng (score band) và các lượt chấm lại sau thí nghiệm
alter table public.analyses add column if not exists score_runs int[];
alter table public.analyses add column if not exists rescored_at timestamptz;

-- Kết quả bộ đánh giá hệ thống (eval/run_all.py)
create table public.eval_runs (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  config      jsonb not null,   -- model, số lần chạy, dataset
  results     jsonb not null,
  created_at  timestamptz not null default now()
);

alter table public.shares    enable row level security;
alter table public.comments  enable row level security;
alter table public.eval_runs enable row level security;

create policy "owner manages shares" on public.shares
  for all using (exists (select 1 from public.analyses a where a.id = analysis_id and a.owner_id = auth.uid()))
  with check (exists (select 1 from public.analyses a where a.id = analysis_id and a.owner_id = auth.uid()));

create policy "owner reads comments" on public.comments
  for select using (exists (select 1 from public.analyses a where a.id = analysis_id and a.owner_id = auth.uid()));
create policy "owner writes comments" on public.comments
  for insert with check (exists (select 1 from public.analyses a where a.id = analysis_id and a.owner_id = auth.uid()));

create policy "own eval runs" on public.eval_runs
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Người xem qua link: đọc báo cáo bằng token, không cần đăng nhập
create or replace function public.shared_analysis(p_token text)
returns table (id uuid, verdict public.verdict, overall int, confidence real, report jsonb, allow_comments boolean)
language sql stable security definer set search_path = public as $$
  select a.id, a.verdict, a.overall, a.confidence, a.report, s.allow_comments
  from public.shares s join public.analyses a on a.id = s.analysis_id
  where s.token = p_token and not s.revoked;
$$;

create or replace function public.shared_comments(p_token text)
returns setof public.comments
language sql stable security definer set search_path = public as $$
  select c.* from public.comments c
  join public.shares s on s.analysis_id = c.analysis_id
  where s.token = p_token and not s.revoked
  order by c.created_at;
$$;

create or replace function public.add_shared_comment(p_token text, p_section text, p_name text, p_role text, p_body text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_analysis uuid;
begin
  select analysis_id into v_analysis from public.shares
  where token = p_token and not revoked and allow_comments;
  if v_analysis is null then raise exception 'link không hợp lệ hoặc không cho phép góp ý'; end if;
  insert into public.comments (analysis_id, section, author_name, author_role, body)
  values (v_analysis, p_section, left(p_name, 80), left(p_role, 40), p_body);
end;
$$;

grant execute on function public.shared_analysis(text), public.shared_comments(text), public.add_shared_comment(text, text, text, text, text) to anon, authenticated;

alter publication supabase_realtime add table public.comments;
