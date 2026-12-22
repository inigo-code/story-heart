import { libraries, search as absSearch, tokenFor } from './abs';
import { feed, searchTemplate, searchUrl, slowSearch } from './opds';
import type { Server } from './servers';

// Search in the reader's own libraries (Search's "In your libraries"): each catalogue through its own search, each
// Audiobookshelf server across its book libraries, all at once. A library that is away or slow is left out quietly.

export type LibraryHit = { id: string; title: string; author: string; cover?: string; audio?: boolean; shelf?: boolean };

export type LibraryFound = {
  server: Server;
  hits: LibraryHit[];
  /** Where its own search page opens: a catalogue's search address, or the words for an Audiobookshelf server. */
  href?: string;
  /** Not asked: its search is slow, so it's offered, and asked when the reader opens it. */
  later?: boolean;
};

const SLOW = 8000;

function inTime<T>(p: Promise<T>): Promise<T | null> {
  return Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), SLOW))]);
}

async function searchOne(s: Server, q: string): Promise<LibraryFound | null> {
  if (s.kind === 'opds') {
    const t = await searchTemplate(s);
    if (!t) return null;
    const href = searchUrl(t, q);
    if (slowSearch(s)) return { server: s, href, hits: [], later: true };
    const f = await feed(s, href);
    return {
      server: s,
      href,
      // A cover that needs signing in can't show in a picture here.
      hits: f.entries.map((e) => ({ id: e.id, title: e.title, author: e.author, cover: s.user ? undefined : e.cover, shelf: !!e.feed })),
    };
  }
  const libs = (await libraries(s)).slice(0, 4);
  const [token, ...found] = await Promise.all([tokenFor(s).catch(() => ''), ...libs.map((l) => absSearch(s, l.id, q).catch(() => []))]);
  return {
    server: s,
    hits: found.flat().map((it) => ({ id: it.id, title: it.title, author: it.author, audio: it.audio, cover: token ? `${s.url}/api/items/${it.id}/cover?width=200&token=${encodeURIComponent(token)}` : undefined })),
  };
}

/** What each library holds for some words: only libraries that found something (and the slow ones, to
 * be asked if the reader likes), in the order they were added, the slow ones last. */
export async function searchLibraries(servers: Server[], q: string): Promise<LibraryFound[]> {
  const all = await Promise.all(servers.map((s) => inTime(searchOne(s, q))));
  const found = all.filter((f): f is LibraryFound => !!f && (f.hits.length > 0 || !!f.later));
  return [...found.filter((f) => !f.later), ...found.filter((f) => f.later)];
}
