create table if not exists public.visitor_sessions (
  visitor_id uuid primary key,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

alter table public.visitor_sessions enable row level security;

create or replace function public.get_visitor_stats()
returns table (total_visitors bigint, visitors_today bigint, online_now bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin
  ) then
    raise exception 'Administrator access required';
  end if;

  return query
  select
    count(*)::bigint,
    count(*) filter (where last_seen >= date_trunc('day', now()))::bigint,
    count(*) filter (where last_seen >= now() - interval '5 minutes')::bigint
  from public.visitor_sessions;
end;
$$;

revoke all on function public.get_visitor_stats() from public;
revoke all on function public.get_visitor_stats() from anon;
grant execute on function public.get_visitor_stats() to authenticated;
