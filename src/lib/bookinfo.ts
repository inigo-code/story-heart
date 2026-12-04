import type { BookRef } from './diary';
import { fetchIn, UA } from './net';
import { storage } from './storage';

// A book's details for its page in the diary, as the reading apps show them (Goodreads, StoryGraph): what it is about,
// its subjects, who wrote it, and more books by them. From the same open sources search uses (Open Library, else Google
// Books), asked only when the page is opened, and kept on the phone for a month. Only the book's and author's ids are
// sent.

export type AuthorInfo = { name: string; bio?: string; years?: string; photo?: string };
export type BookInfo = { about?: string; subjects: string[]; publisher?: string; author?: AuthorInfo; more: BookRef[] };

const MONTH = 30 * 24 * 3600 * 1000;

/** Notes as plain text: no markup, no Markdown links or source lines, at most `max` characters, ended at a sentence. */
function plain(t: unknown, max = 1400): string | undefined {
  const raw = typeof t === 'string' ? t : t && typeof t === 'object' && 'value' in t ? String((t as { value: unknown }).value) : '';
  let s = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\(\[source\]\[\d+\]\)|\[\d+\]:.*$/gim, '')
    // Wikipedia's footnote marks ("lawyer,[1] leadership expert[2]").
    .replace(/\[\d+\]/g, '')
    .replace(/-{3,}[\s\S]*$/, '')
    .replace(/^\s*[*_~]{3,}\s*$/gm, '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!s) return undefined;
  if (s.length > max) {
    const cut = s.slice(0, max);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'));
    s = end > max / 2 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
  }
  return s;
}

async function get<T>(url: string): Promise<T> {
  const res = await fetchIn(url, { headers: UA });
  if (!res.ok) throw new Error(`info ${res.status}`);
  return (await res.json()) as T;
}

type OlWork = { description?: unknown; subjects?: string[]; authors?: { author?: { key?: string } }[] };
type OlAuthor = { name?: string; personal_name?: string; bio?: unknown; birth_date?: string; death_date?: string; photos?: number[] };
type OlDoc = { key?: string; title?: string; author_name?: string[]; first_publish_year?: number; cover_i?: number; number_of_pages_median?: number };

const yearOf = (d?: string) => d?.match(/\d{3,4}/)?.[0];

async function fromOpenLibrary(b: BookRef): Promise<BookInfo> {
  const work = b.key.slice(3);
  const w = await get<OlWork>(`https://openlibrary.org${work}.json`);
  const authorKey = w.authors?.[0]?.author?.key;
  const [a, more] = await Promise.all([
    authorKey ? get<OlAuthor>(`https://openlibrary.org${authorKey}.json`).catch(() => null) : Promise.resolve(null),
    authorKey
      ? get<{ docs?: OlDoc[] }>(`https://openlibrary.org/search.json?author=${encodeURIComponent(authorKey.split('/').pop()!)}&fields=key,title,author_name,first_publish_year,cover_i,number_of_pages_median&sort=editions&limit=16`).catch(() => null)
      : Promise.resolve(null),
  ]);
  const born = yearOf(a?.birth_date);
  const died = yearOf(a?.death_date);
  return {
    about: plain(w.description),
    subjects: tidySubjects(w.subjects ?? []),
    author: a
      ? {
          name: a.name ?? a.personal_name ?? b.authors,
          bio: plain(a.bio, 900),
          years: born ? `${born}–${died ?? ''}` : undefined,
          photo: a.photos?.find((p) => p > 0) ? `https://covers.openlibrary.org/a/id/${a.photos.find((p) => p > 0)}-M.jpg` : undefined,
        }
      : undefined,
    more: (more?.docs ?? [])
      .filter((d) => d.key && d.title && `ol:${d.key}` !== b.key)
      .map((d) => ({
        key: `ol:${d.key}`,
        title: d.title!,
        authors: (d.author_name ?? []).slice(0, 3).join(', '),
        cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : undefined,
        year: d.first_publish_year ? String(d.first_publish_year) : undefined,
        pages: d.number_of_pages_median || undefined,
        source: 'openlibrary' as const,
      })),
  };
}

/** Open Library's subjects are many and mixed ("Fiction, general", "nyt:...", place names); a few plain ones. */
function tidySubjects(all: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of all) {
    if (/[:=]|\d{4}|accessible|protected|lending|in library|open_syllabus/i.test(raw)) continue;
    const s = raw.replace(/\s*\(.*?\)\s*/g, '').replace(/,.*$/, '').trim();
    const k = s.toLowerCase();
    if (!s || s.length > 28 || seen.has(k)) continue;
    seen.add(k);
    out.push(s[0]!.toUpperCase() + s.slice(1));
    if (out.length === 6) break;
  }
  return out;
}

type GbVolume = { volumeInfo?: { title?: string; subtitle?: string; authors?: string[]; description?: string; categories?: string[]; publisher?: string; publishedDate?: string; pageCount?: number; imageLinks?: { thumbnail?: string; smallThumbnail?: string } } };

const gbRef = (id: string, v: NonNullable<GbVolume['volumeInfo']>): BookRef => {
  const img = v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail;
  return {
    key: `gb:${id}`,
    title: v.subtitle ? `${v.title}: ${v.subtitle}` : v.title!,
    authors: (v.authors ?? []).slice(0, 3).join(', '),
    cover: img?.replace(/^http:/, 'https:'),
    year: v.publishedDate?.slice(0, 4),
    pages: v.pageCount || undefined,
    source: 'googlebooks',
  };
};

async function fromGoogle(b: BookRef): Promise<BookInfo> {
  const v = (await get<GbVolume>(`https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(b.key.slice(3))}`)).volumeInfo ?? {};
  const name = v.authors?.[0];
  const more = name ? await get<{ items?: ({ id: string } & GbVolume)[] }>(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(`inauthor:"${name}"`)}&maxResults=16&printType=books`).catch(() => null) : null;
  const seen = new Set([b.title.toLowerCase()]);
  return {
    about: plain(v.description),
    subjects: tidySubjects((v.categories ?? []).flatMap((c) => c.split('/').map((x) => x.trim()))),
    publisher: v.publisher,
    author: name ? { name } : undefined,
    more: (more?.items ?? [])
      .filter((i) => i.volumeInfo?.title && i.id !== b.key.slice(3))
      .map((i) => gbRef(i.id, i.volumeInfo!))
      .filter((r) => !seen.has(r.title.toLowerCase()) && (seen.add(r.title.toLowerCase()), true)),
  };
}

/** What a book is about from the other source, found by its title and author, when the first has nothing to say (Open
 * Library often has no description for a new book; Google Books, none for some old ones). */
async function aboutElsewhere(b: BookRef): Promise<string | undefined> {
  const title = b.title.split(':')[0]!.trim();
  const author = b.authors.split(',')[0]!.trim();
  const same = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (b.source === 'openlibrary') {
    const q = `intitle:"${title}"${author ? ` inauthor:"${author}"` : ''}`;
    const r = await get<{ items?: GbVolume[] }>(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5&printType=books`).catch(() => null);
    const v = r?.items?.map((i) => i.volumeInfo).find((x) => x?.description && x.title && same(x.title) === same(title));
    return plain(v?.description);
  }
  const r = await get<{ docs?: { key?: string; title?: string }[] }>(
    `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}${author ? `&author=${encodeURIComponent(author)}` : ''}&fields=key,title&limit=3`,
  ).catch(() => null);
  const d = r?.docs?.find((x) => x.key && x.title && same(x.title) === same(title));
  if (!d) return undefined;
  const w = await get<OlWork>(`https://openlibrary.org${d.key}.json`).catch(() => null);
  return plain(w?.description);
}

/** The details of a book found in search, or null for one with no source to ask (added by hand, or a free one, whose
 * own page has them). Rejects with no connection and nothing kept. */
export async function bookInfo(b: BookRef): Promise<BookInfo | null> {
  if (b.source !== 'openlibrary' && b.source !== 'googlebooks') return null;
  const k = `info:${b.key}`;
  let old: { at: number; data: BookInfo } | null = null;
  try {
    const raw = storage.getItemSync(k);
    old = raw ? (JSON.parse(raw) as { at: number; data: BookInfo }) : null;
  } catch {
    old = null;
  }
  // Details with nothing about the book are asked again after a week.
  if (old && Date.now() - old.at < (old.data.about ? MONTH : MONTH / 4)) return old.data;
  try {
    const data = b.source === 'openlibrary' ? await fromOpenLibrary(b) : await fromGoogle(b);
    if (!data.about) data.about = await aboutElsewhere(b).catch(() => undefined);
    try {
      storage.setItemSync(k, JSON.stringify({ at: Date.now(), data }));
    } catch {
      // Asked again next time.
    }
    return data;
  } catch (e) {
    if (old) return old.data;
    throw e;
  }
}

/** What the phone holds for a book's details, to draw them at once. */
export function keptInfo(b: BookRef): BookInfo | undefined {
  try {
    const raw = storage.getItemSync(`info:${b.key}`);
    return raw ? (JSON.parse(raw) as { data: BookInfo }).data : undefined;
  } catch {
    return undefined;
  }
}
