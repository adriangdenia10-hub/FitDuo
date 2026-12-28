create or replace function public.leave_fitduo_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_role text;
  next_owner public.fitduo_members%rowtype;
begin
  if auth.uid() is null or not public.is_fitduo_user_active() then
    raise exception 'Active authentication required';
  end if;

  select m.role into current_role
  from public.fitduo_members m
  where m.group_id = p_group_id and m.user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Group membership not found';
  end if;

  if current_role = 'owner' then
    select m.* into next_owner
    from public.fitduo_members m
    where m.group_id = p_group_id and m.user_id <> auth.uid()
    order by m.joined_at, m.user_id
    limit 1
    for update;

    if found then
      update public.fitduo_members
      set role = 'owner'
      where group_id = p_group_id and user_id = next_owner.user_id;

      update public.fitduo_groups
      set created_by = next_owner.user_id
      where id = p_group_id;
    else
      delete from public.fitduo_groups where id = p_group_id;
      return;
    end if;
  end if;

  delete from public.fitduo_members
  where group_id = p_group_id and user_id = auth.uid();
end;
$$;

revoke all on function public.leave_fitduo_group(uuid) from public;
grant execute on function public.leave_fitduo_group(uuid) to authenticated;