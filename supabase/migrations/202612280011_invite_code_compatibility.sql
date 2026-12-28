-- Keep newly created invite codes at the current length and accept older
-- 8-character codes as well as current 24-character codes when joining.
alter table public.fitduo_groups
  alter column invite_code set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 24));

create or replace function public.join_fitduo_group(p_invite_code text, p_profile_id uuid)
returns table(group_id uuid, group_name text, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  selected_group public.fitduo_groups%rowtype;
  normalized_code text;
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

  normalized_code := upper(regexp_replace(coalesce(p_invite_code, ''), '[[:space:]-]', '', 'g'));
  if length(normalized_code) not between 8 and 24 then
    raise exception 'Invalid invite code';
  end if;

  select * into selected_group
  from public.fitduo_groups g
  where upper(g.invite_code) = normalized_code;

  if not found then
    raise exception 'Invalid invite code';
  end if;

  insert into public.fitduo_members(group_id, user_id, profile_id, role)
  values (selected_group.id, auth.uid(), p_profile_id, 'member')
  on conflict on constraint fitduo_members_pkey
  do update set profile_id = excluded.profile_id;

  return query select selected_group.id, selected_group.name, selected_group.invite_code;
end;
$$;

revoke all on function public.join_fitduo_group(text, uuid) from public;
grant execute on function public.join_fitduo_group(text, uuid) to authenticated;
