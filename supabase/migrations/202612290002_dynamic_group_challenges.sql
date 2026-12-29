drop function if exists public.get_fitduo_group_period(uuid, timestamptz, timestamptz);

create function public.get_fitduo_group_period(
  p_group_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
returns table(
  profile_id uuid,
  name text,
  weekly_goal integer,
  sessions bigint,
  minutes bigint,
  distance_km numeric,
  walking_km numeric,
  running_km numeric,
  strength_sessions bigint,
  cardio_sessions bigint,
  outdoor_sessions bigint,
  session_types bigint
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
    p.weekly_goal,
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
    ), 0)::numeric,
    count(w.id) filter (where lower(coalesce(w.type, '')) = 'fuerza')::bigint,
    count(w.id) filter (where lower(coalesce(w.type, '')) = 'cardio')::bigint,
    count(w.id) filter (where lower(coalesce(w.location, '')) = 'exterior')::bigint,
    count(distinct w.type)::bigint
  from public.fitduo_members m
  join public.profiles p on p.id = m.profile_id
  left join public.workouts w
    on w.profile_id = p.id
   and w.completed
   and w.date >= p_start
   and w.date < p_end
  where m.group_id = p_group_id
  group by p.id, p.name, p.weekly_goal
  order by p.name;
end;
$$;

revoke all on function public.get_fitduo_group_period(uuid, timestamptz, timestamptz) from public;
grant execute on function public.get_fitduo_group_period(uuid, timestamptz, timestamptz) to authenticated;
