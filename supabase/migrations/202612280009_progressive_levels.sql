alter table public.profiles
  drop constraint if exists profiles_level_check;

alter table public.profiles
  add constraint profiles_level_check
  check (level in ('Principiante','Explorador','Aventurero','Avanzado','Experto','Élite','Leyenda'));

update public.profiles
set level = case
  when xp >= 24000 then 'Leyenda'
  when xp >= 12000 then 'Élite'
  when xp >= 6000 then 'Experto'
  when xp >= 3000 then 'Avanzado'
  when xp >= 1500 then 'Aventurero'
  when xp >= 500 then 'Explorador'
  else 'Principiante'
end
where level is distinct from case
  when xp >= 24000 then 'Leyenda'
  when xp >= 12000 then 'Élite'
  when xp >= 6000 then 'Experto'
  when xp >= 3000 then 'Avanzado'
  when xp >= 1500 then 'Aventurero'
  when xp >= 500 then 'Explorador'
  else 'Principiante'
end;