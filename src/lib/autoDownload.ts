import { requireOptionalNativeModule } from 'expo';
import { Paths } from 'expo-file-system';
import { AppState, Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

import { downloadEpisode, episodeKey, episodesDone, heardOf, isEpisodeDown, removeEpisode, type EpisodeDownload } from './episodes';
import { isQueued, nowPlaying, placeOf } from './player';
import { checkFollowed, following, onFollowing, showLater, type Episode } from './podcasts';
import { settings } from './settings';
import { whenShown } from './start';
import { storage } from './storage';

// New episodes on the phone by themselves, as Pocket Casts and Apple Podcasts do it: the newest few of each show
// followed that haven't been heard, within the room the reader gave them, on Wi-Fi unless they said otherwise. An
// episode that came this way goes again once it's heard, or once newer ones of its show take its place (never while
// it's begun or waiting in Up next); episodes the reader downloaded themselves are never touched.
// It runs while the app is open: a while after it starts, when it comes back to the front, and after a pull to
// refresh in Podcasts. (Android would let it run with the app closed only through a background-task library.)

type NetworkKind = { kind(): 'none' | 'metered' | 'unmetered' };
const net = requireOptionalNativeModule<NetworkKind>('NetworkKind');

/** The connection: unknown in the web preview or an older build (then Wi-Fi only can't be told, so it waits). */
export function connection(): 'none' | 'metered' | 'unmetered' | 'unknown' {
  try {
    return net?.kind() ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

const KEY = 'autoEpisodes';
/** The episodes that came by themselves, by key, with when. */
let mine: Record<string, number> = load();
type Status = { running: boolean; last: number; why: '' | 'wifi' | 'room' | 'phone' | 'offline' };
let status: Status = { running: false, last: 0, why: '' };
const listeners = new Set<() => void>();

function load(): Record<string, number> {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}
function keep() {
  try {
    storage.setItemSync(KEY, JSON.stringify(mine));
  } catch {
    // Holds for this session.
  }
}
function setStatus(patch: Partial<Status>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}

export function useAutoStatus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => status,
  );
}

/** Whether an episode on the phone came by itself (so it goes by itself too). */
export const cameByItself = (key: string) => key in mine;

/** The room taken by the episodes that came by themselves, in bytes. */
export function autoRoomUsed(done: Record<string, EpisodeDownload>): number {
  return Object.keys(mine).reduce((a, k) => a + (done[k]?.size ?? 0), 0);
}

const MB = 1024 * 1024;
/** Before it's downloaded an episode's size is a guess: about a megabyte a minute (128 kbps), never under 10 MB. */
const guess = (ep: Episode) => Math.max(10, ep.minutes || 30) * MB;
/** Room always left for the phone itself. */
const HEADROOM = 1024 * MB;
const DAYS = 21;

let queued: Promise<void> | null = null;

/** Bring the newest episodes down, and let go of the ones done with. Safe to call often: one run at a time. */
export function autoDownload(): Promise<void> {
  if (queued) return queued;
  queued = run().finally(() => {
    queued = null;
    setStatus({ running: false, last: Date.now() });
  });
  return queued;
}

async function run() {
  const s = settings();
  if (Platform.OS === 'web') return;
  tidy(s.autoEpisodes ? s.autoPerShow : 0);
  if (!s.autoEpisodes || !following().length) return setStatus({ why: '' });
  const c = connection();
  if (c === 'none') return setStatus({ why: 'offline' });
  if (s.autoWifiOnly && c !== 'unmetered') return setStatus({ why: 'wifi' });
  setStatus({ running: true, why: '' });

  // Each show's newest few, not heard, from the last three weeks.
  const since = Date.now() - DAYS * 24 * 3_600_000;
  await checkFollowed();
  const shows = await Promise.all(following().map((id) => showLater(id).catch(() => null)));
  const wanted = shows.flatMap((g) => (g ? g.episodes.filter((e) => e.date >= since && e.audio && !heardOf(e).done).slice(0, s.autoPerShow) : [])).sort((a, b) => b.date - a.date);
  // A show that didn't answer says nothing of its newest: its episodes stay.
  const answered = new Set(shows.flatMap((g, i) => (g ? [following()[i]!] : [])));
  tidy(s.autoPerShow, new Set(wanted.map(episodeKey)), answered);

  const room = s.autoRoomMB * MB;
  const done = episodesDone();
  let used = autoRoomUsed(done);
  for (const ep of wanted) {
    const key = episodeKey(ep);
    if (isEpisodeDown(key)) continue;
    if (used + guess(ep) > room) return setStatus({ why: 'room' });
    if (freeOnPhone() < HEADROOM + guess(ep)) return setStatus({ why: 'phone' });
    // Wi-Fi may have gone while it worked.
    if (s.autoWifiOnly && connection() !== 'unmetered') return setStatus({ why: 'wifi' });
    mine[key] = Date.now();
    keep();
    const ok = await downloadEpisode(ep);
    if (!ok) {
      delete mine[key];
      keep();
      continue;
    }
    used += episodesDone()[key]?.size ?? guess(ep);
  }
  // Over the room after all (a guess ran short): the oldest that came by themselves go first.
  if (used > room) {
    for (const [key] of Object.entries(mine).sort((a, b) => a[1] - b[1])) {
      if (used <= room) break;
      if (busyWith(key)) continue;
      used -= episodesDone()[key]?.size ?? 0;
      drop(key);
    }
  }
}

/** Episodes that came by themselves and are done with: heard, or no longer among their show's newest (`wanted`). */
function tidy(perShow: number, wanted?: Set<string>, answered?: Set<string>) {
  const done = episodesDone();
  for (const key of Object.keys(mine)) {
    const d = done[key];
    // Removed by the reader, or never arrived.
    if (!d) {
      if (Date.now() - mine[key]! > 3_600_000) delete mine[key];
      continue;
    }
    if (busyWith(key)) continue;
    if (heardOf(d.ep).done || perShow === 0 || (wanted && !wanted.has(key) && answered?.has(d.ep.showId))) drop(key);
  }
  keep();
}

/** Begun and not finished, playing now, or waiting in Up next: it stays. */
function busyWith(key: string) {
  if (nowPlaying()?.key === key || isQueued(key)) return true;
  const k = placeOf(key);
  return !!k && !k.done && k.time > 30;
}

function drop(key: string) {
  removeEpisode(key);
  delete mine[key];
  keep();
}

function freeOnPhone(): number {
  try {
    return Paths.availableDiskSpace;
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
}

/** Started once, by the root layout: a while after the app opens, each time it comes back after an hour away, and a
 * little after a show is followed or let go (a few taps in a row make one run). */
export function startAutoDownload() {
  if (Platform.OS === 'web') return;
  whenShown(() => void autoDownload(), 15_000);
  let soon: ReturnType<typeof setTimeout> | undefined;
  onFollowing(() => {
    if (!settings().autoEpisodes) return;
    clearTimeout(soon);
    soon = setTimeout(() => void autoDownload(), 4000);
  });
  AppState.addEventListener('change', (st) => {
    if (st === 'active' && Date.now() - status.last > 3_600_000) setTimeout(() => void autoDownload(), 5000);
  });
}
