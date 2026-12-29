import { useSyncExternalStore } from 'react';

import type { ReaderLook } from '@/reader/look';
import { READER_LOOK } from '@/reader/look';

import { joinFields } from './joins';
import { storage } from './storage';
import { syncable, touch } from './sync';

// Settings and small state, kept in one JSON value and read synchronously at start, so every screen sees the same
// thing. The diary itself lives in SQLite (from milestone 1), never here.

export type Settings = {
  /** The welcome has been seen and answered (or skipped). */
  onboarded: boolean;
  /** The free library's languages: English, and Tamil unless the reader turns Tamil books off (You → Languages). */
  langs: ('ta' | 'en')[];
  /** Tamil lines in StoryLines (its shelves, For you, Line of the day and the line as the app opens). */
  tamilLines: boolean;
  /** What the reader likes, from the welcome. Shapes the home's picks. */
  interests: string[];
  /** Minutes a day the reader means to read or listen; 0 hides the daily ring. */
  dailyMinutes: number;
  /** The yearly goal in books; 0 until the reader sets one. */
  goal: number;
  /** The gentle reading reminder, off on a fresh install. */
  reminderOn: boolean;
  /** Minutes after midnight. */
  reminderMinutes: number;
  /** The reminder names the book being read and how far along it is (else it says only "a few pages?"). */
  reminderBook: boolean;
  /** Notes from friends (friendNotes.ts): off until turned on. */
  friendNotes: boolean;
  lockOn: boolean;
  /** Seconds in the background before App lock asks again (0: every time). */
  lockAfter: number;
  /** The last What's new the reader has seen (WHATS_NEW.id). 0 on a fresh install, which shows none. */
  seenWhatsNew: number;
  /** Set once the app has opened before, so a fresh install doesn't greet with What's new. */
  opened: boolean;
  /** Check for over-the-air updates at launch and on each return (src/ui/updates.tsx). */
  updateCheck: boolean;
  /** The reader's page: theme, type size, family, spacing, pages or scroll. */
  reader: ReaderLook;
  /** The app's look: as the phone has it, or always light or dark. Read at start by ui/theme.ts. */
  appearance: 'system' | 'light' | 'dark';
  /** New episodes of the shows followed come down by themselves (autoDownload.ts). */
  autoEpisodes: boolean;
  /** How many of each show's newest, not yet heard, are kept on the phone. */
  autoPerShow: number;
  /** The room they may take, in MB. */
  autoRoomMB: number;
  /** Only on Wi-Fi (an unmetered connection), never on mobile data. */
  autoWifiOnly: boolean;
  /** A line from StoryLines each time the app opens on Home (ui/storyLines.tsx). */
  openingLine: boolean;
};

const DEFAULTS: Settings = {
  onboarded: false,
  langs: ['en', 'ta'],
  tamilLines: true,
  interests: [],
  dailyMinutes: 15,
  goal: 0,
  reminderOn: false,
  reminderMinutes: 21 * 60,
  reminderBook: true,
  friendNotes: false,
  lockOn: false,
  lockAfter: 60,
  seenWhatsNew: 0,
  opened: false,
  updateCheck: true,
  reader: READER_LOOK,
  appearance: 'system',
  autoEpisodes: false,
  autoPerShow: 2,
  autoRoomMB: 1024,
  autoWifiOnly: true,
  openingLine: true,
};

const KEY = 'settings';

/** The languages of StoryLines' lines, from the Tamil lines switch. */
export const lineLangs = (s: Pick<Settings, 'tamilLines'>): ('en' | 'ta')[] => (s.tamilLines ? ['en', 'ta'] : ['en']);
let value: Settings = load();
const listeners = new Set<() => void>();

function load(): Settings {
  try {
    const raw = storage.getItemSync(KEY);
    if (!raw) return { ...DEFAULTS };
    const saved = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULTS, ...saved, reader: { ...READER_LOOK, ...saved.reader } };
  } catch {
    return { ...DEFAULTS };
  }
}

export const settings = () => value;

const goals = () => ({ goal: value.goal, dailyMinutes: value.dailyMinutes });

export function setSettings(patch: Partial<Settings>) {
  const was = goals();
  value = { ...value, ...patch };
  try {
    storage.setItemSync(KEY, JSON.stringify(value));
  } catch {
    // Settings that can't be saved still hold for this session.
  }
  listeners.forEach((l) => l());
  if ('goal' in patch || 'dailyMinutes' in patch) touch('prefs', 'reading', was);
}

// The reading goals follow the reader to their other phones; every other setting stays with this phone.
syncable('prefs', {
  read: (id) => (id === 'reading' ? goals() : undefined),
  apply: (id, data) => {
    const d = data as { goal?: number; dailyMinutes?: number } | null;
    if (id === 'reading' && d) setSettings({ goal: d.goal ?? value.goal, dailyMinutes: d.dailyMinutes ?? value.dailyMinutes });
  },
  // Goals set before signing in count as old, so an account's own goals win on a new phone.
  all: () => ({ reading: 1 }),
  join: joinFields,
});

/** Called after a setting changes. */
export function onSettings(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => value,
    () => value,
  );
}
