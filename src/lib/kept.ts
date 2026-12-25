import { joinOnSave } from './saveSoon';
import { whenShown } from './start';
import { storage } from './storage';
import { holdSync, pullAgain } from './sync';

// What the reader can't replace (the diary, the days read) is opened with care. Each is one stored value, and a value that
// couldn't be read at the start used to count as empty: the next change then wrote that emptiness over it. Now
//   * a value the phone wouldn't hand over is asked for again, and until it's had, nothing is written over it: what
//     changes meanwhile is joined to it (saveSoon.ts), and nothing is synced;
//   * one that came back damaged is set aside under `<key>:broken`, the copy made on an earlier day takes its place, and a
//     signed-in reader's account is asked for everything again;
//   * a copy is made once a day, a while after the start, from the value as it was opened.

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);

/** What's stored with what this session has: a record in both is this session's. */
export function join(stored: Rec, now: Rec): Rec {
  const out: Rec = { ...stored, ...now };
  for (const k of Object.keys(now)) if (isRec(stored[k]) && isRec(now[k])) out[k] = { ...(stored[k] as Rec), ...(now[k] as Rec) };
  return out;
}

function parsed(raw: string | null): Rec | null {
  try {
    const v = JSON.parse(raw ?? 'null') as unknown;
    return isRec(v) ? v : null;
  } catch {
    return null;
  }
}

const quiet = (work: () => void) => {
  try {
    work();
  } catch {
    // Tried again at the next start.
  }
};

/** The value stored under `key`, or null when there is none. */
export function openKept<T extends object>(key: string): Partial<T> | null {
  let raw: string | null = null;
  let had = false;
  for (let i = 0; i < 3 && !had; i++) {
    try {
      raw = storage.getItemSync(key);
      had = true;
    } catch {
      // Asked again.
    }
  }
  if (!had) {
    holdSync();
    joinOnSave(key, (stored, now) => {
      const a = parsed(stored);
      const b = parsed(now);
      return a && b ? JSON.stringify(join(a, b)) : now;
    });
    return null;
  }
  if (raw === null) return null;
  const value = parsed(raw);
  if (value) {
    copyLater(key, raw);
    return value as Partial<T>;
  }
  const damaged = raw;
  quiet(() => storage.setItemSync(`${key}:broken`, damaged));
  let copy: Rec | null = null;
  quiet(() => (copy = parsed(storage.getItemSync(`${key}:copy`))));
  pullAgain();
  return copy as Partial<T> | null;
}

/** Once a day, after the start has settled: a damaged value never gets here, so the copy is always a good one. */
function copyLater(key: string, raw: string) {
  whenShown(() => {
    quiet(() => {
      const today = new Date().toDateString();
      if (storage.getItemSync(`${key}:copied`) === today) return;
      void storage
        .setItem(`${key}:copy`, raw)
        .then(() => storage.setItem(`${key}:copied`, today))
        .catch(() => {});
    });
  }, 20_000);
}
