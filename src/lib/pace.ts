import { storage } from './storage';

// The reader's own pace, so "min left" is theirs and not an average. foliate guesses time left from the characters left
// at 1,600 a minute; each page the reader turns forward moves that guess down by some "foliate minutes" in some real
// time. The pace is the ratio of the two, over recent reading, across every book.

type Pace = { text: number; real: number };

const KEY = 'pace';
/** Real minutes of reading kept in the sum: older reading fades, so the pace follows the reader as they change. */
const WINDOW = 120;
/** Enough real reading to trust the reader's own pace over foliate's average. */
const ENOUGH = 5;

let pace: Pace = load();

function load(): Pace {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Pace) : { text: 0, real: 0 };
  } catch {
    return { text: 0, real: 0 };
  }
}

/**
 * One page read: foliate's minutes left went down by `text` while `realMs` passed. Jumps, pauses and quick flicks
 * through pages are left out, so only reading counts.
 */
export function notePage(text: number, realMs: number) {
  const real = realMs / 60_000;
  if (!(text > 0) || text > 6 || real < 2 / 60 || real > 4) return;
  // A page turned much faster or slower than the text on it could be read is skimming or a break.
  const ratio = text / real;
  if (ratio > 6 || ratio < 0.15) return;
  pace = { text: pace.text + text, real: pace.real + real };
  if (pace.real > WINDOW) pace = { text: (pace.text * WINDOW) / pace.real, real: WINDOW };
  try {
    storage.setItemSync(KEY, JSON.stringify(pace));
  } catch {
    // Kept for this session.
  }
}

/** foliate's minutes, turned into this reader's minutes. */
export function readerMinutes(foliateMinutes: number): number {
  if (pace.real < ENOUGH || pace.text <= 0) return foliateMinutes;
  const speed = Math.min(3, Math.max(0.33, pace.text / pace.real));
  return foliateMinutes / speed;
}
