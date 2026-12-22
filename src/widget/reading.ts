import { File, Paths } from 'expo-file-system';

import { bundledCover, refCoverUri } from '@/lib/covers';
import { percentOf, progressLine, readingNow, type Entry } from '@/lib/diary';
import { progressNow } from '@/lib/progress';
import { settings } from '@/lib/settings';

// What the home-screen widget shows: the book being read, how far along it is, the day's reading and Sudar. Worked out
// from the app's own stores each time it's drawn, also with the app closed. A home screen is seen by anyone holding the
// phone, so with App lock on it names no book.

/** How Sudar stands on the widget; each has a picture for the tails the reader has (widgetPictures.tsx). */
export const WIDGET_MOODS = ['glad', 'curious', 'waiting', 'out', 'asleep'] as const;
export type WidgetMood = (typeof WIDGET_MOODS)[number];

/** A picture the widget can draw: one built into the app, or a file on the phone. */
export type Picture = number | `file:${string}`;

export type Reading = {
  locked: boolean;
  book?: { title: string; author: string; line: string; part: number; cover?: Picture };
  /** The day in a few words: "Day 5, done", "7 more minutes". */
  day: string;
  mood: WidgetMood;
  sudar?: Picture;
};

export const pictureDir = () => `${Paths.document.uri.replace(/\/$/, '')}/widget`;
const safe = (key: string) => key.replace(/[^\w-]/g, '_').slice(0, 80);

/** Where a book's cover is kept for the widget. The address is part of its name, so a changed cover is a new file. */
export function coverFile(e: Entry) {
  const uri = refCoverUri(e.book) ?? `${e.book.title}|${e.book.authors}`;
  let h = 5381;
  for (let i = 0; i < uri.length; i++) h = ((h * 33) ^ uri.charCodeAt(i)) >>> 0;
  return `cover-${safe(e.book.key)}-${h.toString(36)}`;
}
export const sudarFile = (mood: WidgetMood, tails: number) => `sudar-${mood}-${tails}.png`;

export function kept(name: string): Picture | undefined {
  try {
    const f = new File(`${pictureDir()}/${name}`);
    return f.exists && f.size ? (f.uri as Picture) : undefined;
  } catch {
    return undefined;
  }
}

/** The cover for the widget: the bundled one, else the file kept for it. */
export function coverOf(e: Entry): Picture | undefined {
  const uri = refCoverUri(e.book);
  return (uri && bundledCover(uri)) || kept(coverFile(e));
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

export function readingSnapshot(): Reading {
  const { today, streak, done, daysRead, tails } = progressNow();
  const goal = settings().dailyMinutes;
  const left = Math.max(1, Math.ceil((goal || 1) - today));
  // In step with what Sudar says on Home (ui/sudar.tsx, sudarLine).
  const [mood, day]: [WidgetMood, string] = done
    ? ['glad', streak > 1 ? `Day ${streak}, done` : 'Lit for today']
    : today > 0
      ? ['curious', `${left} more ${left === 1 ? 'minute' : 'minutes'} today`]
      : streak > 0
        ? ['waiting', `${days(streak)} lit so far`]
        : daysRead > 0
          ? ['out', 'Read to light Sudar']
          : ['asleep', 'Read to wake Sudar'];
  const locked = settings().lockOn;
  const e = locked ? undefined : readingNow()[0];
  return {
    locked,
    day,
    mood,
    sudar: kept(sudarFile(mood, tails)),
    book: e && { title: e.book.title, author: e.book.authors, line: progressLine(e), part: percentOf(e.percent) / 100, cover: coverOf(e) },
  };
}
