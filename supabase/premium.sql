-- Story Heart: Premium and patron badges on the account (version 1.1).
-- Paste into Supabase Dashboard -> SQL Editor -> New query, then Run. Safe to run more than once.
-- Needs schema.sql (which made the entitlements table) and friends.sql (is_friend) first.
--
-- How it works (as in Watch Heart):
--   * The RevenueCat webhook (supabase/functions/revenuecat-webhook) writes each account's row whenever something is
--     bought, renewed, cancelled, refunded or moved between accounts. It asks RevenueCat for the account's current
--     state each time, so the row is always the whole answer, never a running total kept here.
--   * Only that function writes Premium, the badge level and the chai count (it uses the service role; there are no
--     write policies). Each reader can read their own row, so Premium unlocks on a second phone after signing in.
--   * "Show my badge" is the one thing a reader sets themselves, through set_show_badge().
--   * Friends see a shown badge through patron_badges(); nobody reads anyone else's row directly.
--   * Deleting the account deletes the row (on delete cascade). It doesn't cancel a Play subscription: the app says
--     so before deleting.

-- When a subscription's paid time (or grace period) ends; null with premium = the one-time purchase or Grand Patron.
-- `until`, from schema.sql, is written with the same time, for app versions that read only that.
alter table public.entitlements add column if not exists premium_until timestamptz;
alter table public.entitlements add column if not exists patron text;
alter table public.entitlements add column if not exists chais integer not null default 0;
alter table public.entitlements add column if not exists show_badge boolean not null default true;
alter table public.entitlements drop constraint if exists entitlements_patron_known;
alter table public.entitlements add constraint entitlements_patron_known check (patron in ('supporter', 'patron', 'grand_patron'));
alter table public.entitlements drop constraint if exists entitlements_chais_counted;
alter table public.entitlements add constraint entitlements_chais_counted check (chais >= 0);

revoke insert, update, delete on public.entitlements from anon, authenticated;
-- The purchase function's own role. This project gives new tables no rights by themselves, so without this every sale is
-- refused with "permission denied" (found with the first test purchase, 2026-12-23).
grant select, insert, update on public.entitlements to service_role;

-- "Show my badge": on or off for your own row (made if nothing has been bought yet, so the choice is kept).
create or replace function public.set_show_badge(shown boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  insert into public.entitlements (user_id, show_badge) values (auth.uid(), shown)
  on conflict (user_id) do update set show_badge = excluded.show_badge, updated_at = now();
end;
$$;
revoke all on function public.set_show_badge(boolean) from public, anon;
grant execute on function public.set_show_badge(boolean) to authenticated;

-- The shown badges of these people: yourself and your friends only, and only where "Show my badge" is on.
create or replace function public.patron_badges(people uuid[])
returns table (user_id uuid, patron text)
language sql stable security definer set search_path = ''
as $$
  select e.user_id, e.patron
  from public.entitlements e
  where e.user_id = any (people)
    and e.patron is not null
    and e.show_badge
    and (e.user_id = (select auth.uid()) or public.is_friend(e.user_id));
$$;
revoke all on function public.patron_badges(uuid[]) from public, anon;
grant execute on function public.patron_badges(uuid[]) to authenticated;
