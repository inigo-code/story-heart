import { useSyncExternalStore } from 'react';

import { joinList } from './joins';
import { saveNow } from './saveSoon';
import { storage } from './storage';
import { syncable, touch } from './sync';

// Bookmarks in the free books: a page the reader marked, kept by foliate's CFI (a place that survives a change of type
// size), with the chapter and the page's first words to find it again. The reader's page says which one is in view.
// Synced between the reader's phones once they sign in.

export type Bookmark = {
  cfi: string;
  fraction: number;
  chapter?: string;
  /** The page's first words when it was marked. */
  excerpt?: string;
  at: number;
};

const KEY = 'bookmarks';
let all: Record<string, Bookmark[]> = load();
const listeners = new Set<() => void>();

function load(): Record<string, Bookmark[]> {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Record<string, Bookmark[]>) : {};
  } catch {
    return {};
  }
}

function save(next: Record<string, Bookmark[]>) {
  all = next;
  saveNow(KEY, () => JSON.stringify(all));
  listeners.forEach((l) => l());
}

const NONE: Bookmark[] = [];
export const bookmarksOf = (id: string): Bookmark[] => all[id] ?? NONE;

export function useBookmarks(id: string): Bookmark[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => bookmarksOf(id),
  );
}

syncable('bookmarks', {
  read: (id) => all[id],
  apply: (id, data) => {
    const rest = { ...all };
    if (data) rest[id] = data as Bookmark[];
    else delete rest[id];
    save(rest);
  },
  all: () => Object.fromEntries(Object.entries(all).map(([id, list]) => [id, Math.max(1, ...list.map((b) => b.at))])),
  join: (base: Bookmark[] | undefined, mine: Bookmark[], theirs: Bookmark[], newer) => joinList<Bookmark>((b) => b.cfi)(base, mine, theirs, newer).sort((a, b) => a.fraction - b.fraction),
});

export function addBookmark(id: string, m: Omit<Bookmark, 'at'>) {
  const list = bookmarksOf(id).filter((x) => x.cfi !== m.cfi);
  const was = bookmarksOf(id);
  save({ ...all, [id]: [...list, { ...m, at: Date.now() }].sort((a, b) => a.fraction - b.fraction) });
  touch('bookmarks', id, was);
}

export function removeBookmark(id: string, cfi: string) {
  const was = bookmarksOf(id);
  save({ ...all, [id]: was.filter((x) => x.cfi !== cfi) });
  touch('bookmarks', id, was);
}
