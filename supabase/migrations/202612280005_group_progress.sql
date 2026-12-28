alter table public.workouts
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.is_fitduo_group_member(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.fitduo_members m
    where m.group_id = target_group_id
      and m.user_id = auth.uid()
  );
$$;

revoke all on function public.is_fitduo_group_member(uuid) from public;
grant execute on function public.is_fitduo_group_member(uuid) to authenticated;

drop policy if exists "groups_visible_to_members" on public.fitduo_groups;
create policy "groups_visible_to_members"
  on public.fitduo_groups for select
  using (public.is_fitduo_group_member(id));

drop policy if exists "members_visible_to_same_group" on public.fitduo_members;
create policy "members_visible_to_same_group"
  on public.fitduo_members for select
  using (public.is_fitduo_group_member(group_id));

create or replace function public.create_fitduo_group(p_name text, p_profile_id uuid)
returns table(group_id uuid, group_name text, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  new_group public.fitduo_groups%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_profile_id and p.user_id = auth.uid()
  ) then
    raise exception 'Profile not owned by current user';
  end if;

  insert into public.fitduo_groups(name, created_by)
  values (coalesce(nullif(trim(p_name), ''), 'FIT DUO'), auth.uid())
  returning * into new_group;

  insert into public.fitduo_members(group_id, user_id, profile_id, role)
  values (new_group.id, auth.uid(), p_profile_id, 'owner');

  return query select new_group.id, new_group.name, new_group.invite_code;
end;
$$;

create or replace function public.join_fitduo_group(p_invite_code text, p_profile_id uuid)
returns table(group_id uuid, group_name text, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  selected_group public.fitduo_groups%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_profile_id and p.user_id = auth.uid()
  ) then
    raise exception 'Profile not owned by current user';
  end if;

  select * into selected_group
  from public.fitduo_groups g
  where lower(g.invite_code) = lower(trim(p_invite_code));

  if not found then
    raise exception 'Invalid invite code';
  end if;

  insert into public.fitduo_members(group_id, user_id, profile_id, role)
  values (selected_group.id, auth.uid(), p_profile_id, 'member')
  on conflict (group_id, user_id) do update set profile_id = excluded.profile_id;

  return query select selected_group.id, selected_group.name, selected_group.invite_code;
end;
$$;

create or replace function public.get_group_progress(p_group_id uuid)
returns table(
  profile_id uuid,
  name text,
  avatar text,
  weekly_goal integer,
  xp integer,
  streak integer,
  workouts_this_week bigint,
  total_workouts bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_fitduo_group_member(p_group_id) then
    raise exception 'Group access denied';
  end if;

  return query
  select
    p.id,
    p.name,
    p.avatar,
    p.weekly_goal,
    p.xp,
    p.streak,
    count(w.id) filter (where w.date >= date_trunc('week', now())),
    count(w.id)
  from public.fitduo_members m
  join public.profiles p on p.id = m.profile_id
  left join public.workouts w on w.profile_id = p.id and w.completed
  where m.group_id = p_group_id
  group by p.id, p.name, p.avatar, p.weekly_goal, p.xp, p.streak
  order by p.name;
end;
$$;

revoke all on function public.create_fitduo_group(text, uuid) from public;
revoke all on function public.join_fitduo_group(text, uuid) from public;
revoke all on function public.get_group_progress(uuid) from public;
grant execute on function public.create_fitduo_group(text, uuid) to authenticated;
grant execute on function public.join_fitduo_group(text, uuid) to authenticated;
grant execute on function public.get_group_progress(uuid) to authenticated;