import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { UA } from './net';

// A cover for one of the reader's own books or audiobooks that came without one (a Word file, a book whose file has no
// cover, an audiobook's folder with no picture), found by its title and author on Open Library, else Google Books, the
// same open sources search uses. Asked only when the reader taps Find covers (nothing about their books leaves the
// phone otherwise), and only the title and author are sent. A cover is taken only when the book it belongs to has the
// same title (and, when one is known, the same author), so a wrong one isn't put on a book. Kept on the phone.

const same = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The title as a search would want it: no "(Word)", "[scan]", file endings or a part's number. */
const queryTitle = (t: string) =>
  t
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/\s*[([].*?[)\]]\s*/g, ' ')
    .replace(/[_]+/g, ' ')
    .trim();

/** Does a found book's title match the one asked about? With its author known, a subtitle on either side may follow;
 * without one, only the very title will do. */
function titleFits(found: string, asked: string, author: string) {
  const f = same(found);
  const a = same(asked);
  if (!a) return false;
  if (f === a) return true;
  return !!author.trim() && (f.startsWith(`${a} `) || (a.startsWith(`${f} `) && f.split(' ').length >= 2));
}

/** Does one of a found book's authors match (by their last name, as names are written many ways)? */
function authorFits(found: string[], asked: string) {
  if (!asked.trim()) return true;
  // "Jane Austen" and "Austen, Jane" alike.
  const last = (n: string) => (n.includes(',') ? same(n.split(',')[0]!) : (same(n).split(' ').pop() ?? ''));
  const want = new Set(asked.split(/;|&| and /).map(last).filter(Boolean));
  return found.some((n) => want.has(last(n)));
}

/** A request that gives up after eight seconds (a source that doesn't answer mustn't keep Finding… up). */
async function ask<K extends 'text' | 'bytes'>(url: string, as: K, headers?: Record<string, string>): Promise<{ ok: boolean; type: string; body: K extends 'text' ? string : ArrayBuffer }> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 8000);
  try {
    const res = await fetch(url, { headers: { ...UA, ...headers }, signal: stop.signal });
    // The body comes within the same eight seconds.
    const body = (as === 'text' ? await res.text() : await res.arrayBuffer()) as K extends 'text' ? string : ArrayBuffer;
    return { ok: res.ok, type: res.headers.get('content-type') ?? '', body };
  } finally {
    clearTimeout(t);
  }
}

async function json<T>(url: string): Promise<T | null> {
  try {
    const res = await ask(url, 'text');
    return res.ok ? (JSON.parse(res.body) as T) : null;
  } catch {
    return null;
  }
}

/** The address of a cover for a book with this title and author, or undefined when none fits. */
export async function lookCover(title: string, author: string): Promise<string | undefined> {
  const t = queryTitle(title);
  if (t.length < 2) return undefined;
  const ol = await json<{ docs?: { title?: string; author_name?: string[]; cover_i?: number }[] }>(
    `https://openlibrary.org/search.json?title=${encodeURIComponent(t)}${author.trim() ? `&author=${encodeURIComponent(author.trim())}` : ''}&fields=title,author_name,cover_i&limit=8`,
  );
  const hit = ol?.docs?.find((d) => d.cover_i && d.title && titleFits(d.title, t, author) && authorFits(d.author_name ?? [], author));
  if (hit) return `https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg?default=false`;
  const q = `intitle:"${t}"${author.trim() ? ` inauthor:"${author.trim()}"` : ''}`;
  const gb = await json<{ items?: { volumeInfo?: { title?: string; authors?: string[]; imageLinks?: { thumbnail?: string } } }[] }>(
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=8&printType=books`,
  );
  const v = gb?.items?.map((i) => i.volumeInfo).find((x) => x?.imageLinks?.thumbnail && x.title && titleFits(x.title, t, author) && authorFits(x.authors ?? [], author));
  return v?.imageLinks?.thumbnail?.replace(/^http:/, 'https:').replace(/&edge=curl/, '');
}

/** Keep a picture from an address as a book's cover file (with a sign-in, for a server's own covers). The web preview
 * keeps the address. */
export async function keepCover(key: string, url: string, headers?: Record<string, string>): Promise<string | undefined> {
  if (Platform.OS === 'web') return headers ? undefined : url;
  try {
    const res = await ask(url, 'bytes', headers);
    if (!res.ok || !/^image\//i.test(res.type)) return undefined;
    const bytes = new Uint8Array(res.body);
    // A placeholder (a pixel, or a blank) isn't a cover.
    if (bytes.length < 2000) return undefined;
    const d = new Directory(Paths.document, 'covers');
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
    const f = new File(d, `${key}.jpg`);
    if (f.exists) f.delete();
    f.create();
    f.write(bytes);
    // A new address each time, so a cover that changes isn't drawn from the picture cache.
    return `${f.uri}?v=${Date.now().toString(36)}`;
  } catch {
    return undefined;
  }
}
