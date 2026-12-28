alter table public.fitduo_users enable row level security;
alter table public.fitduo_users
  add column if not exists password_policy_version smallint not null default 0;
alter table public.fitduo_users
  alter column password_policy_version set default 1;

revoke all on table public.fitduo_users
  from public, anon, authenticated;

revoke all on table public.profiles, public.workouts, public.routines,
  public.weight_entries, public.sync_queue, public.fitduo_groups,
  public.fitduo_members
  from public, anon, authenticated;

grant select, insert, update, delete on table public.profiles,
  public.workouts, public.routines, public.weight_entries
  to authenticated;

grant select on table public.fitduo_groups, public.fitduo_members
  to authenticated;

grant select, insert, update, delete on table public.sync_queue
  to authenticated;

create or replace function public.needs_password_upgrade()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select u.password_policy_version < 1
    from public.fitduo_users u
    where u.id = auth.uid()
  ), true);
$$;

create or replace function public.mark_password_policy_current()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.fitduo_users
  set password_policy_version = 1
  where id = auth.uid();

  if not found then
    raise exception 'User record missing';
  end if;
end;
$$;

revoke all on function public.needs_password_upgrade() from public;
revoke all on function public.mark_password_policy_current() from public;
grant execute on function public.needs_password_upgrade() to authenticated;
grant execute on function public.mark_password_policy_current() to authenticated;

alter default privileges in schema public
  revoke all on tables from public, anon, authenticated;

alter default privileges in schema public
  revoke execute on functions from public;

alter table public.fitduo_groups
  alter column invite_code set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 24));

update public.fitduo_groups
set invite_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 24));