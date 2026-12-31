import type { BookRef } from './diary';
import { fetchIn, UA } from './net';

// Finding any book for the diary: Open Library first (open data, no key), then Google Books (no key, its free daily
// quota) for Indian and Tamil titles or when Open Library finds little. Only the words searched are sent. An ISBN
// (10 or 13 digits) is looked up as one.

const isbnOf = (q: string) => {
  const d = q.replace(/[^0-9Xx]/g, '');
  return d.length === 10 || d.length === 13 ? d : null;
};

/** How many of the words typed a title has. */
const says = (title: string, q: string) => {
  const has = new Set(norm(title).split(' '));
  return new Set(norm(q).split(' ').filter((w) => has.has(w))).size;
};

type OlDoc = { key?: string; title?: string; author_name?: string[]; first_publish_year?: number; cover_i?: number; number_of_pages_median?: number; language?: string[]; editions?: { docs?: { title?: string; cover_i?: number; language?: string[] }[] } };

async function openLibrary(q: string): Promise<BookRef[]> {
  const isbn = isbnOf(q);
  const query = isbn ? `isbn=${isbn}` : `q=${encodeURIComponent(q)}`;
  const res = await fetchIn(`https://openlibrary.org/search.json?${query}&fields=key,title,author_name,first_publish_year,cover_i,number_of_pages_median,language,editions,editions.title,editions.cover_i,editions.language&limit=20`, { headers: UA });
  if (!res.ok) throw new Error(`openlibrary ${res.status}`);
  const data = (await res.json()) as { docs?: OlDoc[] };
  return (data.docs ?? [])
    .filter((d) => d.key && d.title)
    .map((d) => {
      // An ISBN is one edition: the book in the reader's hand, with its own title (a translation's) and cover.
      // Words name a book as the reader knows it: Open Library calls a translated one by its first title (O Alquimista for
      // The Alchemist), and sends the edition that matches. That one's title is used when it says more of what was typed.
      const found = d.editions?.docs?.[0];
      if (!isbn && found?.title) {
        const title = found.title.split(' / ').sort((a, b) => says(b, q) - says(a, q))[0]!.trim();
        return says(title, q) > says(d.title!, q) ? { ...d, title, cover_i: found.cover_i ?? d.cover_i, language: found.language ?? d.language } : d;
      }
      const own = isbn ? found : undefined;
      return own ? { ...d, title: own.title || d.title, cover_i: own.cover_i ?? d.cover_i, language: own.language ?? d.language } : d;
    })
    .map((d) => ({
      key: `ol:${d.key}`,
      title: d.title!,
      authors: (d.author_name ?? []).slice(0, 3).join(', '),
      cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : undefined,
      year: d.first_publish_year ? String(d.first_publish_year) : undefined,
      pages: d.number_of_pages_median || undefined,
      lang: d.language?.[0],
      source: 'openlibrary' as const,
    }));
}

type GbItem = { id: string; volumeInfo?: { title?: string; subtitle?: string; authors?: string[]; publishedDate?: string; pageCount?: number; language?: string; imageLinks?: { thumbnail?: string; smallThumbnail?: string } } };

async function googleBooks(q: string): Promise<BookRef[]> {
  const isbn = isbnOf(q);
  const query = isbn ? `isbn:${isbn}` : encodeURIComponent(q);
  const res = await fetchIn(`https://www.googleapis.com/books/v1/volumes?q=${query}&maxResults=20&printType=books`);
  if (!res.ok) throw new Error(`googlebooks ${res.status}`);
  const data = (await res.json()) as { items?: GbItem[] };
  return (data.items ?? [])
    .filter((i) => i.volumeInfo?.title)
    .map((i) => {
      const v = i.volumeInfo!;
      const img = v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail;
      return {
        key: `gb:${i.id}`,
        title: v.subtitle ? `${v.title}: ${v.subtitle}` : v.title!,
        authors: (v.authors ?? []).slice(0, 3).join(', '),
        cover: img?.replace(/^http:/, 'https:'),
        year: v.publishedDate?.slice(0, 4),
        pages: v.pageCount || undefined,
        lang: v.language,
        source: 'googlebooks' as const,
      };
    });
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Books matching `q` from both sources, Open Library first, without repeats. Throws only if both fail. */
export function findBooks(q: string): Promise<BookRef[]> {
  const k = q.trim().toLowerCase();
  const had = answers.get(k);
  if (had) return had;
  const now = askBooks(q);
  if (answers.size > 60) answers.clear();
  answers.set(k, now);
  now.catch(() => answers.delete(k));
  return now;
}

/** The book with this ISBN (a scanned barcode's), or null when neither source has it. Google Books is asked only when
 * Open Library has nothing, or doesn't say who wrote it. Throws when neither could be reached. */
export async function findIsbn(isbn: string): Promise<BookRef | null> {
  let reached = false;
  let half: BookRef | null = null;
  for (const ask of [openLibrary, googleBooks]) {
    try {
      const books = await ask(isbn);
      reached = true;
      const whole = books.find((b) => b.authors && b.cover) ?? books.find((b) => b.authors);
      if (whole) return whole;
      half ??= books[0] ?? null;
    } catch {
      // The other may answer.
    }
  }
  if (!reached) throw new Error('no answer');
  return half;
}

/** Answers kept while the app is open: letters typed and taken back, or a search come back to, show at once. */
const answers = new Map<string, Promise<BookRef[]>>();

async function askBooks(q: string): Promise<BookRef[]> {
  const term = q.trim();
  if (!term) return [];
  const tamil = /[஀-௿]/.test(term);
  const [ol, gbNow] = await Promise.allSettled([openLibrary(term), tamil ? googleBooks(term) : Promise.resolve([] as BookRef[])]);
  let first = ol.status === 'fulfilled' ? ol.value : [];
  let second = gbNow.status === 'fulfilled' ? gbNow.value : [];
  if (!tamil && first.length < 5) {
    try {
      second = await googleBooks(term);
    } catch {
      // Open Library's answer stands alone.
    }
  }
  if (ol.status === 'rejected' && !second.length) {
    if (__DEV__) return demo(term);
    throw ol.reason;
  }
  if (tamil) [first, second] = [second, first];
  const seen = new Set<string>();
  return [...first, ...second].filter((b) => {
    const k = `${norm(b.title)}|${norm(b.authors.split(',')[0] ?? '')}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// For development and screenshots where the network is closed: a few public-domain books, found by any word.
const DEMO: Omit<BookRef, 'key' | 'source'>[] = [
  { title: 'Pride and Prejudice', authors: 'Jane Austen', year: '1813', pages: 432 },
  { title: 'Moby-Dick', authors: 'Herman Melville', year: '1851', pages: 635 },
  { title: 'Middlemarch', authors: 'George Eliot', year: '1871', pages: 880 },
  { title: 'The Count of Monte Cristo', authors: 'Alexandre Dumas', year: '1844', pages: 1276 },
  { title: 'Little Women', authors: 'Louisa May Alcott', year: '1868', pages: 449 },
  { title: 'Jane Eyre', authors: 'Charlotte Brontë', year: '1847', pages: 507 },
  { title: 'Great Expectations', authors: 'Charles Dickens', year: '1861', pages: 505 },
  { title: 'The Odyssey', authors: 'Homer', pages: 541 },
  { title: 'Meditations', authors: 'Marcus Aurelius', pages: 254 },
  { title: 'War and Peace', authors: 'Leo Tolstoy', year: '1869', pages: 1225 },
];

function demo(term: string): BookRef[] {
  const words = norm(term).split(' ');
  const hit = DEMO.filter((b) => words.some((w) => norm(`${b.title} ${b.authors}`).includes(w)));
  return (hit.length ? hit : DEMO).map((b) => ({ ...b, key: `ol:demo-${norm(b.title).replace(/ /g, '-')}`, source: 'openlibrary' as const }));
}
