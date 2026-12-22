-- Story Heart: friends' profiles, and being among friends (What's new 27). Paste into Supabase Dashboard -> SQL Editor
-- -> New query, then Run, after friends2.sql. Safe to run more than once. NOT RUN YET: ask Inigo first. The app works
-- without it: what's here simply doesn't show until it has run.
--
--   * Favourites (`favs:me`: books, authors, podcasts, a line) and badges (`badges:me`), each shown to friends unless
--     its switch is off (`favourites`, `badges` in profile:me's sharing).
--   * Comments on a book on someone's shelves, seen by all of that reader's friends. The app says so where one is
--     written. A friend of theirs who isn't yours shows by name only, never the photo. The writer or the shelf's owner
--     can delete one. (The private replies of friends2.sql stay as they are.)
--   * Cheers: one tap for a friend's badge, streak or favourites, or a hello.
--   * People you may know: friends of your friends who switched on `findable` (off unless turned on), by name and how
--     many friends you share. One asks, the other says yes, and only then are they friends.
-- As before, readers never read each other's records or these tables: only the functions below, which check who's
-- asking.

-- ---------------------------------------------------------------------------------------------
-- Tables

create table if not exists public.entry_comments (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users (id) on delete cascade,
  entry_id text not null check (length(entry_id) <= 512),
  author uuid not null references auth.users (id) on delete cascade,
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists entry_comments_entry on public.entry_comments (owner, entry_id, created_at);
create index if not exists entry_comments_author on public.entry_comments (author, created_at);

create table if not exists public.friend_cheers (
  owner uuid not null references auth.users (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  about text not null check (about ~ '^(badge:[a-z]{3,10}-[0-9]{1,4}|streak:[0-9]{1,5}|favs|hello)$'),
  created_at timestamptz not null default now(),
  primary key (owner, user_id, about),
  check (owner <> user_id)
);
create index if not exists friend_cheers_owner_at on public.friend_cheers (owner, created_at desc);
create index if not exists friend_cheers_user_at on public.friend_cheers (user_id, created_at desc);

create table if not exists public.friend_asks (
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Said no to: not asked again, and not told.
  refused_at timestamptz,
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
create index if not exists friend_asks_to on public.friend_asks (to_user, created_at desc);

revoke all on public.entry_comments, public.friend_cheers, public.friend_asks from anon, authenticated;
alter table public.entry_comments enable row level security;
alter table public.friend_cheers enable row level security;
alter table public.friend_asks enable row level security;

-- ---------------------------------------------------------------------------------------------
-- Helpers (only the functions below call them)

create or replace function public.name_of(who uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select nullif(trim(left(p.data ->> 'name', 40)), '')
    from public.records p
    where p.user_id = who and p.kind = 'prefs' and p.id = 'profile:me' and not p.removed
  ), 'A reader');
$$;

-- How many friends two people share.
create or replace function public.shared_friends(a uuid, b uuid)
returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int
  from public.friendships x join public.friendships y on x.friend_id = y.friend_id
  where x.user_id = a and y.user_id = b;
$$;

-- Someone's favourites as a friend sees them: covers and photos only from the web, words cut to a length.
create or replace function public.favs_for_friends(owner uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'books', coalesce((
      select jsonb_agg(public.book_for_friends(b.v) order by b.n)
      from jsonb_array_elements(case when jsonb_typeof(r.data -> 'books') = 'array' then r.data -> 'books' else '[]'::jsonb end) with ordinality b (v, n) where b.n <= 4
    ), '[]'::jsonb),
    'authors', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('key', left(a.v ->> 'key', 120), 'name', left(a.v ->> 'name', 120),
        'photo', case when a.v ->> 'photo' ~ '^https://' then left(a.v ->> 'photo', 500) end)) order by a.n)
      from jsonb_array_elements(case when jsonb_typeof(r.data -> 'authors') = 'array' then r.data -> 'authors' else '[]'::jsonb end) with ordinality a (v, n) where a.n <= 6
    ), '[]'::jsonb),
    'shows', coalesce((
      -- A podcast added by its own link can be private to its listener: only those from the public charts go.
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', left(s.v ->> 'id', 40), 'title', left(s.v ->> 'title', 200), 'author', left(s.v ->> 'author', 200),
        'image', case when s.v ->> 'image' ~ '^https://' then left(s.v ->> 'image', 1000) end)) order by s.n)
      from jsonb_array_elements(case when jsonb_typeof(r.data -> 'shows') = 'array' then r.data -> 'shows' else '[]'::jsonb end) with ordinality s (v, n)
      where s.n <= 4 and s.v ->> 'id' ~ '^[0-9]+$'
    ), '[]'::jsonb),
    'line', case when r.data -> 'line' ->> 'text' is not null then jsonb_strip_nulls(jsonb_build_object(
      'id', left(r.data -> 'line' ->> 'id', 80), 'text', left(r.data -> 'line' ->> 'text', 600),
      'title', left(r.data -> 'line' ->> 'title', 300), 'authors', left(r.data -> 'line' ->> 'authors', 300))) end
  ))
  from public.records r
  where r.user_id = favs_for_friends.owner and r.kind = 'prefs' and r.id = 'favs:me' and not r.removed;
$$;

-- Someone's badges as a friend sees them: which, when, and the ones worn.
create or replace function public.badges_for_friends(owner uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'won', case when jsonb_typeof(r.data -> 'all') = 'object' then r.data -> 'all' else '{}'::jsonb end,
    'worn', case when jsonb_typeof(r.data -> 'worn') = 'array' then r.data -> 'worn' else '[]'::jsonb end
  )
  from public.records r
  where r.user_id = badges_for_friends.owner and r.kind = 'prefs' and r.id = 'badges:me' and not r.removed
    and length(r.data::text) < 20000;
$$;

-- ---------------------------------------------------------------------------------------------
-- Comments

-- Write on a book on your own shelves or a friend's. A hundred an hour at most.
create or replace function public.comment_entry(owner uuid, entry text, body text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean text := left(trim(coalesce(body, '')), 500);
  got uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if clean = '' then raise exception 'empty'; end if;
  if uid <> owner and not public.is_friend(owner) then raise exception 'not friends'; end if;
  if not public.shares(owner, 'shelves') then raise exception 'not shared'; end if;
  if (select count(*) from public.entry_comments c where c.author = uid and c.created_at > now() - interval '1 hour') >= 100 then
    raise exception 'too many';
  end if;
  insert into public.entry_comments (owner, entry_id, author, body) values (owner, left(entry, 512), uid, clean) returning id into got;
  return got;
end;
$$;

-- Take back your own comment, or take one off your own shelf.
create or replace function public.delete_comment(comment uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.entry_comments c where c.id = comment and (select auth.uid()) in (c.author, c.owner);
$$;

-- The comments on a book, the oldest first. A photo only for your own friends.
create or replace function public.comments_on(owner uuid, entry text)
returns table (id uuid, author uuid, name text, photo_path text, body text, at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.author, public.name_of(c.author),
         case when public.is_friend(c.author) then public.face_of(c.author) ->> 'photoPath' end,
         c.body, c.created_at
  from public.entry_comments c
  where c.owner = comments_on.owner and c.entry_id = comments_on.entry
    and ((select auth.uid()) = comments_on.owner or (public.is_friend(comments_on.owner) and public.shares(comments_on.owner, 'shelves')))
  order by c.created_at
  limit 300;
$$;

-- ---------------------------------------------------------------------------------------------
-- Cheers

-- Cheer a friend for a badge, a streak or their favourites, or say hello. The same thing once a day at most.
create or replace function public.cheer_friend(friend uuid, about text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if not public.is_friend(friend) then raise exception 'not friends'; end if;
  if (select count(*) from public.friend_cheers c where c.user_id = uid and c.created_at > now() - interval '1 hour') >= 100 then
    raise exception 'too many';
  end if;
  insert into public.friend_cheers (owner, user_id, about) values (friend, uid, cheer_friend.about)
    on conflict on constraint friend_cheers_pkey do update set created_at = now() where friend_cheers.created_at < now() - interval '20 hours';
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- People you may know

-- Whether this person can be found by you: they said so, and you share a friend.
create or replace function public.can_find(who uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.shares_opt_in(who, 'findable') and public.shared_friends((select auth.uid()), who) > 0;
$$;

-- Ask someone to be friends. If they had asked you, you are friends at once ('friends'); otherwise 'asked'.
create or replace function public.ask_friend(person uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if person = uid then raise exception 'yourself'; end if;
  if public.is_friend(person) then return 'friends'; end if;
  if exists (select 1 from public.friend_asks a where a.from_user = person and a.to_user = uid and a.refused_at is null) then
    insert into public.friendships (user_id, friend_id) values (uid, person), (person, uid) on conflict do nothing;
    delete from public.friend_asks a where (a.from_user = person and a.to_user = uid) or (a.from_user = uid and a.to_user = person);
    return 'friends';
  end if;
  if not public.can_find(person) then raise exception 'not found'; end if;
  if (select count(*) from public.friend_asks a where a.from_user = uid and a.created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many';
  end if;
  insert into public.friend_asks (from_user, to_user) values (uid, person) on conflict do nothing;
  return 'asked';
end;
$$;

-- Say yes or no to someone who asked. A no is kept (so they can't keep asking) and never told.
create or replace function public.answer_ask(person uuid, accept boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if not exists (select 1 from public.friend_asks a where a.from_user = person and a.to_user = uid and a.refused_at is null) then return; end if;
  if accept then
    insert into public.friendships (user_id, friend_id) values (uid, person), (person, uid) on conflict do nothing;
    delete from public.friend_asks a where (a.from_user = person and a.to_user = uid) or (a.from_user = uid and a.to_user = person);
  else
    update public.friend_asks a set refused_at = now() where a.from_user = person and a.to_user = uid;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- All of it in one call: friends' favourites and badges, cheers to you and from you, comments for you, how many
-- comments friends' latest books have, asks waiting, and people you may know.

create or replace function public.friends_more()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'profiles', coalesce((
      select jsonb_object_agg(f.friend_id, jsonb_strip_nulls(jsonb_build_object(
        'favs', case when public.shares(f.friend_id, 'favourites') then public.favs_for_friends(f.friend_id) end,
        'badges', case when public.shares(f.friend_id, 'badges') then public.badges_for_friends(f.friend_id) end,
        'common', public.shared_friends((select auth.uid()), f.friend_id)
      )))
      from public.friendships f where f.user_id = (select auth.uid())
    ), '{}'::jsonb),
    'cheers', coalesce((
      select jsonb_agg(jsonb_build_object('user', c.user_id, 'about', c.about, 'at', c.created_at) order by c.created_at desc)
      from (
        select * from public.friend_cheers c where c.owner = (select auth.uid()) and public.is_friend(c.user_id)
        order by c.created_at desc limit 40
      ) c
    ), '[]'::jsonb),
    'sent', coalesce((
      select jsonb_agg(jsonb_build_object('user', c.owner, 'about', c.about, 'at', c.created_at))
      from public.friend_cheers c
      where c.user_id = (select auth.uid()) and c.created_at > now() - interval '60 days'
    ), '[]'::jsonb),
    -- Comments on your books, and those after yours on a book you commented on too.
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'owner', c.owner, 'entry', c.entry_id, 'author', c.author, 'name', public.name_of(c.author), 'body', c.body, 'at', c.created_at,
        'title', (select left(e.data -> 'book' ->> 'title', 300) from public.records e where e.user_id = c.owner and e.kind = 'entry' and e.id = c.entry_id and not e.removed)) order by c.created_at desc)
      from (
        select c.* from public.entry_comments c
        where c.author <> (select auth.uid()) and c.created_at > now() - interval '62 days'
          and (
            c.owner = (select auth.uid())
            or (public.is_friend(c.owner) and public.shares(c.owner, 'shelves') and exists (
              select 1 from public.entry_comments mine
              where mine.owner = c.owner and mine.entry_id = c.entry_id and mine.author = (select auth.uid()) and mine.created_at < c.created_at
            ))
          )
        order by c.created_at desc limit 40
      ) c
    ), '[]'::jsonb),
    'counts', coalesce((
      select jsonb_agg(jsonb_build_object('owner', x.owner, 'entry', x.entry_id, 'n', x.n))
      from (
        select c.owner, c.entry_id, count(*) as n from public.entry_comments c
        where c.owner = (select auth.uid()) or (public.is_friend(c.owner) and public.shares(c.owner, 'shelves'))
        group by 1, 2 order by max(c.created_at) desc limit 300
      ) x
    ), '[]'::jsonb),
    'asks', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.from_user, 'name', public.name_of(a.from_user), 'common', public.shared_friends((select auth.uid()), a.from_user), 'at', a.created_at) order by a.created_at desc)
      from public.friend_asks a
      where a.to_user = (select auth.uid()) and a.refused_at is null and not public.is_friend(a.from_user)
    ), '[]'::jsonb),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', public.name_of(p.id), 'common', p.common,
        'asked', exists (select 1 from public.friend_asks a where a.from_user = (select auth.uid()) and a.to_user = p.id)) order by p.common desc)
      from (
        select y.friend_id as id, count(*)::int as common
        from public.friendships x join public.friendships y on y.user_id = x.friend_id
        where x.user_id = (select auth.uid()) and y.friend_id <> (select auth.uid()) and not public.is_friend(y.friend_id)
          and public.shares_opt_in(y.friend_id, 'findable')
          and not exists (select 1 from public.friend_asks a where a.from_user = y.friend_id and a.to_user = (select auth.uid()))
        group by 1 order by 2 desc limit 20
      ) p
    ), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Unfriending also takes back comments, cheers and asks between the two.

create or replace function public.remove_friend(friend uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.friendships
  where (user_id = (select auth.uid()) and friend_id = friend) or (user_id = friend and friend_id = (select auth.uid()));
  delete from public.entry_reactions
  where (owner = (select auth.uid()) and user_id = friend) or (owner = friend and user_id = (select auth.uid()));
  delete from public.recommendations
  where (from_user = (select auth.uid()) and to_user = friend) or (from_user = friend and to_user = (select auth.uid()));
  delete from public.entry_replies r
  where (r.owner = (select auth.uid()) and r.friend = remove_friend.friend) or (r.owner = remove_friend.friend and r.friend = (select auth.uid()));
  delete from public.entry_comments c
  where (c.owner = (select auth.uid()) and c.author = remove_friend.friend) or (c.owner = remove_friend.friend and c.author = (select auth.uid()));
  delete from public.friend_cheers c
  where (c.owner = (select auth.uid()) and c.user_id = remove_friend.friend) or (c.owner = remove_friend.friend and c.user_id = (select auth.uid()));
  delete from public.friend_asks a
  where (a.from_user = (select auth.uid()) and a.to_user = remove_friend.friend) or (a.from_user = remove_friend.friend and a.to_user = (select auth.uid()));
  update public.read_together set status = 'ended', answered_at = coalesce(answered_at, now())
  where status <> 'ended' and (
    (asked_by = (select auth.uid()) and partner = remove_friend.friend) or (asked_by = remove_friend.friend and partner = (select auth.uid()))
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Who may call what

do $$
declare fn text;
begin
  foreach fn in array array[
    'comment_entry(uuid, text, text)', 'delete_comment(uuid)', 'comments_on(uuid, text)', 'cheer_friend(uuid, text)',
    'ask_friend(uuid)', 'answer_ask(uuid, boolean)', 'friends_more()', 'remove_friend(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
  foreach fn in array array[
    'name_of(uuid)', 'shared_friends(uuid, uuid)', 'favs_for_friends(uuid)', 'badges_for_friends(uuid)', 'can_find(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
end;
$$;
