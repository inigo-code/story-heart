import { episodePlayable, keepStarted, startedEpisode, startedKeys } from './episodes';
import { places, replaceQueue, upNext, type Playable } from './player';
import { followFromSync, followedAt, following, knownShow, metShow, rememberShow, type Episode, type Show } from './podcasts';
import { syncable, touch } from './sync';

// Podcasts on the reader's other phones, once they sign in (sync.ts does the sending). Where an episode was stopped,
// and which are heard, go with every place (player.ts). Here:
// - each show followed: one record a show, its name, artwork and feed with it (so a show added by its link, or one the
//   other phone hasn't met, lists and plays at once); letting it go sends a tombstone;
// - each episode begun, so Continue listening shows it on the other phone too;
// - Up next: its episodes (as episodes, so a downloaded one streams on a phone that doesn't have the file) and free
//   audiobooks. The reader's own audiobooks and their server's books stay on the phone that has them.
// Loaded at start by the app's layout, so every kind has its source before the first sync.

type ShowRecord = Show & { at: number };

syncable('show', {
  read: (id) => {
    const at = followedAt()[id];
    if (!following().includes(id) || !at) return undefined;
    const sh = knownShow(id) ?? metShow(id);
    return { ...(sh ?? { id, title: '', author: '', categories: [] }), description: undefined, at } satisfies ShowRecord;
  },
  apply: (id, data) => {
    const r = data as ShowRecord | null;
    let richer = false;
    if (r?.title) {
      const { at: _at, ...sh } = r;
      richer = rememberShow({ ...sh, id, categories: sh.categories ?? [] });
    }
    followFromSync(id, r ? r.at || Date.now() : null);
    // The account's copy lacks the cover or genres this phone has: it gets the fuller one (after this pull).
    if (richer) setTimeout(() => touch('show', id), 0);
  },
  all: () => {
    const at = followedAt();
    return Object.fromEntries(following().map((id) => [id, at[id] ?? Date.now()]));
  },
});

syncable('episode', {
  read: (key) => startedEpisode(key),
  apply: (key, data) => keepStarted(key, (data as Episode | null) ?? null),
  all: () => {
    const at = places();
    return Object.fromEntries(startedKeys().map((k) => [k, at[k]?.at ?? Date.now()]));
  },
});

type QueueItem = { ep: Episode } | { item: Playable };

/** What of Up next can go to another phone: episodes, as episodes, and free audiobooks. */
const shareable = (q: Playable): QueueItem | null => {
  if (q.key.startsWith('ep:')) {
    const ep = startedEpisode(q.key);
    return ep ? { ep } : null;
  }
  return q.key.startsWith('my:') || q.key.startsWith('abs:') ? null : { item: q };
};

syncable('queue', {
  read: (id) => (id === 'next' ? { items: upNext().map(shareable).filter((x): x is QueueItem => !!x) } : undefined),
  apply: (id, data) => {
    if (id !== 'next') return;
    const items = (data as { items?: QueueItem[] } | null)?.items ?? [];
    // The other phone's own audiobooks aren't in it; this phone's stay at the end.
    const own = upNext().filter((q) => q.key.startsWith('my:') || q.key.startsWith('abs:'));
    replaceQueue([...items.map((x) => ('ep' in x ? episodePlayable(x.ep) : x.item)), ...own]);
  },
  all: (): Record<string, number> => (upNext().length ? { next: Date.now() } : {}),
});

