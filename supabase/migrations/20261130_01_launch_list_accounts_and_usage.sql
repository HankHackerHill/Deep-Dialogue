-- DeepDialogue Lab beta: an optional launch list, optional accounts that keep an encrypted
-- copy of the browser vault, and opt-in usage counts. The site's publishable key can only
-- do what the policies below allow. Applied 2026-11-30.

create extension if not exists citext with schema extensions;

-- 1. Launch list. Joining and leaving go through the functions in the next migration.
create table public.launch_signups (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null unique,
  source text not null default 'popup',
  created_at timestamptz not null default now(),
  constraint launch_signups_email_shape check (
    char_length(email::text) between 3 and 254
    and email::text ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint launch_signups_source check (source in ('popup', 'footer', 'account'))
);
alter table public.launch_signups enable row level security;
revoke select, update, delete, truncate on public.launch_signups from anon, authenticated;

-- Anyone can take an address off the list. It returns nothing, so it cannot be used to find
-- out who is on it.
create or replace function public.leave_launch_list(p_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.launch_signups where email = p_email::extensions.citext;
$$;
revoke all on function public.leave_launch_list(text) from public;
grant execute on function public.leave_launch_list(text) to anon, authenticated;

-- 2. Vaults: one encrypted copy per account. Users reach only their own row.
create table public.vaults (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  envelope text not null,
  updated_at timestamptz not null default now(),
  constraint vaults_envelope_size check (char_length(envelope) <= 6000000),
  constraint vaults_envelope_shape check (envelope like '{"v":1,%')
);
alter table public.vaults enable row level security;
create policy "Users read their own vault" on public.vaults
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users add their own vault" on public.vaults
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their own vault" on public.vaults
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their own vault" on public.vaults
  for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.vaults from anon;

create or replace function public.vaults_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger vaults_touch before insert or update on public.vaults
  for each row execute function public.vaults_touch();

-- 3. Usage counts from visitors who opted in. No content, no IP address, no account link.
create table public.events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  session_id uuid not null,
  name text not null,
  page text,
  detail text,
  browser text,
  device text,
  lang text,
  referrer text,
  constraint events_name check (name in ('visit', 'page', 'action', 'error', 'signup_prompt', 'signup', 'account')),
  constraint events_page check (page is null or (char_length(page) <= 80 and page ~ '^[a-z0-9/-]*$')),
  constraint events_detail check (detail is null or (char_length(detail) <= 80 and detail ~ '^[A-Za-z0-9 _.:@/-]*$')),
  constraint events_browser check (browser is null or browser in ('chrome', 'edge', 'firefox', 'safari', 'other')),
  constraint events_device check (device is null or device in ('desktop', 'mobile', 'tablet')),
  constraint events_lang check (lang is null or lang ~ '^[A-Za-z-]{2,12}$'),
  constraint events_referrer check (referrer is null or (char_length(referrer) <= 100 and referrer ~ '^[a-z0-9.-]+$'))
);
alter table public.events enable row level security;
create policy "Visitors who opted in can add usage events" on public.events
  for insert to anon, authenticated with check (true);
revoke select, update, delete, truncate on public.events from anon, authenticated;
create index events_created_at on public.events (created_at);
create index events_name_created_at on public.events (name, created_at);
