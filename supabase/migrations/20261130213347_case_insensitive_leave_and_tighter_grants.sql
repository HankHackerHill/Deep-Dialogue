-- Fixes from the 30 November audit.
--
-- 1. Leaving the launch list now ignores letter case, as joining always has. The function's
--    empty search_path hid citext's "=" operator, so the comparison fell back to plain text:
--    "Alice@Example.com" stayed on the list when "alice@example.com" asked to leave.
create or replace function public.leave_launch_list(p_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.launch_signups
  where email operator(extensions.=) trim(p_email)::extensions.citext;
$$;
revoke all on function public.leave_launch_list(text) from public;
grant execute on function public.leave_launch_list(text) to anon, authenticated;

-- 2. Usage events: visitors may set only the descriptive columns, so nobody can backdate an
--    event, and a detail is one token with no spaces and no "@", so it cannot hold an address.
revoke insert on public.events from anon, authenticated;
grant insert (session_id, name, page, detail, browser, device, lang, referrer)
  on public.events to anon, authenticated;
alter table public.events drop constraint events_detail;
alter table public.events add constraint events_detail
  check (detail is null or (char_length(detail) <= 60 and detail ~ '^[A-Za-z0-9_.:/-]*$'));

-- 3. Row-level security does not govern TRUNCATE, REFERENCES or TRIGGER, so nobody outside the
--    database owner gets them on any of the three tables.
revoke truncate, references, trigger on public.vaults, public.events, public.launch_signups
  from anon, authenticated;
