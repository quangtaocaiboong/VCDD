-- VCDD — chạy thật: lỗi pipeline, liên kết thí nghiệm với giả định trong báo cáo, quyền cập nhật thí nghiệm

alter table public.analyses add column if not exists error text;

alter table public.experiments add column if not exists assumption_id text;
create unique index if not exists experiments_analysis_assumption_idx on public.experiments (analysis_id, assumption_id);

-- Realtime cho bảng analyses (trang báo cáo tự cập nhật khi pipeline xong)
alter publication supabase_realtime add table public.analyses;

-- Trang chia sẻ cần tên dự án
drop function if exists public.shared_analysis(text);
create or replace function public.shared_analysis(p_token text)
returns table (id uuid, title text, verdict public.verdict, overall int, confidence real, report jsonb, allow_comments boolean)
language sql stable security definer set search_path = public as $$
  select a.id, p.title, a.verdict, a.overall, a.confidence, a.report, s.allow_comments
  from public.shares s
  join public.analyses a on a.id = s.analysis_id
  join public.idea_versions v on v.id = a.version_id
  join public.projects p on p.id = v.project_id
  where s.token = p_token and not s.revoked and a.status = 'done';
$$;
grant execute on function public.shared_analysis(text) to anon, authenticated;
  