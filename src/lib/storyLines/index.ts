import { book as catalogBook } from '@/lib/catalog';
import { fromCatalog } from '@/lib/diary';
import type { BookRef, Entry, Quote } from '@/lib/diary';

import { LINES } from './lines';

// StoryLines (named by Inigo 2026-12-18, after Watch Heart's ReelLines): a bank of lines from books, in English and
// Tamil: public-domain books, and (Inigo, 2026-12-18) famous lines from modern ones, short, always with book and writer.
// Every line stands on its own, so it means something before the book is read. Only a line from a book in the free
// library can open it; a modern book shows its real cover (Open Library) and nothing to read. Lines follow the reader:
// from the books and writers on their shelves, and in the mood of their streak. The lines are made by a script
// (lines.ts says how) and credited in Credits. Free for everyone while Premium isn't on sale.

export type StoryShelf = 'classic' | 'books' | 'love' | 'family' | 'courage' | 'dreams' | 'nature' | 'time' | 'life' | 'dark' | 'tamil';

export type StoryLine = {
  /** Stable across releases: made from the book (or writer) and the line, so saved lines survive updates. */
  id: string;
  line: string;
  /** The writer. */
  by: string;
  /** The book, play or poem; null when the line is known by its writer alone. */
  book: string | null;
  /** The year it came out; 0 when not known. */
  year: number;
  shelf: StoryShelf;
  /** The free library's id of the book, when the line can open it. */
  freeId: string | null;
  /** What an old Tamil line means, in plain Tamil. */
  gloss: string | null;
  /** A book outside the library: its Open Library work (`/works/OL1W`), so it's the same book the reader adds. */
  work: string | null;
  /** That book's real cover. */
  cover: string | null;
  lang: 'en' | 'ta';
};

/** The shelves, in the order they're shown. The order is also how lines.ts stores each line's shelf. */
export const STORY_SHELVES: { key: StoryShelf; label: string; note: string }[] = [
  { key: 'classic', label: 'Famous lines', note: 'The ones everybody knows' },
  { key: 'books', label: 'Books and words', note: 'For people who read' },
  { key: 'love', label: 'Love', note: 'For the romantics' },
  { key: 'family', label: 'Friends and family', note: 'The people who stay' },
  { key: 'courage', label: 'Hope and courage', note: 'For a hard day' },
  { key: 'dreams', label: 'Dreams and adventure', note: 'Go and see the world' },
  { key: 'nature', label: 'The natural world', note: 'Sky, sea and garden' },
  { key: 'time', label: 'Time and memory', note: 'Then, now, and what stays' },
  { key: 'life', label: 'Life lessons', note: 'Wisdom from the page' },
  { key: 'dark', label: 'Into the dark', note: 'Ghosts, war and the night' },
  { key: 'tamil', label: 'In Tamil', note: 'Bharathi, Avvaiyar, Valluvar and more' },
];
const SHELF_BY_INDEX = STORY_SHELVES.map((s) => s.key);

const TAMIL = /[஀-௿]/;

/** A line's words without case or marks, in any script (Tamil included). */
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’'"“”‘()[\]{}.,;:!?…\-–—/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** FNV-1a over the book (or writer) and the line, in base 36: short and stable. */
export function lineId(source: string, line: string): string {
  let h = 0x811c9dc5;
  const s = `${words(source)}|${words(line)}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** Typewriter quotes as printed ones: an apostrophe becomes ’, and a pair of " becomes “ ”. Ids ignore quote marks. */
export function curly(text: string): string {
  return text
    .replace(/(^|[\s(\[{—–-])"(?=\S)/g, '$1“')
    .replace(/"/g, '”')
    .replace(/'/g, '’');
}

let all: StoryLine[] | null = null;

/** Every line, made on first use (the bank isn't needed at start). */
export function storyLines(): StoryLine[] {
  all ??= LINES.map(([line, by, bookTitle, year, shelf, freeId, gloss, ol]) => ({
    id: lineId(bookTitle ?? by, line),
    line: curly(line),
    by: curly(by),
    book: bookTitle && curly(bookTitle),
    year,
    shelf: SHELF_BY_INDEX[shelf] ?? 'life',
    freeId,
    gloss,
    work: ol ? ol.split(':')[0]! : null,
    cover: ol && ol.split(':')[1] ? `https://covers.openlibrary.org/b/id/${ol.split(':')[1]}-M.jpg` : null,
    lang: TAMIL.test(line) ? 'ta' : 'en',
  }));
  return all;
}

export const storyLine = (id: string): StoryLine | undefined => storyLines().find((l) => l.id === id);

/** How many lines each shelf holds. */
export function shelfCounts(lines: StoryLine[] = storyLines()): Record<StoryShelf, number> {
  const out = Object.fromEntries(STORY_SHELVES.map((s) => [s.key, 0])) as Record<StoryShelf, number>;
  for (const l of lines) out[l.shelf]++;
  return out;
}

const fold = (s: string) => words(s.normalize('NFKD').replace(/[̀-ͯ]/g, ''));

/** Lines on a shelf (or all), matching every word of the search in the line, the writer or the book. */
export function findLines(lines: StoryLine[], query: string, shelf: StoryShelf | null): StoryLine[] {
  const want = fold(query).split(' ').filter(Boolean);
  return lines.filter((l) => {
    if (shelf && l.shelf !== shelf) return false;
    if (!want.length) return true;
    const hay = fold(`${l.line} ${l.by} ${l.book ?? ''} ${l.year || ''}`);
    return want.every((w) => hay.includes(w));
  });
}

/** "Jane Austen, Pride and Prejudice (1813)", or the writer alone. */
export function lineSource(l: Pick<StoryLine, 'by' | 'book' | 'year'>): string {
  if (!l.book || l.book === l.by) return l.by;
  return `${l.by}, ${l.book}${l.year ? ` (${l.year})` : ''}`;
}

function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** How the reader's reading stands, for the kind of line that suits it: their streak gone out (hope), today's goal met
 * (dreams and books), not yet read today (a nudge), or new to the diary. */
export type LineMood = 'out' | 'met' | 'waiting' | 'new';

const MOOD_SHELVES: Record<LineMood, StoryShelf[]> = {
  out: ['courage', 'life', 'time'],
  met: ['dreams', 'books', 'classic', 'love'],
  waiting: ['books', 'courage', 'dreams', 'life'],
  new: ['classic', 'books', 'love', 'life', 'dreams'],
};

export function lineMood(p: { streak: number; today: number; goal: number; daysRead: number }): LineMood {
  if (p.today >= p.goal) return 'met';
  if (p.streak <= 0) return p.daysRead > 0 ? 'out' : 'new';
  return 'waiting';
}

const firstAuthor = (a: string) => fold(a.split(',')[0] ?? '');

/** Lines from the reader's own books and writers: the books they're reading first, then the rest of their shelves,
 * then other books by writers they read. A book matches by its library copy, its Open Library work, or its title and
 * writer. */
export function readerLines(entries: readonly Entry[], langs: readonly ('en' | 'ta')[] = []): StoryLine[] {
  if (!entries.length) return [];
  const rank = new Map<string, number>();
  const writers = new Map<string, number>();
  for (const e of entries) {
    const r = e.shelf === 'reading' ? 0 : e.shelf === 'read' ? 1 : 2;
    const b = e.book;
    for (const k of [b.freeId && `free:${b.freeId}`, b.key, `t:${fold(b.title)}|${firstAuthor(b.authors)}`]) if (k) rank.set(k, Math.min(rank.get(k) ?? 9, r));
    const w = firstAuthor(b.authors);
    if (w) writers.set(w, Math.min(writers.get(w) ?? 9, r));
  }
  const out: [StoryLine, number][] = [];
  for (const l of storyLines()) {
    if (langs.length && !langs.includes(l.lang)) continue;
    const keys = [l.freeId && `free:${l.freeId}`, l.work && `ol:${l.work}`, l.book && `t:${fold(l.book)}|${fold(l.by)}`];
    const own = Math.min(...keys.map((k) => (k ? rank.get(k) ?? 9 : 9)));
    const by = writers.get(fold(l.by));
    if (own < 9) out.push([l, own]);
    else if (by !== undefined) out.push([l, 3 + by]);
  }
  return out.sort((a, b) => a[1] - b[1]).map(([l]) => l);
}

/** A line for the reader: on alternate days (or launches) from their own books and writers when there are any, else
 * from the shelves that suit their mood; never from the dark shelf, and not one in `avoid` while others are left. */
export function pickLine(seed: string, o: { langs: readonly ('en' | 'ta')[]; mine?: readonly StoryLine[]; mood: LineMood; avoid?: ReadonlySet<string> }): StoryLine | null {
  const h = hash(seed);
  const fresh = (pool: readonly StoryLine[]) => {
    const left = o.avoid ? pool.filter((l) => !o.avoid!.has(l.id)) : pool;
    return left.length ? left : pool;
  };
  const mine = fresh((o.mine ?? []).filter((l) => l.shelf !== 'dark'));
  if (mine.length && h % 2 === 0) return mine[(h >>> 1) % Math.min(mine.length, 24)]!;
  const lang = storyLines().filter((l) => l.shelf !== 'dark' && (!o.langs.length || o.langs.includes(l.lang)));
  const shelves = MOOD_SHELVES[o.mood];
  const pool = fresh(lang.filter((l) => shelves.includes(l.shelf)));
  const from = pool.length ? pool : fresh(lang);
  return from.length ? from[(h >>> 1) % from.length]! : null;
}

/** Lines for a mood, from its shelves, the reader's own left out; in a fixed order that changes each day. */
export function moodLines(mood: LineMood, skip: readonly StoryLine[] = [], langs: readonly ('en' | 'ta')[] = [], day = new Date().toDateString()): StoryLine[] {
  const own = new Set(skip.map((l) => l.id));
  const shelves = MOOD_SHELVES[mood];
  return storyLines()
    .filter((l) => shelves.includes(l.shelf) && !own.has(l.id) && (!langs.length || langs.includes(l.lang)))
    .map((l) => [l, hash(`${day}:${l.id}`)] as const)
    .sort((a, b) => a[1] - b[1])
    .map(([l]) => l);
}

/** Line of the day: the same line all day (`day` is YYYY-MM-DD), chosen for the reader as `pickLine` does. */
export function lineOfTheDay(day: string, langs: readonly ('en' | 'ta')[], mine: readonly StoryLine[] = [], mood: LineMood = 'new'): StoryLine | null {
  return pickLine(`line:${day}`, { langs, mine, mood });
}

/** The book a line is from, as the diary keeps books: the library's copy when there is one. */
export function lineBook(l: StoryLine): BookRef {
  const free = l.freeId ? catalogBook(l.freeId) : undefined;
  if (free) return fromCatalog(free);
  const year = l.year ? String(l.year) : undefined;
  if (l.work && l.book) return { key: `ol:${l.work}`, title: l.book, authors: l.by, cover: l.cover ?? undefined, year, lang: l.lang, source: 'openlibrary' };
  const title = l.book ?? l.by;
  // Known by its writer alone: the writer is the title, not said twice.
  return { key: `sl:${lineId(title, '')}`, title, authors: l.book ? l.by : '', year, lang: l.lang, source: 'hand' };
}

/** The quote a line becomes when it's kept (its id is fixed, so the same line is kept once). */
export const keptId = (l: Pick<StoryLine, 'id'>) => `sl-${l.id}`;

/** A line as a quote, for the quote cards and the story picture, before or after it's kept. */
export function asQuote(l: StoryLine): Quote {
  const b = lineBook(l);
  return { id: keptId(l), bookKey: b.key, book: b, text: l.line, note: l.gloss ?? undefined, bank: l.id, createdAt: 0, updatedAt: 0 };
}
