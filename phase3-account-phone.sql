-- BOT STUDIO accounts, Plus access, and in-app notifications (Phase 3)
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists is_premium boolean not null default false;
alter table public.profiles add column if not exists premium_until timestamptz;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

create or replace function public.handle_new_botstudio_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,email,display_name)
  values(new.id,new.email,coalesce(new.raw_user_meta_data->>'display_name',''))
  on conflict(id) do update set email=excluded.email,display_name=excluded.display_name;
  return new;
end; $$;
drop trigger if exists on_auth_user_created_botstudio on auth.users;
create trigger on_auth_user_created_botstudio after insert on auth.users
for each row execute procedure public.handle_new_botstudio_user();

create table if not exists public.user_notifications(
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.user_notifications enable row level security;
drop policy if exists "Signed-in users can read studio notifications" on public.user_notifications;
create policy "Signed-in users can read studio notifications" on public.user_notifications
for select to authenticated using (true);
drop policy if exists "Only admins create studio notifications" on public.user_notifications;
create policy "Only admins create studio notifications" on public.user_notifications
for insert to authenticated with check (exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin));

-- Users can read and update only their own profile; admins retain service-side controls.
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using (id=auth.uid());
drop policy if exists "Users update own basic profile" on public.profiles;

