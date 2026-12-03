import { useSyncExternalStore } from 'react';

import { storage } from './storage';

// Bookmarks in the free books: a page the reader marked, kept by foliate's CFI (a place that survives a change of type
// size), with the chapter and the page's first words to find it again. The reader's page says which one is in view.
// Kept on the phone; milestone 9 syncs them.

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
  try {
    storage.setItemSync(KEY, JSON.stringify(all));
  } catch {
    // Kept for this session.
  }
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

export function addBookmark(id: string, m: Omit<Bookmark, 'at'>) {
  const list = bookmarksOf(id).filter((x) => x.cfi !== m.cfi);
  save({ ...all, [id]: [...list, { ...m, at: Date.now() }].sort((a, b) => a.fraction - b.fraction) });
}

export function removeBookmark(id: string, cfi: string) {
  save({ ...all, [id]: bookmarksOf(id).filter((x) => x.cfi !== cfi) });
}
