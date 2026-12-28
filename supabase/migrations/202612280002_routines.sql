create table if not exists routines (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  category text not null,
  location text,
  duration integer check(duration between 5 and 240),
  description text,
  exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists routines_profile_idx on routines(profile_id);
create index if not exists routines_category_idx on routines(category);
alter table routines enable row level security;

create policy "own routines" on routines for all
using (exists (select 1 from profiles p where p.id=routines.profile_id and p.user_id=auth.uid()))
with check (exists (select 1 from profiles p where p.id=routines.profile_id and p.user_id=auth.uid()));
