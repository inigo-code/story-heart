// The web preview keeps downloaded books in the browser's cache (Cache Storage), keyed by the book's id.

const CACHE = 'story-heart-books';
const keyOf = (id: string) => `/books/${encodeURIComponent(id)}.epub`;

export async function fetchBook(id: string, url: string, onProgress?: (part: number) => void, opts?: { headers?: Record<string, string>; anyFormat?: boolean }): Promise<number> {
  const res = await fetch(url, { headers: opts?.headers });
  if (!res.ok) throw new Error('not found');
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body?.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      if (total) onProgress?.(got / total);
    }
  }
  const blob = new Blob(chunks as BlobPart[], { type: 'application/epub+zip' });
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (opts?.anyFormat ? blob.size < 512 : head[0] !== 0x50 || head[1] !== 0x4b) throw new Error('not a book');
  const cache = await caches.open(CACHE);
  await cache.put(keyOf(id), new Response(blob));
  return blob.size;
}

/** The web preview can't build a comic from another site's pages (they don't allow it): it says the source failed. */
export async function fetchPages(_id: string, _urls: string[], _onProgress?: (part: number) => void): Promise<number> {
  throw new Error('not a book');
}

/** A comic kept in two places comes from the first here (the pages' home doesn't allow another site to ask). */
export const fetchComic = (id: string, url: string, _urls: string[], onProgress?: (part: number) => void) => fetchBook(id, url, onProgress);

/** The preview reads a comic once it's whole. */
export const onComicPage = (_id: string, _hear: (page: number | 'panels') => void) => () => {};
export const findComicPages = (_id: string, _count: number) => false;
export const comicPageData = (_id: string, _page: number | 'panels'): string | null => null;

/** The cache can't be asked synchronously; the downloads list is trusted, and a missing book reads as null. */
export const hasBook = (_id: string) => true;

/** On the web the reader looks at the book's bytes instead (read/[id].tsx). */
export const isZipBook = (_id: string) => true;

/** The preview doesn't take the reader's own files. */
export async function keepBook(_id: string, _source: unknown): Promise<number> {
  throw new Error('not on the web');
}

/** The browser doesn't say how much room is left without asking; the preview shows nothing. */
export const freeSpace = (): number | null => null;

export function dropBook(id: string) {
  caches.open(CACHE).then((c) => c.delete(keyOf(id))).catch(() => {});
}

export async function readBookParts(_id: string, _each: (base64: string) => void) {}

export async function readBookBytes(id: string): Promise<ArrayBuffer | null> {
  const res = await (await caches.open(CACHE)).match(keyOf(id));
  return res ? res.arrayBuffer() : null;
}

/** The preview keeps a saved article's page in the cache like a book. */
export function keepText(id: string, text: string): number {
  const blob = new Blob([text], { type: 'text/html' });
  caches.open(CACHE).then((c) => c.put(keyOf(id), new Response(blob))).catch(() => {});
  return blob.size;
}
