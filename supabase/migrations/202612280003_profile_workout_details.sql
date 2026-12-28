alter table profiles add column if not exists sex text check(sex in ('Hombre','Mujer','Prefiero no indicar'));
alter table profiles add column if not exists weight_kg numeric(5,1);

create table if not exists workouts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  duration_minutes integer not null,
  date timestamptz not null default now(),
  completed boolean not null default true,
  created_at timestamptz default now()
);
alter table workouts enable row level security;
create policy "own workouts" on workouts for all
using (exists (select 1 from profiles p where p.id=workouts.profile_id and p.user_id=auth.uid()))
with check (exists (select 1 from profiles p where p.id=workouts.profile_id and p.user_id=auth.uid()));

alter table workouts add column if not exists type text;
alter table workouts add column if not exists subtype text;
alter table workouts add column if not exists muscle_group text;
alter table workouts add column if not exists location text;
alter table workouts add column if not exists distance_km numeric(8,2);
alter table workouts add column if not exists calories integer;
alter table workouts add column if not exists sets integer;
alter table workouts add column if not exists reps integer;
alter table workouts add column if not exists weight_kg numeric(7,2);
alter table workouts add column if not exists perceived_effort integer;
alter table workouts add column if not exists notes text;

create table if not exists weight_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  weight_kg numeric(5,1) not null,
  date timestamptz not null default now(),
  created_at timestamptz default now()
);
create index if not exists weight_entries_profile_idx on weight_entries(profile_id, date desc);
alter table weight_entries enable row level security;
create policy "own weight entries" on weight_entries for all
using (exists (select 1 from profiles p where p.id=weight_entries.profile_id and p.user_id=auth.uid()))
with check (exists (select 1 from profiles p where p.id=weight_entries.profile_id and p.user_id=auth.uid()));
