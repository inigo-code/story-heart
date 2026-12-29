import { useSyncExternalStore } from 'react';

import type { Book } from './catalog';
import { earliest, joinFields, joinValue, latest } from './joins';
import type { Join } from './joins';
import { openKept } from './kept';
import { saveNow, saveSoon } from './saveSoon';
import { syncable, touch, touchAll } from './sync';

// The diary: every book the reader keeps, on one of three shelves (want to read, reading, read), with progress, dates,
// a rating and review, earlier readings, and the quotes kept from it. It lives on the phone in one stored value (SQLite
// underneath, through the kv store); tables were measured on 2026-12-23 and open no faster (PLAN.md section 6). A book comes from the free library, Open
// Library, Google Books, or is added by hand. One value is kept with a copy from an earlier day (kept.ts).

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
  /** How far it has been heard in the player, 0 to 1: when listening is what's furthest, its progress says heard. */
  heard?: number;
  addedAt: number;
  startedAt?: number;
  finishedAt?: number;
  /** Out of five, in halves. Kept for this reading; earlier readings keep their own. */
  rating?: number;
  review?: string;
  /** Earlier finished readings, newest first, when the book is read again. */
  past?: Reading[];
  /** How far it was before it was finished, so a book put back from Read by a slip picks up there. */
  was?: number;
  updatedAt: number;
};

export type Reading = { startedAt?: number; finishedAt?: number; rating?: number; review?: string };

/** A line kept from a book: typed from a paper book, or (from milestone 3) held in the reader. */
export type Quote = {
  id: string;
  bookKey: string;
  book: BookRef;
  text: string;
  page?: string;
  note?: string;
  /** Kept in the reader: where the line is in the book (foliate's CFI), and the highlight's colour (HighlightId). */
  cfi?: string;
  color?: string;
  /** Shared with friends (the line, its book and page; never the note). */
  shared?: boolean;
  /** Kept from StoryLines (its line's id): not counted toward the quotes badges, which are for lines found in books. */
  bank?: string;
  createdAt: number;
  updatedAt: number;
};

type State = { entries: Record<string, Entry>; quotes: Record<string, Quote> };

const KEY = 'diary';
let state: State = load();
const listeners = new Set<() => void>();

function load(): State {
  return { entries: {}, quotes: {}, ...openKept<State>(KEY) };
}

/** `soon`: a page turned or a minute heard, which can wait a moment for the next (saveSoon.ts). */
function save(next: State, soon = false) {
  state = next;
  const make = () => JSON.stringify(state);
  if (soon) saveSoon(KEY, make);
  else saveNow(KEY, make);
  listeners.forEach((l) => l());
}

function put(e: Entry, soon = false) {
  const was = state.entries[e.id];
  save({ ...state, entries: { ...state.entries, [e.id]: e } }, soon);
  touch('entry', e.id, was);
}

/** Where a book stands: these belong together, so they come from one phone or the other. */
const STANDING = ['shelf', 'page', 'percent', 'heard', 'startedAt', 'finishedAt', 'was', 'past'] as const;
const standing = (e: Entry) => Object.fromEntries(STANDING.map((k) => [k, e[k]])) as Pick<Entry, (typeof STANDING)[number]>;

/** A book changed on two phones: a review written on one stays while the other turned pages. */
export const joinEntries: Join<Entry> = (base, mine, theirs, newer) => {
  // Finished on one and only read on the other: finished, whichever came last.
  const ended = base && base.shelf !== 'read' && (mine.shelf === 'read') !== (theirs.shelf === 'read') ? (mine.shelf === 'read' ? mine : theirs) : null;
  const at = ended ? standing(ended) : joinValue(base && standing(base), standing(mine), standing(theirs), newer, !!base);
  return { ...joinFields(base, mine, theirs, newer, { addedAt: earliest, updatedAt: latest }), ...at };
};

// Shelves and quotes sync between the reader's phones once they sign in (src/lib/sync.ts).
syncable('entry', {
  read: (id) => state.entries[id],
  apply: (id, data) => {
    const rest = { ...state.entries };
    if (data) rest[id] = data as Entry;
    else delete rest[id];
    save({ ...state, entries: rest });
  },
  all: () => Object.fromEntries(Object.values(state.entries).map((e) => [e.id, e.updatedAt])),
  join: joinEntries,
});
syncable('quote', {
  read: (id) => state.quotes[id],
  apply: (id, data) => {
    const rest = { ...state.quotes };
    if (data) rest[id] = data as Quote;
    else delete rest[id];
    save({ ...state, quotes: rest });
  },
  all: () => Object.fromEntries(Object.values(state.quotes).map((q) => [q.id, q.updatedAt])),
  join: (base: Quote | undefined, mine: Quote, theirs: Quote, newer) => joinFields(base, mine, theirs, newer, { createdAt: earliest, updatedAt: latest }),
});

export function fromCatalog(b: Book): BookRef {
  return { key: `free:${b.id}`, title: b.title, authors: b.authorRoman ? `${b.author} (${b.authorRoman})` : b.author, cover: b.cover, year: b.year, lang: b.lang, source: 'free', freeId: b.id };
}

/** A share of a book as a whole percent to show: 100 only when it's finished, 1 as soon as it's started. */
export const percentOf = (part: number) => (part >= 1 ? 100 : part > 0 ? Math.min(99, Math.max(1, Math.floor(part * 100))) : 0);

// Listened further than read, it says heard (design review FINDING-022: Home said "62% read" of a book only listened to,
// while its page's Continue gave the place in the text, 4%).
export const progressLine = (e: Entry) =>
  e.shelf === 'read' ? 'Finished' : e.percent > 0 && e.heard !== undefined && e.heard >= e.percent - 0.005 ? `${percentOf(e.percent)}% heard` : e.page && e.book.pages ? `Page ${e.page.toLocaleString('en-IN')} of ${e.book.pages.toLocaleString('en-IN')}` : e.percent > 0 ? `${percentOf(e.percent)}% read` : 'Not started';

export const entry = (key: string): Entry | undefined => state.entries[key];

/** Every book in the diary (outside React). */
export const everyEntry = (): Entry[] => Object.values(state.entries);

/** Put many books in at once (brought from another app): one save, however many. Returns an undo. */
export function addEntries(list: Entry[]): () => void {
  const fresh = list.filter((e) => !state.entries[e.id]);
  if (!fresh.length) return () => {};
  save({ ...state, entries: { ...state.entries, ...Object.fromEntries(fresh.map((e) => [e.id, e])) } });
  touchAll('entry', fresh.map((e) => e.id));
  return () => {
    // Only what's still as it came: a book opened or rated since is the reader's own now.
    const back = fresh.filter((e) => state.entries[e.id] === e).map((e) => e.id);
    const rest = { ...state.entries };
    for (const id of back) delete rest[id];
    save({ ...state, entries: rest });
    touchAll('entry', back);
  };
}

/** The books on Reading now, the one touched last first (outside React: the reminder). */
export const readingNow = (): Entry[] =>
  Object.values(state.entries)
    .filter((e) => e.shelf === 'reading')
    .sort((a, b) => b.updatedAt - a.updatedAt);

/** Called when the diary changes. */
export function onDiary(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

/** One of the reader’s own books learned its real title, author or cover (on first opening it): the diary follows. */
export function renameBook(key: string, to: { title?: string; authors?: string; cover?: string }) {
  const e = state.entries[key];
  if (!e) return;
  const title = to.title || e.book.title;
  const authors = to.authors || e.book.authors;
  // An own book's cover is made the first time it opens, after it went on a shelf: the entry takes it then.
  const cover = e.book.cover || to.cover;
  if (title === e.book.title && authors === e.book.authors && cover === e.book.cover) return;
  put({ ...e, book: { ...e.book, title, authors, cover }, updatedAt: Date.now() });
}

/** Put a book on a shelf (or move it there), with the dates a shelf implies. */
export function shelve(book: BookRef, shelf: Shelf) {
  const now = Date.now();
  const old = state.entries[book.key];
  const e: Entry = old ? { ...old, book: { ...old.book, ...book } } : { id: book.key, book, shelf, percent: 0, addedAt: now, updatedAt: now };
  e.shelf = shelf;
  e.updatedAt = now;
  if (shelf === 'reading' && !e.startedAt) e.startedAt = now;
  // Back from Read: where it was before it was finished, not still at 100%. Wanted again, it waits at the start.
  if (old?.shelf === 'read' && shelf !== 'read') {
    e.percent = shelf === 'reading' ? Math.min(0.99, old.was ?? 0) : 0;
    e.page = e.book.pages ? Math.round(e.percent * e.book.pages) : undefined;
    e.was = undefined;
  }
  if (shelf === 'read') {
    if (old && old.shelf !== 'read' && old.percent < 1) e.was = old.percent;
    e.finishedAt = e.finishedAt ?? now;
    e.startedAt = e.startedAt ?? now;
    e.percent = 1;
    if (e.book.pages) e.page = e.book.pages;
  }
  if (shelf !== 'read') e.finishedAt = undefined;
  put(e);
  return e;
}

/** Put a book back as it was before it moved between shelves (the shelf sheet's Undo). */
export function putBack(was: Entry) {
  put({ ...was, updatedAt: Date.now() });
}

/** Progress by page (when the book has a page count) or by percent; reaching the end finishes the book. */
export function setProgress(id: string, p: { page?: number; percent?: number; heard?: number }) {
  const e = state.entries[id];
  if (!e) return;
  const pages = e.book.pages;
  // Told only how far (the reader, the player), a book counted by its pages has its page follow.
  const page = p.page !== undefined ? Math.max(0, pages ? Math.min(pages, p.page) : p.page) : pages && p.percent !== undefined ? Math.round(Math.max(0, Math.min(1, p.percent)) * pages) : e.page;
  const percent = p.percent !== undefined ? Math.max(0, Math.min(1, p.percent)) : pages && page !== undefined ? page / pages : e.percent;
  const finishes = percent >= 1 && e.shelf !== 'read';
  // The same place told again (a page the web view drew twice) is no change: nothing to save, sync or draw.
  if (!finishes && page === e.page && percent === e.percent && (p.heard ?? e.heard) === e.heard) return;
  const started = e.startedAt ?? (percent > 0 ? Date.now() : undefined);
  const next: Entry = { ...e, page, percent, heard: p.heard ?? e.heard, updatedAt: Date.now(), shelf: e.shelf === 'want' && percent > 0 ? 'reading' : e.shelf, startedAt: started };
  if (finishes && e.percent < 1) next.was = e.percent;
  put(next, !finishes);
  if (finishes) shelve(next.book, 'read');
}

/** Take a book off the shelves. Returns an undo. */
export function remove(id: string): () => void {
  const e = state.entries[id];
  if (!e) return () => {};
  const rest = { ...state.entries };
  delete rest[id];
  save({ ...state, entries: rest });
  touch('entry', id, e);
  return () => put(e);
}

/** The log of this reading: dates, rating and review. Dates keep their order (a start never after the finish). */
export function logReading(id: string, log: Reading) {
  const e = state.entries[id];
  if (!e) return;
  const next: Entry = { ...e, ...log, updatedAt: Date.now() };
  if (next.startedAt && next.finishedAt && next.startedAt > next.finishedAt) next.startedAt = next.finishedAt;
  if (next.review !== undefined) next.review = next.review.trim() || undefined;
  put(next);
}

/** Read a finished book again: this reading joins the past ones, and the book goes back to Reading at the start. */
export function readAgain(id: string) {
  const e = state.entries[id];
  if (!e) return;
  const done: Reading = { startedAt: e.startedAt, finishedAt: e.finishedAt, rating: e.rating, review: e.review };
  const now = Date.now();
  put({ ...e, past: [done, ...(e.past ?? [])], shelf: 'reading', percent: 0, was: undefined, heard: undefined, page: e.book.pages ? 0 : undefined, startedAt: now, finishedAt: undefined, rating: undefined, review: undefined, updatedAt: now });
}

// ---- Quotes ----

export function saveQuote(q: Omit<Quote, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Quote {
  const now = Date.now();
  const old = q.id ? state.quotes[q.id] : undefined;
  const id = q.id ?? `q${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const next: Quote = { ...q, id, text: q.text.trim(), page: q.page?.trim() || undefined, note: q.note?.trim() || undefined, createdAt: old?.createdAt ?? now, updatedAt: now };
  save({ ...state, quotes: { ...state.quotes, [id]: next } });
  touch('quote', id, old);
  return next;
}

/** Delete a quote. Returns an undo. */
export function removeQuote(id: string): () => void {
  const q = state.quotes[id];
  if (!q) return () => {};
  const rest = { ...state.quotes };
  delete rest[id];
  save({ ...state, quotes: rest });
  touch('quote', id, q);
  return () => {
    save({ ...state, quotes: { ...state.quotes, [id]: q } });
    touch('quote', id);
  };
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
  return viewOf(s);
}

/** The diary as the pages read it, sorted once for each change: many pieces of a page ask at the same time. */
type View = {
  all: Entry[];
  on: (shelf: Shelf) => Entry[];
  get: (key: string) => Entry | undefined;
  quotes: Quote[];
  quotesOf: (key: string) => Quote[];
  quote: (id: string) => Quote | undefined;
};
let viewed: { of: State; view: View } | null = null;
function viewOf(s: State): View {
  if (viewed?.of !== s) viewed = { of: s, view: makeView(s) };
  return viewed.view;
}
function makeView(s: State): View {
  const all = Object.values(s.entries).sort((a, b) => b.updatedAt - a.updatedAt);
  // Quotes move far less often than progress: the same list stays while they do.
  const quotes = viewed?.of.quotes === s.quotes ? viewed.view.quotes : Object.values(s.quotes).sort((a, b) => b.createdAt - a.createdAt);
  return {
    all,
    on: (shelf) => all.filter((e) => e.shelf === shelf),
    get: (key) => s.entries[key],
    quotes,
    quotesOf: (key) => quotes.filter((q) => q.bookKey === key),
    quote: (id) => s.quotes[id],
  };
}

// Books seen in search, so their page can open before they're on a shelf (kept for this session only).
const seen = new Map<string, BookRef>();
export const remember = (b: BookRef) => seen.set(b.key, b);
export const recall = (key: string) => seen.get(key);
