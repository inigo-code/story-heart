import { useSyncExternalStore } from 'react';

import type { BookRef } from './diary';
import { joinFields, joinList } from './joins';
import { storage } from './storage';
import { syncable, touch } from './sync';

// The reader's favourites, on their profile: up to four books, six authors and four podcasts, in the order they chose,
// and one line they love. Synced as `favs:me`; friends see them through the server's own function, as the reader shares
// them (supabase/friends3.sql).

export type FavAuthor = { key: string; name: string; photo?: string; /** Who took the photo, and its licence. */ credit?: string };
export type FavShow = { id: string; title: string; author?: string; image?: string };
export type FavLine = { id: string; text: string; title: string; authors?: string };
export type Favs = { books: BookRef[]; authors: FavAuthor[]; shows: FavShow[]; line?: FavLine | null };
export type FavKind = 'books' | 'authors' | 'shows';

export const MOST: Record<FavKind, number> = { books: 4, authors: 6, shows: 4 };
export const NO_FAVS: Favs = { books: [], authors: [], shows: [] };
const KEY = 'favs';

let value: Favs = load();
const listeners = new Set<() => void>();

function load(): Favs {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? { ...NO_FAVS, ...(JSON.parse(raw) as Partial<Favs>) } : NO_FAVS;
  } catch {
    return NO_FAVS;
  }
}

function save(next: Favs, changed = true) {
  const was = value;
  value = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(value));
  } catch {
    // Kept for this session.
  }
  listeners.forEach((l) => l());
  if (changed) touch('favs', 'me', was);
}

const idOf = (x: BookRef | FavAuthor | FavShow) => ('id' in x ? x.id : x.key);

export const favs = () => value;
export const anyFavs = (f: Favs) => !!(f.books.length || f.authors.length || f.shows.length || f.line);

export function useFavs(): Favs {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => value,
    () => value,
  );
}

/** Put one among the favourites: in the place of `at` when given, else at the end. False when there's no room. */
export function addFav<K extends FavKind>(kind: K, x: Favs[K][number], at?: string): boolean {
  const list = value[kind] as (BookRef | FavAuthor | FavShow)[];
  const id = idOf(x);
  if (list.some((y) => idOf(y) === id)) return true;
  const i = at ? list.findIndex((y) => idOf(y) === at) : -1;
  if (i < 0 && list.length >= MOST[kind]) return false;
  save({ ...value, [kind]: i < 0 ? [...list, x] : list.map((y, k) => (k === i ? x : y)) });
  return true;
}

export function removeFav(kind: FavKind, id: string) {
  save({ ...value, [kind]: (value[kind] as (BookRef | FavAuthor | FavShow)[]).filter((x) => idOf(x) !== id) });
}

/** Move one to the front: the favourite of favourites. */
export function firstFav(kind: FavKind, id: string) {
  const list = value[kind] as (BookRef | FavAuthor | FavShow)[];
  const x = list.find((y) => idOf(y) === id);
  if (x) save({ ...value, [kind]: [x, ...list.filter((y) => y !== x)] });
}

/** The photo of a favourite author, once found. */
export function setAuthorPhoto(key: string, photo: string, credit?: string) {
  if (value.authors.some((a) => a.key === key && (a.photo !== photo || a.credit !== credit))) save({ ...value, authors: value.authors.map((a) => (a.key === key ? { ...a, photo, credit } : a)) });
}

export const setFavLine = (line: FavLine | null) => save({ ...value, line });

syncable('favs', {
  read: (id) => (id === 'me' ? value : undefined),
  apply: (id, data) => {
    if (id === 'me' && data) save({ ...NO_FAVS, ...(data as Partial<Favs>) }, false);
  },
  all: (): Record<string, number> => (anyFavs(value) ? { me: 1 } : {}),
  join: (base: Favs | undefined, mine: Favs, theirs: Favs, newer) =>
    joinFields(base, mine, { ...NO_FAVS, ...theirs }, newer, {
      books: joinList<BookRef>(idOf, MOST.books),
      authors: joinList<FavAuthor>(idOf, MOST.authors),
      shows: joinList<FavShow>(idOf, MOST.shows),
    }),
});
