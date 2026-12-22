-- Story Heart: Report and Block (What's new 28). Paste into Supabase Dashboard -> SQL Editor -> New query, then Run,
-- after friends3.sql. Safe to run more than once; run it again after running friends.sql, friends2.sql or friends3.sql
-- again, since it replaces some of their functions. NOT RUN YET: ask Inigo first. The app works without it: Report and
-- Block simply don't show until it has run.
--
--   * Block, both ways and never told: no longer friends, neither sees the other's comments, suggestions or place in a
--     goal together, and neither can ask, or add the other by a code.
--   * Report a comment, a reply, a review or a person. The words are copied here by the server, so a report can't be made
--     up and still says what it was about once they're deleted. A comment you reported goes from your screen at once.
--   * To read them: Table Editor -> content_reports; set handled_at when one is dealt with. `reports_open()` is how many
--     wait: only a number, so a daily check can ask without signing in.

create table if not exists public.person_blocks (
  blocker uuid not null references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index if not exists person_blocks_blocked on public.person_blocks (blocked);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users (id) on delete cascade,
  person uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('comment', 'reply', 'review', 'person')),
  ref text not null default '' check (length(ref) <= 512),
  reason text not null check (reason in ('rude', 'adult', 'spam', 'other')),
  words text not null default '',
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  unique (reporter, person, kind, ref)
);
create index if not exists content_reports_open on public.content_reports (created_at) where handled_at is null;

revoke all on public.person_blocks, public.content_reports from anon, authenticated;
alter table public.person_blocks enable row level security;
alter table public.content_reports enable row level security;

-- ---------------------------------------------------------------------------------------------
-- Helpers (only the functions below call them)

-- Whether one of two people has blocked the other.
create or replace function public.apart(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.person_blocks p where (p.blocker = a and p.blocked = b) or (p.blocker = b and p.blocked = a));
$$;

-- Whether a comment is still one for you to see: not by someone blocked either way, and not one you reported.
create or replace function public.comment_shows(comment uuid, author uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not public.apart((select auth.uid()), comment_shows.author) and not exists (
    select 1 from public.content_reports r where r.reporter = (select auth.uid()) and r.kind = 'comment' and r.ref = comment_shows.comment::text
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Block

create or replace function public.block_person(person uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if person is null or person = uid then raise exception 'yourself'; end if;
  if (select count(*) from public.person_blocks b where b.blocker = uid) >= 500 then raise exception 'too many'; end if;
  insert into public.person_blocks (blocker, blocked) values (uid, person) on conflict do nothing;
  perform public.remove_friend(person);
  -- An invitation to a goal from one to the other, not answered yet.
  delete from public.circle_members m
  where m.status = 'asked' and ((m.user_id = uid and m.added_by = person) or (m.user_id = person and m.added_by = uid));
end;
$$;

create or replace function public.unblock_person(person uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.person_blocks b where b.blocker = (select auth.uid()) and b.blocked = person;
$$;

-- ---------------------------------------------------------------------------------------------
-- Report: only what you can see, thirty a day at most.

create or replace function public.report_content(person uuid, kind text, ref text, reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  said text;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if person = uid then raise exception 'yourself'; end if;
  if (select count(*) from public.content_reports r where r.reporter = uid and r.created_at > now() - interval '1 day') >= 30 then raise exception 'too many'; end if;
  if report_content.kind = 'comment' then
    select c.body into said from public.entry_comments c
    where c.id::text = report_content.ref and c.author = report_content.person
      and (c.owner = uid or (public.is_friend(c.owner) and public.shares(c.owner, 'shelves')));
  elsif report_content.kind = 'reply' then
    select r.body into said from public.entry_replies r
    where r.id::text = report_content.ref and r.author = report_content.person and uid in (r.owner, r.friend);
  elsif report_content.kind = 'review' then
    select e.data ->> 'review' into said from public.records e
    where e.user_id = report_content.person and e.kind = 'entry' and e.id = report_content.ref and not e.removed
      and public.is_friend(report_content.person) and public.shares(report_content.person, 'shelves') and public.shares(report_content.person, 'reviews');
  elsif report_content.kind = 'person' then
    -- A friend, someone who asked to be one, or someone you share a friend with.
    if public.is_friend(report_content.person) or public.shared_friends(uid, report_content.person) > 0
      or exists (select 1 from public.friend_asks a where a.from_user = report_content.person and a.to_user = uid) then
      said := public.name_of(report_content.person) || coalesce((
        select ': ' || nullif(trim(p.data ->> 'bio'), '') from public.records p
        where p.user_id = report_content.person and p.kind = 'prefs' and p.id = 'profile:me' and not p.removed and public.is_friend(report_content.person)
      ), '');
    end if;
  end if;
  if said is null then raise exception 'not found'; end if;
  insert into public.content_reports (reporter, person, kind, ref, reason, words)
  values (uid, report_content.person, report_content.kind, case when report_content.kind = 'person' then '' else left(report_content.ref, 512) end, report_content.reason, left(said, 4000))
  on conflict do nothing;
end;
$$;

-- How many reports wait to be read.
create or replace function public.reports_open()
returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.content_reports r where r.handled_at is null;
$$;

-- ---------------------------------------------------------------------------------------------
-- The earlier functions, now minding blocks and reports (otherwise as they were in friends.sql, friends2.sql and
-- friends3.sql).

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
  -- Blocked by them: the same answer as a code no one has. Blocked by you: unblock them first.
  if owner is not null and exists (select 1 from public.person_blocks b where b.blocker = uid and b.blocked = owner) then raise exception 'blocked'; end if;
  if owner is null or public.apart(uid, owner) then
    insert into public.invite_attempts (user_id) values (uid);
    return null;
  end if;
  if owner = uid then raise exception 'own code'; end if;
  insert into public.friendships (user_id, friend_id) values (uid, owner), (owner, uid) on conflict do nothing;
  return owner;
end;
$$;

create or replace function public.can_find(who uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.shares_opt_in(who, 'findable') and not public.apart((select auth.uid()), who) and public.shared_friends((select auth.uid()), who) > 0;
$$;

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
    and public.comment_shows(c.id, c.author)
  order by c.created_at
  limit 300;
$$;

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
            and not public.apart((select auth.uid()), m.user_id)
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
        where c.author <> (select auth.uid()) and c.created_at > now() - interval '62 days' and public.comment_shows(c.id, c.author)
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
        where (c.owner = (select auth.uid()) or (public.is_friend(c.owner) and public.shares(c.owner, 'shelves'))) and public.comment_shows(c.id, c.author)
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
          and public.shares_opt_in(y.friend_id, 'findable') and not public.apart((select auth.uid()), y.friend_id)
          and not exists (select 1 from public.friend_asks a where a.from_user = y.friend_id and a.to_user = (select auth.uid()))
        group by 1 order by 2 desc limit 20
      ) p
    ), '[]'::jsonb),
    -- Whom you've blocked, to unblock. Its being here also tells the app that Report and Block can be offered.
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.blocked, 'name', public.name_of(b.blocked), 'at', b.created_at) order by b.created_at desc)
      from public.person_blocks b where b.blocker = (select auth.uid())
    ), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Who may call what

do $$
declare fn text;
begin
  foreach fn in array array[
    'block_person(uuid)', 'unblock_person(uuid)', 'report_content(uuid, text, text, text)', 'redeem_invite(text)',
    'comments_on(uuid, text)', 'friends_extra()', 'friends_more()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
  foreach fn in array array['apart(uuid, uuid)', 'comment_shows(uuid, uuid)', 'can_find(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
end;
$$;
revoke all on function public.reports_open() from public;
grant execute on function public.reports_open() to anon, authenticated;
