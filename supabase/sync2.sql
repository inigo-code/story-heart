-- Story Heart: a steadier sync. Paste into Supabase Dashboard -> SQL Editor -> New query, then Run (after schema.sql).
-- Safe to run more than once; it changes one function and no rows. NOT RUN YET: ask Inigo first.
--
-- The newer write wins, by each phone's own clock. A phone whose clock runs ahead (a wrong date, a wrong year) stamped
-- its records in the future, and every other phone's changes to them were then thrown away until that day came. Now:
--   * a write from the future counts as written now;
--   * a row already stamped in the future counts as written now too, so the next change to it from any phone goes in
--     (nothing has to be repaired by hand);
--   * one record over 1 MB is ignored: the app's largest are a few hundred KB.

create or replace function public.sync_lww()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  now_ms constant bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if length(new.data::text) > 1000000 then
    return null;
  end if;
  new.modified_at := least(new.modified_at, now_ms);
  -- A row stamped ahead of now gives way to any new write; otherwise the stored row stays when it's the same or newer
  -- (this also stops echo loops).
  if tg_op = 'UPDATE' and old.modified_at <= now_ms and new.modified_at <= old.modified_at then
    return null;
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;
