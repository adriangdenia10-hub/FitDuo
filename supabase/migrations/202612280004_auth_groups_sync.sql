create extension if not exists pgcrypto;

create table if not exists public.fitduo_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.profiles add column if not exists sex text;
alter table public.profiles add column if not exists weight_kg numeric(5,1);

create table if not exists public.fitduo_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'FIT DUO',
  created_by uuid not null references auth.users(id) on delete cascade,
  invite_code text unique not null default substr(replace(gen_random_uuid()::text,'-',''),1,8),
  created_at timestamptz not null default now()
);

create table if not exists public.fitduo_members (
  group_id uuid not null references public.fitduo_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  role text not null default 'member' check(role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key(group_id,user_id)
);

create table if not exists public.sync_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entity text not null,
  entity_id text not null,
  action text not null check(action in ('upsert','delete')),
  payload jsonb not null default '{}'::jsonb,
  base_version timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.workouts enable row level security;
alter table public.routines enable row level security;
alter table public.weight_entries enable row level security;
alter table public.fitduo_groups enable row level security;
alter table public.fitduo_members enable row level security;
alter table public.sync_queue enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (user_id=auth.uid());
drop policy if exists "profiles_write_own" on public.profiles;
create policy "profiles_write_own" on public.profiles for all using (user_id=auth.uid()) with check (user_id=auth.uid());
drop policy if exists "workouts_select_own" on public.workouts;
create policy "workouts_select_own" on public.workouts for select using (exists(select 1 from public.profiles p where p.id=workouts.profile_id and p.user_id=auth.uid()));
drop policy if exists "workouts_write_own" on public.workouts;
create policy "workouts_write_own" on public.workouts for all using (exists(select 1 from public.profiles p where p.id=workouts.profile_id and p.user_id=auth.uid())) with check (exists(select 1 from public.profiles p where p.id=workouts.profile_id and p.user_id=auth.uid()));
drop policy if exists "routines_select_own" on public.routines;
create policy "routines_select_own" on public.routines for select using (exists(select 1 from public.profiles p where p.id=routines.profile_id and p.user_id=auth.uid()));
drop policy if exists "routines_write_own" on public.routines;
create policy "routines_write_own" on public.routines for all using (exists(select 1 from public.profiles p where p.id=routines.profile_id and p.user_id=auth.uid())) with check (exists(select 1 from public.profiles p where p.id=routines.profile_id and p.user_id=auth.uid()));
drop policy if exists "weights_select_own" on public.weight_entries;
create policy "weights_select_own" on public.weight_entries for select using (exists(select 1 from public.profiles p where p.id=weight_entries.profile_id and p.user_id=auth.uid()));
drop policy if exists "weights_write_own" on public.weight_entries;
create policy "weights_write_own" on public.weight_entries for all using (exists(select 1 from public.profiles p where p.id=weight_entries.profile_id and p.user_id=auth.uid())) with check (exists(select 1 from public.profiles p where p.id=weight_entries.profile_id and p.user_id=auth.uid()));
drop policy if exists "groups_visible_to_members" on public.fitduo_groups;
create policy "groups_visible_to_members" on public.fitduo_groups for select using (exists(select 1 from public.fitduo_members m where m.group_id=fitduo_groups.id and m.user_id=auth.uid()));
drop policy if exists "members_visible_to_same_group" on public.fitduo_members;
create policy "members_visible_to_same_group" on public.fitduo_members for select using (exists(select 1 from public.fitduo_members m where m.group_id=fitduo_members.group_id and m.user_id=auth.uid()));
drop policy if exists "sync_own_queue" on public.sync_queue;
create policy "sync_own_queue" on public.sync_queue for all using (user_id=auth.uid()) with check (user_id=auth.uid());

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.fitduo_users(id,email) values(new.id,new.email)
  on conflict(id) do update set email=excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_auth_user();
