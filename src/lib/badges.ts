import { useMemo, useSyncExternalStore } from 'react';

import { useDiary, type Entry, type Quote } from './diary';
import { useFriends } from './friends';
import { BADGES, FAMILY_IDS, WEEK_DAYS, badgeId, badgeOf, longestWeeks, weekOf, weeksInRow, type Family } from './growth';
import { earliest, joinFields } from './joins';
import { counts, streakOf, useProgress, type MinuteKind } from './progress';
import { useSettings } from './settings';
import { finishedIn, longestRun } from './stats';
import { storage } from './storage';
import { syncable, touch } from './sync';

// Which badges are won, and when. The five growing families are worked out from the diary and the days read, so nothing
// about them can be lost. A surprise is kept once won (a goal reached stays reached when next year's begins, a friend
// made counts even if they leave), with the badges the reader wears on their profile. Both sync as `badges:me`, where
// friends see them through the server's own function, as the reader shares them (supabase/friends3.sql).

type Kept = {
  /** Surprises won, by badge id, and when. */
  won: Record<string, number>;
  /** Up to three badges worn on the profile, first to last. */
  worn: string[];
  /** Every badge won so far and when, for friends (refreshed as it changes). */
  all?: Record<string, number>;
  /** What this phone last worked `all` out to be. Only a change here is sent, so two phones that count differently (one
   * still filling from the account) never keep answering each other. Stays on the phone. */
  told?: string;
};

export const WEAR = 3;
const KEY = 'badges';
let kept: Kept = load();
const listeners = new Set<() => void>();

function load(): Kept {
  try {
    const raw = storage.getItemSync(KEY);
    if (raw) return { won: {}, worn: [], ...(JSON.parse(raw) as Partial<Kept>) };
  } catch {
    // A fresh start.
  }
  return { won: {}, worn: [] };
}

const told = () => ({ won: kept.won, worn: kept.worn, all: kept.all });

function save(next: Kept, changed = true) {
  const was = told();
  kept = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(kept));
  } catch {
    // Kept for this session.
  }
  listeners.forEach((l) => l());
  if (changed) touch('badges', 'me', was);
}

syncable('badges', {
  read: (id) => (id === 'me' ? told() : undefined),
  apply: (id, data) => {
    if (id !== 'me' || !data) return;
    const d = data as Partial<Kept>;
    // A surprise won on either phone stays won; the earlier day is the one kept.
    const won = { ...kept.won };
    for (const [k, at] of Object.entries(d.won ?? {})) won[k] = Math.min(won[k] ?? Infinity, at);
    save({ ...kept, won, worn: (d.worn ?? kept.worn).filter((x) => badgeOf(x)).slice(0, WEAR), all: d.all ?? kept.all }, false);
  },
  all: (): Record<string, number> => (kept.worn.length || Object.keys(kept.won).length || kept.all ? { me: 1 } : {}),
  join: (base: Kept | undefined, mine: Kept, theirs: Kept, newer) =>
    // Surprises won on either stay won, from the earlier day.
    joinFields(base, mine, theirs, newer, { won: (_b, a, b) => ({ ...a, ...b, ...Object.fromEntries(Object.keys(a).filter((k) => k in b).map((k) => [k, earliest(undefined, a[k], b[k], newer)])) }) }),
});

const useKept = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => kept,
    () => kept,
  );

/** Wear a badge on the profile, or take it off. With three on, the oldest gives way. */
export function wear(id: string, on: boolean) {
  const rest = kept.worn.filter((x) => x !== id);
  save({ ...kept, worn: on ? [...rest, id].slice(-WEAR) : rest });
}

/** Keep what's been won: the surprises for good, and the whole list as friends see it. */
export function keepWon(won: Record<string, number>) {
  const fresh = Object.keys(won).filter((id) => id.startsWith('special-') && !kept.won[id]);
  const told = Object.keys(won).sort().join();
  if (!fresh.length && told === (kept.told ?? '')) return;
  // One with no day of its own (a first friend) is won today.
  const dated = Object.fromEntries(fresh.map((id) => [id, won[id] || Date.now()]));
  save({ ...kept, won: { ...kept.won, ...dated }, all: { ...won, ...dated }, told });
}

// ---------- Working them out ----------

/** A language by its first letters, so `en` and `eng` are one. */
const langOf = (e: Entry) => (/[஀-௿]/.test(e.book.title) ? 'ta' : (e.book.lang ?? '').slice(0, 2).toLowerCase());

export type BadgeFacts = {
  days: Record<string, number>;
  kinds: Record<string, Partial<Record<MinuteKind, number>>>;
  entries: Entry[];
  quotes: Quote[];
  /** Books in the yearly goal, 0 for none. */
  goal: number;
  friends: number;
  kept?: Record<string, number>;
};

const noon = (day: string) => new Date(`${day}T12:00:00`).getTime();

/** Every badge won, by id, with when it was (0 when that can't be told). */
export function wonBadges(f: BadgeFacts, now = new Date()): Record<string, number> {
  const out: Record<string, number> = {};
  const reach = (family: Family, times: number[]) => {
    for (const t of BADGES[family]) if (times.length >= t.n) out[badgeId(family, t.n)] = times[t.n - 1] ?? 0;
  };

  // Days in a row: the day each length was first reached.
  const read = Object.keys(f.days).filter((d) => counts(f.days[d] ?? 0, d)).sort();
  const first: number[] = [];
  let run = 0;
  let prev = 0;
  for (const d of read) {
    const t = noon(d);
    run = prev && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1;
    if (run > first.length) first.push(t);
    prev = t;
  }
  reach('days', first);

  // Weeks in a row: the day a week's third reading day made it count.
  const weeks = new Map<string, number[]>();
  for (const d of read) {
    const w = weekOf(new Date(`${d}T12:00:00`));
    weeks.set(w, [...(weeks.get(w) ?? []), noon(d)]);
  }
  const good = [...weeks].filter(([, ds]) => ds.length >= WEEK_DAYS).sort(([a], [b]) => (a < b ? -1 : 1));
  const firstWeek: number[] = [];
  run = 0;
  prev = 0;
  for (const [w, ds] of good) {
    const t = noon(w);
    run = prev && Math.round((t - prev) / 86400000) === 7 ? run + 1 : 1;
    if (run > firstWeek.length) firstWeek.push(ds[WEEK_DAYS - 1]!);
    prev = t;
  }
  reach('weeks', firstWeek);

  const finished = finishedIn(f.entries, new Date(0), new Date(8.64e15));
  reach('books', finished.map((x) => x.at));

  // Hours listened: the day the hours added up.
  let sum = 0;
  let at = 0;
  const heard = BADGES.heard;
  for (const d of Object.keys(f.kinds).sort()) {
    sum += (f.kinds[d]?.book ?? 0) + (f.kinds[d]?.podcast ?? 0);
    while (at < heard.length && sum >= heard[at]!.n * 60) out[badgeId('heard', heard[at++]!.n)] = noon(d);
  }

  // Lines kept from StoryLines don't count: these are for lines found in books.
  reach('quotes', f.quotes.filter((q) => !q.bank).map((q) => q.createdAt).sort((a, b) => a - b));

  const win = (n: number, when: number | undefined | false) => {
    if (when !== undefined && when !== false) out[badgeId('special', n)] = when;
  };
  const long = Object.keys(f.days).filter((d) => (f.days[d] ?? 0) >= 120).sort()[0];
  win(1, long ? noon(long) : undefined);
  win(2, f.friends > 0 && 0);
  const again = f.entries.filter((e) => e.shelf === 'read' && e.finishedAt && e.past?.some((p) => p.finishedAt)).map((e) => e.finishedAt!);
  win(3, again.length ? Math.min(...again) : undefined);
  const tongues = new Map<string, number>();
  for (const { entry, at: t } of finished) {
    const l = langOf(entry);
    if (l && !tongues.has(l)) tongues.set(l, t);
  }
  win(4, [...tongues.values()].sort((a, b) => a - b)[1]);
  const reviewed = f.entries.filter((e) => e.review?.trim()).map((e) => e.finishedAt ?? e.updatedAt).sort((a, b) => a - b);
  win(5, reviewed[9]);
  win(6, finished.find((x) => (x.entry.book.pages ?? 0) >= 500)?.at);
  win(7, finished.filter((x) => x.entry.book.freeId?.startsWith('pb-'))[4]?.at);
  const year = finished.filter((x) => new Date(x.at).getFullYear() === now.getFullYear());
  win(8, f.goal > 0 && year[f.goal - 1]?.at);

  for (const [id, when] of Object.entries(f.kept ?? {})) if (badgeOf(id)) out[id] = when;
  return out;
}

export type Standing = { family: Family; n: number; name: string; at: number | undefined; /** Short of it by this many. */ left: number; /** 0 to 1. */ part: number };

/** The reader's badges: what's won and worn, how each family stands, and the ones closest to being won. */
export function useBadges() {
  const { days, kinds } = useProgress();
  const { all, quotes } = useDiary();
  const { goal } = useSettings();
  const friends = useFriends().friends.length;
  const k = useKept();
  return useMemo(() => {
    const won = wonBadges({ days, kinds, entries: all, quotes, goal, friends, kept: k.won });
    const heard = Math.floor(Object.values(kinds).reduce((n, x) => n + (x.book ?? 0) + (x.podcast ?? 0), 0) / 60);
    const books = finishedIn(all, new Date(0), new Date(8.64e15)).length;
    const lines = quotes.filter((q) => !q.bank).length;
    // How far along each family is now: a run going on, or a count that never falls.
    const now: Record<Family, number> = { days: streakOf(days), weeks: weeksInRow(days), books, heard, quotes: lines, special: 0 };
    const best: Record<Family, number> = { days: longestRun(days), weeks: longestWeeks(days), books, heard, quotes: lines, special: 0 };
    const list = Object.fromEntries(
      FAMILY_IDS.map((f) => [
        f,
        BADGES[f].map((t): Standing => {
          const at = won[badgeId(f, t.n)];
          return { family: f, n: t.n, name: t.name, at, left: f === 'special' ? 0 : Math.max(1, t.n - now[f]), part: at !== undefined ? 1 : f === 'special' ? 0 : Math.min(0.99, now[f] / t.n) };
        }),
      ]),
    ) as Record<Family, Standing[]>;
    // The next badge of each growing family, the closest first.
    const next = FAMILY_IDS.filter((f) => f !== 'special')
      .map((f) => list[f].find((s) => s.at === undefined))
      .filter((s): s is Standing => !!s)
      .sort((a, b) => b.part - a.part);
    const latest = FAMILY_IDS.flatMap((f) => list[f].filter((s) => s.at !== undefined)).sort((a, b) => b.at! - a.at! || b.n - a.n);
    return { won, worn: k.worn.filter((id) => id in won), list, next, latest, count: Object.keys(won).length, best };
  }, [days, kinds, all, quotes, goal, friends, k]);
}
