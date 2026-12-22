import type { Entry } from './diary';
import { counts, dayKey, type MinuteKind } from './progress';

// The reader's numbers for a week, a month or a year, worked out on the phone from the diary and the day's minutes.
// Nothing here is sent anywhere. Pages are the pages of the books finished (when a book's page count is known).

export type Span = 'week' | 'month' | 'year';

export type Period = { span: Span; start: Date; end: Date; label: string };

/** The week (Monday first), month or year `offset` steps back from today. */
export function periodOf(span: Span, offset = 0, now = new Date()): Period {
  if (span === 'week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
    const same = offset === 0 ? 'This week' : offset === -1 ? 'Last week' : `Week of ${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
    return { span, start, end, label: same };
  }
  if (span === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    return { span, start, end, label: start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) };
  }
  const start = new Date(now.getFullYear() + offset, 0, 1);
  return { span, start, end: new Date(start.getFullYear() + 1, 0, 1), label: String(start.getFullYear()) };
}

/** Every day of a period, as dates. */
export function daysOf(p: Period): Date[] {
  const out: Date[] = [];
  for (let d = new Date(p.start); d < p.end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) out.push(d);
  return out;
}

export type Finished = { entry: Entry; at: number };

/** The readings finished within a period, the current one and earlier ones (a book read twice counts twice). */
export function finishedIn(entries: Entry[], start: Date, end: Date): Finished[] {
  const out: Finished[] = [];
  const a = start.getTime();
  const b = end.getTime();
  for (const e of entries) {
    if (e.shelf === 'read' && e.finishedAt && e.finishedAt >= a && e.finishedAt < b) out.push({ entry: e, at: e.finishedAt });
    for (const r of e.past ?? []) if (r.finishedAt && r.finishedAt >= a && r.finishedAt < b) out.push({ entry: e, at: r.finishedAt });
  }
  return out.sort((x, y) => x.at - y.at);
}

export type Numbers = {
  minutes: number;
  byKind: Record<MinuteKind, number>;
  /** Days with any reading or listening, and days that met the daily goal. */
  daysActive: number;
  daysCounted: number;
  books: Finished[];
  pages: number;
  /** The longest run of counted days inside the period. */
  bestRun: number;
  /** Bars for the chart: a day each for a week or month, a month each for a year. */
  bars: { label: string; read: number; book: number; podcast: number }[];
};

export function numbersFor(p: Period, days: Record<string, number>, kinds: Record<string, Partial<Record<MinuteKind, number>>>, entries: Entry[]): Numbers {
  const list = daysOf(p);
  const byKind: Record<MinuteKind, number> = { read: 0, book: 0, podcast: 0 };
  let daysActive = 0;
  let daysCounted = 0;
  let run = 0;
  let bestRun = 0;
  const perDay = list.map((d) => {
    const key = dayKey(d);
    const total = days[key] ?? 0;
    const k = kinds[key] ?? {};
    // Days from before minutes were kept by kind count as reading.
    const known = (k.read ?? 0) + (k.book ?? 0) + (k.podcast ?? 0);
    const read = (k.read ?? 0) + Math.max(0, total - known);
    const row = { d, read, book: k.book ?? 0, podcast: k.podcast ?? 0, total };
    byKind.read += row.read;
    byKind.book += row.book;
    byKind.podcast += row.podcast;
    if (total > 0) daysActive++;
    if (counts(total, key)) {
      daysCounted++;
      run++;
      bestRun = Math.max(bestRun, run);
    } else run = 0;
    return row;
  });
  let bars: Numbers['bars'];
  if (p.span === 'year') {
    bars = Array.from({ length: 12 }, (_, m) => {
      const rows = perDay.filter((r) => r.d.getMonth() === m);
      return {
        label: new Date(2000, m, 1).toLocaleDateString('en-IN', { month: 'narrow' }),
        read: rows.reduce((a, r) => a + r.read, 0),
        book: rows.reduce((a, r) => a + r.book, 0),
        podcast: rows.reduce((a, r) => a + r.podcast, 0),
      };
    });
  } else {
    bars = perDay.map((r) => ({
      label: p.span === 'week' ? r.d.toLocaleDateString('en-IN', { weekday: 'narrow' }) : String(r.d.getDate()),
      read: r.read,
      book: r.book,
      podcast: r.podcast,
    }));
  }
  const books = finishedIn(entries, p.start, p.end);
  const pages = books.reduce((a, f) => a + (f.entry.book.pages ?? 0), 0);
  return { minutes: byKind.read + byKind.book + byKind.podcast, byKind, daysActive, daysCounted, books, pages, bestRun, bars };
}

/** A time of day (minutes after midnight) as the phone shows it: 9:00 pm. */
export const timeLabel = (m: number) => new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** Minutes as "45 min" or "3 h 20 min". */
export function hoursLabel(m: number) {
  const r = Math.round(m);
  if (r < 60) return `${r} min`;
  const h = Math.floor(r / 60);
  const rest = r % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** The longest run of counted days ever. */
export function longestRun(days: Record<string, number>) {
  const keys = Object.keys(days)
    .filter((k) => counts(days[k] ?? 0, k))
    .sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of keys) {
    const d = new Date(`${k}T12:00:00`);
    run = prev && Math.round((d.getTime() - prev.getTime()) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** How the yearly goal stands: books finished this year, and how many a steady pace would have by today. */
export function goalPace(goal: number, finished: number, now = new Date()) {
  const start = new Date(now.getFullYear(), 0, 1).getTime();
  const end = new Date(now.getFullYear() + 1, 0, 1).getTime();
  const expected = goal * ((now.getTime() - start) / (end - start));
  const ahead = finished - expected;
  return { expected, ahead, left: Math.max(0, goal - finished), daysLeft: Math.ceil((end - now.getTime()) / 86400000) };
}
