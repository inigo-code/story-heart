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
export async function fetchBook(id: string, url: string, onProgress?: (part: number) => void, opts?: { headers?: Record<string, string>; anyFormat?: boolean }): Promise<number> {
  const part = new File(folder(), `${id}.part`);
  if (part.exists) part.delete();
  const got = await File.downloadFileAsync(url, part, {
    headers: { ...UA, ...opts?.headers },
    idempotent: true,
    onProgress: ({ bytesWritten, totalBytes }) => totalBytes > 0 && onProgress?.(bytesWritten / totalBytes),
  });
  // An EPUB is a ZIP: anything else (a busy page, a sign-in wall) is not a book.
  const h = got.open();
  const head = h.readBytesSync(2);
  h.close();
  if (opts?.anyFormat ? (got.size ?? 0) < 512 : head[0] !== 0x50 || head[1] !== 0x4b) {
    got.delete();
    throw new Error('not a book');
  }
  const f = fileOf(id);
  if (f.exists) f.delete();
  got.moveSync(f);
  return f.size ?? 0;
}

export const hasBook = (id: string) => fileOf(id).exists;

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

function toBase64(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
  return btoa(s);
}

/** The book's bytes as base64, a part at a time, so a large book never sits in memory twice. */
export async function readBookParts(id: string, each: (base64: string) => void) {
  const h = fileOf(id).open();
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
