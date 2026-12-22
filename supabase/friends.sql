-- Story Heart: profiles' photos, friends by invite code, and what friends see of each other (Watch Heart's way).
-- Paste into Supabase Dashboard -> SQL Editor -> New query, then Run, after schema.sql. Safe to run more than once.
--
-- How it's private:
--   * The profile (name, a line, the photo's path, what's shared) is the reader's own record, `prefs` / `profile:me`
--     in `records`, which keeps its "own rows only" policy. The photo is a small JPEG in the private "avatars" bucket,
--     in the account's own folder.
--   * Each account has one invite code. Entering someone's code makes you friends both ways; either of you can
--     unfriend, and a new code stops the old one working for anyone new. Ten wrong codes an hour, then a wait.
--   * Friends never read each other's records. They see each other only through the functions below, which check the
--     friendship and return just what each person shares (profile:me's sharing: shelves, reviews, minutes; each on
--     unless switched off). Quotes, places in books, bookmarks, podcasts and the reader's own servers are never shared.
--     A cover that is a file on the phone is never sent.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------------------------
-- Photos

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

drop policy if exists "own avatar read" on storage.objects;
create policy "own avatar read" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own avatar write" on storage.objects;
create policy "own avatar write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own avatar update" on storage.objects;
create policy "own avatar update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own avatar delete" on storage.objects;
create policy "own avatar delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------------------------
-- Tables

create table if not exists public.invite_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.friendships (
  user_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

-- Wrong codes, to slow down guessing. Only the functions use it.
create table if not exists public.invite_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists invite_attempts_user_at on public.invite_attempts (user_id, at);

-- A friend's reaction to a book on your shelves: one each, from a small set.
create table if not exists public.entry_reactions (
  owner uuid not null references auth.users (id) on delete cascade,
  entry_id text not null check (length(entry_id) <= 512),
  user_id uuid not null references auth.users (id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (owner, entry_id, user_id)
);
create index if not exists entry_reactions_owner_at on public.entry_reactions (owner, created_at desc);
create index if not exists entry_reactions_user_at on public.entry_reactions (user_id, created_at);

-- New projects grant the API roles nothing on new tables, older ones everything: say exactly what's allowed. Readers
-- see their own code and friendships; everything else goes through the functions.
revoke all on public.invite_codes, public.friendships, public.invite_attempts, public.entry_reactions from anon, authenticated;
grant select on public.invite_codes, public.friendships to authenticated;

alter table public.invite_codes enable row level security;
alter table public.friendships enable row level security;
alter table public.invite_attempts enable row level security;
alter table public.entry_reactions enable row level security;

drop policy if exists "own code" on public.invite_codes;
create policy "own code" on public.invite_codes
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "own friendships" on public.friendships;
create policy "own friendships" on public.friendships
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------------------------
-- Helpers

create or replace function public.is_friend(other uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.friendships where user_id = (select auth.uid()) and friend_id = other);
$$;

-- What someone shares: shelves, reviews, minutes (each on unless they turned it off).
create or replace function public.shares(owner uuid, what text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select (r.data -> 'sharing' ->> what)::boolean
    from public.records r
    where r.user_id = owner and r.kind = 'prefs' and r.id = 'profile:me' and not r.removed
  ), true);
$$;

-- A book on someone's shelves as a friend sees it: the book (a cover only when it's on the web), the shelf, how far,
-- the dates and rating, and the review only when shared. Never earlier readings' reviews.
create or replace function public.entry_for_friends(owner uuid, entry jsonb)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', entry ->> 'id',
    'book', jsonb_strip_nulls(jsonb_build_object(
      'key', entry -> 'book' ->> 'key',
      'title', left(entry -> 'book' ->> 'title', 300),
      'authors', left(entry -> 'book' ->> 'authors', 300),
      'cover', case when entry -> 'book' ->> 'cover' ~ '^https://' then entry -> 'book' ->> 'cover' end,
      'year', entry -> 'book' ->> 'year',
      'lang', entry -> 'book' ->> 'lang',
      'source', entry -> 'book' ->> 'source',
      'freeId', entry -> 'book' ->> 'freeId'
    )),
    'shelf', entry ->> 'shelf',
    'percent', entry -> 'percent',
    'startedAt', entry -> 'startedAt',
    'finishedAt', entry -> 'finishedAt',
    'rating', entry -> 'rating',
    'review', case when public.shares(owner, 'reviews') then nullif(left(entry ->> 'review', 4000), '') end,
    'updatedAt', entry -> 'updatedAt'
  ));
$$;

-- The reactions on a book on someone's shelves: each emoji, how many, and whether one is yours.
create or replace function public.reactions_on(owner uuid, entry text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('emoji', x.emoji, 'count', x.n, 'mine', x.mine) order by x.n desc), '[]'::jsonb)
  from (
    select r.emoji, count(*) as n, bool_or(r.user_id = (select auth.uid())) as mine
    from public.entry_reactions r
    where r.owner = reactions_on.owner and r.entry_id = reactions_on.entry
    group by r.emoji
  ) x;
$$;

-- Someone's minutes for each of the last 62 days (all their phones together), as { "YYYY-MM-DD": minutes }.
create or replace function public.days_of(owner uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_object_agg(d.day, d.total), '{}'::jsonb)
  from (
    select left(r.id, 10) as day, round(sum(coalesce((r.data ->> 'total')::numeric, 0)), 1) as total
    from public.records r
    where r.user_id = owner and r.kind = 'day' and not r.removed
      and left(r.id, 10) >= to_char(current_date - 62, 'YYYY-MM-DD')
    group by 1
  ) d;
$$;

-- ---------------------------------------------------------------------------------------------
-- Codes and friendships

-- Your invite code (made the first time); with reset, a new one, and the old one stops working.
create or replace function public.my_invite_code(reset boolean default false)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O, 1/I/L
  c text;
  b bytea;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if not reset then
    select code into c from public.invite_codes where user_id = uid;
    if c is not null then return c; end if;
  end if;
  loop
    b := extensions.gen_random_bytes(8);
    c := '';
    for i in 0..7 loop
      c := c || substr(alphabet, (get_byte(b, i) % length(alphabet)) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.invite_codes where code = c);
  end loop;
  insert into public.invite_codes (user_id, code) values (uid, c)
    on conflict (user_id) do update set code = excluded.code, created_at = now();
  return c;
end;
$$;

-- Become friends with whoever owns this code (both ways). Returns their account id, or null when no one has that code
-- (returned, not raised: raising would undo the record of the wrong guess).
create or replace function public.redeem_invite(invite text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean text := upper(regexp_replace(coalesce(invite, ''), '[^A-Za-z0-9]', '', 'g'));
  owner uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if (select count(*) from public.invite_attempts where user_id = uid and at > now() - interval '1 hour') >= 10 then
    raise exception 'too many';
  end if;
  select user_id into owner from public.invite_codes where code = clean;
  if owner is null then
    insert into public.invite_attempts (user_id) values (uid);
    return null;
  end if;
  if owner = uid then raise exception 'own code'; end if;
  insert into public.friendships (user_id, friend_id) values (uid, owner), (owner, uid) on conflict do nothing;
  return owner;
end;
$$;

-- Unfriend, both ways, and take back each other's reactions.
create or replace function public.remove_friend(friend uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.friendships
  where (user_id = (select auth.uid()) and friend_id = friend) or (user_id = friend and friend_id = (select auth.uid()));
  delete from public.entry_reactions
  where (owner = (select auth.uid()) and user_id = friend) or (owner = friend and user_id = (select auth.uid()));
$$;

-- ---------------------------------------------------------------------------------------------
-- What friends see

-- Your friends: name, line, photo, the books they're reading, how many they've read this year, their daily goal and
-- minutes (for their streak and the week's minutes), each as they share it.
create or replace function public.my_friends()
returns table (user_id uuid, name text, bio text, photo_path text, since timestamptz, reading jsonb, read_year bigint, daily int, days jsonb)
language sql stable security definer set search_path = ''
as $$
  select f.friend_id,
         coalesce(left(p.data ->> 'name', 40), ''),
         coalesce(left(p.data ->> 'bio', 160), ''),
         p.data ->> 'photoPath',
         f.created_at,
         case when public.shares(f.friend_id, 'shelves') then coalesce((
           select jsonb_agg(public.entry_for_friends(f.friend_id, x.data) order by (x.data ->> 'updatedAt')::bigint desc)
           from (
             select e.data from public.records e
             where e.user_id = f.friend_id and e.kind = 'entry' and not e.removed and e.data ->> 'shelf' = 'reading'
             order by (e.data ->> 'updatedAt')::bigint desc limit 3
           ) x
         ), '[]'::jsonb) else '[]'::jsonb end,
         case when public.shares(f.friend_id, 'shelves') then (
           select count(*) from public.records e
           where e.user_id = f.friend_id and e.kind = 'entry' and not e.removed and e.data ->> 'shelf' = 'read'
             and coalesce((e.data ->> 'finishedAt')::bigint, 0) >= extract(epoch from date_trunc('year', now())) * 1000
         ) else 0 end,
         coalesce((
           select (g.data ->> 'dailyMinutes')::int from public.records g
           where g.user_id = f.friend_id and g.kind = 'prefs' and g.id = 'reading' and not g.removed
         ), 15),
         case when public.shares(f.friend_id, 'minutes') then public.days_of(f.friend_id) else null end
  from public.friendships f
  left join public.records p on p.user_id = f.friend_id and p.kind = 'prefs' and p.id = 'profile:me' and not p.removed
  where f.user_id = (select auth.uid())
  order by f.created_at desc;
$$;

-- A friend's shelves, the latest first, with reactions.
create or replace function public.friend_shelf(friend uuid, max_rows int default 600)
returns table (entry jsonb, reactions jsonb)
language sql stable security definer set search_path = ''
as $$
  select public.entry_for_friends(friend, e.data), public.reactions_on(friend, e.id)
  from public.records e
  where public.is_friend(friend) and public.shares(friend, 'shelves')
    and e.user_id = friend and e.kind = 'entry' and not e.removed
  order by (e.data ->> 'updatedAt')::bigint desc
  limit least(max_rows, 2000);
$$;

-- What your friends have been reading lately (the last two months), across all of them, with reactions.
create or replace function public.friends_feed(max_rows int default 60)
returns table (user_id uuid, entry jsonb, reactions jsonb)
language sql stable security definer set search_path = ''
as $$
  select e.user_id, public.entry_for_friends(e.user_id, e.data), public.reactions_on(e.user_id, e.id)
  from public.records e
  join public.friendships f on f.friend_id = e.user_id and f.user_id = (select auth.uid())
  where e.kind = 'entry' and not e.removed and public.shares(e.user_id, 'shelves')
    and coalesce((e.data ->> 'updatedAt')::bigint, 0) >= (extract(epoch from now()) - 62 * 86400) * 1000
  order by (e.data ->> 'updatedAt')::bigint desc
  limit least(max_rows, 200);
$$;

-- Friends who have this book on their shelves.
create or replace function public.book_friends(book_key text)
returns table (user_id uuid, entry jsonb)
language sql stable security definer set search_path = ''
as $$
  select e.user_id, public.entry_for_friends(e.user_id, e.data)
  from public.records e
  join public.friendships f on f.friend_id = e.user_id and f.user_id = (select auth.uid())
  where e.kind = 'entry' and not e.removed and public.shares(e.user_id, 'shelves')
    and e.data -> 'book' ->> 'key' = book_key
  order by (e.data ->> 'updatedAt')::bigint desc
  limit 50;
$$;

-- React to a friend's book, change your reaction, or take it off (null, or the one already there). Returns yours now.
create or replace function public.react_entry(owner uuid, entry text, emoji text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  had text;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if not public.is_friend(owner) then raise exception 'not friends'; end if;
  select r.emoji into had from public.entry_reactions r where r.owner = react_entry.owner and r.entry_id = entry and r.user_id = uid;
  if emoji is null or emoji = had then
    delete from public.entry_reactions r where r.owner = react_entry.owner and r.entry_id = entry and r.user_id = uid;
    return null;
  end if;
  if emoji not in ('❤️', '🔥', '👏', '📚', '😮') then raise exception 'not offered'; end if;
  if (select count(*) from public.entry_reactions r where r.user_id = uid and r.created_at > now() - interval '1 hour') >= 300 then
    raise exception 'too many';
  end if;
  insert into public.entry_reactions (owner, entry_id, user_id, emoji) values (owner, entry, uid, emoji)
    on conflict on constraint entry_reactions_pkey do update set emoji = excluded.emoji, created_at = now();
  return emoji;
end;
$$;

-- Friends' reactions to the books on your shelves, the latest first.
create or replace function public.reactions_to_me(max_rows int default 40)
returns table (user_id uuid, entry_id text, emoji text, at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select r.user_id, r.entry_id, r.emoji, r.created_at
  from public.entry_reactions r
  where r.owner = (select auth.uid()) and public.is_friend(r.user_id)
  order by r.created_at desc
  limit least(max_rows, 200);
$$;

-- Only signed-in accounts can call these. The helpers read anyone's records, so no one calls them directly: only the
-- functions above do (as their owner). is_friend is the exception, for the photos' policy below; it says only whether
-- the caller is someone's friend.
do $$
declare fn text;
begin
  foreach fn in array array[
    'my_invite_code(boolean)', 'redeem_invite(text)', 'remove_friend(uuid)', 'my_friends()', 'friend_shelf(uuid, int)',
    'friends_feed(int)', 'book_friends(text)', 'react_entry(uuid, text, text)', 'reactions_to_me(int)', 'is_friend(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
  foreach fn in array array['shares(uuid, text)', 'entry_for_friends(uuid, jsonb)', 'reactions_on(uuid, text)', 'days_of(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
end;
$$;

-- Friends can see each other's photos (the bucket stays private to everyone else).
drop policy if exists "friends read avatars" on storage.objects;
create policy "friends read avatars" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and public.is_friend(((storage.foldername(name))[1])::uuid));
