-- Story Heart: accounts and sync. Paste into Supabase Dashboard -> SQL Editor -> New query, then Run.
-- Safe to run more than once.
--
-- Sync model (Watch Heart's, in one table):
--   * Every record the app keeps is one JSON row (`data`): a book on a shelf ('entry'), a quote, a place in a book
--     ('position'), a book's bookmarks, a place in a recording ('place'), a phone's minutes for a day ('day', id
--     `YYYY-MM-DD@phone`), and the reading goals ('prefs').
--     Kinds added later ride in 'prefs' with the id `kind:id` (podcasts: 'show:', 'episode:', 'queue:'), so this
--     table needs no change for them. (user_id, kind, id) is the key; ids are the app's own.
--   * Deletes are tombstones (`removed`), so the other phones learn of them.
--   * Last write wins on modified_at (the phone's ms clock): a write that isn't newer than the stored row is ignored.
--   * server_updated_at is set here, and is what phones pull from.
--   * Book and audio files, the reader's own servers and their passwords, and settings never come here.

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('entry', 'quote', 'position', 'bookmarks', 'place', 'day', 'prefs')),
  id text not null check (length(id) <= 512),
  data jsonb not null default '{}',
  modified_at bigint not null,
  removed boolean not null default false,
  server_updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, id)
);

create index if not exists records_pull_idx on public.records (user_id, server_updated_at);

create or replace function public.sync_lww()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.modified_at <= old.modified_at then
    return null; -- the stored row is the same or newer: keep it (this also stops echo loops)
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists records_sync_lww on public.records;
create trigger records_sync_lww before insert or update on public.records
  for each row execute function public.sync_lww();

-- Newer projects grant the API roles nothing on new tables, and older ones grant everything: say exactly what's allowed.
-- Signed-in readers read and write their own rows (the policy below); no one deletes rows (deletes are tombstones, and
-- an account's rows go with it); signed-out callers get nothing.
revoke all on public.records from anon, authenticated;
grant select, insert, update on public.records to authenticated;

alter table public.records enable row level security;

drop policy if exists "own records" on public.records;
create policy "own records" on public.records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Premium (version 1.1). Written only by the server (RevenueCat's webhook, later); a reader can read their own row and
-- nothing else, and can't write it.
create table if not exists public.entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  premium boolean not null default false,
  until timestamptz,
  source text,
  updated_at timestamptz not null default now()
);

revoke all on public.entitlements from anon, authenticated;
grant select on public.entitlements to authenticated;

alter table public.entitlements enable row level security;

drop policy if exists "read own entitlement" on public.entitlements;
create policy "read own entitlement" on public.entitlements
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- In-app "Delete account": a signed-in reader deletes their own account and nothing else (auth.uid() is the caller).
-- Their records and entitlement go with it (ON DELETE CASCADE).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;

-- The daily keep-alive (a free project pauses after a week without activity). The tables are closed to signed-out
-- callers, so the ping reads this instead: it touches no data and returns 1.
create or replace function public.ping()
returns integer
language sql
stable
set search_path = ''
as $$ select 1 $$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
