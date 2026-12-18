import { useSyncExternalStore } from 'react';

import { settings } from './settings';
import { storage } from './storage';
import { deviceId, syncable, touch } from './sync';

// Daily reading and the streak. The reader and the player report minutes here (milestones 3 and 5); a day counts
// towards the streak once its goal is met (any reading at all when the reader has no daily goal). The streak is
// Duolingo's kind: it carries on through today until midnight, so a reader who read yesterday still sees it.

/** What the minutes were spent on: a book read in the reader, an audiobook, or a podcast episode. */
export type MinuteKind = 'read' | 'book' | 'podcast';

export type Progress = {
  /** Minutes read or listened, by local day (YYYY-MM-DD). */
  days: Record<string, number>;
  /** The same minutes by kind (from milestone 8; earlier days count as reading). */
  kinds: Record<string, Partial<Record<MinuteKind, number>>>;
  /** The last day the celebration was shown, so it comes once a day. */
  celebrated: string;
  /** Minutes from the reader's other phones (signed in), by `day@phone`, added to this phone's own. */
  others: Record<string, DayRow>;
  /** The most tails Sudar has had, so a changed goal never takes one away. */
  tails?: number;
};

type DayRow = { total: number; kinds: Partial<Record<MinuteKind, number>> };

const KEY = 'progress';
let value: Progress = load();
const listeners = new Set<() => void>();
const celebrations = new Set<(streak: number, grew: number) => void>();

function load(): Progress {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? { days: {}, kinds: {}, celebrated: '', others: {}, ...(JSON.parse(raw) as Partial<Progress>) } : { days: {}, kinds: {}, celebrated: '', others: {} };
  } catch {
    return { days: {}, kinds: {}, celebrated: '', others: {} };
  }
}

function save(next: Progress) {
  value = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(value));
  } catch {
    // Progress that can't be saved still holds for this session.
  }
  listeners.forEach((l) => l());
}

// Each phone sends its own minutes for a day (`day@phone`), so two phones read on the same day add up, never overwrite.
syncable('day', {
  read: (id) => {
    const [day, phone] = id.split('@');
    if (phone !== deviceId()) return value.others[id];
    const total = value.days[day ?? ''];
    return total === undefined ? undefined : { total, kinds: value.kinds[day ?? ''] ?? {} };
  },
  apply: (id, data) => {
    const [, phone] = id.split('@');
    if (phone === deviceId()) return;
    const others = { ...value.others };
    if (data) others[id] = data as DayRow;
    else delete others[id];
    save({ ...value, others });
  },
  all: () => Object.fromEntries(Object.keys(value.days).map((d) => [`${d}@${deviceId()}`, Date.now()])),
});

/** This phone's minutes with the other phones' added: by day, and by day and kind. */
let mergedFor: Progress | null = null;
let merged: { days: Record<string, number>; kinds: Record<string, Partial<Record<MinuteKind, number>>> } = { days: {}, kinds: {} };
function all() {
  if (mergedFor === value) return merged;
  const days = { ...value.days };
  const kinds: Record<string, Partial<Record<MinuteKind, number>>> = { ...value.kinds };
  for (const [id, row] of Object.entries(value.others)) {
    const day = id.split('@')[0] ?? '';
    days[day] = (days[day] ?? 0) + (row.total ?? 0);
    const k = { ...(kinds[day] ?? {}) };
    for (const [kind, m] of Object.entries(row.kinds ?? {})) k[kind as MinuteKind] = (k[kind as MinuteKind] ?? 0) + (m ?? 0);
    kinds[day] = k;
  }
  mergedFor = value;
  merged = { days, kinds };
  return merged;
}

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const goal = () => settings().dailyMinutes;

/** Whether a day's minutes count towards the streak. */
export function counts(minutes: number) {
  const g = goal();
  return g ? minutes >= g : minutes > 0;
}

/** The days read, in all, at which Sudar has 1, 2, ... 9 tails (growth.ts). A nine-tailed fox takes a year of reading days. */
export const TAIL_AT = [0, 3, 7, 15, 30, 60, 100, 200, 365];

/** How many tails `daysRead` days of reading grow: 1 to 9. */
export const tailsFor = (daysRead: number) => TAIL_AT.filter((n) => daysRead >= n).length;

/** Days that met the daily goal, in all. */
export const daysReadOf = (days: Record<string, number>) => Object.values(days).filter((m) => counts(m)).length;

/** Consecutive counted days ending today, or yesterday if today isn't done yet. */
export function streakOf(days: Record<string, number>, now = new Date()) {
  const d = new Date(now);
  if (!counts(days[dayKey(d)] ?? 0)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (counts(days[dayKey(d)] ?? 0)) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Add reading or listening minutes to today. Shows the streak celebration the first time today's goal is met. */
export function addMinutes(minutes: number, kind: MinuteKind = 'read') {
  if (!(minutes > 0)) return;
  const today = dayKey();
  const before = all().days[today] ?? 0;
  const days = { ...value.days, [today]: (value.days[today] ?? 0) + minutes };
  const k = value.kinds[today] ?? {};
  const kinds = { ...value.kinds, [today]: { ...k, [kind]: (k[kind] ?? 0) + minutes } };
  const reached = !counts(before) && counts(before + minutes) && value.celebrated !== today;
  const had = Math.max(value.tails ?? 0, tailsFor(daysReadOf(all().days)));
  save({ ...value, days, kinds, celebrated: reached ? today : value.celebrated });
  touch('day', `${today}@${deviceId()}`);
  if (reached) {
    const m = all().days;
    const tails = tailsFor(daysReadOf(m));
    // A new tail grows on the day the reading days reach its mark; the celebration shows it.
    const grew = tails > had ? tails : 0;
    if (tails > (value.tails ?? 0)) save({ ...value, tails });
    const streak = streakOf(m);
    celebrations.forEach((c) => c(streak, grew));
  }
}

/** Listen for the celebration (the root layout shows it). */
export function onCelebrate(fn: (streak: number, grew: number) => void) {
  celebrations.add(fn);
  return () => {
    celebrations.delete(fn);
  };
}

/** Show the celebration without reading, for development builds only (long-press the streak on Home). */
export function previewCelebration() {
  if (!__DEV__) return;
  const m = all().days;
  // The tail that grew last, so the preview shows a tail growing.
  celebrations.forEach((c) => c(Math.max(1, streakOf(m)), Math.max(2, tailsFor(daysReadOf(m)))));
}

/** Today's minutes and the streak, outside React (the reminder). */
export function progressNow() {
  const m = all();
  const today = m.days[dayKey()] ?? 0;
  return { today, streak: streakOf(m.days), done: counts(today) };
}

/** Called when the day's minutes change. */
export function onProgress(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

export function useProgress() {
  const p = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => value,
    () => value,
  );
  const m = p === value ? all() : merged;
  const today = m.days[dayKey()] ?? 0;
  const daysRead = daysReadOf(m.days);
  return {
    days: m.days,
    kinds: m.kinds,
    today,
    streak: streakOf(m.days),
    total: Object.values(m.days).reduce((a, b) => a + b, 0),
    daysRead,
    tails: Math.max(p.tails ?? 1, tailsFor(daysRead)),
  };
}
