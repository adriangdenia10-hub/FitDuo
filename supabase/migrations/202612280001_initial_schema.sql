create extension if not exists pgcrypto;

create table if not exists public.fitduo_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  avatar text default '🏃',
  color text default '#2563eb',
  sex text,
  weight_kg numeric(5,1),
  level text check(level in ('Principiante','Explorador','Aventurero','Experto','Élite')),
  location text check(location in ('Casa','Gimnasio')),
  equipment jsonb not null default '[]'::jsonb,
  weekly_goal integer not null default 3,
  xp integer not null default 0,
  streak integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
