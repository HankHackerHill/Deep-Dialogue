-- Joining goes through one function that always answers the same way, so nobody can use it
-- to find out whether an address is already on the list. The table itself is closed to the
-- API. (A direct insert with "skip duplicates" needs read access to the address column, which
-- anonymous visitors must not have.) Applied 2026-11-30.
create or replace function public.join_launch_list(p_email text, p_source text default 'popup')
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.launch_signups (email, source)
  values (trim(p_email)::extensions.citext,
          case when p_source in ('popup', 'footer', 'account') then p_source else 'popup' end)
  on conflict (email) do nothing;
$$;
revoke all on function public.join_launch_list(text, text) from public;
grant execute on function public.join_launch_list(text, text) to anon, authenticated;

revoke insert on public.launch_signups from anon, authenticated;
