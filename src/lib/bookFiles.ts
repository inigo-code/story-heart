import { Directory, File, Paths } from 'expo-file-system';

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
export async function fetchBook(id: string, url: string, onProgress?: (part: number) => void, opts?: { headers?: Record<string, string>; anyFormat?: boolean; signal?: AbortSignal }): Promise<number> {
  const part = new File(folder(), `${id}.part`);
  if (part.exists) part.delete();
  const got = await File.downloadFileAsync(url, part, {
    headers: { ...UA, ...opts?.headers },
    idempotent: true,
    signal: opts?.signal,
    onProgress: ({ bytesWritten, totalBytes }) => totalBytes > 0 && onProgress?.(bytesWritten / totalBytes),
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
  const f = fileOf(id);
  if (f.exists) f.delete();
  got.moveSync(f);
  return f.size ?? 0;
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
export async function fetchPages(id: string, urls: string[], onProgress?: (part: number) => void, signal?: AbortSignal): Promise<number> {
  const tmp = new Directory(folder(), `${id}.pages`);
  if (tmp.exists) tmp.delete();
  tmp.create({ intermediates: true, idempotent: true });
  const part = new File(folder(), `${id}.pages.part`);
  if (part.exists) part.delete();
  part.create();
  const out = part.open();
  const ask = async (i: number) => {
    const ext = /\.png($|\?)/i.test(urls[i]!) ? 'png' : /\.webp($|\?)/i.test(urls[i]!) ? 'webp' : 'jpg';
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
      // A picture starts JPEG's FF D8, PNG's 89 50 or WebP's RIFF: anything else (a busy page) is not a comic.
      if (size < 512 || !((data[0] === 0xff && data[1] === 0xd8) || (data[0] === 0x89 && data[1] === 0x50) || (data[0] === 0x52 && data[1] === 0x49))) throw new Error('not a book');
      out.writeBytesSync(tarHeader(got.name, size));
      out.writeBytesSync(data);
      if (size % 512) out.writeBytesSync(new Uint8Array(512 - (size % 512)));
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
  return f.size ?? 0;
}

/** A comic kept as one file is given this long to get going before its other home is asked too; then the one behind by this much is stopped. */
const SLOW = 6000;
const LEAD = 0.15;

/**
 * Download a comic kept in two places: as one file (`url`, quick on a good day and a crawl on a bad one), and page by page where it
 * came from (`urls`). The one file is asked first; when it crawls the pages are asked as well, and the two race. Resolves to its size
 * in bytes; rejects when neither can come.
 */
export async function fetchComic(id: string, url: string, urls: string[], onProgress?: (part: number) => void): Promise<number> {
  const at = { file: 0, pages: 0 };
  const stop = { file: new AbortController(), pages: new AbortController() };
  const said = (who: 'file' | 'pages') => (p: number) => {
    at[who] = p;
    onProgress?.(Math.max(at.file, at.pages));
  };
  const askFile = (signal?: AbortSignal) => fetchBook(id, url, said('file'), { signal });
  const askPages = (signal?: AbortSignal) => fetchPages(id, urls, said('pages'), signal);

  const file = askFile(stop.file.signal);
  const fileEnd = file.catch(() => null);
  let slow: ReturnType<typeof setTimeout> | undefined;
  const early = await Promise.race([fileEnd, new Promise<'slow'>((r) => (slow = setTimeout(() => r('slow'), SLOW)))]);
  clearTimeout(slow);
  if (typeof early === 'number') return early;
  if (early === null) return askPages();
  // On its way, and soon here.
  if (at.file >= 0.25) return file.catch(() => askPages());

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
