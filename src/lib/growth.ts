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
export type Family = 'days' | 'weeks' | 'books' | 'heard' | 'quotes' | 'special';

/** The badges, each an object of its own (tools/badges/studio). A family's objects tell one story as it grows: the lights
 * to read by, a garden, a library, things that speak, a writer's desk. Each is earned once, by the best ever done: a
 * broken run keeps what it won. The last family is the surprises, each won for one thing and numbered only to tell
 * them apart. */
export const BADGES: Record<Family, Tier[]> = {
  days: [
    { n: 3, name: 'Matchlight' },
    { n: 7, name: 'Candle' },
    { n: 14, name: 'Clay lamp' },
    { n: 30, name: 'Lantern' },
    { n: 50, name: 'Campfire' },
    { n: 100, name: 'Brass lamp' },
    { n: 200, name: 'Lighthouse' },
    { n: 365, name: 'Sun' },
    { n: 500, name: 'Shooting star' },
    { n: 1000, name: 'Crown of flame' },
  ],
  weeks: [
    { n: 2, name: 'Sprout' },
    { n: 4, name: 'Tulip' },
    { n: 8, name: 'Sunflower' },
    { n: 13, name: 'Songbird tree' },
    { n: 26, name: 'Orange tree' },
    { n: 52, name: 'Blossom tree' },
  ],
  books: [
    { n: 1, name: 'First book' },
    { n: 5, name: 'Book stack' },
    { n: 10, name: 'Bookshelf' },
    { n: 25, name: 'Bookcase' },
    { n: 50, name: 'Library' },
    { n: 100, name: 'Castle of books' },
  ],
  heard: [
    { n: 1, name: 'Headphones' },
    { n: 10, name: 'Radio' },
    { n: 25, name: 'Gramophone' },
    { n: 50, name: 'Microphone' },
    { n: 100, name: 'Gold record' },
  ],
  quotes: [
    { n: 1, name: 'Pencil' },
    { n: 10, name: 'Quill' },
    { n: 25, name: 'Letter' },
    { n: 50, name: 'Typewriter' },
    { n: 100, name: 'Treasure chest' },
  ],
  special: [
    { n: 1, name: 'Long sitting' },
    { n: 2, name: 'Good company' },
    { n: 3, name: 'Old friend' },
    { n: 4, name: 'Two tongues' },
    { n: 5, name: 'Star critic' },
    { n: 6, name: 'Doorstop' },
    { n: 7, name: 'Lift-off' },
    { n: 8, name: 'Summit' },
  ],
};

export const FAMILY_IDS = Object.keys(BADGES) as Family[];
/** Every badge there is. */
export const BADGE_COUNT = FAMILY_IDS.reduce((n, f) => n + BADGES[f].length, 0);

/** How each surprise is won, and what it was won for. */
const SPECIAL: Record<number, [how: string, won: string]> = {
  1: ['Read or listen for two hours in one day.', 'Two hours of reading in one day.'],
  2: ['Add your first friend.', 'Your first friend on Story Heart.'],
  3: ['Read a book again, to the end.', 'A book you came back to.'],
  4: ['Finish books in two languages.', 'Books finished in two languages.'],
  5: ['Write a review of ten books.', 'Ten books reviewed.'],
  6: ['Finish a book of 500 pages or more.', 'A book of 500 pages or more, finished.'],
  7: ['Finish five children’s picture books.', 'Five children’s picture books finished.'],
  8: ['Reach your yearly goal.', 'Your yearly goal, reached.'],
};

/** Each family as a page names it. */
export const FAMILY_NAME: Record<Family, string> = {
  days: 'Days in a row',
  weeks: 'Weeks in a row',
  books: 'Books finished',
  heard: 'Hours listened',
  quotes: 'Quotes kept',
  special: 'Surprises',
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
    case 'special':
      return SPECIAL[n]?.[1] ?? '';
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What is still to do for a badge, `left` short of it. */
export function toGo(family: Family, n: number, left: number) {
  switch (family) {
    case 'days':
      return `Read ${plural(left, 'more day', 'more days')} in a row.`;
    case 'weeks':
      return `${plural(left, 'more week', 'more weeks')} of ${WEEK_DAYS} reading days.`;
    case 'books':
      return `Finish ${plural(left, 'more book', 'more books')}.`;
    case 'heard':
      return `Listen ${plural(left, 'more hour', 'more hours')}.`;
    case 'quotes':
      return `Keep ${plural(left, 'more quote', 'more quotes')}.`;
    case 'special':
      return SPECIAL[n]?.[0] ?? '';
  }
}

/** A badge's own name for the stores and the account: `books-10`. */
export const badgeId = (family: Family, n: number) => `${family}-${n}`;
export function badgeOf(id: string): { family: Family; n: number; name: string } | null {
  const [family, n] = id.split('-') as [Family, string];
  const t = BADGES[family]?.find((x) => x.n === Number(n));
  return t ? { family, ...t } : null;
}

/** What a friend cheered, after "cheered": your Candle badge, your 12 day streak, your favourites. */
export function cheerFor(about: string) {
  const [kind, id = ''] = about.split(':');
  if (kind === 'badge') return `your ${badgeOf(id)?.name ?? 'new'} badge`;
  if (kind === 'streak') return `your ${id} day streak`;
  return kind === 'favs' ? 'your favourites' : 'you';
}

/** What a reader is called by how many badges they have. */
const TITLES: [number, string][] = [
  [36, 'Legend of the library'],
  [28, 'Keeper of stories'],
  [20, 'Lamplighter'],
  [13, 'Bookworm'],
  [7, 'Page turner'],
  [3, 'Keen reader'],
  [1, 'New reader'],
];
export const titleFor = (badges: number) => TITLES.find(([n]) => badges >= n)?.[1] ?? '';
/** The next title and how many badges short of it, or null at the last. */
export function nextTitle(badges: number) {
  const t = TITLES.filter(([n]) => n > badges).at(-1);
  return t ? { title: t[1], left: t[0] - badges } : null;
}

/** The streak badges (the days family), as the streak page and the celebration name them. */
export const MILESTONES = BADGES.days;
export const milestoneOf = (n: number) => MILESTONES.find((m) => m.n === n);
export const nextMilestone = (n: number) => MILESTONES.find((m) => m.n > n);
