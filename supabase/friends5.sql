-- Story Heart: news from friends the moment it happens, and reactions repaired. Paste into Supabase Dashboard -> SQL Editor -> New query, then
-- Run, after friends4.sql. Safe to run more than once. NOT RUN YET: ask Inigo first. Without it the app works as before:
-- the phone asks its account every few hours (src/lib/friendNotes.ts).
--
--   * A phone with "Notes from friends" on gives the server its push address (an Expo push token, carried by Google's
--     Firebase Cloud Messaging), and takes it back when they're turned off or on signing out. One not refreshed for 60
--     days (the app does it at each start) isn't used.
--   * When a friend reacts, comments, replies, cheers, sends a book, or asks to read together, share a goal or be friends,
--     each of the reader's phones gets one notification through Expo's push service (https://exp.host, free, no key).
--   * `plain`: a phone that keeps book names off its lock screen (or has App lock on) is sent only "Something new from a
--     friend.": the names and words never leave the server.
--   * Never twice for the same thing within a day (a reaction taken off and put back), never more than 20 an hour from
--     one person, never from someone blocked. If anything here fails, what the friend did is still saved.

do $$
begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net is not here: no notifications until it is turned on (Database -> Extensions)';
end;
$$;

create table if not exists public.push_tokens (
  token text primary key check (token like 'ExponentPushToken[%]' and length(token) < 200),
  user_id uuid not null references auth.users (id) on delete cascade,
  plain boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user on public.push_tokens (user_id);

-- What was told, for two days: so it isn't told twice.
create table if not exists public.push_told (
  to_user uuid not null references auth.users (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  what text not null,
  at timestamptz not null default now(),
  primary key (to_user, from_user, what)
);
create index if not exists push_told_at on public.push_told (at);

revoke all on public.push_tokens, public.push_told from anon, authenticated;
alter table public.push_tokens enable row level security;
alter table public.push_told enable row level security;

-- ---------------------------------------------------------------------------------------------
-- A repair: until this, friends.sql's own version stopped with an error at every reaction ("owner" is ambiguous).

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

-- ---------------------------------------------------------------------------------------------
-- A phone's address

-- The same phone signing in to another account moves its address there. Ten phones each at most.
create or replace function public.save_push_token(token text, plain boolean default false)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  insert into public.push_tokens (token, user_id, plain) values (save_push_token.token, uid, coalesce(save_push_token.plain, false))
    on conflict on constraint push_tokens_pkey do update set user_id = excluded.user_id, plain = excluded.plain, updated_at = now();
  delete from public.push_tokens p where p.user_id = uid and p.token not in (
    select k.token from public.push_tokens k where k.user_id = uid order by k.updated_at desc, k.token limit 10
  );
end;
$$;

create or replace function public.drop_push_token(token text)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.push_tokens p where p.token = drop_push_token.token and p.user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------------------------
-- Telling someone

-- A line cut to fit, on a word where it can.
create or replace function public.push_line(words text, most int default 120)
returns text
language sql immutable set search_path = ''
as $$
  select case when length(t) <= most then t else regexp_replace(left(t, most), '\s+\S*$', '') || '…' end
  from (select trim(regexp_replace(coalesce(words, ''), '\s+', ' ', 'g')) as t) one;
$$;

-- `what` names the one thing told; `page` is where a tap goes in the app.
create or replace function public.tell_friend(person uuid, who uuid, what text, line text, page jsonb default '{}')
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  msgs jsonb;
  fresh int;
begin
  if person is null or who is null or person = who or public.apart(person, who) then return; end if;
  if not exists (select 1 from public.push_tokens p where p.user_id = person and p.updated_at > now() - interval '60 days') then return; end if;
  delete from public.push_told t where t.at < now() - interval '2 days';
  if (select count(*) from public.push_told t where t.to_user = person and t.from_user = who and t.at > now() - interval '1 hour') >= 20 then return; end if;
  insert into public.push_told (to_user, from_user, what) values (person, who, left(tell_friend.what, 600))
    on conflict on constraint push_told_pkey do update set at = now() where push_told.at < now() - interval '20 hours';
  get diagnostics fresh = row_count;
  if fresh = 0 then return; end if;
  select jsonb_agg(jsonb_build_object(
    'to', p.token,
    'title', case when p.plain then 'From your friends' else coalesce(nullif(public.name_of(who), ''), 'A friend') end,
    'body', case when p.plain then 'Something new from a friend.' else public.push_line(line) end,
    'sound', 'default', 'priority', 'high', 'channelId', 'friends-now',
    'data', jsonb_build_object('to', 'friends') || case when p.plain then '{}'::jsonb else coalesce(page, '{}'::jsonb) end
  )) into msgs
  from public.push_tokens p where p.user_id = person and p.updated_at > now() - interval '60 days';
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := msgs,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
  );
end;
$$;

-- A book's name on its owner's shelves.
create or replace function public.entry_title(owner uuid, entry text)
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce((select nullif(left(r.data -> 'book' ->> 'title', 80), '') from public.records r
    where r.user_id = entry_title.owner and r.kind = 'entry' and r.id = entry_title.entry and not r.removed), 'a book');
$$;

-- One trigger for all of them. Whatever goes wrong in it, the row is saved.
create or replace function public.friend_news()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  about text;
begin
  begin
    if tg_table_name = 'entry_reactions' then
      perform public.tell_friend(new.owner, new.user_id, 'react:' || new.entry_id,
        'Reacted ' || new.emoji || ' to ' || public.entry_title(new.owner, new.entry_id));
    elsif tg_table_name = 'entry_comments' then
      about := public.entry_title(new.owner, new.entry_id);
      -- The owner, and whoever commented on it before and can still see it.
      for r in
        select distinct p.person from (
          select new.owner as person
          union select c.author from public.entry_comments c where c.owner = new.owner and c.entry_id = new.entry_id
        ) p
        where p.person = new.owner or (public.shares(new.owner, 'shelves') and not public.apart(p.person, new.owner)
          and exists (select 1 from public.friendships f where f.user_id = p.person and f.friend_id = new.owner))
      loop
        perform public.tell_friend(r.person, new.author, 'comment:' || new.id,
          'Commented on ' || about || ': “' || public.push_line(new.body, 80) || '”',
          jsonb_build_object('page', 'comments', 'owner', new.owner, 'entry', new.entry_id));
      end loop;
    elsif tg_table_name = 'entry_replies' then
      perform public.tell_friend(case when new.author = new.owner then new.friend else new.owner end, new.author, 'reply:' || new.id,
        'Replied: “' || public.push_line(new.body, 80) || '”',
        jsonb_build_object('page', 'thread', 'owner', new.owner, 'entry', new.entry_id, 'friend', new.friend));
    elsif tg_table_name = 'recommendations' then
      if new.dismissed_at is null and (tg_op = 'INSERT' or new.created_at is distinct from old.created_at) then
        perform public.tell_friend(new.to_user, new.from_user, 'book:' || new.book_key, 'Sent you ' || left(new.book ->> 'title', 80));
      end if;
    elsif tg_table_name = 'read_together' then
      perform public.tell_friend(new.partner, new.asked_by, 'together:' || new.id, 'Asks you to read ' || left(new.book ->> 'title', 80) || ' together');
    elsif tg_table_name = 'circle_members' then
      if new.status = 'asked' then
        perform public.tell_friend(new.user_id, new.added_by, 'goal:' || new.circle_id,
          'Asks you into ' || coalesce((select c.name from public.circles c where c.id = new.circle_id), 'a goal together'));
      end if;
    elsif tg_table_name = 'friend_cheers' then
      perform public.tell_friend(new.owner, new.user_id, 'cheer:' || new.about, case
        when new.about = 'hello' then 'Says hello'
        when new.about = 'favs' then 'Cheered your favourites'
        when new.about like 'streak:%' then 'Cheered your ' || split_part(new.about, ':', 2) || '-day streak'
        else 'Cheered your badge' end);
    elsif tg_table_name = 'friend_asks' then
      perform public.tell_friend(new.to_user, new.from_user, 'ask', 'Asks to be friends');
    end if;
  exception when others then null;
  end;
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['entry_reactions', 'entry_comments', 'entry_replies', 'recommendations', 'read_together', 'circle_members', 'friend_cheers', 'friend_asks'] loop
    execute format('drop trigger if exists friend_news on public.%I', t);
    execute format('create trigger friend_news after insert%s on public.%I for each row execute function public.friend_news()',
      case when t in ('recommendations', 'friend_cheers') then ' or update' else '' end, t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Who may call what

revoke all on function public.save_push_token(text, boolean), public.drop_push_token(text), public.push_line(text, int),
  public.tell_friend(uuid, uuid, text, text, jsonb), public.entry_title(uuid, text), public.friend_news() from public, anon, authenticated;
grant execute on function public.save_push_token(text, boolean), public.drop_push_token(text) to authenticated;
