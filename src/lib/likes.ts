import { useSyncExternalStore } from 'react';

import type { BookRef } from './diary';
import { saveNow } from './saveSoon';
import { storage } from './storage';
import { syncable, touch } from './sync';

// Liked books: a heart on any book's page, as many as the reader likes, on a shelf or not. Theirs alone until they switch
// on Your liked books in What friends see (profile.ts, `likes`; supabase/friends6.sql). Favourites, the four chosen for
// the profile, are favs.ts. Synced a book at a time, so hearts given on two phones join.

export type Like = { book: BookRef; at: number };

const KEY = 'likes';
let value: Record<string, Like> = load();
let shown: Like[] = order();
const listeners = new Set<() => void>();

function load(): Record<string, Like> {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Record<string, Like>) : {};
  } catch {
    return {};
  }
}

/** The latest first. */
function order() {
  return Object.values(value).sort((a, b) => b.at - a.at);
}

function save(next: Record<string, Like>, changed?: string) {
  value = next;
  shown = order();
  saveNow(KEY, () => JSON.stringify(value));
  listeners.forEach((l) => l());
  if (changed) touch('like', changed);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Every liked book, the latest first. */
export const useLikes = (): Like[] =>
  useSyncExternalStore(
    subscribe,
    () => shown,
    () => shown,
  );

export const useLiked = (key: string): boolean =>
  useSyncExternalStore(
    subscribe,
    () => !!value[key],
    () => !!value[key],
  );

export function like(b: BookRef) {
  if (value[b.key]) return;
  const book: BookRef = { key: b.key, title: b.title, authors: b.authors, cover: b.cover, year: b.year, pages: b.pages, lang: b.lang, source: b.source, freeId: b.freeId };
  save({ ...value, [b.key]: { book, at: Date.now() } }, b.key);
}

/** Take the heart back; the answer gives it again, in its old place. */
export function unlike(key: string): () => void {
  const was = value[key];
  if (!was) return () => {};
  const { [key]: _, ...rest } = value;
  save(rest, key);
  return () => save({ ...value, [key]: was }, key);
}

syncable('like', {
  read: (key) => value[key],
  apply: (key, data) => {
    if (data) return save({ ...value, [key]: data as Like });
    const { [key]: gone, ...rest } = value;
    if (gone) save(rest);
  },
  all: (): Record<string, number> => Object.fromEntries(shown.map((l) => [l.book.key, l.at])),
});
