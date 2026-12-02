import { useSyncExternalStore } from 'react';

import { settings } from './settings';
import { storage } from './storage';

// Daily reading and the streak. The reader and the player report minutes here (milestones 3 and 5); a day counts
// towards the streak once its goal is met (any reading at all when the reader has no daily goal). The streak is
// Duolingo's kind: it carries on through today until midnight, so a reader who read yesterday still sees it.

export type Progress = {
  /** Minutes read or listened, by local day (YYYY-MM-DD). */
  days: Record<string, number>;
  /** The last day the celebration was shown, so it comes once a day. */
  celebrated: string;
};

const KEY = 'progress';
let value: Progress = load();
const listeners = new Set<() => void>();
const celebrations = new Set<(streak: number) => void>();

function load(): Progress {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? { days: {}, celebrated: '', ...(JSON.parse(raw) as Partial<Progress>) } : { days: {}, celebrated: '' };
  } catch {
    return { days: {}, celebrated: '' };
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

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const goal = () => settings().dailyMinutes;

/** Whether a day's minutes count towards the streak. */
export function counts(minutes: number) {
  const g = goal();
  return g ? minutes >= g : minutes > 0;
}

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
export function addMinutes(minutes: number) {
  if (!(minutes > 0)) return;
  const today = dayKey();
  const before = value.days[today] ?? 0;
  const days = { ...value.days, [today]: before + minutes };
  const reached = !counts(before) && counts(before + minutes) && value.celebrated !== today;
  save({ days, celebrated: reached ? today : value.celebrated });
  if (reached) {
    const streak = streakOf(days);
    celebrations.forEach((c) => c(streak));
  }
}

/** Listen for the celebration (the root layout shows it). */
export function onCelebrate(fn: (streak: number) => void) {
  celebrations.add(fn);
  return () => {
    celebrations.delete(fn);
  };
}

/** Show the celebration without reading, for development builds only (long-press the streak on Home). */
export function previewCelebration() {
  if (!__DEV__) return;
  celebrations.forEach((c) => c(Math.max(1, streakOf(value.days)) + 0));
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
  const today = p.days[dayKey()] ?? 0;
  return { days: p.days, today, streak: streakOf(p.days), total: Object.values(p.days).reduce((a, b) => a + b, 0) };
}
