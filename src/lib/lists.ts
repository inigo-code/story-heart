import { useSyncExternalStore } from 'react';

import type { BookRef } from './diary';
import { earliest, joinFields, joinList, joinMap, latest } from './joins';
import { saveNow } from './saveSoon';
import { storage } from './storage';
import { syncable, touch } from './sync';

// The reader's own lists ("Monsoon reads", "For Amma"): any books at all, on a shelf or not, in the order they choose,
// each with a note if they like. Kept on the phone and synced a list at a time (`list:<id>`). Three are free for
// everyone; Premium keeps as many as the reader likes (extras.ts). A list made is never taken away or locked.

export type BookList = {
  id: string;
  name: string;
  books: BookRef[];
  /** A note on a book of the list, by the book's key. */
  notes?: Record<string, string>;
  madeAt: number;
  changedAt: number;
};

export const FREE_LISTS = 3;
/** Room enough for anybody, and a stored value that stays quick to read. */
export const LIST_BOOKS = 300;
const KEY = 'lists';

let value: Record<string, BookList> = load();
let shown: BookList[] = order();
const listeners = new Set<() => void>();

function load(): Record<string, BookList> {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Record<string, BookList>) : {};
  } catch {
    return {};
  }
}

/** The newest list first. */
function order() {
  return Object.values(value).sort((a, b) => b.madeAt - a.madeAt);
}

function save(next: Record<string, BookList>, changed?: string) {
  const was = changed ? value[changed] : undefined;
  value = next;
  shown = order();
  saveNow(KEY, JSON.stringify(value));
  listeners.forEach((l) => l());
  if (changed) touch('list', changed, was);
}

const change = (id: string, f: (l: BookList) => BookList) => {
  const l = value[id];
  if (l) save({ ...value, [id]: { ...f(l), changedAt: Date.now() } }, id);
};

export const lists = () => shown;
export const listOf = (id: string): BookList | undefined => value[id];
/** The lists a book is on. */
export const listsWith = (key: string) => shown.filter((l) => l.books.some((b) => b.key === key));

export function useLists(): BookList[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => shown,
    () => shown,
  );
}

const slim = (b: BookRef): BookRef => ({ key: b.key, title: b.title, authors: b.authors, cover: b.cover, year: b.year, pages: b.pages, lang: b.lang, source: b.source, freeId: b.freeId });

export function makeList(name: string, first?: BookRef): BookList {
  const now = Date.now();
  const l: BookList = { id: `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, books: first ? [slim(first)] : [], madeAt: now, changedAt: now };
  save({ ...value, [l.id]: l }, l.id);
  return l;
}

export const nameList = (id: string, name: string) => change(id, (l) => ({ ...l, name }));

/** Take a list away; the answer puts it back. */
export function removeList(id: string): () => void {
  const was = value[id];
  const { [id]: _, ...rest } = value;
  save(rest, id);
  return () => was && save({ ...value, [id]: { ...was, changedAt: Date.now() } }, id);
}

/** Put a book at the foot of a list. False when the list is full. */
export function putOnList(id: string, b: BookRef): boolean {
  const l = value[id];
  if (!l || l.books.some((x) => x.key === b.key)) return true;
  if (l.books.length >= LIST_BOOKS) return false;
  change(id, (x) => ({ ...x, books: [...x.books, slim(b)] }));
  return true;
}

/** Take a book off a list; the answer puts it back where it was. */
export function takeOffList(id: string, key: string): () => void {
  const was = value[id];
  change(id, (l) => {
    const { [key]: _, ...notes } = l.notes ?? {};
    return { ...l, books: l.books.filter((b) => b.key !== key), notes };
  });
  return () => was && change(id, () => was);
}

/** Move a book to a place on its list, counted from 0. */
export const moveOnList = (id: string, key: string, to: number) =>
  change(id, (l) => {
    const b = l.books.find((x) => x.key === key);
    if (!b) return l;
    const rest = l.books.filter((x) => x !== b);
    rest.splice(Math.max(0, Math.min(rest.length, to)), 0, b);
    return { ...l, books: rest };
  });

export const noteOnList = (id: string, key: string, note: string) =>
  change(id, (l) => {
    const { [key]: _, ...notes } = l.notes ?? {};
    return { ...l, notes: note ? { ...notes, [key]: note } : notes };
  });

syncable('list', {
  read: (id) => value[id],
  apply: (id, data) => {
    if (data) return save({ ...value, [id]: data as BookList });
    const { [id]: gone, ...rest } = value;
    if (gone) save(rest);
  },
  all: (): Record<string, number> => Object.fromEntries(shown.map((l) => [l.id, l.changedAt])),
  join: (base: BookList | undefined, mine: BookList, theirs: BookList, newer) =>
    joinFields(base, mine, theirs, newer, { books: joinList((b) => b.key, LIST_BOOKS), notes: joinMap<string>(), madeAt: earliest, changedAt: latest }),
});
