import { AppState } from 'react-native';

import { storage } from './storage';

// Values that change many times a minute (a page turned moves the book's place, its progress and what's waiting to
// sync) are each one stored value, written whole. Written at every turn, a large diary was put together and saved
// three times a page. Here a change waits a moment and the last one is written, once; everything waiting is written
// at once when the app goes behind another (Android may close it then), before a backup, and before anything that
// reads the stored value itself.

const WAIT = 2500;
const waiting = new Map<string, () => string>();
let timer: ReturnType<typeof setTimeout> | null = null;

/** Write `make()` under `key` in a moment, with whatever it holds by then. */
export function saveSoon(key: string, make: () => string) {
  waiting.set(key, make);
  timer ??= setTimeout(flushSaves, WAIT);
}

let gathering = false;

/** Many records taken in at once (a sync's): the stores they land in are each written once, by the `flushSaves` that
 * follows. Written per record, a diary of 2,000 books was saved whole 2,000 times as a new phone signed in: about half
 * a minute with the app frozen (measured 2026-12-23). */
export function gather(work: () => void) {
  gathering = true;
  try {
    work();
  } finally {
    gathering = false;
  }
}

/** Write it now, in place of anything waiting for the same key. */
export function saveNow(key: string, value: string | (() => string)) {
  if (gathering) return saveSoon(key, typeof value === 'string' ? () => value : value);
  waiting.delete(key);
  try {
    storage.setItemSync(key, typeof value === 'string' ? value : value());
  } catch {
    // Kept for this session; the next change saves it again.
  }
}

/** Write everything that's waiting. */
export function flushSaves() {
  if (timer) clearTimeout(timer);
  timer = null;
  const all = [...waiting];
  waiting.clear();
  for (const [key, make] of all) saveNow(key, make());
}

/** Forget everything that's waiting: the stored values are about to be replaced (a restored backup) or cleared. */
export function dropSaves() {
  if (timer) clearTimeout(timer);
  timer = null;
  waiting.clear();
}

AppState.addEventListener('change', (s) => {
  if (s !== 'active') flushSaves();
});
