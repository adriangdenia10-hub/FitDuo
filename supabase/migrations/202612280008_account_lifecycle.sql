alter table public.fitduo_users
  add column if not exists is_paused boolean not null default false;

create or replace function public.is_fitduo_user_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select not u.is_paused
    from public.fitduo_users u
    where u.id = auth.uid()
  ), false);
$$;

revoke all on function public.is_fitduo_user_active() from public;
grant execute on function public.is_fitduo_user_active() to authenticated;

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_write_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using (user_id = auth.uid() and public.is_fitduo_user_active());
create policy "profiles_write_own"
  on public.profiles for all to authenticated
  using (user_id = auth.uid() and public.is_fitduo_user_active())
  with check (user_id = auth.uid() and public.is_fitduo_user_active());

drop policy if exists "own workouts" on public.workouts;
drop policy if exists "workouts_select_own" on public.workouts;
drop policy if exists "workouts_write_own" on public.workouts;
create policy "workouts_select_own"
  on public.workouts for select to authenticated
  using (
    public.is_fitduo_user_active()
    and exists (
      select 1 from public.profiles p
      where p.id = workouts.profile_id and p.user_id = auth.uid()
    )
  );
create policy "workouts_write_own"
  on public.workouts for all to authenticated
  using (
    public.is_fitduo_user_active()
    and exists (
      select 1 from public.profiles p
      where p.id = workouts.profile_id and p.user_id = auth.uid()
    )
  )
  with check (
    public.is_fitduo_user_active()
    and exists (
      select 1 from public.profiles p
      where p.id = workouts.profile_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "own routines" on public.routines;
drop policy if exists "routines_select_own" on public.routines;
drop policy if exists "routines_write_own" on public.routines;
create policy "routines_select_own"
  on public.routines for select to authenticated
  using (
    public.is_fitduo_user_active()
    and exists (
      select 1 from public.profiles p
      where p.id = routines.profile_id and p.user_id = auth.uid()
    )
  );
create policy "routines_write_own"
  on public.routines for all to authenticated
  using (
    public.is_fitduo_user_active()
    and exists (
      select 1 from public.profiles p
      where p.id = routines.profile_id and p.user_id = auth.uid()
    )
  )
  with check (
    public.is_fitduo_user_active()
    and exists (
      select 1 from public.profiles p
      where p.id = routines.profile_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "own weight entries" on public.weight_entries;
drop policy if exists "weights_select_own" on public.weight_entries;
drop policy if exists "weights_write_own" on public.weight_entries;
create policy "weights_write_own"
  on public.weight_entries for all to authenticated
  using (
    public.is_fitduo_user_active()
    and exists (
      select 1 from public.profiles p
      where p.id = weight_entries.profile_id and p.user_id = auth.uid()
    )
  )
  with check (
    public.is_fitduo_user_active()
    and exists (
      select 1 from public.profiles p
      where p.id = weight_entries.profile_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "sync_own_queue" on public.sync_queue;
create policy "sync_own_queue"
  on public.sync_queue for all to authenticated
  using (user_id = auth.uid() and public.is_fitduo_user_active())
  with check (user_id = auth.uid() and public.is_fitduo_user_active());

drop policy if exists "groups_visible_to_members" on public.fitduo_groups;
create policy "groups_visible_to_members"
  on public.fitduo_groups for select to authenticated
  using (public.is_fitduo_group_member(id));

drop policy if exists "members_visible_to_same_group" on public.fitduo_members;
create policy "members_visible_to_same_group"
  on public.fitduo_members for select to authenticated
  using (public.is_fitduo_group_member(group_id));

create or replace function public.is_fitduo_group_member(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_fitduo_user_active() and exists (
    select 1
    from public.fitduo_members m
    where m.group_id = target_group_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_fitduo_account_paused()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not public.is_fitduo_user_active();
$$;

create or replace function public.pause_fitduo_account()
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
  set is_paused = true
  where id = auth.uid();

  if not found then
    raise exception 'User record missing';
  end if;
end;
$$;

create or replace function public.resume_fitduo_account()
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
  set is_paused = false
  where id = auth.uid();

  if not found then
    raise exception 'User record missing';
  end if;
end;
$$;

create or replace function public.create_fitduo_group(p_name text, p_profile_id uuid)
returns table(group_id uuid, group_name text, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  new_group public.fitduo_groups%rowtype;
begin
  if auth.uid() is null or not public.is_fitduo_user_active() then
    raise exception 'Active authentication required';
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
  if auth.uid() is null or not public.is_fitduo_user_active() then
    raise exception 'Active authentication required';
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

revoke all on function public.is_fitduo_group_member(uuid) from public;
revoke all on function public.is_fitduo_user_active() from public;
revoke all on function public.is_fitduo_account_paused() from public;
revoke all on function public.pause_fitduo_account() from public;
revoke all on function public.resume_fitduo_account() from public;
revoke all on function public.create_fitduo_group(text, uuid) from public;
revoke all on function public.join_fitduo_group(text, uuid) from public;
grant execute on function public.is_fitduo_group_member(uuid) to authenticated;
grant execute on function public.is_fitduo_user_active() to authenticated;
grant execute on function public.is_fitduo_account_paused() to authenticated;
grant execute on function public.pause_fitduo_account() to authenticated;
grant execute on function public.resume_fitduo_account() to authenticated;
grant execute on function public.create_fitduo_group(text, uuid) to authenticated;
grant execute on function public.join_fitduo_group(text, uuid) to authenticated;