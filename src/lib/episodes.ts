import { useSyncExternalStore } from 'react';

import { dropEpisode, episodeUri, fetchEpisode, hasEpisode, nameFor } from './episodeFiles';
import type { Playable } from './player';
import { isQueued, nowPlaying, placeOf, places, play, queueAdd, renewWith } from './player';
import { hashOf, type Episode } from './podcasts';
import { storage } from './storage';
import { touch } from './sync';

// Podcast episodes on the phone, and an episode as something the player plays. A downloaded episode plays from its
// file, with no connection; any other streams from the show's own feed. The list keeps each one's episode (so the
// Downloads page and the show's page can show it offline), its size and when it came.

export type EpisodeDownload = { key: string; name: string; size: number; at: number; ep: Episode };

type State = { done: Record<string, EpisodeDownload>; busy: Record<string, number> };

const KEY = 'episodes';
let state: State = { done: load(), busy: {} };
const listeners = new Set<() => void>();

function load(): Record<string, EpisodeDownload> {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Record<string, EpisodeDownload>) : {};
  } catch {
    return {};
  }
}

function set(next: State, persist = false) {
  state = next;
  if (persist) {
    try {
      storage.setItemSync(KEY, JSON.stringify(state.done));
    } catch {
      // Holds for this session.
    }
  }
  listeners.forEach((l) => l());
}

/** An episode's key, for its kept place and its download. */
export const episodeKey = (ep: Episode) => `ep:${ep.showId}#${ep.id}`;

/** The episodes on the phone, read outside React. */
export const episodesDone = () => state.done;

export const isEpisodeDown = (key: string) => !!state.done[key] && hasEpisode(state.done[key]!.name);

/** The episode as the player plays it: from the phone when it's downloaded. */
export function episodePlayable(ep: Episode): Playable {
  const key = episodeKey(ep);
  const d = state.done[key];
  const url = d && hasEpisode(d.name) ? episodeUri(d.name) : ep.audio!;
  return { key, kind: 'episode', title: ep.title, by: ep.show, art: ep.image, showId: ep.showId, about: ep.about, date: ep.date, tracks: [{ url, title: ep.title, secs: ep.minutes * 60 }] };
}

// An episode keeps the address it had when it was queued or last played: from the phone or from its show, as it is now.
renewWith((item) => {
  if (item.kind !== 'episode') return item;
  const ep = state.done[item.key]?.ep ?? started[item.key];
  if (!ep?.audio) return item;
  const url = episodePlayable(ep).tracks[0]!.url;
  return url === item.tracks[0]?.url ? item : { ...item, tracks: [{ ...item.tracks[0]!, url }] };
});

// ---------- Episodes begun, for Continue listening (their details, as a place keeps only a key) ----------

const STARTED = 'pod:started';
let started: Record<string, Episode> = (() => {
  try {
    return JSON.parse(storage.getItemSync(STARTED) ?? '{}') as Record<string, Episode>;
  } catch {
    return {};
  }
})();

/** Play an episode, kept among those begun. */
export function playEpisode(ep: Episode) {
  remember(ep);
  play(episodePlayable(ep));
}

/** Put an episode in Up next, after this one or at the end (or play it, if nothing is playing). */
export function queueEpisode(ep: Episode, where: 'next' | 'last') {
  remember(ep);
  return queueAdd(episodePlayable(ep), where);
}

/** Keep an episode's details, for Continue listening once it's begun. */
function remember(ep: Episode) {
  const key = episodeKey(ep);
  started = { ...started, [key]: ep };
  touch('episode', key);
  // The fifty most recent are plenty.
  const keys = Object.keys(started);
  if (keys.length > 50) {
    const at = places();
    // What's playing or waiting in Up next stays, begun or not.
    const when = (k: string) => (k === key || isQueued(k) || nowPlaying()?.key === k ? Infinity : (at[k]?.at ?? 0));
    keys.sort((a, b) => (when(a) === when(b) ? 0 : when(b) - when(a)));
    started = Object.fromEntries(keys.slice(0, 50).map((k) => [k, started[k]!]));
  }
  try {
    storage.setItemSync(STARTED, JSON.stringify(started));
  } catch {
    // Kept for this session.
  }
}

/** An episode begun, by its key (for sync). */
export const startedEpisode = (key: string): Episode | undefined => started[key];
export const startedKeys = () => Object.keys(started);

/** An episode begun on another phone (sync), so it shows in Continue listening here. */
export function keepStarted(key: string, ep: Episode | null) {
  const next = { ...started };
  if (ep) next[key] = ep;
  else delete next[key];
  started = next;
  try {
    storage.setItemSync(STARTED, JSON.stringify(started));
  } catch {
    // Kept for this session.
  }
}

/** Episodes begun and not heard to the end, the latest first. */
export function inProgress(): Episode[] {
  const at = places();
  return Object.entries(started)
    .filter(([k]) => at[k] && !at[k]!.done && at[k]!.time > 30)
    .sort(([a], [b]) => at[b]!.at - at[a]!.at)
    .map(([, ep]) => ep);
}

const pending = new Map<string, Promise<boolean>>();

/** Download an episode. Resolves true when it's on the phone. */
export function downloadEpisode(ep: Episode): Promise<boolean> {
  const key = episodeKey(ep);
  if (isEpisodeDown(key)) return Promise.resolve(true);
  if (!ep.audio) return Promise.resolve(false);
  const running = pending.get(key);
  if (running) return running;
  const file = hashOf(key);
  set({ ...state, busy: { ...state.busy, [key]: 0 } });
  let last = 0;
  const p = fetchEpisode(file, ep.audio, (part) => {
    // A redraw every few per cent is plenty.
    if (part - last < 0.02 && part < 1) return;
    last = part;
    set({ ...state, busy: { ...state.busy, [key]: part } });
  })
    .then(({ size }) => {
      const busy = { ...state.busy };
      delete busy[key];
      set({ done: { ...state.done, [key]: { key, name: nameFor(file, ep.audio!), size, at: Date.now(), ep } }, busy }, true);
      return true;
    })
    .catch(() => {
      const busy = { ...state.busy };
      delete busy[key];
      set({ ...state, busy });
      return false;
    })
    .finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

export function removeEpisode(key: string) {
  const d = state.done[key];
  if (!d) return;
  dropEpisode(d.name);
  const done = { ...state.done };
  delete done[key];
  set({ ...state, done }, true);
}

/** Whether an episode was heard to the end, and how many minutes are left of one begun. */
export function heardOf(ep: Episode): { done: boolean; left: number | null } {
  const k = placeOf(episodeKey(ep));
  if (!k) return { done: false, left: null };
  if (k.done) return { done: true, left: null };
  return { done: false, left: k.time > 30 ? Math.max(1, Math.round(ep.minutes - k.time / 60)) : null };
}

export function useEpisodes() {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  return {
    done: s.done,
    busy: (key: string) => s.busy[key] as number | undefined,
    total: Object.values(s.done).reduce((a, d) => a + d.size, 0),
  };
}
