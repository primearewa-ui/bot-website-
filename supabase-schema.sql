create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.bots (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  description text,
  telegram_url text not null,
  icon text,
  image_url text,
  status text not null default 'active' check (status in ('active', 'draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  telegram_chat_id text not null unique,
  display_name text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.visitor_sessions (
  visitor_id uuid primary key,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.bots enable row level security;
alter table public.subscribers enable row level security;
alter table public.broadcasts enable row level security;
alter table public.visitor_sessions enable row level security;

drop policy if exists "Public can read active bots" on public.bots;
drop policy if exists "Admins manage bots" on public.bots;
drop policy if exists "Admins read subscribers" on public.subscribers;
drop policy if exists "Admins manage broadcasts" on public.broadcasts;

create policy "Public can read active bots"
  on public.bots for select
  using (status = 'active');

create policy "Admins manage bots"
  on public.bots for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create policy "Admins read subscribers"
  on public.subscribers for select
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create policy "Admins manage broadcasts"
  on public.broadcasts for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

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

insert into public.bots (name, category, description, telegram_url, icon, status) values
  ('Stickora', 'Stickers', 'Turn photos and words into custom sticker packs in seconds.', 'https://t.me/ahmadsmsrealbotbot', '🖼️', 'active'),
  ('GroupGuard', 'Security', 'Welcome members, filter links and stop spam from disrupting your group.', 'https://t.me/GroupGuardManagerBot', '🛡️', 'active'),
  ('CV Studio', 'Career', 'Answer a few questions and receive a clean, professional CV as PDF.', 'https://t.me/creatcvbot', '📄', 'active'),
  ('Nova AI', 'AI', 'Chat with AI using text, voice or photos directly inside Telegram.', 'https://t.me/tgnovaaibot', '🤖', 'active'),
  ('Receipt Maker', 'Business', 'Create neat receipts and calculate sales totals for your business.', 'https://t.me/botrecieptgenbot', '🧾', 'active')
on conflict do nothing;
