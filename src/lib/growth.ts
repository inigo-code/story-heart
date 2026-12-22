import { counts, dayKey } from './progress';

export { TAIL_AT, daysReadOf, tailsFor } from './progress';

// Sudar's growth, weeks in a row and the badges (DESIGN.md, "Sudar, the weeks and the badges"). All of it is worked
// out from the days read (progress.ts) and the diary, so nothing new is kept or synced and nothing can be lost: badges
// go by the best a reader has ever done, and Sudar's tails only ever grow (progress.ts keeps the most it has had).

/** Days read in a week (Monday to Sunday) that make the week count. */
export const WEEK_DAYS = 3;

/** The ordinal Sudar's lines use for a tail: "a fourth tail". */
export const TAIL_WORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];

/** The Monday of `d`'s week, as a day key. */
export function weekOf(d: Date) {
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
}

/** Days read in each week, by its Monday. */
function perWeek(days: Record<string, number>) {
  const out = new Map<string, number>();
  for (const [k, m] of Object.entries(days)) {
    if (!counts(m, k)) continue;
    const w = weekOf(new Date(`${k}T12:00:00`));
    out.set(w, (out.get(w) ?? 0) + 1);
  }
  return out;
}

/** Days read so far this week. */
export function daysThisWeek(days: Record<string, number>, now = new Date()) {
  return perWeek(days).get(weekOf(now)) ?? 0;
}

/** Weeks in a row that counted, up to this week, or up to last week while this one is still open (as the streak
 * carries on through today). */
export function weeksInRow(days: Record<string, number>, now = new Date()) {
  const per = perWeek(days);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  if ((per.get(dayKey(d)) ?? 0) < WEEK_DAYS) d.setDate(d.getDate() - 7);
  let n = 0;
  while ((per.get(dayKey(d)) ?? 0) >= WEEK_DAYS) {
    n += 1;
    d.setDate(d.getDate() - 7);
  }
  return n;
}

/** The longest run of weeks that counted. */
export function longestWeeks(days: Record<string, number>) {
  const weeks = [...perWeek(days)]
    .filter(([, n]) => n >= WEEK_DAYS)
    .map(([w]) => w)
    .sort();
  let best = 0;
  let run = 0;
  let prev = 0;
  for (const w of weeks) {
    const t = new Date(`${w}T12:00:00`).getTime();
    run = prev && Math.round((t - prev) / 86400000) === 7 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

export type Tier = { n: number; name: string };
export type Family = 'days' | 'weeks' | 'books' | 'heard' | 'quotes';

/** The badges, in five families. Each is earned once, by the best ever done: a broken run keeps what it won. */
export const BADGES: Record<Family, Tier[]> = {
  days: [
    { n: 3, name: 'Three days' },
    { n: 7, name: 'One week' },
    { n: 14, name: 'Two weeks' },
    { n: 30, name: 'One month' },
    { n: 50, name: 'Fifty days' },
    { n: 100, name: 'A hundred days' },
    { n: 200, name: 'Two hundred days' },
    { n: 365, name: 'A whole year' },
    { n: 500, name: 'Five hundred days' },
    { n: 1000, name: 'A thousand days' },
  ],
  weeks: [
    { n: 2, name: 'Two weeks running' },
    { n: 4, name: 'Four weeks running' },
    { n: 8, name: 'Eight weeks running' },
    { n: 13, name: 'A season of weeks' },
    { n: 26, name: 'Half a year of weeks' },
    { n: 52, name: 'A year of weeks' },
  ],
  books: [
    { n: 1, name: 'First book' },
    { n: 5, name: 'Five books' },
    { n: 10, name: 'Ten books' },
    { n: 25, name: 'Twenty-five books' },
    { n: 50, name: 'Fifty books' },
    { n: 100, name: 'A hundred books' },
  ],
  heard: [
    { n: 1, name: 'First hour' },
    { n: 10, name: 'Ten hours' },
    { n: 25, name: 'Twenty-five hours' },
    { n: 50, name: 'Fifty hours' },
    { n: 100, name: 'A hundred hours' },
  ],
  quotes: [
    { n: 1, name: 'First quote' },
    { n: 10, name: 'Ten quotes' },
    { n: 25, name: 'Twenty-five quotes' },
    { n: 50, name: 'Fifty quotes' },
    { n: 100, name: 'A hundred quotes' },
  ],
};

/** What a badge was won for, as its sheet says it. */
export function wonFor(family: Family, n: number) {
  const one = n === 1;
  switch (family) {
    case 'days':
      return `${n} days of reading in a row.`;
    case 'weeks':
      return `${n} weeks in a row with ${WEEK_DAYS} reading days each.`;
    case 'books':
      return one ? 'Your first book finished.' : `${n} books finished.`;
    case 'heard':
      return one ? 'Your first hour of listening.' : `${n} hours of listening.`;
    case 'quotes':
      return one ? 'Your first quote kept.' : `${n} quotes kept.`;
  }
}

/** The streak badges (the days family), as the streak page and the celebration name them. */
export const MILESTONES = BADGES.days;
export const milestoneOf = (n: number) => MILESTONES.find((m) => m.n === n);
export const nextMilestone = (n: number) => MILESTONES.find((m) => m.n > n);

/** A family's standing: the badges earned by `best`, and the next one, measured by `now` (a run in progress, or the
 * same as `best` for counts that never fall). */
export function standing(family: Family, best: number, now = best) {
  const tiers = BADGES[family];
  const earned = tiers.filter((t) => best >= t.n);
  const next = tiers.find((t) => t.n > best);
  return { tiers, earned, top: earned[earned.length - 1], next, now, part: next ? Math.min(1, Math.max(0, now) / next.n) : 1 };
}
