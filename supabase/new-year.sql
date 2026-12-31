-- New Year 2027: one free month of Premium for every account that asks for it in January (Inigo, 2026-12-31).
-- The same file in Watch Heart, Prompt Heart and Story Heart (master: Tools\expo\new-year). Paste into Supabase
-- Dashboard -> SQL Editor -> New query, then Run. Safe to run more than once. Needs premium.sql first.
--
--   * One month for each account, once: new_year_gifts has one row per account.
--   * It can be asked for from the first midnight anywhere (UTC+14) to the end of January in the last place (UTC-12).
--     Each phone goes by its own clock for when it shows the greeting.
--   * The month is entitlements.gift_until, apart from what the RevenueCat webhook writes, so neither undoes the other.
--   * Someone with a paid plan keeps the month until that plan ends. Premium for good needs none, and gets none.
--   * No card and no renewal: the month simply ends.

alter table public.entitlements add column if not exists gift_until timestamptz;

create table if not exists public.new_year_gifts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  -- When the month was added; null while a paid plan is still running.
  started_at timestamptz
);
-- No policies: only the function below reads or writes it.
alter table public.new_year_gifts enable row level security;
revoke all on public.new_year_gifts from anon, authenticated;

create or replace function public.new_year_gift(claim boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  mine public.entitlements;
  gift public.new_year_gifts;
  forever boolean;
  paying boolean;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  -- One at a time per person, so two phones at once can't both add the month.
  perform pg_advisory_xact_lock(hashtextextended('new-year:' || uid::text, 0));
  select * into mine from public.entitlements where user_id = uid;
  forever := coalesce(mine.premium and mine.premium_until is null, false);
  paying := coalesce(mine.premium and mine.premium_until > now(), false);

  if claim and not forever and now() >= '2026-12-31 10:00+00' and now() < '2027-02-01 12:00+00' then
    insert into public.new_year_gifts (user_id) values (uid) on conflict (user_id) do nothing;
  end if;

  select * into gift from public.new_year_gifts where user_id = uid;
  if gift.user_id is not null and gift.started_at is null and not forever and not paying then
    insert into public.entitlements as e (user_id, gift_until) values (uid, now() + interval '1 month')
    on conflict (user_id) do update
      set gift_until = greatest(now(), coalesce(e.gift_until, now())) + interval '1 month', updated_at = now()
    returning * into mine;
    update public.new_year_gifts set started_at = now() where user_id = uid returning * into gift;
  end if;

  return jsonb_build_object(
    'claimed', gift.user_id is not null,
    'waiting', gift.user_id is not null and gift.started_at is null,
    'forever', forever,
    'until', mine.gift_until
  );
end;
$$;
revoke all on function public.new_year_gift(boolean) from public, anon;
grant execute on function public.new_year_gift(boolean) to authenticated;
