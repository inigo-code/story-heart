-- Story Heart: more to do with friends (1.0.1). Paste into Supabase Dashboard -> SQL Editor -> New query, then Run,
-- after friends.sql. Safe to run more than once.
--
--   * A book sent to a friend, with a line ("you'd like this"). Kept until they shelve it or say it isn't for them.
--   * Reading together: one friend asks, the other says yes, and each sees how far the other is in that book, and
--     nothing more of their shelves than they already share.
--   * A goal together: a few friends (up to eight) and a number of minutes a week, which all their reading adds up to.
--     Each one says yes before joining; the members see each other's name and minutes in it.
--   * Replies on a book on someone's shelves: a short thread between its owner and one friend, seen only by the two.
--   * Quotes the reader chooses to share (each quote's own `shared`; the note kept with it never goes).
--   * What someone is listening to: their latest podcast episode, only when they switch it on (`listening`, off
--     unless turned on).
-- As in friends.sql, readers never read each other's records or these tables: only the functions below, which check
-- who's asking.

-- ---------------------------------------------------------------------------------------------
-- Tables

create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  book_key text not null check (length(book_key) <= 512),
  book jsonb not null,
  note text check (length(note) <= 300),
  created_at timestamptz not null default now(),
  dismissed_at timestamptz,
  unique (from_user, to_user, book_key),
  check (from_user <> to_user)
);
create index if not exists recommendations_to on public.recommendations (to_user, created_at desc);

create table if not exists public.read_together (
  id uuid primary key default gen_random_uuid(),
  book_key text not null check (length(book_key) <= 512),
  book jsonb not null,
  asked_by uuid not null references auth.users (id) on delete cascade,
  partner uuid not null references auth.users (id) on delete cascade,
  status text not null default 'asked' check (status in ('asked', 'on', 'ended')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check (asked_by <> partner)
);
create unique index if not exists read_together_live on public.read_together (least(asked_by, partner), greatest(asked_by, partner), book_key) where status <> 'ended';
create index if not exists read_together_partner on public.read_together (partner);
create index if not exists read_together_asked_by on public.read_together (asked_by);

create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 40),
  weekly int not null check (weekly between 30 and 20000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'asked' check (status in ('asked', 'in')),
  added_by uuid references auth.users (id) on delete set null,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index if not exists circle_members_user on public.circle_members (user_id);

create table if not exists public.entry_replies (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users (id) on delete cascade,
  entry_id text not null check (length(entry_id) <= 512),
  -- The friend the owner is talking with: a thread is the owner and one friend.
  friend uuid not null references auth.users (id) on delete cascade,
  author uuid not null references auth.users (id) on delete cascade,
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  check (owner <> friend),
  check (author in (owner, friend))
);
create index if not exists entry_replies_thread on public.entry_replies (owner, entry_id, friend, created_at);
create index if not exists entry_replies_friend on public.entry_replies (friend, created_at desc);
create index if not exists entry_replies_author on public.entry_replies (author, created_at);

revoke all on public.recommendations, public.read_together, public.circles, public.circle_members, public.entry_replies from anon, authenticated;
alter table public.recommendations enable row level security;
alter table public.read_together enable row level security;
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.entry_replies enable row level security;

-- ---------------------------------------------------------------------------------------------
-- Helpers

-- A book as friends see it: the same few fields as on a shelf (a cover only when it's on the web).
create or replace function public.book_for_friends(b jsonb)
returns jsonb
language sql immutable set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'key', left(b ->> 'key', 512),
    'title', left(b ->> 'title', 300),
    'authors', left(b ->> 'authors', 300),
    'cover', case when b ->> 'cover' ~ '^https://' then left(b ->> 'cover', 1000) end,
    'year', left(b ->> 'year', 12),
    'lang', left(b ->> 'lang', 12),
    'source', case when b ->> 'source' in ('free', 'openlibrary', 'googlebooks', 'hand') then b ->> 'source' end,
    'freeId', left(b ->> 'freeId', 120)
  ));
$$;

-- A shared quote as friends see it: the line, its book and page. Never the note.
create or replace function public.quote_for_friends(q jsonb)
returns jsonb
language sql immutable set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', q ->> 'id',
    'book', public.book_for_friends(q -> 'book'),
    'text', left(q ->> 'text', 1200),
    'page', left(q ->> 'page', 20),
    'createdAt', q -> 'createdAt'
  ));
$$;

-- What someone has switched on that is off until they do (listening).
create or replace function public.shares_opt_in(owner uuid, what text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select (r.data -> 'sharing' ->> what)::boolean
    from public.records r
    where r.user_id = owner and r.kind = 'prefs' and r.id = 'profile:me' and not r.removed
  ), false);
$$;

-- Someone's minutes for each of the last 14 days, as { "YYYY-MM-DD": minutes } (a goal together's week).
create or replace function public.recent_days_of(owner uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_object_agg(d.day, d.total), '{}'::jsonb)
  from (
    select left(r.id, 10) as day, round(sum(coalesce((r.data ->> 'total')::numeric, 0)), 1) as total
    from public.records r
    where r.user_id = owner and r.kind = 'day' and not r.removed
      and left(r.id, 10) >= to_char(current_date - 14, 'YYYY-MM-DD')
    group by 1
  ) d;
$$;

-- Someone's book on their shelves, by its key, as a friend sees it (for reading together).
create or replace function public.entry_by_key(owner uuid, book_key text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select public.entry_for_friends(owner, e.data)
  from public.records e
  where e.user_id = owner and e.kind = 'entry' and not e.removed and e.data -> 'book' ->> 'key' = book_key
  limit 1;
$$;

-- Name and photo of someone in one of your goals together (they said yes to being seen there).
create or replace function public.face_of(owner uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'name', coalesce(left(p.data ->> 'name', 40), ''),
    'photoPath', p.data ->> 'photoPath'
  )
  from (select 1) one
  left join public.records p on p.user_id = owner and p.kind = 'prefs' and p.id = 'profile:me' and not p.removed;
$$;

-- ---------------------------------------------------------------------------------------------
-- A book for a friend

-- Send a friend a book, with a line (or send it again with a new line). Fifty an hour at most.
create or replace function public.recommend_book(friend uuid, book jsonb, note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  b jsonb := public.book_for_friends(book);
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if not public.is_friend(friend) then raise exception 'not friends'; end if;
  if coalesce(b ->> 'key', '') = '' or coalesce(b ->> 'title', '') = '' then raise exception 'no book'; end if;
  if (select count(*) from public.recommendations r where r.from_user = uid and r.created_at > now() - interval '1 hour') >= 50 then
    raise exception 'too many';
  end if;
  insert into public.recommendations (from_user, to_user, book_key, book, note)
  values (uid, friend, b ->> 'key', b, nullif(left(trim(coalesce(note, '')), 300), ''))
  on conflict (from_user, to_user, book_key) do update
    set book = excluded.book, note = excluded.note, created_at = now(), dismissed_at = null;
end;
$$;

-- Done with a book a friend sent: shelved, or not for you.
create or replace function public.dismiss_recommendation(rec uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.recommendations set dismissed_at = now() where id = rec and to_user = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------------------------
-- Reading together

-- Ask a friend to read a book with you. Returns the pair's id (an earlier ask for the same book is the same pair).
create or replace function public.ask_read_together(friend uuid, book jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  b jsonb := public.book_for_friends(book);
  got uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if not public.is_friend(friend) then raise exception 'not friends'; end if;
  if coalesce(b ->> 'key', '') = '' or coalesce(b ->> 'title', '') = '' then raise exception 'no book'; end if;
  select t.id into got from public.read_together t
  where least(t.asked_by, t.partner) = least(uid, friend) and greatest(t.asked_by, t.partner) = greatest(uid, friend)
    and t.book_key = b ->> 'key' and t.status <> 'ended';
  if got is not null then return got; end if;
  if (select count(*) from public.read_together t where t.asked_by = uid and t.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many';
  end if;
  insert into public.read_together (book_key, book, asked_by, partner) values (b ->> 'key', b, uid, friend) returning id into got;
  return got;
end;
$$;

-- Say yes or no to reading together.
create or replace function public.answer_read_together(pair uuid, accept boolean)
returns void
language sql security definer set search_path = ''
as $$
  update public.read_together
  set status = case when accept then 'on' else 'ended' end, answered_at = now()
  where id = pair and partner = (select auth.uid()) and status = 'asked';
$$;

-- Stop reading together (either of you; also takes back an ask).
create or replace function public.end_read_together(pair uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.read_together set status = 'ended', answered_at = coalesce(answered_at, now())
  where id = pair and (select auth.uid()) in (asked_by, partner) and status <> 'ended';
$$;

-- ---------------------------------------------------------------------------------------------
-- Goals together

-- Start a goal together with some of your friends: each is asked, and joins when they say yes.
create or replace function public.create_circle(name text, weekly int, members uuid[])
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  c uuid;
  m uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if coalesce(array_length(members, 1), 0) < 1 or array_length(members, 1) > 7 then raise exception 'one to seven friends'; end if;
  if (select count(*) from public.circle_members cm where cm.user_id = uid) >= 10 then raise exception 'too many'; end if;
  insert into public.circles (name, weekly, created_by) values (left(trim(name), 40), weekly, uid) returning id into c;
  insert into public.circle_members (circle_id, user_id, status, added_by) values (c, uid, 'in', uid);
  foreach m in array members loop
    if m <> uid and public.is_friend(m) then
      insert into public.circle_members (circle_id, user_id, status, added_by) values (c, m, 'asked', uid) on conflict do nothing;
    end if;
  end loop;
  return c;
end;
$$;

-- Ask one more friend into a goal you're in (eight people at most).
create or replace function public.invite_to_circle(circle uuid, friend uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if not exists (select 1 from public.circle_members cm where cm.circle_id = circle and cm.user_id = uid and cm.status = 'in') then raise exception 'not in it'; end if;
  if not public.is_friend(friend) then raise exception 'not friends'; end if;
  if (select count(*) from public.circle_members cm where cm.circle_id = circle) >= 8 then raise exception 'full'; end if;
  insert into public.circle_members (circle_id, user_id, status, added_by) values (circle, friend, 'asked', uid) on conflict do nothing;
end;
$$;

-- Join a goal you were asked into, or say no.
create or replace function public.answer_circle(circle uuid, accept boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if accept then
    if (select count(*) from public.circle_members cm where cm.user_id = uid and cm.status = 'in') >= 10 then raise exception 'too many'; end if;
    update public.circle_members set status = 'in', joined_at = now() where circle_id = circle and user_id = uid and status = 'asked';
  else
    delete from public.circle_members where circle_id = circle and user_id = uid and status = 'asked';
  end if;
  delete from public.circles c where c.id = circle and not exists (select 1 from public.circle_members cm where cm.circle_id = c.id and cm.status = 'in');
end;
$$;

-- Leave a goal; the last one out ends it.
create or replace function public.leave_circle(circle uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.circle_members where circle_id = circle and user_id = (select auth.uid());
  delete from public.circles c where c.id = circle and not exists (select 1 from public.circle_members cm where cm.circle_id = c.id and cm.status = 'in');
end;
$$;

-- Change a goal's minutes a week or its name (anyone in it).
create or replace function public.set_circle(circle uuid, name text, weekly int)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.circle_members cm where cm.circle_id = circle and cm.user_id = (select auth.uid()) and cm.status = 'in') then raise exception 'not in it'; end if;
  update public.circles set name = coalesce(nullif(left(trim(set_circle.name), 40), ''), circles.name), weekly = coalesce(set_circle.weekly, circles.weekly) where id = circle;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Replies

-- Write in the thread on a book: its owner to one friend, or a friend to its owner. A hundred an hour at most.
create or replace function public.reply_entry(owner uuid, entry text, friend uuid, body text)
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
  if uid = owner then
    if not public.is_friend(friend) then raise exception 'not friends'; end if;
  elsif uid <> friend or not public.is_friend(owner) then
    raise exception 'not friends';
  end if;
  if (select count(*) from public.entry_replies r where r.author = uid and r.created_at > now() - interval '1 hour') >= 100 then
    raise exception 'too many';
  end if;
  insert into public.entry_replies (owner, entry_id, friend, author, body) values (owner, left(entry, 512), friend, uid, clean) returning id into got;
  return got;
end;
$$;

-- Take back something you wrote.
create or replace function public.delete_reply(reply uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.entry_replies where id = reply and author = (select auth.uid());
$$;

-- The replies on a book: all its threads for its owner, a friend's own thread for a friend.
create or replace function public.replies_on(owner uuid, entry text)
returns table (id uuid, friend uuid, author uuid, body text, at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.friend, r.author, r.body, r.created_at
  from public.entry_replies r
  where r.owner = replies_on.owner and r.entry_id = replies_on.entry
    and (
      ((select auth.uid()) = replies_on.owner and public.is_friend(r.friend))
      or (r.friend = (select auth.uid()) and public.is_friend(replies_on.owner))
    )
  order by r.created_at
  limit 200;
$$;

-- ---------------------------------------------------------------------------------------------
-- Reading

-- A friend's shared quotes, the latest first.
create or replace function public.friend_quotes(friend uuid, max_rows int default 200)
returns table (quote jsonb)
language sql stable security definer set search_path = ''
as $$
  select public.quote_for_friends(q.data)
  from public.records q
  where public.is_friend(friend) and q.user_id = friend and q.kind = 'quote' and not q.removed
    and (q.data ->> 'shared')::boolean is true
  order by (q.data ->> 'createdAt')::bigint desc
  limit least(max_rows, 500);
$$;

-- All the rest of what friends are up to, in one call: books sent to you, reading together, goals together, the latest
-- replies to you, friends' newly shared quotes, and what those who share it are listening to.
create or replace function public.friends_extra()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'recs', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'from', r.from_user, 'book', r.book, 'note', r.note, 'at', r.created_at) order by r.created_at desc)
      from (
        select * from public.recommendations r
        where r.to_user = (select auth.uid()) and r.dismissed_at is null and public.is_friend(r.from_user)
        order by r.created_at desc limit 30
      ) r
    ), '[]'::jsonb),
    'together', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'book', t.book, 'status', t.status, 'askedByMe', t.asked_by = (select auth.uid()),
        'partner', t.other, 'at', coalesce(t.answered_at, t.created_at),
        'theirs', case when t.status = 'on' then public.entry_by_key(t.other, t.book_key) end
      ) order by t.created_at desc)
      from (
        select t.*, case when t.asked_by = (select auth.uid()) then t.partner else t.asked_by end as other
        from public.read_together t
        where (select auth.uid()) in (t.asked_by, t.partner) and t.status <> 'ended'
        order by t.created_at desc limit 30
      ) t
      where public.is_friend(t.other)
    ), '[]'::jsonb),
    'circles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'weekly', c.weekly, 'mine', c.created_by = (select auth.uid()), 'status', me.status,
        'asker', me.added_by,
        'members', (
          select jsonb_agg(jsonb_build_object(
            'id', m.user_id, 'status', m.status, 'face', public.face_of(m.user_id),
            'days', case when m.status = 'in' and me.status = 'in' then public.recent_days_of(m.user_id) end
          ) order by m.joined_at)
          from public.circle_members m
          -- Someone only asked shows to their own friends; who said yes shows to everyone in it.
          where m.circle_id = c.id and (m.status = 'in' or m.user_id = (select auth.uid()) or public.is_friend(m.user_id))
        )
      ) order by c.created_at)
      from public.circle_members me
      join public.circles c on c.id = me.circle_id
      where me.user_id = (select auth.uid())
    ), '[]'::jsonb),
    'replies', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'owner', r.owner, 'entry', r.entry_id, 'friend', r.friend, 'author', r.author, 'body', r.body, 'at', r.created_at) order by r.created_at desc)
      from (
        select * from public.entry_replies r
        where (r.owner = (select auth.uid()) or r.friend = (select auth.uid())) and r.author <> (select auth.uid())
          and public.is_friend(r.author)
        order by r.created_at desc limit 40
      ) r
    ), '[]'::jsonb),
    'quotes', coalesce((
      select jsonb_agg(jsonb_build_object('user', q.user_id, 'quote', public.quote_for_friends(q.data)) order by (q.data ->> 'createdAt')::bigint desc)
      from (
        select q.user_id, q.data from public.records q
        join public.friendships f on f.friend_id = q.user_id and f.user_id = (select auth.uid())
        where q.kind = 'quote' and not q.removed and (q.data ->> 'shared')::boolean is true
          and coalesce((q.data ->> 'createdAt')::bigint, 0) >= (extract(epoch from now()) - 62 * 86400) * 1000
        order by (q.data ->> 'createdAt')::bigint desc limit 30
      ) q
    ), '[]'::jsonb),
    'listening', coalesce((
      select jsonb_agg(jsonb_build_object('user', l.user_id, 'title', left(l.data ->> 'title', 300), 'show', left(l.data ->> 'show', 200),
        'image', case when l.data ->> 'image' ~ '^https://' then left(l.data ->> 'image', 1000) end, 'at', l.modified_at))
      from (
        select distinct on (e.user_id) e.user_id, e.data, e.modified_at
        from public.records e
        join public.friendships f on f.friend_id = e.user_id and f.user_id = (select auth.uid())
        where e.kind = 'prefs' and e.id like 'episode:%' and not e.removed
          and e.modified_at >= (extract(epoch from now()) - 3 * 86400) * 1000
          and public.shares_opt_in(e.user_id, 'listening')
        order by e.user_id, e.modified_at desc
      ) l
    ), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Unfriending also ends reading together, and takes back books sent and replies between the two.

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
  delete from public.entry_replies
  where (owner = (select auth.uid()) and friend = remove_friend.friend) or (owner = remove_friend.friend and friend = (select auth.uid()));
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
    'recommend_book(uuid, jsonb, text)', 'dismiss_recommendation(uuid)', 'ask_read_together(uuid, jsonb)',
    'answer_read_together(uuid, boolean)', 'end_read_together(uuid)', 'create_circle(text, int, uuid[])',
    'invite_to_circle(uuid, uuid)', 'answer_circle(uuid, boolean)', 'leave_circle(uuid)', 'set_circle(uuid, text, int)',
    'reply_entry(uuid, text, uuid, text)', 'delete_reply(uuid)', 'replies_on(uuid, text)', 'friend_quotes(uuid, int)',
    'friends_extra()', 'remove_friend(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
  foreach fn in array array[
    'book_for_friends(jsonb)', 'quote_for_friends(jsonb)', 'shares_opt_in(uuid, text)', 'recent_days_of(uuid)',
    'entry_by_key(uuid, text)', 'face_of(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
end;
$$;
