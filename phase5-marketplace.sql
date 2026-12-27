-- Apply after phase3-account-phone.sql.
begin;

alter table public.bots
  add column if not exists sponsored boolean not null default false;

-- Accounts created before the Phase 3 trigger can still receive Plus.
insert into public.profiles (id, email, display_name)
select id, email, coalesce(raw_user_meta_data->>'display_name', '')
from auth.users
on conflict (id) do nothing;

commit;
