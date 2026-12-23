import type { Entry } from './diary';
import type { FavAuthor } from './favs';
import { fetchIn, UA } from './net';

// Authors, for the reader's favourites: those of the books in the diary first, then the library's own writers
// (freeSearch.ts), then any author from Open Library (open data, no key; only the name searched is sent). Their photos
// come by name from Wikipedia (authorPhotos.ts), and from Open Library where it has none.

export const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const NOBODY = /^(various|unknown|anonymous|anon|பல்வேறு|பலர்)/i;

/** The authors of the diary's books, the best loved first: by stars, then by how many of theirs were read. */
export function diaryAuthors(entries: Entry[]): { name: string; books: number }[] {
  const by = new Map<string, { name: string; books: number; love: number }>();
  for (const e of entries) {
    const name = e.book.authors.split(',')[0]?.trim();
    if (!name || NOBODY.test(name)) continue;
    const k = norm(name);
    const a = by.get(k) ?? { name, books: 0, love: 0 };
    a.books++;
    a.love += e.shelf === 'read' ? 1 + Math.max(0, (e.rating ?? 3) - 2.5) : e.shelf === 'reading' ? 0.8 : 0.2;
    by.set(k, a);
  }
  return [...by.values()].sort((a, b) => b.love - a.love || (a.name < b.name ? -1 : 1));
}

/** An author by name alone (from the diary), before Open Library has been asked. */
export const authorNamed = (name: string): FavAuthor => ({ key: `name:${norm(name)}`, name });

type Doc = { key?: string; name?: string; alternate_names?: string[]; work_count?: number; ratings_count?: number; top_work?: string };
export type FoundAuthor = FavAuthor & { known?: string };

const photoOf = (key: string) => `https://covers.openlibrary.org/a/olid/${key}-M.jpg?default=false`;

/** "Murakami, Shigeyoshi" the way it's said. */
const saidOf = (name: string) => name.trim().replace(/^([^,]+), ([^,]+)$/, '$2 $1').replace(/\s+/g, ' ');

/** The name to show: Open Library keeps some in their own script (村上春樹), where the reader typed another. */
function nameIn(d: Doc, q: string): string {
  const own = saidOf(d.name!);
  const latin = /^[\p{Script=Latin}\P{L}]+$/u;
  if (!latin.test(q) || latin.test(own)) return own;
  const words = norm(q).split(' ');
  const said = (d.alternate_names ?? []).map(saidOf).filter((n) => latin.test(n) && !/\d/.test(n) && !/\p{Lu}{3}/u.test(n));
  return said.find((n) => words.every((w) => norm(n).includes(w)) && n.includes(' ')) ?? said[0] ?? own;
}

const answers = new Map<string, Promise<FoundAuthor[]>>();

/** How well known: what readers have rated counts for more than what was printed, so of two Robert Greenes the one who
 * wrote The 48 Laws of Power comes before the playwright of 1590, whose every old edition is listed. */
const fameOf = (d: Doc) => (d.work_count ?? 0) + 3 * (d.ratings_count ?? 0);

/** Authors by name, the best known first among those that match, one of each name. An answer is kept while the app is open. */
export function findAuthors(q: string): Promise<FoundAuthor[]> {
  const k = norm(q);
  const had = answers.get(k);
  if (had) return had;
  const now = askAuthors(q);
  if (answers.size > 60) answers.clear();
  answers.set(k, now);
  now.catch(() => answers.delete(k));
  return now;
}

async function askAuthors(q: string): Promise<FoundAuthor[]> {
  const res = await fetchIn(`https://openlibrary.org/search/authors.json?q=${encodeURIComponent(q.trim())}&limit=20`, { headers: UA });
  if (!res.ok) throw new Error(`authors ${res.status}`);
  const docs = (((await res.json()) as { docs?: Doc[] }).docs ?? []).map((d) => (d.name ? { ...d, name: nameIn(d, q) } : d));
  const seen = new Set<string>();
  const found = docs
    .filter((d) => d.key && d.name && (d.work_count ?? 0) > 0)
    .sort((a, b) => fameOf(b) - fameOf(a))
    .filter((d) => !seen.has(norm(d.name!)) && !!seen.add(norm(d.name!)));
  // A well-known name brings many slips of it with a single book each: left out when there are enough others.
  const known = found.filter((d) => (d.work_count ?? 0) > 2);
  return (known.length >= 4 ? known : found).map((d) => ({ key: d.key!, name: d.name!, photo: photoOf(d.key!), known: d.top_work }));
}
