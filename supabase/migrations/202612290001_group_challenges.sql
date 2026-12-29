create or replace function public.get_fitduo_group_period(
  p_group_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
returns table(
  profile_id uuid,
  name text,
  sessions bigint,
  minutes bigint,
  distance_km numeric,
  walking_km numeric,
  running_km numeric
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

  if p_end <= p_start or p_end - p_start > interval '32 days' then
    raise exception 'Invalid activity period';
  end if;

  return query
  select
    p.id,
    p.name,
    count(w.id)::bigint,
    coalesce(sum(w.duration_minutes), 0)::bigint,
    coalesce(sum(w.distance_km), 0)::numeric,
    coalesce(sum(w.distance_km) filter (
      where lower(coalesce(w.subtype, '')) like '%caminar%'
         or lower(coalesce(w.subtype, '')) like '%walking%'
    ), 0)::numeric,
    coalesce(sum(w.distance_km) filter (
      where lower(coalesce(w.subtype, '')) like '%correr%'
         or lower(coalesce(w.subtype, '')) like '%running%'
    ), 0)::numeric
  from public.fitduo_members m
  join public.profiles p on p.id = m.profile_id
  left join public.workouts w
    on w.profile_id = p.id
   and w.completed
   and w.date >= p_start
   and w.date < p_end
  where m.group_id = p_group_id
  group by p.id, p.name
  order by p.name;
end;
$$;

create or replace function public.get_fitduo_team_streak(p_group_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  week_start date := date_trunc('week', now())::date;
  member_total integer;
  trained_total integer;
  streak integer := 0;
begin
  if auth.uid() is null or not public.is_fitduo_group_member(p_group_id) then
    raise exception 'Group access denied';
  end if;

  select count(*) into member_total
  from public.fitduo_members m
  where m.group_id = p_group_id and m.profile_id is not null;

  if member_total = 0 then
    return 0;
  end if;

  select count(distinct m.user_id)::integer into trained_total
  from public.fitduo_members m
  join public.workouts w on w.profile_id = m.profile_id and w.completed
  where m.group_id = p_group_id
    and w.date >= week_start::timestamptz
    and w.date < (week_start + 7)::timestamptz;

  if trained_total < member_total then
    week_start := week_start - 7;
  end if;

  loop
    select count(distinct m.user_id)::integer into trained_total
    from public.fitduo_members m
    join public.workouts w on w.profile_id = m.profile_id and w.completed
    where m.group_id = p_group_id
      and m.profile_id is not null
      and w.date >= week_start::timestamptz
      and w.date < (week_start + 7)::timestamptz;

    exit when trained_total < member_total;
    streak := streak + 1;
    week_start := week_start - 7;
  end loop;

  return streak;
end;
$$;

revoke all on function public.get_fitduo_group_period(uuid, timestamptz, timestamptz) from public;
revoke all on function public.get_fitduo_team_streak(uuid) from public;
grant execute on function public.get_fitduo_group_period(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.get_fitduo_team_streak(uuid) to authenticated;
