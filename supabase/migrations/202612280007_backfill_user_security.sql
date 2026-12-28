insert into public.fitduo_users(id, email, password_policy_version)
select u.id, u.email, 0
from auth.users u
on conflict (id) do update
set email = excluded.email;

revoke all on function public.handle_new_auth_user()
  from public, anon, authenticated;