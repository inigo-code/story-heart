import type { Entry } from './diary';
import type { FavAuthor } from './favs';
import { fetchIn, UA } from './net';

// Authors, for the reader's favourites: those of the books in the diary first, then any author from Open Library (open
// data, no key; only the name searched is sent), with a photo when it has one.

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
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

type Doc = { key?: string; name?: string; work_count?: number; top_work?: string };
export type FoundAuthor = FavAuthor & { known?: string };

const photoOf = (key: string) => `https://covers.openlibrary.org/a/olid/${key}-M.jpg?default=false`;

/** Authors by name, the most published first among those that match. */
export async function findAuthors(q: string): Promise<FoundAuthor[]> {
  const res = await fetchIn(`https://openlibrary.org/search/authors.json?q=${encodeURIComponent(q.trim())}&limit=20`, { headers: UA });
  if (!res.ok) throw new Error(`authors ${res.status}`);
  const docs = ((await res.json()) as { docs?: Doc[] }).docs ?? [];
  const seen = new Set<string>();
  return docs
    .filter((d) => d.key && d.name && (d.work_count ?? 0) > 0)
    .sort((a, b) => (b.work_count ?? 0) - (a.work_count ?? 0))
    .filter((d) => !seen.has(norm(d.name!)) && !!seen.add(norm(d.name!)))
    .map((d) => ({ key: d.key!, name: d.name!, photo: photoOf(d.key!), known: d.top_work }));
}

/** The photo of an author known by name, when Open Library has exactly that author with one; else nothing. */
export async function authorPhoto(name: string): Promise<string | undefined> {
  const hit = (await findAuthors(name)).find((a) => norm(a.name) === norm(name));
  if (!hit?.photo) return undefined;
  const res = await fetchIn(hit.photo, { headers: UA });
  return res.ok ? hit.photo : undefined;
}
