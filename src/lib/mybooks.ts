import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

import { artFor } from '@/ui/cover';

import { dropBook, fetchBook, keepBook } from './bookFiles';
import type { Book } from './catalog';
import type { Playable } from './player';
import { renameBook } from './diary';
import { keepCover, lookCover } from './coverFind';
import { addDownloaded, removeDownload } from './downloads';
import { hashOf } from './podcasts';
import { nameOf, serverById } from './servers';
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
  /** Its cover, made from the book when it first opened, or found by its title (Find covers). */
  cover?: string;
  /** The cover was found by its title, so the book's own, when it opens, takes its place. */
  found?: boolean;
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

// ---------- The reader's own audiobooks ----------

/** An audiobook of the reader's own: one file (an M4B, an MP3) or the files of one folder, played in order. */
export type MyAudio = {
  id: string;
  title: string;
  author: string;
  tracks: { uri: string; name: string }[];
  size: number;
  at: number;
  /** "Your files", or the folder it is in. */
  from: string;
  /** The folder it plays from (found there, played in place), or undefined when its files were copied in. */
  folder?: string;
  /** A picture in its folder (cover.jpg, folder.jpg), or none. */
  cover?: string;
};

const AUDIO = /\.(mp3|m4a|m4b|aac|ogg|oga|opus|flac|wav)$/i;
export const isAudioFile = (name: string) => AUDIO.test(name);
const COVER = /^(cover|folder|front|album|art)[^/]*\.(jpe?g|png|webp)$/i;
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true });

/** A track's name as a title: no kind, no leading numbers ("01 - Chapter One.mp3" → "Chapter One"). */
export function trackTitle(name: string) {
  return titleFrom(name).replace(/^\d+[\s._-]*/, '') || titleFrom(name);
}

/** Add audio files the reader picked as one audiobook (an M4B, or a book's MP3s picked together), copied into the app. */
async function addAudioFiles(files: File[], from: string): Promise<{ id?: string; already?: boolean; why?: string }> {
  const sorted = [...files].sort((a, b) => byName(a, b));
  const size = sorted.reduce((n, f) => n + (f.size ?? 0), 0);
  const id = `ma-${hashOf(sorted.map((f) => `${f.name}|${f.size ?? 0}`).join(','))}`;
  if (state.audio[id]) return { id, already: true };
  try {
    const dir = new Directory(Paths.document, 'audio', id);
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    const tracks: MyAudio['tracks'] = [];
    for (const [i, f] of sorted.entries()) {
      const ext = /\.([a-z0-9]+)$/i.exec(f.name)?.[1] ?? 'mp3';
      const to = new File(dir, `${String(i + 1).padStart(3, '0')}.${ext}`);
      if (to.exists) to.delete();
      await f.copy(to);
      tracks.push({ uri: to.uri, name: f.name });
    }
    // One file is named after itself; several after what their names share ("Dune 01", "Dune 02" → "Dune").
    // Parts picked together share a folder, whose name is the book's ("Dune/01.mp3", "Dune/02.mp3"); else what their
    // names share ("Dune 01", "Dune 02" → "Dune").
    const title = sorted.length === 1 ? titleFrom(sorted[0]!.name) : (parentName(sorted[0]!.uri) ?? sharedTitle(sorted.map((f) => f.name)));
    set({ ...state, audio: { ...state.audio, [id]: { id, title, author: '', tracks, size, at: Date.now(), from } } });
    return { id };
  } catch {
    return { why: 'Those files couldn’t be read. They may have moved, or be on a drive that isn’t connected.' };
  }
}

/** The folder a picked file is in, from its address (the phone's documents give it as primary:Folder/Book/01.mp3). */
function parentName(uri: string): string | undefined {
  let path = uri;
  try {
    path = decodeURIComponent(decodeURIComponent(uri));
  } catch {
    // As it is.
  }
  const parts = path.split(/[/:]/).filter(Boolean);
  const dir = parts[parts.length - 2];
  return dir && !/^(primary|document|raw|msf|\d+|download|downloads|music|audiobooks|audio|media|external|com\.android\..*)$/i.test(dir) ? dir : undefined;
}

function sharedTitle(names: string[]) {
  const t = names.map((n) => titleFrom(n));
  let p = t[0]!;
  for (const x of t) while (p && !x.startsWith(p)) p = p.slice(0, -1);
  p = p.replace(/[\s._(-]*(part|chapter|disc|cd|track|ch)?[\s._-]*\d*$/i, '').trim();
  return p.length >= 3 ? p : t[0]!;
}

/** Remove an audiobook from the app: its copied files go; one in a folder stays there. */
export function removeAudio(id: string) {
  const a = state.audio[id];
  if (!a) return;
  if (!a.folder) {
    try {
      const d = new Directory(Paths.document, 'audio', id);
      if (d.exists) d.delete();
    } catch {
      // Cleared with the app's data.
    }
  }
  const audio = { ...state.audio };
  delete audio[id];
  set({ ...state, audio, hidden: a.folder ? [...(state.hidden ?? []), id] : state.hidden });
}

/** One of the reader's audiobooks, by its id. */
export const myAudio = (id: string): MyAudio | undefined => state.audio[id];

/** The audiobooks in a chosen folder: each folder (three deep) whose own files are audio is one audiobook, its files
 * in order. They play from the folder, not copied. Kept, so Library and Search list them without looking again. */
export function scanAudio(folderUri: string, label: string): MyAudio[] | null {
  const folderLabel = folderTitle(label);
  const found: MyAudio[] = [];
  const walk = (d: Directory, depth: number) => {
    let files: File[] = [];
    let cover: string | undefined;
    for (const x of d.list()) {
      if (x instanceof Directory) {
        if (depth < 3) walk(x, depth + 1);
      } else if (isAudioFile(x.name)) files.push(x);
      else if (!cover && COVER.test(x.name)) cover = x.uri;
    }
    if (!files.length) return;
    files = files.sort(byName);
    const name = depth === 0 ? folderLabel : folderName(d);
    // A folder of single books (one M4B each) is that many audiobooks; a folder of parts is one.
    const singles = files.length > 1 && files.every((f) => /\.m4b$/i.test(f.name));
    const groups = singles ? files.map((f) => [f]) : [files];
    for (const g of groups) {
      const id = `ma-${hashOf(g[0]!.uri)}`;
      found.push({
        id,
        title: singles || g.length === 1 ? titleFrom(g[0]!.name) : name,
        author: depth >= 2 ? folderName(d.parentDirectory) : '',
        tracks: g.map((f) => ({ uri: f.uri, name: f.name })),
        size: g.reduce((n, f) => n + (f.size ?? 0), 0),
        at: Date.now(),
        from: folderLabel,
        folder: folderUri,
        // A picture in the folder, else one found for it before (Find covers).
        cover: cover ?? state.audio[id]?.cover,
      });
    }
  };
  try {
    walk(new Directory(folderUri), 0);
  } catch {
    return null;
  }
  // What was found replaces what this folder held before; a title or place the reader has stays with its id.
  const audio = Object.fromEntries(Object.entries(state.audio).filter(([, a]) => a.folder !== folderUri));
  const hidden = new Set(state.hidden ?? []);
  // An audiobook already copied in from these same files (picked earlier) isn't listed twice.
  const copied = new Set(Object.values(state.audio).filter((x) => !x.folder).map((x) => `${x.tracks.length}:${x.size}`));
  for (const a of found) if (!hidden.has(a.id) && !copied.has(`${a.tracks.length}:${a.size}`)) audio[a.id] = { ...a, at: state.audio[a.id]?.at ?? a.at };
  if (JSON.stringify(audio) !== JSON.stringify(state.audio)) set({ ...state, audio });
  return found;
}

/** Look through every chosen folder again for audiobooks (when Library or Your books opens). */
export function rescanAudio() {
  for (const f of state.folders) scanAudio(f.uri, f.name);
}

/** One of the reader's audiobooks as the player plays it. */
export function audioPlayable(a: MyAudio): Playable {
  return {
    key: `my:${a.id}`,
    kind: 'audiobook',
    title: a.title,
    by: a.author || 'Your audiobook',
    art: a.cover,
    tracks: a.tracks.map((t) => ({ url: t.uri, title: a.tracks.length === 1 ? a.title : trackTitle(t.name), secs: 0 })),
  };
}

// ---------- The list ----------

type State = { books: Record<string, Mine>; folders: { uri: string; name: string }[]; audio: Record<string, MyAudio>; /** Folder audiobooks the reader removed, not found again. */ hidden?: string[] };
const KEY = 'mybooks';
let state: State = load();
const listeners = new Set<() => void>();
// The diary keeps its own copy of each book's title: bring it in line with the repaired ones.
setTimeout(() => Object.values(state.books).forEach((m) => renameBook(`free:${m.id}`, { title: m.title, authors: m.author, cover: m.cover })), 0);

function load(): State {
  try {
    const raw = storage.getItemSync(KEY);
    if (raw) {
      const st: State = { books: {}, folders: [], audio: {}, ...(JSON.parse(raw) as Partial<State>) };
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
  return { books: {}, folders: [], audio: {} };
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
    source: fromOf(m),
    licence: 'Your own copy',
    tags: [],
    art: artFor(m.title),
    cover: m.cover,
    file: `${m.id}.${m.format}`,
    size: Math.round(m.size / 1024),
    mine: true,
  };
}

const same = (a: string) => a.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** A book already added that is this one: the same original, the same file (its kind and size, from anywhere), or the
 * same title and author in the same kind of file (one book from two servers). Added once, opened from then on. */
function copyOf(o: { src: string; format: MyFormat; size?: number; title?: string; author?: string }): Mine | undefined {
  const t = o.title ? same(o.title) : '';
  const a = o.author ? same(o.author) : '';
  return Object.values(state.books).find(
    (m) => m.src === o.src || (m.format === o.format && ((!!o.size && m.size === o.size) || (!!t && !!a && same(m.title) === t && same(m.author) === a))),
  );
}

/** Add one of the reader's files (from the picker or a folder). Resolves to the book's id (with `already` when it was
 * added before, so the reader is told rather than given a second copy), or why it couldn't. */
export async function addFile(f: File, from: string): Promise<{ id?: string; why?: string; already?: boolean }> {
  const { format, why } = formatOf(f.name);
  if (!format) return { why };
  const already = copyOf({ src: f.uri, format, size: f.size ?? undefined });
  if (already) return { id: already.id, already: true };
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
export async function pickFiles(): Promise<{ added: string[]; skipped: string[]; already: string[] }> {
  const got = await File.pickFileAsync({ multipleFiles: true, mimeTypes: '*/*' });
  if (got.canceled || !got.result) return { added: [], skipped: [], already: [] };
  const added: string[] = [];
  const skipped: string[] = [];
  const already: string[] = [];
  const sounds = got.result.filter((f) => isAudioFile(f.name));
  if (sounds.length) {
    const r = await addAudioFiles(sounds, 'Your files');
    if (r.id && r.already) already.push(r.id);
    else if (r.id) added.push(r.id);
    else skipped.push(r.why ?? sounds[0]!.name);
  }
  for (const f of got.result.filter((x) => !isAudioFile(x.name))) {
    const r = await addFile(f, 'Your files');
    if (r.id && r.already) already.push(r.id);
    else if (r.id) added.push(r.id);
    else skipped.push(r.why ?? f.name);
  }
  return { added, skipped, already };
}

/** Add a book downloaded from the reader's server. */
export async function addFromServer(o: { url: string; headers?: Record<string, string>; name: string; title: string; author: string; from: string; cover?: string; server?: Mine['server'] }, onProgress?: (part: number) => void): Promise<{ id?: string; why?: string; already?: boolean }> {
  const { format, why } = formatOf(o.name);
  if (!format) return { why };
  const already = copyOf({ src: o.url, format, title: o.title, author: o.author });
  if (already) return { id: already.id, already: already.src !== o.url };
  const id = `my-${hashOf(o.url)}`;
  try {
    const size = await fetchBook(id, o.url, onProgress, { headers: o.headers, anyFormat: true });
    addDownloaded(id, size);
    // A cover the server gives only with its sign-in is kept on the phone, so it shows without one.
    const cover = o.cover && o.headers?.Authorization ? await keepCover(id, o.cover, o.headers) : o.cover;
    put({ id, title: o.title || titleFrom(o.name), author: o.author, lang: 'en', format, size, at: Date.now(), from: o.from, src: o.url, cover, server: o.server });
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
  if (meta.cover && (!m.cover || m.found)) {
    next.cover = meta.cover;
    delete next.found;
  }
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

/** Where a book came from, as it is named now: its server's name (one added before servers were named by their
 * catalogue said its address), a folder's plain name, or "Your files". */
export function fromOf(m: { from: string; server?: Mine['server'] }): string {
  const s = m.server ? serverById(m.server.id) : undefined;
  if (s) return nameOf(s);
  return /[:/]/.test(m.from) ? folderTitle(m.from) : m.from;
}

/** The books and audiobooks with no cover, to find one for. */
export function coverless(): { books: Mine[]; audio: MyAudio[] } {
  return { books: Object.values(state.books).filter((m) => !m.cover), audio: Object.values(state.audio).filter((a) => !a.cover) };
}

/** Find covers for the books and audiobooks without one (one at a time). How many were found. */
export async function findCovers(): Promise<number> {
  const { books, audio } = coverless();
  let n = 0;
  for (const m of books) {
    const url = await lookCover(m.title, m.author);
    const file = url ? await keepCover(m.id, url) : undefined;
    const now = state.books[m.id];
    if (!file || !now || now.cover) continue;
    put({ ...now, cover: file, found: true });
    renameBook(`free:${m.id}`, { title: now.title, authors: now.author, cover: file });
    n++;
  }
  for (const a of audio) {
    const url = await lookCover(a.title, a.author);
    const file = url ? await keepCover(a.id, url) : undefined;
    const now = state.audio[a.id];
    if (!file || !now || now.cover) continue;
    set({ ...state, audio: { ...state.audio, [a.id]: { ...now, cover: file } } });
    n++;
  }
  return n;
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
    return folderTitle(decodeURIComponent(d.name || d.uri.split(/[/%3A]/).pop() || ''));
  } catch {
    return 'A folder';
  }
};

/** A folder's name as a person says it: the phone gives a chosen folder as "primary:Audiobooks" or a path. */
export const folderTitle = (name: string) => name.replace(/^.*[:/]/, '').trim() || 'A folder';

/** Take a folder off. Its audiobooks play from it and aren't looked for any more, so they go from the lists with it;
 * books opened from it were copied in, and stay. */
export function removeFolder(uri: string) {
  const audio = Object.fromEntries(Object.entries(state.audio).filter(([, a]) => a.folder !== uri));
  set({ ...state, folders: state.folders.filter((f) => f.uri !== uri), audio });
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
