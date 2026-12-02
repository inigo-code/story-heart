import { useSyncExternalStore } from 'react';

import type { Book } from './catalog';
import { storage } from './storage';

// The diary: every book the reader keeps, on one of three shelves (want to read, reading, read), with progress and
// dates. It lives on the phone in one stored value (SQLite underneath, through the kv store); milestone 9 moves it to
// tables that sync. A book comes from the free library, Open Library, Google Books, or is added by hand.

export type Shelf = 'want' | 'reading' | 'read';

export const SHELVES: { id: Shelf; label: string; short: string }[] = [
  { id: 'want', label: 'Want to read', short: 'To read' },
  { id: 'reading', label: 'Reading now', short: 'Reading' },
  { id: 'read', label: 'Read it', short: 'Read' },
];

export type BookRef = {
  /** Unique across sources: `free:<id>`, `ol:<work key>`, `gb:<volume id>` or `me:<random>`. */
  key: string;
  title: string;
  authors: string;
  cover?: string;
  year?: string;
  pages?: number;
  lang?: string;
  source: 'free' | 'openlibrary' | 'googlebooks' | 'hand';
  /** The free library's id, when there is a free copy to read. */
  freeId?: string;
};

export type Entry = {
  id: string;
  book: BookRef;
  shelf: Shelf;
  /** The page reached, when the reader keeps pages; otherwise progress is the percent. */
  page?: number;
  percent: number;
  addedAt: number;
  startedAt?: number;
  finishedAt?: number;
  updatedAt: number;
};

type State = { entries: Record<string, Entry> };

const KEY = 'diary';
let state: State = load();
const listeners = new Set<() => void>();

function load(): State {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? { entries: {}, ...(JSON.parse(raw) as Partial<State>) } : { entries: {} };
  } catch {
    return { entries: {} };
  }
}

function save(next: State) {
  state = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(state));
  } catch {
    // The diary still holds for this session.
  }
  listeners.forEach((l) => l());
}

function put(e: Entry) {
  save({ entries: { ...state.entries, [e.id]: e } });
}

export function fromCatalog(b: Book): BookRef {
  return { key: `free:${b.id}`, title: b.title, authors: b.authorRoman ? `${b.author} (${b.authorRoman})` : b.author, cover: b.cover, year: b.year, lang: b.lang, source: 'free', freeId: b.id };
}

export const entry = (key: string): Entry | undefined => state.entries[key];

/** Put a book on a shelf (or move it there), with the dates a shelf implies. */
export function shelve(book: BookRef, shelf: Shelf) {
  const now = Date.now();
  const old = state.entries[book.key];
  const e: Entry = old ? { ...old, book: { ...old.book, ...book } } : { id: book.key, book, shelf, percent: 0, addedAt: now, updatedAt: now };
  e.shelf = shelf;
  e.updatedAt = now;
  if (shelf === 'reading' && !e.startedAt) e.startedAt = now;
  if (shelf === 'read') {
    e.finishedAt = e.finishedAt ?? now;
    e.startedAt = e.startedAt ?? now;
    e.percent = 1;
    if (e.book.pages) e.page = e.book.pages;
  }
  if (shelf !== 'read') e.finishedAt = undefined;
  put(e);
  return e;
}

/** Progress by page (when the book has a page count) or by percent; reaching the end finishes the book. */
export function setProgress(id: string, p: { page?: number; percent?: number }) {
  const e = state.entries[id];
  if (!e) return;
  const pages = e.book.pages;
  const page = p.page !== undefined ? Math.max(0, pages ? Math.min(pages, p.page) : p.page) : e.page;
  const percent = p.percent !== undefined ? Math.max(0, Math.min(1, p.percent)) : pages && page !== undefined ? page / pages : e.percent;
  const next: Entry = { ...e, page, percent, updatedAt: Date.now(), shelf: e.shelf === 'want' && percent > 0 ? 'reading' : e.shelf, startedAt: e.startedAt ?? Date.now() };
  put(next);
  if (percent >= 1 && e.shelf !== 'read') shelve(next.book, 'read');
}

/** Take a book off the shelves. Returns an undo. */
export function remove(id: string): () => void {
  const e = state.entries[id];
  if (!e) return () => {};
  const rest = { ...state.entries };
  delete rest[id];
  save({ entries: rest });
  return () => put(e);
}

export function useDiary() {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  const all = Object.values(s.entries).sort((a, b) => b.updatedAt - a.updatedAt);
  return {
    all,
    on: (shelf: Shelf) => all.filter((e) => e.shelf === shelf),
    get: (key: string) => s.entries[key],
  };
}

// Books seen in search, so their page can open before they're on a shelf (kept for this session only).
const seen = new Map<string, BookRef>();
export const remember = (b: BookRef) => seen.set(b.key, b);
export const recall = (key: string) => seen.get(key);
