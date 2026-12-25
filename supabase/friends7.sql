-- Story Heart: two more pieces of news from friends (What's new 45). Paste into Supabase Dashboard -> SQL Editor -> New
-- query, then Run, after friends5.sql. Safe to run more than once, and it changes nothing that's there: it adds one
-- function and two triggers. Without it the app works as before, and Friends still says so when it's next opened.
--
--   * Someone enters your code, or says yes when you asked to be friends: you hear that they're your friend now. Whoever
--     did it isn't told what they just did.
--   * Someone says yes to reading a book together: whoever asked hears of it.
--
-- They go through tell_friend (friends5.sql), so the same limits hold: only to a phone with Notes from friends on, plain
-- where book names are kept off the lock screen, never from someone blocked, and never twice within a day.

create or replace function public.friend_yes()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  begin
    if tg_table_name = 'friendships' then
      if uid is not null and new.user_id <> uid then
        perform public.tell_friend(new.user_id, new.friend_id, 'friends', 'Is your friend now');
      end if;
    elsif new.status = 'on' and old.status = 'asked' then
      perform public.tell_friend(new.asked_by, new.partner, 'yes:' || new.id, 'Is reading ' || left(new.book ->> 'title', 80) || ' with you');
    end if;
  exception when others then null;
  end;
  return null;
end;
$$;

drop trigger if exists friend_yes on public.friendships;
create trigger friend_yes after insert on public.friendships for each row execute function public.friend_yes();
drop trigger if exists friend_yes on public.read_together;
create trigger friend_yes after update on public.read_together for each row execute function public.friend_yes();

revoke all on function public.friend_yes() from public, anon, authenticated;
