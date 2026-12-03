import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

import { artFor } from '@/ui/cover';

import { dropBook, fetchBook, keepBook } from './bookFiles';
import type { Book } from './catalog';
import { renameBook } from './diary';
import { addDownloaded, removeDownload } from './downloads';
import { hashOf } from './podcasts';
import { storage } from './storage';

// The reader's own books: files picked on the phone, files in folders they chose (looked through each time Your books
// opens), and books downloaded from their own servers (OPDS, Audiobookshelf). Each is copied into the app's storage, so
// it reads like a library book: same reader, place, highlights and diary. A book's title, author and cover come from
// the file itself the first time it opens.

export type MyFormat = 'epub' | 'pdf' | 'mobi' | 'fb2' | 'fbz' | 'cbz' | 'cbt' | 'txt' | 'md' | 'html' | 'docx' | 'odt' | 'rtf';

export type Mine = {
  id: string;
  title: string;
  author: string;
  lang: 'en' | 'ta';
  format: MyFormat;
  size: number;
  at: number;
  /** Where it came from, in words: "Your files", a folder's name, a server's name. */
  from: string;
  /** The original's address (a picked file, a folder's file, a server's link), so it isn't added twice. */
  src?: string;
  /** Its cover, made from the book when it first opened. */
  cover?: string;
  /** Opened at least once, so its title and author are the book's own. */
  known?: boolean;
  /** A book from the reader's server, for sending progress back. */
  server?: { id: string; ref: string };
};

/** What each kind of file is read as. Kindle files without DRM are MOBI or KF8; Kobo's KEPUB is an EPUB. */
const EXT: Record<string, MyFormat> = {
  epub: 'epub',
  kepub: 'epub',
  mobi: 'mobi',
  azw: 'mobi',
  azw3: 'mobi',
  prc: 'mobi',
  fb2: 'fb2',
  fbz: 'fbz',
  cbz: 'cbz',
  cbt: 'cbt',
  // PDFs, drawn by the phone's own renderer (modules/pdf-pages).
  pdf: 'pdf',
  // Documents, turned into a book in the reader (reader/documents.js).
  txt: 'txt',
  text: 'txt',
  md: 'md',
  markdown: 'md',
  html: 'html',
  htm: 'html',
  xhtml: 'html',
  docx: 'docx',
  odt: 'odt',
  rtf: 'rtf',
};

/** The words for files Story Heart can't open yet, said plainly (PLAN.md section 3). */
const NOT_YET: Record<string, string> = {
  djvu: 'DjVu books open in a later update.',
  cbr: 'Comics in RAR archives open in a later update.',
  cb7: 'Comics in 7z archives open in a later update.',
  doc: 'Older Word files (.doc) can’t be opened. Save it as .docx and add that.',
  chm: 'CHM books can’t be opened.',
  lit: 'Microsoft Reader books can’t be opened.',
  acsm: 'This is a key for a shop’s locked book, not the book. Locked books can’t be opened.',
  kfx: 'Kindle books locked to Amazon can’t be opened.',
};

export function formatOf(name: string): { format?: MyFormat; why?: string } {
  const n = name.toLowerCase();
  if (n.endsWith('.fb2.zip')) return { format: 'fbz' };
  if (n.endsWith('.kepub.epub')) return { format: 'epub' };
  const ext = /\.([a-z0-9]+)$/.exec(n)?.[1] ?? '';
  if (EXT[ext]) return { format: EXT[ext] };
  return { why: NOT_YET[ext] ?? 'Story Heart can’t open this kind of file.' };
}

export const isComic = (m: Pick<Mine, 'format'>) => m.format === 'cbz' || m.format === 'cbt';

// ---------- The list ----------

type State = { books: Record<string, Mine>; folders: { uri: string; name: string }[] };
const KEY = 'mybooks';
let state: State = load();
const listeners = new Set<() => void>();
// The diary keeps its own copy of each book's title: bring it in line with the repaired ones.
setTimeout(() => Object.values(state.books).forEach((m) => renameBook(`free:${m.id}`, { title: m.title, authors: m.author, cover: m.cover })), 0);

function load(): State {
  try {
    const raw = storage.getItemSync(KEY);
    if (raw) {
      const st: State = { books: {}, folders: [], ...(JSON.parse(raw) as Partial<State>) };
      // Comics added before 1.0 could carry the app's own file name as their title: name them from the original.
      for (const m of Object.values(st.books)) {
        if (!/^my-[a-z0-9]+\.[a-z0-9.]+$/i.test(m.title) || !m.src) continue;
        let name = m.src;
        try {
          name = decodeURIComponent(m.src);
        } catch {
          // Keep it as it is.
        }
        m.title = titleFrom(name.split(/[/:]/).pop() ?? '');
      }
      return st;
    }
  } catch {
    // A fresh start.
  }
  return { books: {}, folders: [] };
}

function set(next: State) {
  state = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(state));
  } catch {
    // Holds for this session.
  }
  listeners.forEach((l) => l());
}

const put = (m: Mine) => set({ ...state, books: { ...state.books, [m.id]: m } });

export const mine = (id: string): Mine | undefined => state.books[id];

/** The book already added from this address (a server's link, a file), if any. */
export const mineFrom = (src: string) => Object.values(state.books).find((m) => m.src === src)?.id;

/** The file's name, without its kind, tidied into a title ("the_hobbit-tolkien.epub" → "The hobbit tolkien"). */
function titleFrom(name: string) {
  const t = name
    .replace(/\.(fb2\.zip|kepub\.epub|[a-z0-9]+)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return t ? t[0]!.toUpperCase() + t.slice(1) : 'A book';
}

/** One of the reader's books as the rest of the app sees a book. */
export function mineBook(id: string): Book | undefined {
  const m = state.books[id];
  return m ? bookOf(m) : undefined;
}

/** One of the reader's books as the library's Book (pure: components memoize on `m`, so a new title or cover shows). */
export function bookOf(m: Mine): Book {
  return {
    id: m.id,
    title: m.title,
    author: m.author,
    lang: m.lang,
    about: '',
    kind: isComic(m) ? 'Comic' : 'Book',
    source: m.from,
    licence: 'Your own copy',
    tags: [],
    art: artFor(m.title),
    cover: m.cover,
    file: `${m.id}.${m.format}`,
    size: Math.round(m.size / 1024),
    mine: true,
  };
}

/** Add one of the reader's files (from the picker or a folder). Resolves to the book's id, or why it couldn't. */
export async function addFile(f: File, from: string): Promise<{ id?: string; why?: string }> {
  const { format, why } = formatOf(f.name);
  if (!format) return { why };
  const already = Object.values(state.books).find((m) => m.src === f.uri || (m.format === format && !!f.size && m.size === f.size));
  if (already) return { id: already.id };
  const id = `my-${hashOf(`${f.uri}|${f.size ?? 0}`)}`;
  try {
    const size = await keepBook(id, f);
    addDownloaded(id, size);
    put({ id, title: titleFrom(f.name), author: '', lang: 'en', format, size, at: Date.now(), from, src: f.uri });
    return { id };
  } catch {
    return { why: 'That file couldn’t be read. It may have moved, or it may be on a drive that isn’t connected.' };
  }
}

/** Pick files on the phone to add. Resolves to what was added and what couldn't be. */
export async function pickFiles(): Promise<{ added: string[]; skipped: string[] }> {
  const got = await File.pickFileAsync({ multipleFiles: true, mimeTypes: '*/*' });
  if (got.canceled || !got.result) return { added: [], skipped: [] };
  const added: string[] = [];
  const skipped: string[] = [];
  for (const f of got.result) {
    const r = await addFile(f, 'Your files');
    if (r.id) added.push(r.id);
    else skipped.push(r.why ?? f.name);
  }
  return { added, skipped };
}

/** Add a book downloaded from the reader's server. */
export async function addFromServer(o: { url: string; headers?: Record<string, string>; name: string; title: string; author: string; from: string; cover?: string; server?: Mine['server'] }, onProgress?: (part: number) => void): Promise<{ id?: string; why?: string }> {
  const { format, why } = formatOf(o.name);
  if (!format) return { why };
  const already = Object.values(state.books).find((m) => m.src === o.url);
  if (already) return { id: already.id };
  const id = `my-${hashOf(o.url)}`;
  try {
    const size = await fetchBook(id, o.url, onProgress, { headers: o.headers, anyFormat: true });
    addDownloaded(id, size);
    put({ id, title: o.title || titleFrom(o.name), author: o.author, lang: 'en', format, size, at: Date.now(), from: o.from, src: o.url, cover: o.cover, server: o.server });
    return { id };
  } catch {
    return { why: 'It couldn’t download. Check the connection and the server, and try again.' };
  }
}

/** What the book says about itself, the first time it opens (title, author, language, cover). */
export function noteOpened(id: string, meta: { title?: string; author?: string; lang?: string; cover?: string }) {
  const m = state.books[id];
  if (!m) return;
  const next: Mine = { ...m, known: true };
  // A comic's "title" is only its file's name (the app's own id): the name it was added under stays.
  const title = meta.title?.trim();
  if (title && !m.known && !/^my-[a-z0-9]+\.[a-z0-9.]+$/i.test(title) && !/\.(cbz|cbt|zip|epub|mobi|azw3?|fb2|fbz)$/i.test(title)) next.title = title;
  if (meta.author?.trim() && !m.known) next.author = meta.author.trim();
  if (meta.lang && /^ta/i.test(meta.lang)) next.lang = 'ta';
  if (meta.cover && !m.cover) next.cover = meta.cover;
  put(next);
  renameBook(`free:${id}`, { title: next.title, authors: next.author, cover: next.cover });
}

/** Keep a book's cover (a JPEG data URL from the page) as a file; the web preview keeps the data URL. */
export function saveCover(id: string, dataUrl: string): string | undefined {
  if (Platform.OS === 'web') return dataUrl;
  try {
    const d = new Directory(Paths.document, 'covers');
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
    const f = new File(d, `${id}.jpg`);
    if (f.exists) f.delete();
    f.create();
    f.write(dataUrl.replace(/^data:[^,]+,/, ''), { encoding: 'base64' });
    return f.uri;
  } catch {
    return undefined;
  }
}

/** Keep a picture file as a book's cover (a PDF's first page). */
export function keepCoverFile(id: string, uri: string): string | undefined {
  if (Platform.OS === 'web') return undefined;
  try {
    const d = new Directory(Paths.document, 'covers');
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
    const f = new File(d, `${id}.jpg`);
    if (f.exists) f.delete();
    new File(uri).copy(f);
    return f.uri;
  } catch {
    return undefined;
  }
}

/** Remove one of the reader's books from the app (the original file stays where it was). */
export function removeMine(id: string) {
  const m = state.books[id];
  if (!m) return;
  dropBook(id);
  removeDownload(id);
  if (m.cover?.startsWith('file:')) {
    try {
      const f = new File(m.cover);
      if (f.exists) f.delete();
    } catch {
      // The cover goes with the app's cache.
    }
  }
  const books = { ...state.books };
  delete books[id];
  set({ ...state, books });
}

// ---------- Folders ----------

export type FolderFile = { name: string; uri: string; size: number; id?: string };

/** Choose a folder on the phone; its books show in Your books, looked through again each time. */
export async function addFolder(): Promise<boolean> {
  try {
    const d = await Directory.pickDirectoryAsync();
    if (!d) return false;
    if (state.folders.some((x) => x.uri === d.uri)) return true;
    set({ ...state, folders: [...state.folders, { uri: d.uri, name: folderName(d) }] });
    return true;
  } catch {
    return false;
  }
}

const folderName = (d: Directory) => {
  try {
    return decodeURIComponent(d.name || d.uri.split(/[/%3A]/).pop() || 'A folder');
  } catch {
    return 'A folder';
  }
};

export function removeFolder(uri: string) {
  set({ ...state, folders: state.folders.filter((f) => f.uri !== uri) });
}

/** The books in a folder and the folders inside it (three deep), the ones already added marked with their id. */
export function scanFolder(uri: string): FolderFile[] | null {
  const out: FolderFile[] = [];
  const bySrc = new Map(Object.values(state.books).map((m) => [m.src, m.id]));
  // The same file picked earlier has another address; the same kind and the same size to the byte is the same book.
  const bySize = new Map(Object.values(state.books).map((m) => [`${m.format}:${m.size}`, m.id]));
  const walk = (d: Directory, depth: number) => {
    for (const x of d.list()) {
      if (x instanceof Directory) {
        if (depth < 3) walk(x, depth + 1);
      } else if (formatOf(x.name).format) {
        out.push({ name: x.name, uri: x.uri, size: x.size ?? 0, id: bySrc.get(x.uri) ?? bySize.get(`${formatOf(x.name).format}:${x.size ?? 0}`) });
      }
      if (out.length >= 500) return;
    }
  };
  try {
    walk(new Directory(uri), 0);
  } catch {
    // The folder moved, or its permission was taken back.
    return null;
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** Add a folder's file (when it's first opened). */
export const addFolderFile = (f: FolderFile, folder: string) => addFile(new File(f.uri), folder);

export function useMyBooks() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
