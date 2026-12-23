-- Story Heart: liked books among friends (What's new 36). Paste into Supabase Dashboard -> SQL Editor -> New query,
-- then Run, after friends2.sql. Safe to run more than once, and it changes nothing that's there: it adds one function.
--
--   * A friend's liked books (`like:<book>`, which ride in `prefs` as every later kind does), only when that friend has
--     switched on "Your liked books" in What friends see (`likes` in profile:me's sharing). Unlike most of the switches
--     it is off until turned on, so it isn't read with public.shares(), which takes no answer for a yes.
--   * The book alone goes, tidied as on a shelf (book_for_friends): never when it was liked, and nothing else.

create or replace function public.friend_likes(friend uuid, max_rows int default 300)
returns table (book jsonb)
language sql stable security definer set search_path = ''
as $$
  select public.book_for_friends(l.data -> 'book')
  from public.records l
  where public.is_friend(friend_likes.friend)
    and exists (
      select 1 from public.records p
      where p.user_id = friend_likes.friend and p.kind = 'prefs' and p.id = 'profile:me' and not p.removed
        and p.data -> 'sharing' -> 'likes' = 'true'::jsonb
    )
    and l.user_id = friend_likes.friend and l.kind = 'prefs' and l.id like 'like:%' and not l.removed
    and l.data -> 'book' ->> 'key' is not null and l.data -> 'book' ->> 'title' is not null
  order by case when jsonb_typeof(l.data -> 'at') = 'number' then (l.data ->> 'at')::numeric else 0 end desc
  limit least(greatest(max_rows, 0), 600);
$$;

revoke all on function public.friend_likes(uuid, int) from public, anon;
grant execute on function public.friend_likes(uuid, int) to authenticated;
