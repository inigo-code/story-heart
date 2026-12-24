import { useSyncExternalStore } from 'react';

import { dropBook, fetchBook, fetchComic, fetchPages, freeSpace, hasBook, keepText } from './bookFiles';
import { wsPageOf } from './catalog';
import { wikisourceBook } from './wikisource';
import type { Book } from './catalog';
import { storage } from './storage';

// Free books downloaded to the phone, so they read with no connection. The files live in the app's own storage
// (bookFiles); this keeps the list, with each one's size and when it came, and the downloads under way.

export type Download = { id: string; size: number; at: number };

type State = { done: Record<string, Download>; busy: Record<string, number> };

const KEY = 'downloads';
let state: State = { done: load(), busy: {} };
const listeners = new Set<() => void>();
/** Books just removed, kept a few seconds for Undo before their files go. */
const leaving = new Map<string, { d: Download; t: ReturnType<typeof setTimeout> }>();
const UNDO_FOR = 6500;

function load(): Record<string, Download> {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Record<string, Download>) : {};
  } catch {
    return {};
  }
}

function set(next: State, persist = false) {
  state = next;
  if (persist) {
    try {
      // A book in its moment for Undo still has its file, so the saved list keeps it until the file goes.
      const kept = { ...state.done };
      for (const [id, l] of leaving) kept[id] = l.d;
      storage.setItemSync(KEY, JSON.stringify(kept));
    } catch {
      // The list still holds for this session.
    }
  }
  listeners.forEach((l) => l());
}

/** Every book on the phone, by id, outside React. */
export const downloadedIds = () => Object.keys(state.done);

/** Whether a book is on the phone (its file checked, so a cleared app folder doesn't fool it). */
export const isDownloaded = (id: string) => !!state.done[id] && hasBook(id);

const pending = new Map<string, Promise<boolean>>();

/** Why a book's last download failed: no connection, the source sent something that isn't a book (busy, or moved), or
 * no room on the phone. Said plainly on screen, never the source's own words. */
export type Failure = 'offline' | 'source' | 'room';
const failures = new Map<string, Failure>();
export const whyFailed = (id: string): Failure => failures.get(id) ?? 'offline';

/** Download a free book. Resolves true when it's on the phone; false when it couldn't come (no connection, or the
 * source is busy). A second call while it downloads waits for the first. */
export function download(b: Book): Promise<boolean> {
  if (isDownloaded(b.id)) return Promise.resolve(true);
  // Removed a moment ago: its file is still here, so it simply comes back.
  if (leaving.has(b.id)) {
    restore([b.id]);
    return Promise.resolve(true);
  }
  if (!b.epub && !b.pages?.length) return Promise.resolve(false);
  const running = pending.get(b.id);
  if (running) return running;
  const job = (async () => {
    set({ ...state, busy: { ...state.busy, [b.id]: 0 } });
    try {
      // Progress in whole percents: each change redraws every list showing this book, and the file system reports
      // every few kilobytes.
      const progress = (part: number) => {
        const pct = Math.floor(part * 100) / 100;
        if (pct !== state.busy[b.id]) set({ ...state, busy: { ...state.busy, [b.id]: pct } });
      };
      // A comic's pages come one by one into one comic file, or all at once where they're kept so; a Tamil Wikisource book is put together from its pages
      // into one HTML file (wikisource.ts); any other book is one EPUB.
      const ws = b.epub ? wsPageOf(b.epub) : null;
      const size = ws
        ? keepText(b.id, await wikisourceBook(ws, { title: b.title, author: b.author }, progress))
        : b.epub
          ? b.pages?.length || b.pageCount
            ? await fetchComic(b.id, b.epub, b.pages ?? [], progress)
            : await fetchBook(b.id, b.epub, progress)
          : await fetchPages(b.id, b.pages!, progress);
      const busy = { ...state.busy };
      delete busy[b.id];
      set({ done: { ...state.done, [b.id]: { id: b.id, size, at: Date.now() } }, busy }, true);
      return true;
    } catch (e) {
      const room = freeSpace();
      failures.set(b.id, e instanceof Error && e.message === 'not a book' ? 'source' : room != null && room < 20 * 1024 * 1024 ? 'room' : 'offline');
      const busy = { ...state.busy };
      delete busy[b.id];
      set({ ...state, busy });
      return false;
    } finally {
      pending.delete(b.id);
    }
  })();
  pending.set(b.id, job);
  return job;
}

/** A book that came onto the phone another way (one of the reader's own files, or from their server). */
export function addDownloaded(id: string, size: number) {
  set({ ...state, done: { ...state.done, [id]: { id, size, at: Date.now() } } }, true);
}

/** Remove a book from the phone. Its place in the diary, progress and quotes stay. */
export function removeDownload(id: string) {
  dropBook(id);
  const done = { ...state.done };
  delete done[id];
  set({ ...state, done }, true);
}

/** Remove books from the phone with a moment for Undo: they leave the list at once, their files a few seconds later.
 * Returns the undo. Their places in the diary, progress and quotes stay. */
export function removeLater(ids: string[]): () => void {
  const done = { ...state.done };
  for (const id of ids) {
    const d = done[id];
    if (!d || leaving.has(id)) continue;
    delete done[id];
    const t = setTimeout(() => {
      leaving.delete(id);
      // Downloaded again meanwhile: keep it.
      if (state.done[id]) return;
      dropBook(id);
      set(state, true);
    }, UNDO_FOR);
    leaving.set(id, { d, t });
  }
  set({ ...state, done });
  return () => restore(ids);
}

function restore(ids: string[]) {
  const done = { ...state.done };
  for (const id of ids) {
    const l = leaving.get(id);
    if (!l) continue;
    clearTimeout(l.t);
    leaving.delete(id);
    done[id] = l.d;
  }
  set({ ...state, done });
}

export function useDownloads() {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  return {
    done: s.done,
    /** 0 to 1 while downloading, undefined otherwise. */
    busy: (id: string) => s.busy[id] as number | undefined,
    /** Every download under way, 0 to 1. */
    busyAll: s.busy,
    total: Object.values(s.done).reduce((a, d) => a + d.size, 0),
  };
}

/** "812 KB", "18.6 MB". */
export function sizeLabel(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
