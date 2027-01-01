import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { entry, setProgress, shelve, type BookRef } from './diary';
import { UA } from './net';
import { connection } from './network';
import { addMinutes } from './progress';
import { flushSaves } from './saveSoon';
import { syncable, touch } from './sync';
import { whenShown } from './start';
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
  /** An episode's notes, as plain text. */
  about?: string;
  /** When an episode came out. */
  date?: number;
  tracks: Track[];
};

/** A moment the listener marked, to come back to (as the audiobook apps' bookmarks). */
export type Clip = { index: number; time: number; at: number };

/** The place kept in each thing heard, with its marked moments (synced with the place). */
type Kept = { index: number; time: number; at: number; done?: boolean; clips?: Clip[] };

const withClips = (key: string, p: Kept): Kept => {
  const clips = saved.places[key]?.clips;
  return clips?.length ? { ...p, clips } : p;
};

export type PlayerState = {
  item: Playable | null;
  index: number;
  time: number;
  duration: number;
  /** Playing, or asked to and on its way (loading): what the play button shows. */
  playing: boolean;
  /** Loading or waiting for the network while it should be playing. */
  buffering: boolean;
  /** The part couldn't be played (the source didn't answer, or the file is broken); cleared by the next try. */
  failed: boolean;
  rate: number;
  /** When the sleep timer stops it (a time), or at the end of this part. */
  sleep: number | 'part' | null;
  /** Minutes until the sleep timer stops it, for showing. */
  sleepLeft: number | null;
  /** Counts each time places are marked heard or not, so lists showing "Heard" redraw. */
  marks: number;
  /** What plays after this, in order (Up next, as the podcast apps have it). */
  queue: Playable[];
};

const KEY = 'listening';
type Saved = { last: Playable | null; places: Record<string, Kept>; rate: number; queue?: Playable[] };

const saved: Saved = load();
let state: PlayerState = { item: saved.last, index: saved.last ? (saved.places[saved.last.key]?.index ?? 0) : 0, time: saved.last ? (saved.places[saved.last.key]?.time ?? 0) : 0, duration: 0, playing: false, buffering: false, failed: false, rate: saved.rate, sleep: null, sleepLeft: null, marks: 0, queue: saved.queue ?? [] };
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
    const was = saved.places[key];
    if (data) saved.places[key] = data as Kept;
    else delete saved.places[key];
    persistSoon();
    const now = saved.places[key];
    // Heard further on another phone: what waits paused in the mini player here picks up from there. (Left alone, Play
    // went on from this phone's old place and then sent that back as the newest.)
    const moved = !!was?.done !== !!now?.done || was?.index !== now?.index || Math.abs((was?.time ?? 0) - (now?.time ?? 0)) > 4;
    if (!moved) return;
    if (key === state.item?.key && !state.playing) movePaused(now);
    marksSoon();
  },
  all: () => Object.fromEntries(Object.entries(saved.places).filter(([k]) => !k.startsWith('abs:')).map(([k, p]) => [k, p.at])),
});

/** The lists saying "Heard" and "20 min left" redraw once after a sync brings many places, not once for each. */
let marking: ReturnType<typeof setTimeout> | null = null;
function marksSoon() {
  marking ??= setTimeout(() => {
    marking = null;
    set({ marks: state.marks + 1 });
  }, 50);
}

// Everything heard is one record (places, Up next with its episodes' notes): written whole at each pause, skip and
// change, but while something plays at most every half minute, and at once when the app goes behind another (Android
// may close it then). Written every five seconds, it was the phone's busiest work while listening.
const SOON = 30_000;
let lastWrite = 0;
let writeLater: ReturnType<typeof setTimeout> | null = null;
function persist() {
  if (writeLater) clearTimeout(writeLater);
  writeLater = null;
  lastWrite = Date.now();
  try {
    storage.setItemSync(KEY, JSON.stringify(saved));
  } catch {
    // Kept for this session.
  }
}
function persistSoon() {
  if (writeLater) return;
  writeLater = setTimeout(persist, Math.max(0, lastWrite + SOON - Date.now()));
}
AppState.addEventListener('change', (st) => {
  if (st !== 'active' && writeLater) persist();
});

function set(patch: Partial<PlayerState>) {
  // The player reports twice a second, paused or not: nothing changed, nothing to draw.
  if ((Object.keys(patch) as (keyof PlayerState)[]).every((k) => Object.is(state[k], patch[k]))) return;
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

let player: AudioPlayer | null = null;
/** Where to go once the part has loaded (seeking before it has does nothing on Android). */
let pendingSeek: number | null = null;
let loadedKey = '';
let loadedUrl = '';
/** The listener asked it to play, and when: until it does, the button shows it coming (a part can take seconds to
 * start), not a Play button that seems to have done nothing. */
let wanted = false;
let wantedAt = 0;
function want(on: boolean) {
  wanted = on;
  wantedAt = Date.now();
}
const tickers = new Set<(s: PlayerState) => void>();

/** Called every few seconds while something plays, and when it pauses (a server takes the place back). */
export function onTick(f: (s: PlayerState) => void) {
  tickers.add(f);
  return () => void tickers.delete(f);
}

const startOf = (i = state.index) => state.item?.tracks[i]?.start ?? 0;

// ---------- Starting quickly ----------
// Most free audio is reached through a redirect or two (archive.org sends each file to one of its servers, podcasts
// pass through download counters), each a round trip before the first sound. The address it lands on is found ahead,
// while the reader looks at the book or the player, and kept a while, so play goes straight to the file.

const landed = new Map<string, { url: string; at: number }>();
const LANDED_FOR = 20 * 60_000;

function resolve(url: string | undefined): Promise<void> {
  // A home server's address carries its token and doesn't redirect.
  if (!url || !/^https:/i.test(url) || /[?&]token=/.test(url) || Platform.OS === 'web') return Promise.resolve();
  const had = landed.get(url);
  if (had && Date.now() - had.at < LANDED_FOR) return Promise.resolve();
  landed.set(url, { url, at: Date.now() });
  const c = new AbortController();
  return fetch(url, { headers: { ...UA, Range: 'bytes=0-1' }, signal: c.signal })
    .then((res) => {
      c.abort();
      if (res.ok && res.url && res.url !== url) landed.set(url, { url: res.url, at: Date.now() });
    })
    .catch(() => {
      landed.delete(url);
    });
}

/** Where to load a part from: the address its redirects land on, when that was found lately. */
function sourceOf(url: string) {
  const l = landed.get(url);
  return l && Date.now() - l.at < LANDED_FOR ? l.url : url;
}

/** Get ready to play something soon (a book page with an audiobook, the next in Up next): its part found ahead. */
export function warm(item: Playable | null | undefined) {
  if (!item) return;
  const kept = saved.places[item.key];
  void resolve(item.tracks[kept && !kept.done ? kept.index : 0]?.url);
}

function ensurePlayer() {
  if (player) return player;
  setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => {});
  player = createAudioPlayer(null, { updateInterval: 500 });
  player.addListener('playbackStatusUpdate', onStatus);
  return player;
}

function onStatus(s: AudioStatus) {
  if (s.error) {
    // Never the source's own words on screen: the player says plainly that this part didn't come. The next try goes
    // through the part's own address again, in case the one it landed on has moved.
    const failedUrl = state.item?.tracks[state.index]?.url;
    if (failedUrl) landed.delete(failedUrl);
    // Not asked to play (made ready at start, or paused): nothing to say yet; Play loads it afresh.
    if (!wanted) {
      loadedKey = '';
      loadedUrl = '';
      return set({ buffering: false });
    }
    // Downloaded since it began to stream (or taken off the phone since): on from where it is now, without a stop.
    if (state.item && renew(state.item) !== state.item) return load_(state.index, state.time, true);
    want(false);
    return set({ playing: false, buffering: false, failed: true });
  }
  if (s.isLoaded && pendingSeek != null) {
    const at = pendingSeek;
    pendingSeek = null;
    if (at > 1) player?.seekTo(at).catch(() => {});
  }
  if (s.didJustFinish) return void partEnded();
  // Played again from the lock screen after the sleep timer's time went by while it was paused: the timer is over.
  if (s.playing && !state.playing && typeof state.sleep === 'number' && Date.now() >= state.sleep) set({ sleep: null, sleepLeft: null });
  const item = state.item;
  const part = item?.tracks[state.index];
  // A chapter of the same file begins: on to it without loading anything.
  const next = item?.tracks[state.index + 1];
  if (part && next && next.url === part.url && next.start != null && pendingSeek == null && s.currentTime >= next.start) {
    if (state.sleep === 'part') {
      player?.pause();
      want(false);
      keep(true);
      return set({ playing: false, sleep: null, sleepLeft: null });
    }
    set({ index: state.index + 1 });
    showOnLockScreen();
  }
  // Loaded and still, though asked to play, a moment after asking: the phone paused it (a call, headphones out).
  if (wanted && s.isLoaded && !s.isBuffering && !s.playing && Date.now() - wantedAt > 1500) want(false);
  const coming = wanted && !s.playing && (!s.isLoaded || s.isBuffering || Date.now() - wantedAt <= 1500);
  const start = startOf();
  const own = item?.tracks[state.index];
  set({
    time: pendingSeek != null ? pendingSeek - start : Math.max(0, (s.currentTime || 0) - start),
    duration: own?.start != null ? own.secs : s.duration || own?.secs || 0,
    playing: s.playing || coming,
    buffering: coming || (s.isBuffering && s.playing),
  });
  if (s.playing) beat();
  // Told once when it stops playing (a server takes the place back), not at every report while it stays paused: the
  // player reports twice a second, and each told an Audiobookshelf server the place again.
  const still = !s.playing && !coming;
  if (still && !pausedTold) {
    // Paused from the lock screen or by a call, its place is kept now too. (One just heard to its end stays heard.)
    if (item && pendingSeek == null && !saved.places[item.key]?.done) keep(true);
    tickers.forEach((t) => t(state));
  }
  pausedTold = still;
}
let pausedTold = true;

/** What plays after this one: the first in Up next or, with no connection, the first of them that's on the phone. */
function nextUp(): Playable | undefined {
  const here = connection() === 'none' ? state.queue.find((q) => /^file:/i.test(renew(q).tracks[0]?.url ?? '')) : undefined;
  return here ?? state.queue[0];
}

function partEnded() {
  const item = state.item;
  if (!item) return;
  // Stop here: asked to at the end of this part, or the sleep timer's time came in its last moments.
  const sleeping = state.sleep === 'part' || (typeof state.sleep === 'number' && Date.now() >= state.sleep);
  // The file ended: on to the first part in another file.
  let i = state.index + 1;
  while (i < item.tracks.length && item.tracks[i]!.url === item.tracks[state.index]!.url) i++;
  if (i < item.tracks.length) {
    if (!sleeping) return load_(i, 0, true);
    // The next part waits at its start: Play on a file standing at its end does nothing.
    endFade();
    player?.pause();
    want(false);
    set({ playing: false, buffering: false, sleep: null, sleepLeft: null });
    load_(i, 0, false);
    showOnLockScreen();
    return persist();
  }
  // The end: kept as heard, so it starts again from the top next time.
  saved.places[item.key] = withClips(item.key, { index: 0, time: 0, at: Date.now(), done: true });
  persist();
  shared(item.key);
  want(false);
  set({ playing: false, buffering: false, index: 0, time: 0 });
  finishers.forEach((f) => f(item));
  // Up next: on to the next one. A sleep timer with time left goes on through it; with nothing left to play, it's over.
  const next = nextUp();
  if (next && !sleeping) return play(next);
  endFade();
  if (state.sleep !== null) set({ sleep: null, sleepLeft: null });
}

function metadata() {
  const item = state.item!;
  const part = item.tracks[state.index];
  return { title: item.tracks.length > 1 && part ? part.title : item.title, artist: item.tracks.length > 1 ? item.title : item.by, albumTitle: item.by, artworkUrl: item.art };
}

/** Where an item's parts are now: an episode downloaded since it was queued plays from the phone, and one whose
 * download was removed streams again (episodes.ts knows). */
let renew: (item: Playable) => Playable = (item) => item;
export function renewWith(f: (item: Playable) => Playable) {
  renew = f;
}

function load_(index: number, time: number, play: boolean) {
  if (state.item) {
    const now = renew(state.item);
    if (now !== state.item) state = { ...state, item: now };
  }
  const item = state.item;
  const p = ensurePlayer();
  if (!item) return;
  const part = item.tracks[index];
  if (!part) return;
  if (play) want(true);
  set({ index, time, duration: part.secs, playing: play || state.playing, buffering: play, failed: false });
  loadedKey = `${item.key}#${index}`;
  const at = (part.start ?? 0) + time;
  if (loadedUrl === part.url && p.isLoaded) {
    // Another chapter of the file already loaded: only a seek.
    p.seekTo(at).catch(() => {});
  } else {
    pendingSeek = at;
    loadedUrl = part.url;
    p.replace({ uri: sourceOf(part.url) });
  }
  p.setPlaybackRate(state.rate);
  // Made ready without playing (at start), it stays off the lock screen until it plays.
  if (play) {
    showOnLockScreen();
    p.play();
  }
  keep();
  // What comes after is found ahead too: the next part, else the first in Up next.
  const next = item.tracks.slice(index + 1).find((t) => t.url !== part.url);
  if (next) void resolve(next.url);
  else warm(state.queue[0]);
}

// What was playing when the app last closed is made ready a moment after the first page is on screen (found, loaded
// and at its place, not playing), so the mini player's Play starts at once. After the splash's fade, not during it.
if (Platform.OS !== 'web' && state.item) {
  whenShown(() => {
    const url = state.item?.tracks[state.index]?.url;
    void resolve(url).then(() => {
      if (state.item && !loadedKey && !state.playing) load_(state.index, state.time, false);
    });
  }, 1200);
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
  saved.places[item.key] = withClips(item.key, { index: state.index, time: Math.floor(state.time), at: Date.now() });
  const changed = saved.last !== item;
  saved.last = item;
  if (force || changed) persist();
  else persistSoon();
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

// Every five seconds of playing (`beat`): minutes for the day, the place kept, the sleep timer, and the diary.
let carry = 0;
let sinceDiary = 0;

/** The sleep timer's end: paused, its place kept, the timer off. */
function sleepNow() {
  player?.pause();
  endFade();
  want(false);
  set({ sleep: null, sleepLeft: null, playing: false, buffering: false });
  keep(true);
}

// The sleep timer lets the voice fall away over its last seconds rather than cutting it off mid-word, as the
// audiobook apps do; the volume comes back once it has paused, or if the timer is turned off.
const FADE = 8000;
let fading: ReturnType<typeof setInterval> | null = null;
let faded = false;
function fade() {
  if (typeof state.sleep !== 'number' || !state.playing) return endFade();
  const left = state.sleep - Date.now();
  if (left <= 0) return sleepNow();
  if (left > FADE || !player) return;
  faded = true;
  player.volume = left / FADE;
  // Ten steps a second while the app is in front; behind, the player's own reports make the steps (twice a second).
  fading ??= setInterval(fade, 100);
}
function endFade() {
  if (fading) clearInterval(fading);
  fading = null;
  if (faded && player) player.volume = 1;
  faded = false;
}

// Android holds every timer of the app while it's behind another or the screen is off, which is how most listening
// goes: then no sleep timer ran out, no minute counted for the day and no place was kept until the app was opened
// again. The player's own reports still come, twice a second while it plays, so the clock runs from those too.
const BEAT = 5000;
let beatAt = Date.now();
function beat() {
  const now = Date.now();
  if (typeof state.sleep === 'number') {
    if (now >= state.sleep) return sleepNow();
    if (state.playing && state.sleep - now <= FADE) fade();
    const left = Math.max(1, Math.round((state.sleep - now) / 60_000));
    if (left !== state.sleepLeft) set({ sleepLeft: left });
  }
  const since = now - beatAt;
  // (A little early counts: two timers of five seconds never fall quite together.)
  if (since < BEAT - 100) return;
  beatAt = now;
  // Written by a timer as a rule; with the timers held, from here.
  if (writeLater && now - lastWrite >= SOON + 1000) {
    persist();
    flushSaves();
  }
  // Loading isn't listening.
  if (!state.playing || state.buffering || !state.item) return;
  // After a gap with no report (paused, or nothing playing) only one beat's worth was heard.
  const heardFor = since > BEAT * 2 ? BEAT / 1000 : since / 1000;
  carry += heardFor;
  if (carry >= 60) {
    const m = Math.floor(carry / 60);
    carry -= m * 60;
    addMinutes(m, state.item.kind === 'episode' ? 'podcast' : 'book');
  }
  keep();
  tickers.forEach((t) => t(state));
  sinceDiary += heardFor;
  const book = state.item.book;
  if (book && sinceDiary >= 30) {
    sinceDiary = 0;
    const e = entry(book.key);
    const heard = fractionOf();
    if (e && e.shelf === 'reading') setProgress(book.key, { percent: Math.min(0.99, Math.max(e.percent ?? 0, heard)), heard });
  }
}
setInterval(beat, BEAT);

/** Seconds to go back on picking up after a pause, as BookPlayer and Smart AudioBook Player do, so the thread of what was
 * being said comes back: none after a short pause, 5 after a minute, 15 after a quarter of an hour, 30 after an hour. */
function rewindFor(key: string): number {
  const k = saved.places[key];
  if (!k || k.done) return 0;
  const away = Date.now() - k.at;
  return away >= 3_600_000 ? 30 : away >= 900_000 ? 15 : away >= 60_000 ? 5 : 0;
}

/** Play something: from where it was left, or a given part. */
export function play(item: Playable, from?: { index: number; time?: number }) {
  // What was playing keeps its exact place, not the one kept up to five seconds before.
  // (Not one just heard to its end, which Up next moves on from: it stays marked heard.)
  if (state.item && state.item.key !== item.key && loadedKey && !saved.places[state.item.key]?.done) keep(true);
  if (state.queue.some((q) => q.key === item.key)) setQueue(state.queue.filter((q) => q.key !== item.key));
  const kept = saved.places[item.key];
  const back = from || (state.item?.key === item.key && state.playing) ? 0 : rewindFor(item.key);
  const at = from ?? (kept && !kept.done ? { index: kept.index, time: Math.max(0, kept.time - back) } : { index: 0, time: 0 });
  // Heard to the end, it starts again from the top, wherever the loaded file stands (at its end, or where it was paused);
  // after a long pause it goes back a little first.
  const same = state.item?.key === item.key && loadedKey === `${item.key}#${at.index}` && !kept?.done && !back;
  state = { ...state, item };
  saved.last = item;
  if (item.book) {
    const e = entry(item.book.key);
    if (!e || e.shelf === 'want') shelve(item.book, 'reading');
  }
  if (same && !from && !state.failed) {
    showOnLockScreen();
    player?.play();
    want(true);
    set({ item, playing: true });
    return;
  }
  // After a failure the part loads again from the start of its file, not from what the player kept.
  if (state.failed) loadedUrl = '';
  load_(at.index, at.time ?? 0, true);
}

export function toggle() {
  const item = state.item;
  if (!item) return;
  if (!player || !loadedKey.startsWith(`${item.key}#`)) return play(item);
  if (!state.playing && saved.places[item.key]?.done) return play(item);
  if (state.failed) {
    loadedUrl = '';
    return load_(state.index, state.time, true);
  }
  if (state.playing) {
    player.pause();
    want(false);
    set({ playing: false, buffering: false });
    keep(true);
  } else {
    // After a long pause, a few seconds back first.
    const back = rewindFor(item.key);
    if (back && state.time > 1) {
      const at = Math.max(0, state.time - back);
      player.seekTo(startOf() + at).catch(() => {});
      set({ time: at });
    }
    // Shown as playing at once; the player's own update follows within half a second.
    showOnLockScreen();
    player.play();
    want(true);
    set({ playing: true });
  }
}

export function seekTo(secs: number) {
  if (!player || !state.item) return;
  const t = Math.max(0, Math.min(secs, (state.duration || Infinity) - 1));
  set({ time: t });
  // A place moved while paused is kept at once, as if the app closes now it opens there.
  // While it plays, a moment later: several taps on 30 seconds are one place, and closing the app then doesn't lose them.
  if (!state.playing) keep(true);
  else {
    keep();
    if (writeLater) clearTimeout(writeLater);
    writeLater = setTimeout(persist, 1500);
  }
  // Before the part has loaded, a seek does nothing on Android: it waits for the load instead.
  if (pendingSeek != null || !player.isLoaded) pendingSeek = startOf() + t;
  else player.seekTo(startOf() + t).catch(() => {});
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
  endFade();
  set({ sleep: min === null || min === 'part' ? min : Date.now() + min * 60_000, sleepLeft: typeof min === 'number' ? min : null });
}

/** Stop and put it away (the mini player goes). Its place stays kept. */
export function stop() {
  keep(true);
  // A sleep timer belongs to what was playing: put away, it doesn't stop the next thing an hour later.
  endFade();
  if (state.sleep !== null) set({ sleep: null, sleepLeft: null });
  player?.pause();
  want(false);
  try {
    player?.clearLockScreenControls();
  } catch {
    // No lock screen on the web.
  }
  // Let the player go too: Android keeps a media card in the notifications for as long as a player holds something,
  // even with the lock screen's controls cleared. The next Play makes a new one.
  try {
    player?.remove();
  } catch {
    // Already gone.
  }
  player = null;
  saved.last = null;
  persist();
  tickers.forEach((t) => t({ ...state, playing: false }));
  loadedKey = '';
  loadedUrl = '';
  set({ item: null, playing: false, buffering: false, failed: false });
}

/** Where something was left: its part and time, and whether it was heard to the end. */
export const placeOf = (key: string): Kept | undefined => saved.places[key];

/** Every kept place: what was begun and when, for Continue listening. */
export const places = (): Record<string, Kept> => saved.places;

/** The one in the mini player, paused, takes a new place: it starts from there next time, not from where the loaded
 * file stands. */
function movePaused(p: Kept | undefined) {
  loadedKey = '';
  set({ index: p && !p.done ? p.index : 0, time: p && !p.done ? p.time : 0 });
}

/** Mark things heard to the end (or not heard, from the start). What's playing now is left as it is; what's paused in
 * the mini player is marked too. */
export function markHeard(keys: string[], heard: boolean) {
  for (const k of keys) {
    const current = k === state.item?.key;
    if (current && state.playing) continue;
    if (heard) saved.places[k] = withClips(k, { index: 0, time: 0, at: Date.now(), done: true });
    else delete saved.places[k];
    if (current) movePaused(saved.places[k]);
    shared(k);
  }
  persist();
  set({ marks: state.marks + 1 });
}

/** Put places back as they were (an Undo). What's playing now is left as it is. */
export function putPlaces(before: Record<string, Kept | undefined>) {
  for (const [k, p] of Object.entries(before)) {
    const current = k === state.item?.key;
    if (current && state.playing) continue;
    if (p) saved.places[k] = p;
    else delete saved.places[k];
    if (current) movePaused(p);
    shared(k);
  }
  persist();
  set({ marks: state.marks + 1 });
}

/** Called with what finished, when the last part ends (the app asks how the book was). */
export function onFinished(f: (item: Playable) => void) {
  finishers.add(f);
  return () => void finishers.delete(f);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The whole state, for the player page and the mini player: they re-render with every update (twice a second). */
export function usePlayer() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** One value from the state, re-rendering only when it changes. `pick` returns a primitive or a kept object (`item`):
 * pages and rows that only need what is playing must use this, or each re-renders twice a second while audio plays. */
/** The state as `usePlayer`, but redrawn only when something other than the place in the part changes (play, pause,
 * a new part, Up next): for pages whose time-keeping pieces each read `usePlayer` themselves. */
let quietOf: PlayerState = state;
const quiet = () => {
  const q = quietOf;
  if (q === state) return q;
  for (const k of Object.keys(state) as (keyof PlayerState)[]) if (k !== 'time' && k !== 'duration' && !Object.is(q[k], state[k])) return (quietOf = state);
  return q;
};
export function usePlayerQuiet() {
  return useSyncExternalStore(subscribe, quiet, quiet);
}

export function usePlayerWith<T>(pick: (s: PlayerState) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state), () => pick(state));
}

export const SPEEDS = [0.8, 1, 1.2, 1.5, 1.8, 2];

function setQueue(queue: Playable[]) {
  saved.queue = queue;
  persist();
  set({ queue });
  touch('queue', 'next');
}

/** Up next as it is. */
export const upNext = () => state.queue;
/** Whether something is playing (its minutes are being counted), read outside React. */
export const isPlaying = () => state.playing && !state.buffering;
/** What's in the player now, read outside React. */
export const nowPlaying = () => state.item;

/** Up next as another phone has it (sync); what's playing here isn't put in it again. */
export function replaceQueue(queue: Playable[]) {
  saved.queue = queue.filter((q) => q.key !== state.item?.key);
  persist();
  set({ queue: saved.queue });
}

/** Add to Up next: to play after this one, or at the end. Already there, it moves. Nothing playing, it plays. */
export function queueAdd(item: Playable, where: 'next' | 'last'): 'playing' | 'queued' {
  if (!state.item || state.item.key === item.key) {
    play(item);
    return 'playing';
  }
  const rest = state.queue.filter((q) => q.key !== item.key);
  setQueue(where === 'next' ? [item, ...rest] : [...rest, item]);
  return 'queued';
}

export function queueRemove(key: string) {
  setQueue(state.queue.filter((q) => q.key !== key));
}

/** Move one up (-1) or down (1) in Up next. */
export function queueMove(key: string, by: -1 | 1) {
  const q = [...state.queue];
  const i = q.findIndex((x) => x.key === key);
  const j = i + by;
  if (i < 0 || j < 0 || j >= q.length) return;
  [q[i], q[j]] = [q[j]!, q[i]!];
  setQueue(q);
}

export function queueClear() {
  setQueue([]);
}

export const isQueued = (key: string) => state.queue.some((q) => q.key === key);

/** The moments marked in what's playing (or in `key`), in the order they come. */
export const clipsOf = (key?: string): Clip[] => (key ?? state.item?.key ? (saved.places[(key ?? state.item?.key)!]?.clips ?? []) : []);

/** Mark this moment in what's playing; one already within a few seconds of it is kept instead. */
export function addClip(): Clip | undefined {
  const item = state.item;
  if (!item) return undefined;
  const clip: Clip = { index: state.index, time: Math.floor(state.time), at: Date.now() };
  const old = saved.places[item.key] ?? { index: state.index, time: clip.time, at: clip.at };
  const near = (old.clips ?? []).find((c) => c.index === clip.index && Math.abs(c.time - clip.time) < 5);
  if (near) return near;
  const clips = [...(old.clips ?? []), clip].sort((a, b) => a.index - b.index || a.time - b.time);
  saved.places[item.key] = { ...old, index: state.index, time: clip.time, at: clip.at, done: undefined, clips };
  persist();
  shared(item.key);
  set({ marks: state.marks + 1 });
  return clip;
}

export function removeClip(at: number) {
  const item = state.item;
  const old = item ? saved.places[item.key] : undefined;
  if (!item || !old) return;
  saved.places[item.key] = { ...old, at: Date.now(), clips: (old.clips ?? []).filter((c) => c.at !== at) };
  persist();
  shared(item.key);
  set({ marks: state.marks + 1 });
}

/** Go to a marked moment and play from it. */
export function playClip(c: Clip) {
  if (!state.item || c.index >= state.item.tracks.length) return;
  if (c.index === state.index && player?.isLoaded) {
    seekTo(c.time);
    if (!state.playing) toggle();
  } else load_(c.index, c.time, true);
}
