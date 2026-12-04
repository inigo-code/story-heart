import { useSyncExternalStore } from 'react';

import type { BookRef, Shelf } from './diary';
import { dayKey } from './progress';
import { storage } from './storage';
import { supabase } from './supabase';
import { userId } from './sync';

// Friends (Watch Heart's way, supabase/friends.sql): each account has an invite code, and entering a friend's code makes
// you friends both ways. Friends see each other's shelves, reviews and minutes, as each one shares them (profile.ts),
// and can react to each other's books. Never quotes, places, podcasts or servers. What was seen last is kept on the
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

type State = { friends: Friend[]; feed: FeedItem[]; toMe: ReactionToMe[]; at: number; user: string | null };

const KEY = 'friends';
const EMPTY: State = { friends: [], feed: [], toMe: [], at: 0, user: null };
let state: State = load();
const listeners = new Set<() => void>();

function load(): State {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<State>) } : EMPTY;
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
  return s.user && s.user === userId() ? s : EMPTY;
}

export const friendById = (id: string) => state.friends.find((f) => f.id === id);

type FriendRow = { user_id: string; name: string; bio: string; photo_path: string | null; since: string; reading: FriendEntry[] | null; read_year: number | string; daily: number | null; days: Record<string, number> | null };

let refreshing: Promise<void> | null = null;

/** Ask again for friends, what they've read lately and their reactions to your books. Throws when it can't. */
export function refreshFriends(): Promise<void> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const user = userId();
    if (!supabase || !user) return;
    const [f, feed, toMe] = await Promise.all([
      supabase.rpc('my_friends'),
      supabase.rpc('friends_feed', { max_rows: 60 }),
      supabase.rpc('reactions_to_me', { max_rows: 40 }),
    ]);
    if (f.error) throw f.error;
    const friends = ((f.data ?? []) as FriendRow[]).map(
      (r): Friend => ({
        id: r.user_id,
        name: r.name || 'A friend',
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
export async function addByCode(code: string): Promise<'added' | 'none' | 'own' | 'many' | 'error'> {
  if (!supabase) return 'error';
  const { data, error } = await supabase.rpc('redeem_invite', { invite: cleanCode(code) });
  if (error) return /too many/i.test(error.message) ? 'many' : /own code/i.test(error.message) ? 'own' : 'error';
  if (!data) return 'none';
  await refreshFriends().catch(() => {});
  return 'added';
}

export async function removeFriend(id: string) {
  if (!supabase) return;
  const { error } = await supabase.rpc('remove_friend', { friend: id });
  if (error) throw error;
  save({ ...state, friends: state.friends.filter((f) => f.id !== id), feed: state.feed.filter((x) => x.user !== id), toMe: state.toMe.filter((x) => x.user !== id) });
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
