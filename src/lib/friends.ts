import { useSyncExternalStore } from 'react';

import type { BookRef, Shelf } from './diary';
import { NO_FAVS, type Favs } from './favs';
import { NAMELESS } from './names';
import type { Sharing } from './profile';
import { dayKey } from './progress';
import { storage } from './storage';
import { supabase } from './supabase';
import { keptUserId, userId } from './sync';

// Friends (Watch Heart's way, supabase/friends.sql): each account has an invite code, and entering a friend's code makes
// you friends both ways. Friends see each other's shelves, reviews and minutes, as each one shares them (profile.ts),
// and can react to each other's books, comment, and cheer each other's badges. Never places, private feeds or servers. What was seen last is kept on the
// phone and shown at once, then asked again behind.

/** A book on a friend's shelves, as they share it. */
export type FriendEntry = {
  id: string;
  book: BookRef;
  shelf: Shelf;
  percent?: number;
  startedAt?: number;
  finishedAt?: number;
  rating?: number;
  review?: string;
  updatedAt: number;
};
/** How far a friend is, 0 to 100 (the diary keeps 0 to 1). */
export const percentOfFriend = (e: Pick<FriendEntry, 'percent'> | null | undefined) => {
  const p = e?.percent ?? 0;
  // Counted down, as everywhere (`percentOf`).
  return Math.max(0, Math.min(100, Math.floor(p <= 1 ? p * 100 : p)));
};
export type Reaction = { emoji: string; count: number; mine: boolean };

export type Friend = {
  id: string;
  name: string;
  bio: string;
  photoPath: string | null;
  since: string;
  reading: FriendEntry[];
  readYear: number;
  /** Their daily goal in minutes (0: any reading counts). */
  daily: number;
  /** Their minutes by day for the last two months, or null when they keep them to themselves. */
  days: Record<string, number> | null;
};

export type FeedItem = { user: string; entry: FriendEntry; reactions: Reaction[] };
export type ReactionToMe = { user: string; entryId: string; emoji: string; at: string };

/** The reactions offered, in order. The server takes only these. */
export const REACTIONS = ['❤️', '🔥', '👏', '📚', '😮'] as const;

/** A book a friend sent you, with their line. */
export type Rec = { id: string; from: string; book: BookRef; note?: string; at: string };
/** Reading a book together: asked (by you or them), or on. When on, `theirs` is the friend's own copy on their shelves. */
export type Together = { id: string; book: BookRef; status: 'asked' | 'on'; askedByMe: boolean; partner: string; at: string; theirs?: FriendEntry | null };
export type CircleMember = { id: string; status: 'asked' | 'in'; face: { name: string; photoPath: string | null }; days: Record<string, number> | null };
/** A goal together: a few friends and minutes a week that all their reading adds up to. */
export type Circle = { id: string; name: string; weekly: number; mine: boolean; status: 'asked' | 'in'; asker: string | null; members: CircleMember[] };
/** A reply in the thread on a book: between its owner and one friend. */
export type Reply = { id: string; owner: string; entry: string; friend: string; author: string; body: string; at: string };
export type FriendQuote = { id: string; book: BookRef; text: string; page?: string; createdAt: number };
export type Listening = { user: string; title: string; show: string; image?: string; at: number };
export type Extra = { recs: Rec[]; together: Together[]; circles: Circle[]; replies: Reply[]; quotes: { user: string; quote: FriendQuote }[]; listening: Listening[] };

/** What a friend shows on their profile, as they share it, and how many friends you have in common. */
export type FriendProfile = { favs?: Favs; badges?: { won: Record<string, number>; worn: string[] }; common: number };
/** A cheer: for a badge (`badge:books-10`), a streak, their favourites, or just hello. */
export type Cheer = { user: string; about: string; at: string };
/** A comment on a book, seen by all of its reader's friends. */
export type Comment = { id: string; author: string; name: string; photoPath: string | null; body: string; at: string };
export type CommentNews = { id: string; owner: string; entry: string; author: string; name: string; body: string; at: string; title: string | null };
export type Ask = { id: string; name: string; common: number; at: string };
export type Person = { id: string; name: string; common: number; asked: boolean };
/** Someone you've blocked. */
export type Blocked = { id: string; name: string; at: string };
/** What can be reported: someone's comment, reply or review (`ref`: which one), or the person. */
export type Reported = { person: string; kind: 'comment' | 'reply' | 'review' | 'person'; ref?: string };
/** `blocks`: missing until the server has friends4.sql, and Report and Block aren't offered. */
export type More = { profiles: Record<string, FriendProfile>; cheers: Cheer[]; sent: Cheer[]; comments: CommentNews[]; counts: { owner: string; entry: string; n: number }[]; asks: Ask[]; people: Person[]; blocks?: Blocked[] };

/** `more`: null until the server has friends3.sql, and everything that needs it stays off the screen. */
type State = { friends: Friend[]; feed: FeedItem[]; toMe: ReactionToMe[]; extra: Extra; more: More | null; at: number; user: string | null; /** Friendships made on this phone (their code, or a yes), or known before (`bond`): not news here. */ made?: string[]; /** Replies you reported, off your screen. */ reported?: string[] };

const KEY = 'friends';
const NONE: Extra = { recs: [], together: [], circles: [], replies: [], quotes: [], listening: [] };
const EMPTY: State = { friends: [], feed: [], toMe: [], extra: NONE, more: null, at: 0, user: null };
let state: State = load();
const listeners = new Set<() => void>();

function load(): State {
  try {
    const raw = storage.getItemSync(KEY);
    if (!raw) return EMPTY;
    const kept = JSON.parse(raw) as Partial<State>;
    return { ...EMPTY, ...kept, extra: { ...NONE, ...kept.extra } };
  } catch {
    return EMPTY;
  }
}

function save(next: State) {
  state = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(state));
  } catch {
    // Kept for this session.
  }
  listeners.forEach((l) => l());
}

/** Friends need an account and the server's friends tables. */
export const friendsOn = () => !!supabase && !!userId();

/** What's known of friends: the kept list (another account's is never shown). */
export function useFriends(): State {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  return s.user && s.user === keptUserId() ? s : EMPTY;
}

export const friendById = (id: string) => state.friends.find((f) => f.id === id);

/** What's kept, outside a component. */
export const friendsState = () => state;

/** The friends kept for this account, outside a component. */
export const friendsNow = () => (state.user && state.user === userId() ? state.friends : []);

type FriendRow = { user_id: string; name: string; bio: string; photo_path: string | null; since: string; reading: FriendEntry[] | null; read_year: number | string; daily: number | null; days: Record<string, number> | null };

/** One friendship: the person and when it began, so someone who left and came back is news again. */
const bond = (f: Friend) => `${f.id} ${f.since}`;

let refreshing: Promise<void> | null = null;

/** Ask again for friends, what they've read lately and their reactions to your books. Throws when it can't. */
export function refreshFriends(): Promise<void> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    // With the app closed (notes from friends), the sign-in hasn't been listened for yet: it's read from the phone.
    const user = userId() ?? (supabase ? (await supabase.auth.getSession()).data.session?.user.id : undefined) ?? null;
    if (!supabase || !user) return;
    const [f, feed, toMe, extra, more] = await Promise.all([
      supabase.rpc('my_friends'),
      supabase.rpc('friends_feed', { max_rows: 60 }),
      supabase.rpc('reactions_to_me', { max_rows: 40 }),
      supabase.rpc('friends_extra'),
      supabase.rpc('friends_more'),
    ]);
    if (f.error) throw f.error;
    const friends = ((f.data ?? []) as FriendRow[]).map(
      (r): Friend => ({
        id: r.user_id,
        name: r.name || NAMELESS,
        bio: r.bio ?? '',
        photoPath: r.photo_path ?? null,
        since: r.since,
        reading: r.reading ?? [],
        readYear: Number(r.read_year) || 0,
        daily: r.daily ?? 15,
        days: r.days ?? null,
      }),
    );
    save({
      friends,
      feed: feed.error ? state.feed : ((feed.data ?? []) as { user_id: string; entry: FriendEntry; reactions: Reaction[] }[]).map((r) => ({ user: r.user_id, entry: r.entry, reactions: r.reactions ?? [] })),
      toMe: toMe.error ? state.toMe : ((toMe.data ?? []) as { user_id: string; entry_id: string; emoji: string; at: string }[]).map((r) => ({ user: r.user_id, entryId: r.entry_id, emoji: r.emoji, at: r.at })),
      // Before the server has friends2.sql, nothing more (and what was kept stays).
      extra: extra.error || !extra.data ? (state.user === user ? state.extra : NONE) : { ...NONE, ...(extra.data as Partial<Extra>) },
      // The same before friends3.sql.
      more: more.error || !more.data ? (state.user === user ? state.more : null) : (more.data as More),
      // Whoever was a friend before this began, or before this phone knew the account, isn't news either.
      made: state.user !== user ? friends.map(bond) : (state.made ?? state.friends.map(bond)),
      reported: state.user === user ? state.reported : undefined,
      at: Date.now(),
      user,
    });
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** Refresh when what's kept is older than `ms` (quietly: a failure keeps what's there). */
export function freshen(ms = 5 * 60_000) {
  if (!friendsOn() || (state.user === userId() && Date.now() - state.at < ms)) return;
  refreshFriends().catch(() => {});
}

/** Your invite code; with `reset`, a new one (the old one stops working). */
export async function myCode(reset = false): Promise<string> {
  if (!supabase) throw new Error('off');
  const { data, error } = await supabase.rpc('my_invite_code', { reset });
  if (error) throw error;
  return data as string;
}

/** A code typed in, tidied: letters and digits, upper case. */
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Add a friend by their code. What happened, in a word, for a plain line on screen. */
export async function addByCode(code: string): Promise<'added' | 'none' | 'own' | 'many' | 'blocked' | 'error'> {
  if (!supabase) return 'error';
  const { data, error } = await supabase.rpc('redeem_invite', { invite: cleanCode(code) });
  if (error) return /too many/i.test(error.message) ? 'many' : /own code/i.test(error.message) ? 'own' : /blocked/i.test(error.message) ? 'blocked' : 'error';
  if (!data) return 'none';
  await befriended();
  return 'added';
}

/** Friends made by what was just done here: asked for again, and kept out of what's new on this phone. */
async function befriended() {
  const had = new Set(state.friends.map((f) => f.id));
  // One already on its way may have left before this friendship was made.
  await refreshing?.catch(() => {});
  await refreshFriends().catch(() => {});
  const made = state.friends.filter((f) => !had.has(f.id)).map(bond);
  if (made.length) save({ ...state, made: [...(state.made ?? []).slice(-499), ...made] });
}

export async function removeFriend(id: string) {
  if (!supabase) return;
  const { error } = await supabase.rpc('remove_friend', { friend: id });
  if (error) throw error;
  save(without(id));
  // Someone who shares other friends with you can turn up among people you may know again.
  refreshFriends().catch(() => {});
}

/** What's kept, with nothing of this person in it. */
function without(id: string): State {
  const x = state.extra;
  return {
    ...state,
    friends: state.friends.filter((f) => f.id !== id),
    feed: state.feed.filter((x) => x.user !== id),
    toMe: state.toMe.filter((x) => x.user !== id),
    extra: { ...x, recs: x.recs.filter((r) => r.from !== id), together: x.together.filter((t) => t.partner !== id), replies: x.replies.filter((r) => r.author !== id), quotes: x.quotes.filter((q) => q.user !== id), listening: x.listening.filter((l) => l.user !== id) },
    more: state.more && { ...state.more, cheers: state.more.cheers.filter((c) => c.user !== id), comments: state.more.comments.filter((c) => c.owner !== id && c.author !== id), asks: state.more.asks.filter((a) => a.id !== id), people: state.more.people.filter((p) => p.id !== id) },
  };
}

export type ShelfItem = { entry: FriendEntry; reactions: Reaction[] };
const shelves = new Map<string, ShelfItem[]>();

/** A friend's shelves (kept for this session, and asked again each time). */
export const keptShelf = (id: string) => shelves.get(id);

export async function friendShelf(id: string): Promise<ShelfItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('friend_shelf', { friend: id, max_rows: 600 });
  if (error) throw error;
  const items = ((data ?? []) as { entry: FriendEntry; reactions: Reaction[] }[]).map((r) => ({ entry: r.entry, reactions: r.reactions ?? [] }));
  shelves.set(id, items);
  return items;
}

/** Friends who have this book on their shelves. */
export async function bookFriends(key: string): Promise<{ user: string; entry: FriendEntry }[]> {
  if (!supabase || !userId() || !state.friends.length) return [];
  const { data, error } = await supabase.rpc('book_friends', { book_key: key });
  if (error) return [];
  return ((data ?? []) as { user_id: string; entry: FriendEntry }[]).map((r) => ({ user: r.user_id, entry: r.entry }));
}

/** The reactions after you pick `emoji`: yours moves to it, or comes off when it was already that one. */
export function picked(list: Reaction[], emoji: string): { list: Reaction[]; send: string | null } {
  const had = list.find((r) => r.mine)?.emoji ?? null;
  const send = had === emoji ? null : emoji;
  let next = list.map((r) => (r.mine ? { ...r, mine: false, count: r.count - 1 } : r)).filter((r) => r.count > 0);
  if (send) {
    const there = next.find((r) => r.emoji === send);
    next = there ? next.map((r) => (r === there ? { ...r, mine: true, count: r.count + 1 } : r)) : [...next, { emoji: send, count: 1, mine: true }];
  }
  return { list: next.sort((a, b) => b.count - a.count), send };
}

/** React to a friend's book (null, or the same emoji, takes it off). The feed shows it at once. */
export async function react(owner: string, entryId: string, list: Reaction[], emoji: string): Promise<Reaction[]> {
  const { list: next, send } = picked(list, emoji);
  save({ ...state, feed: state.feed.map((x) => (x.user === owner && x.entry.id === entryId ? { ...x, reactions: next } : x)) });
  const kept = shelves.get(owner);
  if (kept) shelves.set(owner, kept.map((x) => (x.entry.id === entryId ? { ...x, reactions: next } : x)));
  if (supabase) {
    const { error } = await supabase.rpc('react_entry', { owner, entry: entryId, emoji: send });
    if (error) throw error;
  }
  return next;
}

// ---------- Photos ----------

const LINK_LIFE = 7 * 86_400;
type Links = Record<string, { url: string; until: number }>;
let links: Links = (() => {
  try {
    return JSON.parse(storage.getItemSync('avatarLinks') ?? '{}') as Links;
  } catch {
    return {};
  }
})();
const asking = new Map<string, Promise<string | null>>();

/** A link to a friend's photo (the bucket is private; friends may read each other's): kept for a week. */
export function photoUrl(path: string | null): Promise<string | null> {
  if (!path || !supabase) return Promise.resolve(null);
  const k = links[path];
  if (k && k.until - Date.now() > 86_400_000) return Promise.resolve(k.url);
  let p = asking.get(path);
  if (!p) {
    p = supabase.storage
      .from('avatars')
      .createSignedUrl(path, LINK_LIFE)
      .then(({ data, error }) => {
        if (error || !data) return null;
        const now = Date.now();
        const next: Links = { [path]: { url: data.signedUrl, until: now + LINK_LIFE * 1000 } };
        for (const [q, l] of Object.entries(links).slice(-99)) if (q !== path && l.until - now > 86_400_000) next[q] = l;
        links = next;
        try {
          storage.setItemSync('avatarLinks', JSON.stringify(links));
        } catch {
          // Asked again next time.
        }
        return data.signedUrl;
      })
      .catch(() => null)
      .finally(() => asking.delete(path));
    asking.set(path, p);
  }
  return p;
}

/** The kept link, at once, when there is one. */
export const keptPhoto = (path: string | null) => (path ? links[path]?.url : undefined) ?? null;

// ---------- Their numbers ----------

/** A friend's streak by their own daily goal: consecutive days ending today, or yesterday if today isn't done. */
export function streakFor(days: Record<string, number> | null, daily: number, now = new Date()): number {
  if (!days) return 0;
  const ok = (m: number) => (daily ? m >= daily : m > 0);
  const d = new Date(now);
  if (!ok(days[dayKey(d)] ?? 0)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (ok(days[dayKey(d)] ?? 0)) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Minutes over the last seven days, today included. */
export function weekMinutes(days: Record<string, number> | null, now = new Date()): number {
  if (!days) return 0;
  let m = 0;
  const d = new Date(now);
  for (let i = 0; i < 7; i++) {
    m += days[dayKey(d)] ?? 0;
    d.setDate(d.getDate() - 1);
  }
  return Math.round(m);
}

// ---------- More with friends (supabase/friends2.sql) ----------

const extra = () => state.extra;
const setExtra = (patch: Partial<Extra>) => save({ ...state, extra: { ...state.extra, ...patch } });

/** Ask a server function; its error comes back as a throw. */
async function call(fn: string, args: Record<string, unknown>) {
  if (!supabase) throw new Error('off');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as unknown;
}

/** What a book on the shelves is, for a friend: no file on the phone, no page count. */
const bookOut = (b: BookRef) => ({ key: b.key, title: b.title, authors: b.authors, cover: b.cover, year: b.year, lang: b.lang, source: b.source, freeId: b.freeId });

/** Send a friend a book, with a line. */
export const recommend = (friend: string, book: BookRef, note?: string) => call('recommend_book', { friend, book: bookOut(book), note: note?.trim() || null });

/** Done with a book a friend sent (shelved, or not for you): it leaves at once. */
export function dismissRec(id: string) {
  setExtra({ recs: extra().recs.filter((r) => r.id !== id) });
  call('dismiss_recommendation', { rec: id }).catch(() => {});
}

/** Ask a friend to read a book with you. */
export async function askTogether(friend: string, book: BookRef) {
  await call('ask_read_together', { friend, book: bookOut(book) });
  refreshFriends().catch(() => {});
}

export async function answerTogether(id: string, accept: boolean) {
  const t = extra().together;
  setExtra({ together: accept ? t.map((x) => (x.id === id ? { ...x, status: 'on' as const } : x)) : t.filter((x) => x.id !== id) });
  await call('answer_read_together', { pair: id, accept });
  refreshFriends().catch(() => {});
}

export async function endTogether(id: string) {
  setExtra({ together: extra().together.filter((x) => x.id !== id) });
  await call('end_read_together', { pair: id });
}

/** Reading this book together with a friend (on, or asked), when you are. */
export const togetherOn = (bookKey: string) => extra().together.filter((t) => t.book.key === bookKey && friendById(t.partner));

export async function createCircle(name: string, weekly: number, members: string[]) {
  await call('create_circle', { name, weekly, members });
  await refreshFriends().catch(() => {});
}

export async function answerCircle(id: string, accept: boolean) {
  const c = extra().circles;
  setExtra({ circles: accept ? c.map((x) => (x.id === id ? { ...x, status: 'in' as const } : x)) : c.filter((x) => x.id !== id) });
  await call('answer_circle', { circle: id, accept });
  refreshFriends().catch(() => {});
}

export async function leaveCircle(id: string) {
  setExtra({ circles: extra().circles.filter((x) => x.id !== id) });
  await call('leave_circle', { circle: id });
}

export async function setCircleGoal(id: string, weekly: number) {
  setExtra({ circles: extra().circles.map((x) => (x.id === id ? { ...x, weekly } : x)) });
  await call('set_circle', { circle: id, name: null, weekly });
}

export async function inviteToCircle(id: string, friend: string) {
  await call('invite_to_circle', { circle: id, friend });
  refreshFriends().catch(() => {});
}

/** Minutes since Monday (this week, by the phone's calendar). */
export function weekSoFar(days: Record<string, number> | null, now = new Date()): number {
  if (!days) return 0;
  const d = new Date(now);
  const back = (d.getDay() + 6) % 7;
  let m = 0;
  for (let i = 0; i <= back; i++) {
    m += days[dayKey(d)] ?? 0;
    d.setDate(d.getDate() - 1);
  }
  return Math.round(m);
}

/** The thread on a book: all of its threads for its owner, your own for a friend. */
export async function repliesOn(owner: string, entry: string): Promise<Reply[]> {
  const rows = (await call('replies_on', { owner, entry })) as { id: string; friend: string; author: string; body: string; at: string }[] | null;
  return (rows ?? []).filter((r) => !state.reported?.includes(r.id)).map((r) => ({ ...r, owner, entry }));
}

export async function reply(owner: string, entry: string, friend: string, body: string): Promise<Reply> {
  const id = (await call('reply_entry', { owner, entry, friend, body })) as string;
  return { id, owner, entry, friend, author: userId() ?? '', body: body.trim(), at: new Date().toISOString() };
}

export const deleteReply = (id: string) => call('delete_reply', { reply: id });

/** A friend's shared quotes (kept for this session). */
const quotesOf = new Map<string, FriendQuote[]>();
export const keptQuotes = (id: string) => quotesOf.get(id);
export async function friendQuotes(id: string): Promise<FriendQuote[]> {
  const rows = (await call('friend_quotes', { friend: id, max_rows: 200 })) as { quote: FriendQuote }[] | null;
  const list = (rows ?? []).map((r) => r.quote);
  quotesOf.set(id, list);
  return list;
}

/** A friend's liked books, the latest first, when they share them (none otherwise; kept for this session). */
const likesOf = new Map<string, BookRef[]>();
export const keptLikes = (id: string) => likesOf.get(id);
export async function friendLikes(id: string): Promise<BookRef[]> {
  const rows = (await call('friend_likes', { friend: id, max_rows: 300 })) as { book: BookRef }[] | null;
  const list = (rows ?? []).map((r) => r.book);
  likesOf.set(id, list);
  return list;
}

/** What a friend is listening to, when they share it. */
export const listeningOf = (id: string) => extra().listening.find((l) => l.user === id);

// ---------- Friends' profiles, comments, cheers and people you may know (supabase/friends3.sql) ----------

const setMore = (patch: Partial<More>) => state.more && save({ ...state, more: { ...state.more, ...patch } });

/** Their favourites and badges, as they share them (none before the server knows how to say). */
export const profileOf = (id: string): FriendProfile => {
  const p = state.more?.profiles[id];
  return p ? { ...p, favs: p.favs && { ...NO_FAVS, ...p.favs } } : { common: 0 };
};

/** Whether you've cheered this already: a hello counts for a day, the rest for good. */
export const cheered = (id: string, about: string) => !!state.more?.sent.some((c) => c.user === id && c.about === about && (about !== 'hello' || Date.now() - Date.parse(c.at) < 20 * 3600_000));

/** Cheer a friend; it shows at once and comes back off if it can't be sent. */
export async function cheer(id: string, about: string) {
  const before = state.more?.sent ?? [];
  setMore({ sent: [...before.filter((c) => c.user !== id || c.about !== about), { user: id, about, at: new Date().toISOString() }] });
  try {
    await call('cheer_friend', { friend: id, about });
  } catch (e) {
    setMore({ sent: before });
    throw e;
  }
}

export const commentCount = (owner: string, entry: string) => state.more?.counts.find((c) => c.owner === owner && c.entry === entry)?.n ?? 0;

/** The comments on a book, the oldest first. */
export async function commentsOn(owner: string, entry: string): Promise<Comment[]> {
  const rows = (await call('comments_on', { owner, entry })) as { id: string; author: string; name: string; photo_path: string | null; body: string; at: string }[] | null;
  const list = (rows ?? []).map((r) => ({ id: r.id, author: r.author, name: r.name, photoPath: r.photo_path ?? null, body: r.body, at: r.at }));
  countIs(owner, entry, list.length);
  return list;
}

function countIs(owner: string, entry: string, n: number) {
  if (state.more && commentCount(owner, entry) !== n) setMore({ counts: [...state.more.counts.filter((c) => c.owner !== owner || c.entry !== entry), { owner, entry, n }] });
}

export async function comment(owner: string, entry: string, body: string): Promise<string> {
  const id = (await call('comment_entry', { owner, entry, body })) as string;
  countIs(owner, entry, commentCount(owner, entry) + 1);
  return id;
}

export async function deleteComment(owner: string, entry: string, id: string) {
  await call('delete_comment', { comment: id });
  countIs(owner, entry, Math.max(0, commentCount(owner, entry) - 1));
}

/** Ask someone you may know to be friends ('friends' when they had already asked you). */
export async function askFriend(id: string): Promise<'asked' | 'friends'> {
  const r = (await call('ask_friend', { person: id })) as 'asked' | 'friends';
  if (state.more) setMore({ people: r === 'friends' ? state.more.people.filter((p) => p.id !== id) : state.more.people.map((p) => (p.id === id ? { ...p, asked: true } : p)) });
  if (r === 'friends') await befriended();
  return r;
}

export async function answerAsk(id: string, accept: boolean) {
  await call('answer_ask', { person: id, accept });
  if (state.more) setMore({ asks: state.more.asks.filter((a) => a.id !== id) });
  if (accept) await befriended();
}

// ---------- Report and Block (supabase/friends4.sql) ----------

/** Whether the server can take a report or a block yet. */
export const canReport = () => !!state.more?.blocks;

/** Block someone: no longer friends, and apart everywhere two people can meet. They aren't told. */
export async function blockPerson(id: string, name: string) {
  await call('block_person', { person: id });
  const s = without(id);
  save({ ...s, extra: { ...s.extra, circles: s.extra.circles.map((c) => ({ ...c, members: c.members.filter((m) => m.id !== id) })) }, more: s.more && { ...s.more, blocks: [{ id, name, at: new Date().toISOString() }, ...(s.more.blocks ?? []).filter((b) => b.id !== id)] } });
  refreshFriends().catch(() => {});
}

export async function unblockPerson(id: string) {
  await call('unblock_person', { person: id });
  if (state.more?.blocks) setMore({ blocks: state.more.blocks.filter((b) => b.id !== id) });
  refreshFriends().catch(() => {});
}

/** Report something: the server keeps its own copy of the words. A comment or a reply goes from your screen at once. */
export async function report(what: Reported, reason: 'rude' | 'adult' | 'spam' | 'other') {
  await call('report_content', { person: what.person, kind: what.kind, ref: what.ref ?? '', reason });
  if (what.kind === 'comment' && state.more) setMore({ comments: state.more.comments.filter((c) => c.id !== what.ref) });
  if (what.kind === 'reply' && what.ref) save({ ...state, reported: [...(state.reported ?? []).slice(-199), what.ref] });
}

// ---------- What's new for you ----------

export type News =
  | { kind: 'react'; user: string; at: number; entryId: string; emoji: string }
  | { kind: 'reply'; user: string; at: number; reply: Reply }
  | { kind: 'rec'; user: string; at: number; rec: Rec }
  | { kind: 'together'; user: string; at: number; together: Together }
  | { kind: 'circle'; user: string; at: number; circle: Circle }
  | { kind: 'comment'; user: string; at: number; comment: CommentNews }
  | { kind: 'cheer'; user: string; at: number; about: string }
  | { kind: 'ask'; user: string; at: number; ask: Ask }
  | { kind: 'joined'; user: string; at: number };

/** How long a new friend is news. */
const JOINED = 14 * 86_400_000;

/** Everything friends did for you, the latest first: who joined you, reactions, replies, books sent, and asks to read or aim together. */
export function newsOf(s: State): News[] {
  const t = (x: string) => Date.parse(x) || 0;
  const out: News[] = [
    ...s.toMe.map((r): News => ({ kind: 'react', user: r.user, at: t(r.at), entryId: r.entryId, emoji: r.emoji })),
    ...s.extra.replies.filter((r) => !s.reported?.includes(r.id)).map((r): News => ({ kind: 'reply', user: r.author, at: t(r.at), reply: r })),
    ...s.extra.recs.map((r): News => ({ kind: 'rec', user: r.from, at: t(r.at), rec: r })),
    ...s.extra.together.filter((x) => x.status === 'asked' && !x.askedByMe).map((x): News => ({ kind: 'together', user: x.partner, at: t(x.at), together: x })),
    ...s.extra.circles.filter((c) => c.status === 'asked' && c.asker).map((c): News => ({ kind: 'circle', user: c.asker!, at: Date.now(), circle: c })),
    ...(s.more?.comments ?? []).map((c): News => ({ kind: 'comment', user: c.author, at: t(c.at), comment: c })),
    ...(s.more?.cheers ?? []).map((c): News => ({ kind: 'cheer', user: c.user, at: t(c.at), about: c.about })),
    ...(s.more?.asks ?? []).map((a): News => ({ kind: 'ask', user: a.id, at: t(a.at), ask: a })),
    // They used your code, or said yes: nobody told you otherwise. The ones you added yourself aren't news.
    ...s.friends.filter((f) => s.made && t(f.since) > Date.now() - JOINED && !s.made.includes(bond(f))).map((f): News => ({ kind: 'joined', user: f.id, at: t(f.since) })),
  ];
  // A comment can be a friend's friend's, and who asks to be friends isn't one yet: both come with their name.
  return out.filter((n) => n.kind === 'comment' || n.kind === 'ask' || s.friends.some((f) => f.id === n.user)).sort((a, b) => b.at - a.at);
}

let seenAt = Number(storage.getItemSync('friendsSeen') ?? 0) || 0;

/** How many of the news are new since Friends was last opened (asks waiting count until answered). */
export function unseen(s: State): number {
  return newsOf(s).filter((n) => n.kind === 'together' || n.kind === 'circle' || n.kind === 'ask' || n.at > seenAt).length;
}

/** When Friends was last opened. */
export const lastSeen = () => seenAt;

export function markSeen() {
  seenAt = Date.now();
  try {
    storage.setItemSync('friendsSeen', String(seenAt));
  } catch {
    // Counted again next time.
  }
  // A new snapshot, so the dots that count it draw again (nothing else changed, so nothing is written).
  state = { ...state };
  listeners.forEach((l) => l());
}

// ---------- An invite link ----------

/** The page a shared invite opens: it shows the code and opens the app at Friends with it. */
export const inviteLink = (code: string) => `https://heartapps.github.io/story-heart/invite.html?code=${code}`;

/** A code from an invite link that arrived before the reader signed in: kept for when they do. */
let waitingCode = '';
export const keepCode = (c: string) => {
  waitingCode = cleanCode(c).slice(0, 8);
};
export const takeCode = () => {
  const c = waitingCode;
  waitingCode = '';
  return c;
};

/** What friends may see, each with its switch (friends-see.tsx). */
const SHARES: { id: keyof Sharing; title: string; sub: string }[] = [
  { id: 'shelves', title: 'Your shelves', sub: 'The books you’re reading, have read and want to read, and your ratings' },
  { id: 'reviews', title: 'Your reviews', sub: 'What you wrote about a book' },
  { id: 'minutes', title: 'Minutes and streak', sub: 'How long you read and listen each day' },
  { id: 'favourites', title: 'Your favourites', sub: 'Books, authors, podcasts and your line' },
  { id: 'likes', title: 'Your liked books', sub: 'Every book you’ve given a heart' },
  { id: 'badges', title: 'Your badges', sub: 'The ones you’ve won, and the ones you wear' },
  { id: 'listening', title: 'What you’re listening to', sub: 'The podcast episode you played last, for three days' },
  { id: 'findable', title: 'Friends of friends can find you', sub: 'They see your name and how many friends you share, and can ask to be friends' },
];

/** What only friends3.sql can show: no switch for it before the server has it. */
const LATER = ['favourites', 'badges', 'findable'];

/** The switches this server can honour. */
export const sharesOf = (more: unknown) => (more ? SHARES : SHARES.filter((s) => !LATER.includes(s.id)));
