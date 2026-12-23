import { book as findBook } from './catalog';
import type { Entry } from './diary';
import { dayKey } from './progress';
import { finishedIn } from './stats';

// Statistics in full (Premium): what the diary says over time, worked out on the phone like the rest. Each part is null
// until there is enough to say something true.

const DAY = 86400000;

export type YearBeside = {
  year: number;
  /** Books finished by the end of each month, this year up to the month we're in, and last year in full. */
  now: number[];
  then: number[];
  /** Books finished by today's date in each. */
  soFar: number;
  thenSoFar: number;
};

/** This year beside the last, month by month. */
export function yearBeside(entries: Entry[], now = new Date()): YearBeside | null {
  const y = now.getFullYear();
  const run = (year: number, months: number) => Array.from({ length: months }, (_, m) => finishedIn(entries, new Date(year, 0, 1), new Date(year, m + 1, 1)).length);
  const soFar = finishedIn(entries, new Date(y, 0, 1), new Date(y + 1, 0, 1)).length;
  const then = run(y - 1, 12);
  if (!soFar && !then[11]) return null;
  return { year: y, now: run(y, now.getMonth() + 1), then, soFar, thenSoFar: finishedIn(entries, new Date(y - 1, 0, 1), new Date(y - 1, now.getMonth(), now.getDate() + 1)).length };
}

export type Pace = { entry: Entry; days: number; /** Pages a day, when the book's pages are known. */ pages?: number };

/** How fast the last books went, newest first: the days from its start to its end. */
export function paceOf(entries: Entry[], most = 6): { books: Pace[]; usual: number } | null {
  const all = entries
    .filter((e) => e.shelf === 'read' && e.startedAt && e.finishedAt && e.finishedAt >= e.startedAt)
    .sort((a, b) => b.finishedAt! - a.finishedAt!)
    .map((e) => {
      const days = Math.max(1, Math.round((new Date(e.finishedAt!).setHours(0, 0, 0, 0) - new Date(e.startedAt!).setHours(0, 0, 0, 0)) / DAY) + 1);
      return { entry: e, days, pages: e.book.pages ? Math.round(e.book.pages / days) : undefined };
    });
  if (all.length < 2) return null;
  const sorted = all.map((x) => x.days).sort((a, b) => a - b);
  return { books: all.slice(0, most), usual: sorted[Math.floor(sorted.length / 2)]! };
}

export type Tally = { name: string; n: number };

const tally = (names: string[]): Tally[] => {
  const m = new Map<string, number>();
  for (const x of names) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
};

/** The kinds of the books read or being read: the free library knows its own, by their first tag. */
export function kindsOf(entries: Entry[]): { kinds: Tally[]; known: number } | null {
  const tags = entries
    .filter((e) => e.shelf !== 'want' && e.book.freeId)
    .map((e) => findBook(e.book.freeId!)?.tags.find((t) => t !== 'Classics' && t !== 'Tamil literature') ?? findBook(e.book.freeId!)?.tags[0])
    .filter((t): t is string => !!t);
  const kinds = tally(tags);
  return kinds.length > 1 ? { kinds, known: tags.length } : null;
}

/** The writers read most, by books finished or being read. */
export function writersOf(entries: Entry[], most = 5): Tally[] | null {
  const all = tally(entries.filter((e) => e.shelf !== 'want').map((e) => e.book.authors.split(',')[0]!.trim()).filter(Boolean));
  return all.length > 1 ? all.slice(0, most) : null;
}

/** An average day of each weekday, Monday first, over the last twelve weeks (or since the first day kept). */
export function weekdaysOf(days: Record<string, number>, now = new Date()): { minutes: number[]; best: number } | null {
  const sums = Array<number>(7).fill(0);
  const seen = Array<number>(7).fill(0);
  const first = Object.keys(days).filter((k) => days[k]! > 0).sort()[0];
  if (!first) return null;
  for (let k = 0; k < 84; k++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - k);
    const key = dayKey(d);
    if (key < first) break;
    // Today isn't over: it counts once there is something in it.
    if (k === 0 && !days[key]) continue;
    const w = (d.getDay() + 6) % 7;
    sums[w]! += days[key] ?? 0;
    seen[w]! += 1;
  }
  if (seen.reduce((a, b) => a + b, 0) < 10) return null;
  const minutes = sums.map((s, k) => (seen[k] ? s / seen[k]! : 0));
  return { minutes, best: minutes.indexOf(Math.max(...minutes)) };
}

/** Every rating given, half star by half star (½ first, 5 last), and their average. */
export function ratingsOf(entries: Entry[]): { counts: number[]; total: number; average: number } | null {
  const all = entries.flatMap((e) => [e.shelf === 'read' ? e.rating : undefined, ...(e.past ?? []).map((r) => r.rating)]).filter((r): r is number => !!r);
  if (all.length < 3) return null;
  const counts = Array.from({ length: 10 }, (_, k) => all.filter((r) => Math.round(r * 2) === k + 1).length);
  return { counts, total: all.length, average: all.reduce((a, b) => a + b, 0) / all.length };
}
