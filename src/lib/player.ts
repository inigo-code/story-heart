import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { useSyncExternalStore } from 'react';

import { entry, setProgress, shelve, type BookRef } from './diary';
import { addMinutes } from './progress';
import { syncable, touch } from './sync';
import { storage } from './storage';

// The one player: audiobooks now, podcast episodes later (milestone 6). One thing plays at a time, in parts (an
// audiobook's sections, an episode's single file), with the place in each kept, so it carries on where it stopped.
// It plays on with the screen off and shows on the lock screen and in the notification (expo-audio's media session),
// with play, pause and skips. Listening counts minutes for the day and the streak, like reading, and moves an
// audiobook's progress in the diary.

export type Track = {
  url: string;
  title: string;
  secs: number;
  by?: string;
  /** Where this part starts inside its file, for chapters of one file (an M4B, an Audiobookshelf book). */
  start?: number;
};

export type Playable = {
  /** What it is, for its kept place: `lv:<LibriVox id>`, `ep:<feed>#<guid>`. */
  key: string;
  kind: 'audiobook' | 'episode';
  title: string;
  /** The author, or the show. */
  by: string;
  art?: string;
  /** The free book it is a recording of, for the diary and its page. */
  bookId?: string;
  /** The show it is from (an episode), for its page. */
  showId?: string;
  /** The diary's book, to move its progress. */
  book?: BookRef;
  /** Who read or made it, shown with it. */
  credit?: string;
  tracks: Track[];
};

type Kept = { index: number; time: number; at: number; done?: boolean };

export type PlayerState = {
  item: Playable | null;
  index: number;
  time: number;
  duration: number;
  playing: boolean;
  buffering: boolean;
  rate: number;
  /** When the sleep timer stops it (a time), or at the end of this part. */
  sleep: number | 'part' | null;
  /** Minutes until the sleep timer stops it, for showing. */
  sleepLeft: number | null;
};

const KEY = 'listening';
type Saved = { last: Playable | null; places: Record<string, Kept>; rate: number };

const saved: Saved = load();
let state: PlayerState = { item: saved.last, index: saved.last ? (saved.places[saved.last.key]?.index ?? 0) : 0, time: saved.last ? (saved.places[saved.last.key]?.time ?? 0) : 0, duration: 0, playing: false, buffering: false, rate: saved.rate, sleep: null, sleepLeft: null };
const listeners = new Set<() => void>();
const finishers = new Set<(item: Playable) => void>();

function load(): Saved {
  try {
    const raw = storage.getItemSync(KEY);
    if (raw) return { last: null, places: {}, rate: 1, ...(JSON.parse(raw) as Partial<Saved>) };
  } catch {
    // A fresh start.
  }
  return { last: null, places: {}, rate: 1 };
}

/** Places in free audiobooks and podcast episodes follow the reader to their other phones. A book from their own
 * Audiobookshelf keeps its place on that server instead. */
const shared = (key: string) => {
  if (!key.startsWith('abs:')) touch('place', key);
};

syncable('place', {
  read: (key) => saved.places[key],
  apply: (key, data) => {
    if (data) saved.places[key] = data as Kept;
    else delete saved.places[key];
    persist();
  },
  all: () => Object.fromEntries(Object.entries(saved.places).filter(([k]) => !k.startsWith('abs:')).map(([k, p]) => [k, p.at])),
});

function persist() {
  try {
    storage.setItemSync(KEY, JSON.stringify(saved));
  } catch {
    // Kept for this session.
  }
}

function set(patch: Partial<PlayerState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

let player: AudioPlayer | null = null;
/** Where to go once the part has loaded (seeking before it has does nothing on Android). */
let pendingSeek: number | null = null;
let loadedKey = '';
let loadedUrl = '';
const tickers = new Set<(s: PlayerState) => void>();

/** Called every few seconds while something plays, and when it pauses (a server takes the place back). */
export function onTick(f: (s: PlayerState) => void) {
  tickers.add(f);
  return () => void tickers.delete(f);
}

const startOf = (i = state.index) => state.item?.tracks[i]?.start ?? 0;
function ensurePlayer() {
  if (player) return player;
  setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => {});
  player = createAudioPlayer(null, { updateInterval: 500 });
  player.addListener('playbackStatusUpdate', onStatus);
  return player;
}

function onStatus(s: AudioStatus) {
  if (s.isLoaded && pendingSeek != null) {
    const at = pendingSeek;
    pendingSeek = null;
    if (at > 1) player?.seekTo(at).catch(() => {});
  }
  if (s.didJustFinish) return void partEnded();
  const item = state.item;
  const part = item?.tracks[state.index];
  // A chapter of the same file begins: on to it without loading anything.
  const next = item?.tracks[state.index + 1];
  if (part && next && next.url === part.url && next.start != null && pendingSeek == null && s.currentTime >= next.start) {
    if (state.sleep === 'part') {
      player?.pause();
      keep(true);
      return set({ playing: false, sleep: null, sleepLeft: null });
    }
    set({ index: state.index + 1 });
    showOnLockScreen();
  }
  const start = startOf();
  const own = item?.tracks[state.index];
  set({
    time: pendingSeek != null ? pendingSeek - start : Math.max(0, s.currentTime - start),
    duration: own?.start != null ? own.secs : s.duration || own?.secs || 0,
    playing: s.playing,
    buffering: s.isBuffering && s.playing,
  });
  if (!s.playing) tickers.forEach((t) => t(state));
}

function partEnded() {
  const item = state.item;
  if (!item) return;
  if (state.sleep === 'part') {
    keep(true);
    return set({ playing: false, sleep: null, sleepLeft: null });
  }
  // The file ended: on to the first part in another file.
  let i = state.index + 1;
  while (i < item.tracks.length && item.tracks[i]!.url === item.tracks[state.index]!.url) i++;
  if (i < item.tracks.length) return load_(i, 0, true);
  // The end: kept as heard, so it starts again from the top next time.
  saved.places[item.key] = { index: 0, time: 0, at: Date.now(), done: true };
  persist();
  shared(item.key);
  set({ playing: false, index: 0, time: 0 });
  finishers.forEach((f) => f(item));
}

function metadata() {
  const item = state.item!;
  const part = item.tracks[state.index];
  return { title: item.tracks.length > 1 && part ? part.title : item.title, artist: item.tracks.length > 1 ? item.title : item.by, albumTitle: item.by, artworkUrl: item.art };
}

function load_(index: number, time: number, play: boolean) {
  const item = state.item;
  const p = ensurePlayer();
  if (!item) return;
  const part = item.tracks[index];
  if (!part) return;
  set({ index, time, duration: part.secs, buffering: play });
  loadedKey = `${item.key}#${index}`;
  const at = (part.start ?? 0) + time;
  if (loadedUrl === part.url && p.isLoaded) {
    // Another chapter of the file already loaded: only a seek.
    p.seekTo(at).catch(() => {});
  } else {
    pendingSeek = at;
    loadedUrl = part.url;
    p.replace({ uri: part.url });
  }
  p.setPlaybackRate(state.rate);
  showOnLockScreen();
  if (play) p.play();
  keep();
}

function showOnLockScreen() {
  try {
    player?.setActiveForLockScreen(true, metadata(), { showSeekBackward: true, showSeekForward: true });
  } catch {
    // The web preview has no lock screen.
  }
}

/** Keep the place in what's playing (every few seconds while it plays, and on pause). */
function keep(force = false) {
  const item = state.item;
  if (!item) return;
  const old = saved.places[item.key];
  if (!force && old && old.index === state.index && Math.abs(old.time - state.time) < 4) return;
  saved.places[item.key] = { index: state.index, time: Math.floor(state.time), at: Date.now() };
  saved.last = item;
  persist();
  shared(item.key);
}

/** How far through the whole thing, 0 to 1, by time. */
export function fractionOf(s: PlayerState = state) {
  const item = s.item;
  if (!item) return 0;
  const total = item.tracks.reduce((a, t) => a + t.secs, 0);
  if (!total) return item.tracks.length ? s.index / item.tracks.length : 0;
  const before = item.tracks.slice(0, s.index).reduce((a, t) => a + t.secs, 0);
  return Math.min(1, (before + s.time) / total);
}

// Every five seconds of playing: minutes for the day, the place kept, the sleep timer, and the diary.
let carry = 0;
let sinceDiary = 0;
setInterval(() => {
  if (state.sleep && typeof state.sleep === 'number' && Date.now() >= state.sleep) {
    player?.pause();
    set({ sleep: null, sleepLeft: null, playing: false });
    keep(true);
    return;
  }
  if (typeof state.sleep === 'number') {
    const left = Math.max(1, Math.round((state.sleep - Date.now()) / 60_000));
    if (left !== state.sleepLeft) set({ sleepLeft: left });
  }
  if (!state.playing || !state.item) return;
  carry += 5;
  if (carry >= 60) {
    const m = Math.floor(carry / 60);
    carry -= m * 60;
    addMinutes(m, state.item.kind === 'episode' ? 'podcast' : 'book');
  }
  keep();
  tickers.forEach((t) => t(state));
  sinceDiary += 5;
  const book = state.item.book;
  if (book && sinceDiary >= 30) {
    sinceDiary = 0;
    const e = entry(book.key);
    if (e && e.shelf === 'reading') setProgress(book.key, { percent: Math.min(0.99, Math.max(e.percent ?? 0, fractionOf())) });
  }
}, 5000);

/** Play something: from where it was left, or a given part. */
export function play(item: Playable, from?: { index: number; time?: number }) {
  const kept = saved.places[item.key];
  const at = from ?? (kept && !kept.done ? { index: kept.index, time: kept.time } : { index: 0, time: 0 });
  const same = state.item?.key === item.key && loadedKey === `${item.key}#${at.index}`;
  state = { ...state, item };
  saved.last = item;
  if (item.book) {
    const e = entry(item.book.key);
    if (!e || e.shelf === 'want') shelve(item.book, 'reading');
  }
  if (same && !from) {
    player?.play();
    return;
  }
  load_(at.index, at.time ?? 0, true);
}

export function toggle() {
  const item = state.item;
  if (!item) return;
  if (!player || !loadedKey.startsWith(`${item.key}#`)) return play(item);
  if (state.playing) {
    player.pause();
    set({ playing: false });
    keep(true);
  } else player.play();
}

export function seekTo(secs: number) {
  if (!player || !state.item) return;
  const t = Math.max(0, Math.min(secs, (state.duration || Infinity) - 1));
  set({ time: t });
  player.seekTo(startOf() + t).catch(() => {});
}

export const seekBy = (secs: number) => seekTo(state.time + secs);

/** Go to a part (a chapter), from its start. */
export function skipTo(index: number) {
  if (!state.item || index < 0 || index >= state.item.tracks.length) return;
  load_(index, 0, true);
}

export function setRate(rate: number) {
  saved.rate = rate;
  persist();
  player?.setPlaybackRate(rate);
  set({ rate });
}

/** Stop after so many minutes, at the end of this part, or never (null). */
export function setSleep(min: number | 'part' | null) {
  set({ sleep: min === null || min === 'part' ? min : Date.now() + min * 60_000, sleepLeft: typeof min === 'number' ? min : null });
}

/** Stop and put it away (the mini player goes). Its place stays kept. */
export function stop() {
  keep(true);
  player?.pause();
  try {
    player?.clearLockScreenControls();
  } catch {
    // No lock screen on the web.
  }
  saved.last = null;
  persist();
  tickers.forEach((t) => t({ ...state, playing: false }));
  loadedKey = '';
  loadedUrl = '';
  set({ item: null, playing: false });
}

/** Where something was left: its part and time, and whether it was heard to the end. */
export const placeOf = (key: string): Kept | undefined => saved.places[key];

/** Called with what finished, when the last part ends (the app asks how the book was). */
export function onFinished(f: (item: Playable) => void) {
  finishers.add(f);
  return () => void finishers.delete(f);
}

export function usePlayer() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export const SPEEDS = [0.8, 1, 1.2, 1.5, 1.8, 2];
