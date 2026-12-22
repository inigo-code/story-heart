import { allBooks, type Book } from './catalog';
import { addEntries, entry, everyEntry, fromCatalog, type BookRef, type Entry, type Reading, type Shelf } from './diary';
import { fetchIn, UA } from './net';
import { hashOf } from './podcasts';

// Bringing a reader's books from Goodreads or StoryGraph: the file each hands over (a CSV) is read on the phone, its
// books are looked up at Open Library for their covers (titles and ISBNs only, thirty a question), and they go on the
// three shelves with their dates, stars and reviews. A book the free library has comes as that book, ready to read. A
// book already in the diary is left as it is.

export type Incoming = {
  title: string;
  authors: string;
  isbn?: string;
  pages?: number;
  year?: string;
  shelf: Shelf;
  addedAt?: number;
  startedAt?: number;
  finishedAt?: number;
  rating?: number;
  review?: string;
  past?: Reading[];
};

export type Found = {
  from: 'Goodreads' | 'StoryGraph';
  books: Incoming[];
  /** Books the reader gave up on: Story Heart has no shelf for those, so they stay out. */
  left: number;
  /** Books already in the diary. */
  had: number;
};

/** A CSV's rows, with quoted fields that hold commas, quotes and line breaks. */
export function rowsOf(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (t[i + 1] === '"') {
        cell += c;
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cell);
      if (row.length > 1 || row[0]) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell);
  if (row.length > 1 || row[0]) rows.push(row);
  return rows;
}

/** A day as both sites write one ("2024/03/09", "2024-03-09"), at midday, so no time zone moves it. */
function dayOf(s: string | undefined): number | undefined {
  const m = /(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(s ?? '');
  if (!m) return undefined;
  const at = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getTime();
  return at > 0 && at <= Date.now() + 86_400_000 ? Math.min(at, Date.now()) : undefined;
}

const MARKS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '’', nbsp: ' ', '#39': '’' };

/** A review as plain text: both sites keep it as a little HTML. */
const plain = (s: string | undefined) =>
  (s ?? '')
    .replace(/<br\s*\/?>|<\/(p|div)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#39|[a-z]+);/gi, (m, n: string) => MARKS[n.toLowerCase()] ?? m)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim() || undefined;

const starsOf = (s: string | undefined) => {
  const n = Math.round(Number(s) * 2) / 2;
  return n >= 0.5 && n <= 5 ? n : undefined;
};

const isbnOf = (...cells: (string | undefined)[]) => {
  for (const c of cells) {
    const d = (c ?? '').replace(/[^0-9Xx]/g, '').toUpperCase();
    if (/^(97[89]\d{10}|\d{9}[\dX])$/.test(d)) return d;
  }
  return undefined;
};

export const fold = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}+/gu, (m) => (/[\u0300-\u036f]/.test(m) ? '' : m))
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
/** The first writer's last name ("Alexandre Dumas and Auguste Maquet" is Dumas). */
export const lastName = (authors: string) => fold(authors.split(/,|;|&| and /)[0] ?? '').split(' ').pop() ?? '';
/** One book by its name: its title and the writer's last name. */
const nameKey = (title: string, authors: string) => `${fold(title)}|${lastName(authors)}`;
/** The same without a subtitle ("Frankenstein; Or, The Modern Prometheus"), unless what follows says which part it is. */
const shortKey = (title: string, authors: string) => {
  const [first = '', ...rest] = title.split(/[:;(]/);
  return fold(first) && !/\d|\b(part|vol|volume|book|[ivx]+)\b/i.test(rest.join(' ')) ? `${fold(first)}|${lastName(authors)}` : nameKey(title, authors);
};
/** Finds a book by its whole name first, then without its subtitle. */
const byEither = <V,>(m: Map<string, V>, b: { title: string; authors: string }) => m.get(nameKey(b.title, b.authors)) ?? m.get(shortKey(b.title, b.authors));

/** The books in a Goodreads or StoryGraph file, or null when it's neither. */
export function readExport(text: string): Found | null {
  const [head, ...rows] = rowsOf(text);
  if (!head) return null;
  const at = new Map(head.map((h, i) => [h.trim().toLowerCase(), i]));
  const goodreads = at.has('exclusive shelf') && at.has('title');
  const storygraph = at.has('read status') && at.has('title');
  if (!goodreads && !storygraph) return null;
  const had = new Set(everyEntry().map((e) => nameKey(e.book.title, e.book.authors)));
  const seen = new Set<string>();
  const out: Found = { from: goodreads ? 'Goodreads' : 'StoryGraph', books: [], left: 0, had: 0 };
  for (const r of rows) {
    const get = (name: string) => r[at.get(name) ?? -1]?.trim() || undefined;
    // Goodreads writes a series into the title: "A Study in Scarlet (Sherlock Holmes, #1)".
    const title = get('title')?.replace(/\s*\([^()]*#[^()]*\)\s*$/, '').trim();
    if (!title) continue;
    const authors = (goodreads ? [get('author'), get('additional authors')] : [get('authors')])
      .filter(Boolean)
      .join(', ')
      .split(/\s*,\s*/)
      .slice(0, 3)
      .map((a) => a.replace(/\s+/g, ' '))
      .join(', ');
    const status = (get(goodreads ? 'exclusive shelf' : 'read status') ?? '').toLowerCase();
    const shelf: Shelf | undefined = status === 'read' ? 'read' : status === 'currently-reading' ? 'reading' : status === 'to-read' ? 'want' : undefined;
    if (!shelf) {
      out.left++;
      continue;
    }
    const key = nameKey(title, authors);
    if (seen.has(key)) continue;
    seen.add(key);
    if (had.has(key)) {
      out.had++;
      continue;
    }
    const b: Incoming = { title, authors, shelf, isbn: isbnOf(get('isbn13'), get('isbn'), get('isbn/uid')), addedAt: dayOf(get('date added')), rating: starsOf(get(goodreads ? 'my rating' : 'star rating')), review: plain(get(goodreads ? 'my review' : 'review')) };
    b.pages = Number(get('number of pages')) || undefined;
    b.year = get('original publication year') ?? get('year published');
    if (shelf === 'read') {
      // StoryGraph keeps each reading ("2023/01/02-2023/01/20, 2021/05/01-2021/05/09"); Goodreads only the last day.
      const times = (get('dates read') ?? '')
        .split(',')
        .map((x) => x.match(/\d{4}[/-]\d{1,2}[/-]\d{1,2}/g) ?? [])
        .filter((x) => x.length)
        .map((x): Reading => ({ startedAt: x[1] ? dayOf(x[0]) : undefined, finishedAt: dayOf(x[1] ?? x[0]) }))
        .filter((x) => x.finishedAt)
        .sort((x, y) => y.finishedAt! - x.finishedAt!);
      const last = times[0] ?? { finishedAt: dayOf(get('date read')) ?? dayOf(get('last date read')) };
      b.finishedAt = last.finishedAt;
      b.startedAt = last.startedAt && last.finishedAt && last.startedAt > last.finishedAt ? undefined : last.startedAt;
      if (times.length > 1) b.past = times.slice(1);
    } else if (shelf === 'reading') b.startedAt = b.addedAt;
    out.books.push(b);
  }
  return out;
}

type Doc = { key?: string; title?: string; author_name?: string[]; cover_i?: number; number_of_pages_median?: number; first_publish_year?: number; editions?: { docs?: { title?: string; isbn?: string[]; cover_i?: number }[] } };

const LOT = 30;
const FIELDS = 'key,title,author_name,cover_i,number_of_pages_median,first_publish_year,editions,editions.title,editions.isbn,editions.cover_i';
/** Words for a phrase in the question: only letters and numbers, so nothing in a title reads as a command. */
const phrase = (s: string) => `"${fold(s)}"`;

async function lookLot(books: Incoming[], into: Map<Incoming, Doc>) {
  const isbns = books.filter((b) => b.isbn).map((b) => b.isbn!);
  const named = books.filter((b) => !b.isbn && lastName(b.authors) && fold(b.title));
  const q = [
    isbns.length ? `isbn:(${isbns.join(' OR ')})` : '',
    ...named.map((b) => `(title:${phrase(b.title.split(':')[0]!)} AND author_name:${phrase(lastName(b.authors))})`),
  ].filter(Boolean);
  if (!q.length) return;
  const res = await fetchIn(`https://openlibrary.org/search.json?q=${encodeURIComponent(q.join(' OR '))}&fields=${FIELDS}&limit=${isbns.length + named.length * 6 + 10}`, { headers: UA }, 30_000);
  if (!res.ok) throw new Error(`openlibrary ${res.status}`);
  const docs = ((await res.json()) as { docs?: Doc[] }).docs ?? [];
  const byIsbn = new Map<string, Doc>();
  const byName = new Map<string, Doc>();
  for (const d of docs) {
    for (const e of d.editions?.docs ?? []) for (const i of e.isbn ?? []) byIsbn.set(i, d);
    for (const a of d.author_name ?? []) {
      // Several works share a name: the one with a cover speaks for it.
      for (const k of [nameKey(d.title ?? '', a), shortKey(d.title ?? '', a)]) if (!byName.has(k) || (!byName.get(k)!.cover_i && d.cover_i)) byName.set(k, d);
    }
  }
  for (const b of books) {
    const d = (b.isbn && byIsbn.get(b.isbn)) || byEither(byName, b);
    if (d) into.set(b, d);
  }
}

/** The free library's books by name, so one the reader brings that is free here opens and reads. */
function freeByName() {
  const out = new Map<string, Book>();
  for (const b of allBooks()) {
    const [t, a] = [b.roman ?? b.title, b.authorRoman ?? b.author];
    for (const k of [nameKey(t, a), shortKey(t, a)]) if (!k.startsWith('|') && !k.endsWith('|') && !out.has(k)) out.set(k, b);
  }
  return out;
}

/** Put the books on the shelves. `onPart` hears how many have been looked up; a question that isn't answered leaves
 * its books with a drawn cover, never out. Resolves to how many went on, and an undo. */
export async function bring(books: Incoming[], onPart?: (done: number) => void): Promise<{ added: number; undo: () => void }> {
  const free = freeByName();
  const docs = new Map<Incoming, Doc>();
  const ask = books.filter((b) => !byEither(free, b));
  let missed = 0;
  for (let i = 0; i < ask.length; i += LOT) {
    onPart?.(Math.min(books.length, books.length - ask.length + i));
    // Two questions in a row unanswered: the phone is offline, and the rest would only wait.
    if (missed < 2)
      await lookLot(ask.slice(i, i + LOT), docs).then(
        () => (missed = 0),
        () => missed++,
      );
  }
  onPart?.(books.length);
  const entries: Entry[] = [];
  const now = Date.now();
  const keys = new Set<string>();
  for (const b of books) {
    const own = byEither(free, b);
    const d = docs.get(b);
    const ed = d?.editions?.docs?.find((x) => b.isbn && x.isbn?.includes(b.isbn));
    const cover = ed?.cover_i ?? d?.cover_i;
    let ref: BookRef = own
      ? { ...fromCatalog(own), pages: b.pages }
      : {
          key: d?.key ? `ol:${d.key}` : `me:${hashOf(nameKey(b.title, b.authors))}`,
          title: b.title,
          authors: b.authors,
          cover: cover ? `https://covers.openlibrary.org/b/id/${cover}-M.jpg` : undefined,
          year: b.year ?? (d?.first_publish_year ? String(d.first_publish_year) : undefined),
          pages: b.pages ?? d?.number_of_pages_median,
          source: d?.key ? 'openlibrary' : 'hand',
        };
    // Two books found as one work (a part and its whole) both stay.
    if (keys.has(ref.key)) ref = { ...ref, key: `me:${hashOf(`${b.title}|${b.authors}`)}`, source: 'hand', freeId: undefined };
    if (keys.has(ref.key) || entry(ref.key)) continue;
    keys.add(ref.key);
    const done = b.shelf === 'read';
    // Its place among the shelves is the day it was last touched there, not today: hundreds of books brought at once
    // mustn't push what's being read off the top, or fill friends' feeds.
    const at = Math.min(now, b.finishedAt ?? b.startedAt ?? b.addedAt ?? now);
    entries.push({ id: ref.key, book: ref, shelf: b.shelf, percent: done ? 1 : 0, page: done ? ref.pages : undefined, addedAt: b.addedAt ?? at, startedAt: b.startedAt, finishedAt: b.finishedAt, rating: b.rating, review: b.review, past: b.past, updatedAt: at });
  }
  return { added: entries.length, undo: addEntries(entries) };
}
