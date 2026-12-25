import { Directory, File, FileMode, Paths } from 'expo-file-system';

import { UA } from './net';

// Downloaded books on the phone: one file each in the app's own storage (no storage permission), books/<id>.epub.
// The web preview keeps them in the browser's cache instead (bookFiles.web.ts).

function folder() {
  const d = new Directory(Paths.document, 'books');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

const fileOf = (id: string) => new File(folder(), `${id}.epub`);

/** Download a book to the phone. Resolves to its size in bytes; rejects when it can't (the caller says so plainly).
 * `anyFormat`: a book from the reader's own server may be MOBI or FB2, not only an EPUB (a ZIP). */
export async function fetchBook(id: string, url: string, onProgress?: (part: number) => void, opts?: { headers?: Record<string, string>; anyFormat?: boolean; signal?: AbortSignal; watch?: (f: File, have: number) => void }): Promise<number> {
  const part = new File(folder(), `${id}.part`);
  if (part.exists) part.delete();
  const got = await File.downloadFileAsync(url, part, {
    headers: { ...UA, ...opts?.headers },
    idempotent: true,
    signal: opts?.signal,
    onProgress: ({ bytesWritten, totalBytes }) => {
      if (totalBytes > 0) onProgress?.(bytesWritten / totalBytes);
      opts?.watch?.(new File(folder(), `${id}.part`), bytesWritten);
    },
  });
  // An EPUB is a ZIP: anything else (a busy page, a sign-in wall) is not a book.
  const h = got.open();
  const head = h.readBytesSync(Math.min(got.size ?? 0, 256));
  h.close();
  // A web page in a book's place (a sign-in, a "checking your browser"), from a server that says nothing is wrong.
  const page = /^[^<]{0,8}<(!doctype html|html|head)/i.test(String.fromCharCode(...head).replace(/\s+/g, ' '));
  if (opts?.anyFormat ? page || (got.size ?? 0) < 512 : head[0] !== 0x50 || head[1] !== 0x4b) {
    got.delete();
    throw new Error('not a book');
  }
  // The last pages, which may have landed since it last said how far it was.
  opts?.watch?.(new File(folder(), `${id}.part`), got.size ?? 0);
  const f = fileOf(id);
  if (f.exists) f.delete();
  got.moveSync(f);
  if (coming.has(id)) landed(id).won = 'file';
  return f.size ?? 0;
}

// A comic read while it comes: where each page that has landed is, in the file still being written. A comic has two homes
// (`fetchComic`), so each keeps its own list, and the one that wins has the whole book.

type Home = 'file' | 'pages';
type Piece = { at: number; size: number };
type Coming = { home: Record<Home, Map<number | 'panels', Piece>>; won: Home | null; ears: Set<(page: number | 'panels') => void> };
const coming = new Map<string, Coming>();

function landed(id: string): Coming {
  let c = coming.get(id);
  if (!c) coming.set(id, (c = { home: { file: new Map(), pages: new Map() }, won: null, ears: new Set() }));
  return c;
}
function land(id: string, home: Home, page: number | 'panels', piece: Piece) {
  const c = landed(id);
  c.home[home].set(page, piece);
  c.ears.forEach((l) => l(page));
}
/** A download begun afresh writes its file from the start: what the last one left is no guide to it. */
function beginAgain(id: string) {
  const c = landed(id);
  c.home = { file: new Map(), pages: new Map() };
  c.won = null;
}

const partOf = (id: string, home: Home) => new File(folder(), home === 'file' ? `${id}.part` : `${id}.pages.part`);

/** Hear of a comic's pages as they land, those already here first. Returns how to stop. */
export function onComicPage(id: string, hear: (page: number | 'panels') => void): () => void {
  const c = landed(id);
  for (const k of new Set([...c.home.file.keys(), ...c.home.pages.keys()])) hear(k);
  c.ears.add(hear);
  return () => void c.ears.delete(hear);
}

/**
 * Finds the pages of a comic that is all here, so it opens at the reader's page at once instead of being handed over whole
 * (a big issue took eight seconds). False for a file whose pages can't be lifted out as they stand, or aren't `count`.
 */
export function findComicPages(id: string, count: number): boolean {
  const f = fileOf(id);
  if (!f.exists) return false;
  const c = landed(id);
  if (!c.won) beginAgain(id);
  // Its own download left them known.
  const known = () => [...c.home[c.won ?? 'file'].keys()].filter((k) => k !== 'panels').length === count;
  if (!c.won || !known()) {
    c.home = { file: new Map(), pages: new Map() };
    c.won = 'file';
    if (isZipBook(id)) zipWatcher(id)(f, f.size ?? 0);
    else tarPages(id, f);
  }
  if (known()) return true;
  c.won = null;
  return false;
}

/** A page that has landed, as base64; null when it can't be read (its download was given up for the other). */
export function comicPageData(id: string, page: number | 'panels'): string | null {
  const c = landed(id);
  for (const home of c.won ? [c.won] : (['file', 'pages'] as const)) {
    const piece = c.home[home].get(page);
    const f = c.won ? fileOf(id) : partOf(id, home);
    if (!piece || !f.exists) continue;
    try {
      const h = f.open(FileMode.ReadOnly);
      try {
        h.offset = piece.at;
        const bytes = h.readBytesSync(piece.size);
        if (bytes.length === piece.size) return toBase64(bytes);
      } finally {
        h.close();
      }
    } catch {
      // The other home may have it.
    }
  }
  return null;
}

/** Follows a comic's ZIP as it's written: its pages stand in it one after another, uncompressed (comics-work/pack.py), each
 * after its own small header, so each can be found as soon as its last byte is down. */
function zipWatcher(id: string) {
  let at = 0;
  let need = 30;
  let page = 0;
  return (f: File, have: number) => {
    if (have < need) return;
    try {
      const h = f.open(FileMode.ReadOnly);
      try {
        for (;;) {
          need = at + 30;
          if (have < need) return;
          h.offset = at;
          const b = h.readBytesSync(30);
          const n = (i: number, len: number) => Array.from({ length: len }, (_, k) => b[i + k]! * 256 ** k).reduce((x, y) => x + y, 0);
          // Past the last page comes the list of them all; a page that is squeezed, or whose size comes after it, isn't ours.
          if (n(0, 4) !== 0x04034b50 || n(6, 2) & 8 || n(8, 2) !== 0) return void (need = Infinity);
          const size = n(18, 4);
          const start = at + 30 + n(26, 2) + n(28, 2);
          need = start + size;
          if (have < need) return;
          const name = String.fromCharCode(...h.readBytesSync(n(26, 2)));
          if (/\.(webp|jpe?g|png)$/i.test(name)) land(id, 'file', page++, { at: start, size });
          else if (name === 'panels.json') land(id, 'file', 'panels', { at: start, size });
          at = need;
        }
      } finally {
        h.close();
      }
    } catch {
      // Not there to look at just now; looked at again as more comes.
    }
  };
}

/** Finds the pages of a finished comic that came page by page (`fetchPages`): a TAR, each page after its own header. */
function tarPages(id: string, f: File) {
  try {
    const h = f.open(FileMode.ReadOnly);
    try {
      const all = f.size ?? 0;
      for (let at = 0, page = 0; at + 512 <= all; page++) {
        h.offset = at;
        const b = h.readBytesSync(512);
        const size = parseInt(String.fromCharCode(...b.slice(124, 135)), 8);
        // The empty blocks at the end, or no comic of ours.
        if (!b[0] || !(size > 0) || at + 512 + size > all) return;
        land(id, 'file', page, { at: at + 512, size });
        at += 512 + Math.ceil(size / 512) * 512;
      }
    } finally {
      h.close();
    }
  } catch {
    // Opened whole instead.
  }
}

/** A TAR header for one file (ustar, as the reader's comic opener reads it). */
function tarHeader(name: string, size: number): Uint8Array {
  const h = new Uint8Array(512);
  const put = (s: string, at: number) => {
    for (let i = 0; i < s.length; i++) h[at + i] = s.charCodeAt(i);
  };
  put(name, 0);
  put('0000644\0', 100);
  put('0000000\0', 108);
  put('0000000\0', 116);
  put(`${size.toString(8).padStart(11, '0')}\0`, 124);
  put(`${Math.floor(Date.now() / 1000).toString(8).padStart(11, '0')}\0`, 136);
  put('        ', 148);
  h[156] = 48;
  put('ustar\0' + '00', 257);
  let sum = 0;
  for (const x of h) sum += x;
  put(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
  return h;
}

/** How many of a comic's pages come at once: the Internet Archive takes two seconds to answer for each. */
const PAGES_AT_ONCE = 4;

/**
 * Download a comic's pages, a few at a time and written in order, into one comic file (a TAR of the images, which the reader opens as a
 * CBT). Resolves to its size in bytes; rejects when a page can't come or isn't a picture.
 */
async function fetchPages(id: string, urls: string[], onProgress?: (part: number) => void, signal?: AbortSignal): Promise<number> {
  const tmp = new Directory(folder(), `${id}.pages`);
  if (tmp.exists) tmp.delete();
  tmp.create({ intermediates: true, idempotent: true });
  const part = new File(folder(), `${id}.pages.part`);
  if (part.exists) part.delete();
  part.create();
  const out = part.open();
  let at = 0;
  const ask = async (i: number) => {
    const ext = /\.(png|webp|gif)($|\?)/i.exec(urls[i]!)?.[1]?.toLowerCase() ?? 'jpg';
    const page = new File(tmp, `p${String(i + 1).padStart(3, '0')}.${ext}`);
    // A busy source drops one now and then: asked for again once before the comic is given up.
    const get = () => File.downloadFileAsync(urls[i]!, page, { headers: UA, idempotent: true, signal });
    return get().catch((e) => {
      if (signal?.aborted) throw e;
      return get();
    });
  };
  const coming: Promise<File>[] = [];
  const more = () => {
    const p = ask(coming.length);
    // Waited for below, in order; one that fails before its turn mustn't count as unheard.
    p.catch(() => {});
    coming.push(p);
  };
  try {
    for (let i = 0; i < urls.length; i++) {
      while (coming.length < Math.min(urls.length, i + PAGES_AT_ONCE)) more();
      const got = await coming[i]!;
      if (signal?.aborted) throw new Error('stopped');
      const size = got.size ?? 0;
      const h = got.open();
      const data = h.readBytesSync(size);
      h.close();
      got.delete();
      // A picture starts JPEG's FF D8, PNG's 89 50, WebP's RI(FF) or GIF's GI(F) (a few of Pepper&Carrot's pages move): anything
      // else (a busy page) is not a comic.
      const starts = (a: number, b: number) => data[0] === a && data[1] === b;
      if (size < 512 || !(starts(0xff, 0xd8) || starts(0x89, 0x50) || starts(0x52, 0x49) || starts(0x47, 0x49))) throw new Error('not a book');
      out.writeBytesSync(tarHeader(got.name, size));
      out.writeBytesSync(data);
      if (size % 512) out.writeBytesSync(new Uint8Array(512 - (size % 512)));
      land(id, 'pages', i, { at: at + 512, size });
      at += 512 + Math.ceil(size / 512) * 512;
      onProgress?.((i + 1) / urls.length);
    }
    out.writeBytesSync(new Uint8Array(1024));
    out.close();
  } catch (e) {
    out.close();
    if (part.exists) part.delete();
    throw e;
  } finally {
    // Those still coming after a failure land first, or they'd be written into a folder that has gone.
    await Promise.allSettled(coming);
    if (tmp.exists) tmp.delete();
  }
  const f = fileOf(id);
  if (f.exists) f.delete();
  part.moveSync(f);
  landed(id).won = 'pages';
  return f.size ?? 0;
}

/** A comic kept as one file is given this long to get going, and then this long between one page and the next, before its other home is
 * asked too; then the one behind by this much is stopped. */
const SLOW = 6000;
const STALL = 10000;
const LEAD = 0.15;

/**
 * Download a comic kept in two places: as one file (`url`, quick on a good day and a crawl on a bad one), and page by page where it
 * came from (`urls`). The one file is asked first, and stays alone while its pages keep coming: on a slow connection two at once would
 * only halve each other. When it crawls the pages are asked as well, and the two race. Resolves to its size in bytes; rejects when
 * neither can come. One with no file of its own (`url` null) comes page by page.
 */
export async function fetchComic(id: string, url: string | null, urls: string[], onProgress?: (part: number) => void): Promise<number> {
  beginAgain(id);
  if (!url) return fetchPages(id, urls, onProgress);
  const at = { file: 0, pages: 0 };
  const stop = { file: new AbortController(), pages: new AbortController() };
  const said = (who: 'file' | 'pages') => (p: number) => {
    at[who] = p;
    onProgress?.(Math.max(at.file, at.pages));
  };
  const askFile = (signal?: AbortSignal) => {
    landed(id).home.file.clear();
    return fetchBook(id, url, said('file'), { signal, watch: zipWatcher(id) });
  };
  const askPages = (signal?: AbortSignal) => {
    landed(id).home.pages.clear();
    return fetchPages(id, urls, said('pages'), signal);
  };

  // Some have the one home only.
  if (!urls.length) return askFile();
  const file = askFile(stop.file.signal);
  const fileEnd = file.catch(() => null);
  for (let seen = 0, wait = SLOW; ; wait = STALL) {
    let slow: ReturnType<typeof setTimeout> | undefined;
    const early = await Promise.race([fileEnd, new Promise<'slow'>((r) => (slow = setTimeout(() => r('slow'), wait)))]);
    clearTimeout(slow);
    if (typeof early === 'number') return early;
    if (early === null) return askPages();
    const here = landed(id).home.file.size;
    // On its way, and soon here.
    if (at.file >= 0.25) return file.catch(() => askPages());
    if (here <= seen) break;
    seen = here;
  }

  const pages = askPages(stop.pages.signal);
  const pagesEnd = pages.catch(() => null);
  const watch = setInterval(() => {
    if (stop.file.signal.aborted || stop.pages.signal.aborted) return;
    if (at.pages - at.file > LEAD) stop.file.abort();
    else if (at.file - at.pages > LEAD) stop.pages.abort();
  }, 1000);
  try {
    const won = (p: Promise<number | null>) => new Promise<number>((r) => void p.then((size) => size !== null && r(size)));
    const first = await Promise.race([won(fileEnd), won(pagesEnd), Promise.all([fileEnd, pagesEnd]).then(() => null)]);
    if (first !== null) return first;
    // The one ahead failed after the other had been stopped: that one gets its chance after all.
    if (stop.pages.signal.aborted) return await askPages();
    if (stop.file.signal.aborted) return await askFile();
    throw new Error('neither came');
  } finally {
    clearInterval(watch);
    stop.file.abort();
    stop.pages.abort();
  }
}

export const hasBook = (id: string) => fileOf(id).exists;

/** Whether a book's file is an EPUB (a ZIP) rather than a page of HTML (a Tamil Wikisource book put together on the
 * phone, wikisource.ts): books kept under the same name either way, so the reader is told which by its first bytes. */
export function isZipBook(id: string): boolean {
  const f = fileOf(id);
  if (!f.exists) return true;
  const h = f.open();
  try {
    const b = h.readBytesSync(2);
    return b[0] === 0x50 && b[1] === 0x4b;
  } finally {
    h.close();
  }
}

/** The book's file on the phone, for a native viewer (PDFs). */
export const bookUri = (id: string) => fileOf(id).uri;

/** Keep a copy of one of the reader's own files (picked, or from a folder) as a book. Resolves to its size. */
export async function keepBook(id: string, source: File): Promise<number> {
  const f = fileOf(id);
  if (f.exists) f.delete();
  await source.copy(f);
  return f.size ?? 0;
}

/** Room left on the phone, in bytes (null when it can't say). */
export function freeSpace(): number | null {
  try {
    const n = Paths.availableDiskSpace;
    return n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function dropBook(id: string) {
  const f = fileOf(id);
  if (f.exists) f.delete();
}

const CHUNK = 3 * 256 * 1024; // a multiple of 3, so the base64 parts join into one
const NATIVE_MAX = 12 * 1024 * 1024;
const PART = 4 * 256 * 1024; // a multiple of 4: base64 cut there joins up again

function toBase64(bytes: Uint8Array) {
  // The engine's own, where it has one, is many times faster.
  const own = (bytes as { toBase64?: () => string }).toBase64;
  if (own) return own.call(bytes);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
  return btoa(s);
}

/** The book's bytes as base64, a part at a time, so a large book never sits in memory twice. */
export async function readBookParts(id: string, each: (base64: string) => void) {
  const f = fileOf(id);
  // Most books: the phone encodes the whole file natively (many times faster than encoding it here), then it goes over
  // in parts. Only a very large file (a long comic) is read a part at a time, so it never sits in memory twice.
  if ((f.size ?? Infinity) <= NATIVE_MAX) {
    const all = await f.base64();
    for (let i = 0; i < all.length; i += PART) each(all.slice(i, i + PART));
    return;
  }
  const h = f.open();
  try {
    for (;;) {
      const bytes = await h.readBytes(CHUNK);
      if (!bytes.length) break;
      each(toBase64(bytes));
    }
  } finally {
    h.close();
  }
}

/** Only the web preview reads a book whole. */
export async function readBookBytes(_id: string): Promise<ArrayBuffer | null> {
  return null;
}

/** Keep a text (a saved article's page) as a book's file. Resolves to its size in bytes. */
export function keepText(id: string, text: string): number {
  const f = fileOf(id);
  if (f.exists) f.delete();
  f.create();
  f.write(text);
  // A fresh handle: the one written through still holds the size it had when made.
  return fileOf(id).size || text.length;
}
