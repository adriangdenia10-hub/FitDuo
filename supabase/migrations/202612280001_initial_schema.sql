create extension if not exists pgcrypto;

create table if not exists users (id uuid primary key references auth.users(id) on delete cascade, email text unique not null, created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists profiles (id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade, name text not null, avatar text default '🏃', color text default '#2563eb', level text check(level in ('Principiante','Aventurero','Experto','Élite','Leyenda')), location text check(location in ('Casa','Gimnasio')), equipment jsonb not default '[]'::jsonb, weekly_goal integer default 3, xp integer default 0, streak integer default 0, created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists groups (id uuid primary key default gen_random_uuid(), name text not null default 'FIT DUO', created_by uuid references users(id), created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists group_members (group_id uuid references groups(id) on delete cascade, profile_id uuid references profiles(id) on delete cascade, role text default 'member', created_at timestamptz default now(), primary key(group_id, profile_id));
alter table profiles enable row level security;
alter table groups enable row level security;
alter table group_members enable row level security;
create policy "own profiles" on profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "group members read" on groups for select using (exists (select 1 from group_members gm join profiles p on p.id=gm.profile_id where gm.group_id=groups.id and p.user_id=auth.uid()));
create policy "group membership read" on group_members for select using (exists (select 1 from profiles p where p.id=group_members.profile_id and p.user_id=auth.uid()) or exists (select 1 from profiles p join group_members gm on gm.profile_id=p.id where gm.group_id=group_members.group_id and p.user_id=auth.uid()));
