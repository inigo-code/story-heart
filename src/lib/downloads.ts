import { useSyncExternalStore } from 'react';

import { dropBook, fetchBook, hasBook } from './bookFiles';
import type { Book } from './catalog';
import { storage } from './storage';

// Free books downloaded to the phone, so they read with no connection. The files live in the app's own storage
// (bookFiles); this keeps the list, with each one's size and when it came, and the downloads under way.

export type Download = { id: string; size: number; at: number };

type State = { done: Record<string, Download>; busy: Record<string, number> };

const KEY = 'downloads';
let state: State = { done: load(), busy: {} };
const listeners = new Set<() => void>();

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
      storage.setItemSync(KEY, JSON.stringify(state.done));
    } catch {
      // The list still holds for this session.
    }
  }
  listeners.forEach((l) => l());
}

/** Whether a book is on the phone (its file checked, so a cleared app folder doesn't fool it). */
export const isDownloaded = (id: string) => !!state.done[id] && hasBook(id);

const pending = new Map<string, Promise<boolean>>();

/** Download a free book. Resolves true when it's on the phone; false when it couldn't come (no connection, or the
 * source is busy). A second call while it downloads waits for the first. */
export function download(b: Book): Promise<boolean> {
  if (isDownloaded(b.id)) return Promise.resolve(true);
  if (!b.epub) return Promise.resolve(false);
  const running = pending.get(b.id);
  if (running) return running;
  const url = b.epub;
  const job = (async () => {
    set({ ...state, busy: { ...state.busy, [b.id]: 0 } });
    try {
      const size = await fetchBook(b.id, url, (part) => set({ ...state, busy: { ...state.busy, [b.id]: part } }));
      const busy = { ...state.busy };
      delete busy[b.id];
      set({ done: { ...state.done, [b.id]: { id: b.id, size, at: Date.now() } }, busy }, true);
      return true;
    } catch {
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

/** Remove a book from the phone. Its place in the diary, progress and quotes stay. */
export function removeDownload(id: string) {
  dropBook(id);
  const done = { ...state.done };
  delete done[id];
  set({ ...state, done }, true);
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
    total: Object.values(s.done).reduce((a, d) => a + d.size, 0),
  };
}

/** "812 KB", "18.6 MB". */
export function sizeLabel(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
