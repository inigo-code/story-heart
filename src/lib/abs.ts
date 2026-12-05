import { fetchIn, UA } from './net';
import { onTick, placeOf, type Playable, type PlayerState } from './player';
import { keepList, keepToken, keptList, nameOf, secretOf, serverById, tokenKept, type Server } from './servers';

// Audiobookshelf: the reader's own audiobook server. Signing in gives a token (kept for the session; the password stays
// in the secure store to sign in again). Its books play in the one player, chapter by chapter, and the place goes back
// to the server as they listen, so its own app and others carry on from the same place. Its ebooks download to Your
// books.

export type AbsLibrary = { id: string; name: string; mediaType: string };

export type AbsItem = { id: string; title: string; author: string; narrator?: string; secs: number; audio: boolean; ebook?: string; progress?: number };

const tokens = new Map<string, string>();

/** Sign in; resolves to the token, or null when the name or password is wrong, or the server can't be reached. */
export async function signIn(url: string, user: string, password: string): Promise<string | null> {
  try {
    const res = await fetchIn(`${url}/login`, {
      method: 'POST',
      headers: { ...UA, 'Content-Type': 'application/json', 'x-return-tokens': 'true' },
      body: JSON.stringify({ username: user, password }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: { token?: string; accessToken?: string } };
    return data.user?.accessToken ?? data.user?.token ?? null;
  } catch {
    return null;
  }
}

async function tokenOf(s: Server, fresh = false): Promise<string> {
  const had = tokens.get(s.id) ?? (fresh ? '' : await tokenKept(s.id));
  if (had && !fresh) {
    tokens.set(s.id, had);
    return had;
  }
  const t = await signIn(s.url, s.user ?? '', await secretOf(s.id));
  if (!t) {
    // No token: a server that doesn't answer at all is away (or the phone is offline), not asking for a new password.
    const answers = await fetchIn(`${s.url}/ping`, { headers: UA }).then(
      () => true,
      () => false,
    );
    throw new Error(answers ? 'sign in' : 'unreachable');
  }
  tokens.set(s.id, t);
  void keepToken(s.id, t);
  return t;
}

async function api<T>(s: Server, path: string, init?: RequestInit): Promise<T> {
  for (const fresh of [false, true]) {
    const token = await tokenOf(s, fresh);
    const res = await fetchIn(`${s.url}${path}`, { ...init, headers: { ...UA, 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init?.headers as Record<string, string>) } });
    if (res.status === 401 && !fresh) continue;
    if (!res.ok) throw new Error(`abs ${res.status}`);
    const t = await res.text();
    return (t ? JSON.parse(t) : {}) as T;
  }
  throw new Error('sign in');
}

/** The token for addresses that go in an image or the player (Audiobookshelf takes it in the address). */
export const tokenFor = (s: Server) => tokenOf(s);

export async function libraries(s: Server): Promise<AbsLibrary[]> {
  const d = await api<{ libraries?: AbsLibrary[] }>(s, '/api/libraries');
  const l = (d.libraries ?? []).filter((x) => x.mediaType === 'book');
  keepList(`${s.id}:libs`, l);
  return l;
}

/** How many books a server holds, across its book libraries (one small question each). */
export async function bookCount(s: Server): Promise<number> {
  let n = 0;
  for (const l of await libraries(s)) n += (await api<{ total?: number }>(s, `/api/libraries/${l.id}/items?limit=1&page=0&minified=1`)).total ?? 0;
  return n;
}

/** The libraries and a library's first books as last seen, to show at once while the server is asked again. */
export const keptLibraries = (s: Server) => keptList<AbsLibrary[]>(`${s.id}:libs`);
export const keptItems = (s: Server, library: string) => keptList<{ items: AbsItem[]; total: number }>(`${s.id}:${library}:0`);

type RawItem = {
  id: string;
  mediaType?: string;
  userMediaProgress?: { progress?: number };
  media?: { metadata?: { title?: string; authorName?: string; narratorName?: string }; duration?: number; numTracks?: number; numAudioFiles?: number; ebookFormat?: string; ebookFile?: { ebookFormat?: string } };
};

const itemOf = (r: RawItem): AbsItem => ({
  id: r.id,
  title: r.media?.metadata?.title ?? '',
  author: r.media?.metadata?.authorName ?? '',
  narrator: r.media?.metadata?.narratorName || undefined,
  secs: r.media?.duration ?? 0,
  audio: (r.media?.numTracks ?? r.media?.numAudioFiles ?? (r.media?.duration ? 1 : 0)) > 0,
  ebook: r.media?.ebookFormat ?? r.media?.ebookFile?.ebookFormat,
  progress: r.userMediaProgress?.progress,
});

/** A library's books, forty at a time, by title. */
export async function items(s: Server, library: string, page = 0): Promise<{ items: AbsItem[]; total: number }> {
  const d = await api<{ results?: RawItem[]; total?: number }>(s, `/api/libraries/${library}/items?limit=40&page=${page}&sort=media.metadata.title&minified=1`);
  const r = { items: (d.results ?? []).map(itemOf), total: d.total ?? 0 };
  if (page === 0) keepList(`${s.id}:${library}:0`, r);
  return r;
}

export async function search(s: Server, library: string, q: string): Promise<AbsItem[]> {
  const d = await api<{ book?: { libraryItem: RawItem }[] }>(s, `/api/libraries/${library}/search?q=${encodeURIComponent(q)}&limit=30`);
  return (d.book ?? []).map((x) => itemOf(x.libraryItem));
}

/** Where each part of a book starts in the whole recording, by the player's key (for the place sent back). */
const offsets = new Map<string, { at: number[]; total: number }>();

type Expanded = RawItem & {
  media?: RawItem['media'] & { tracks?: { startOffset: number; duration: number; title?: string; contentUrl: string }[]; chapters?: { start: number; end: number; title?: string }[] };
};

/** An Audiobookshelf book as the player plays it: by chapter when it has them, by file otherwise. It starts from the
 * place the server holds, when that's newer than the phone's. */
export async function playableOf(s: Server, id: string): Promise<{ item: Playable; from?: { index: number; time: number } }> {
  const token = await tokenOf(s);
  const d = await api<Expanded>(s, `/api/items/${id}?expanded=1`);
  const files = (d.media?.tracks ?? []).sort((a, b) => a.startOffset - b.startOffset);
  if (!files.length) throw new Error('no audio');
  const urlOf = (c: string) => `${s.url}${c}${c.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  const chapters = d.media?.chapters ?? [];
  const at: number[] = [];
  const tracks = chapters.length
    ? chapters.map((ch, i) => {
        const f = files.find((x) => ch.start >= x.startOffset - 0.5 && ch.start < x.startOffset + x.duration) ?? files[0]!;
        at.push(ch.start);
        return { url: urlOf(f.contentUrl), title: ch.title?.trim() || `Chapter ${i + 1}`, secs: Math.max(1, ch.end - ch.start), start: Math.max(0, ch.start - f.startOffset) };
      })
    : files.map((f, i) => {
        at.push(f.startOffset);
        return { url: urlOf(f.contentUrl), title: f.title?.replace(/\.[a-z0-9]+$/i, '') || `Part ${i + 1}`, secs: f.duration };
      });
  const meta = d.media?.metadata ?? {};
  const key = `abs:${s.id}:${id}`;
  const total = d.media?.duration ?? files.reduce((a, f) => a + f.duration, 0);
  offsets.set(key, { at, total });
  const item: Playable = {
    key,
    kind: 'audiobook',
    title: meta.title ?? '',
    by: meta.authorName ?? '',
    art: `${s.url}/api/items/${id}/cover?width=600&token=${encodeURIComponent(token)}`,
    credit: meta.narratorName ? `Read by ${meta.narratorName}` : `From ${nameOf(s)}`,
    tracks,
  };
  // The server's place, if the reader listened elsewhere since.
  let from: { index: number; time: number } | undefined;
  try {
    const p = await api<{ currentTime?: number; isFinished?: boolean; lastUpdate?: number }>(s, `/api/me/progress/${id}`);
    const kept = placeOf(key);
    if (p.currentTime && !p.isFinished && (!kept || (p.lastUpdate ?? 0) > kept.at)) {
      let index = 0;
      while (index + 1 < at.length && at[index + 1]! <= p.currentTime) index++;
      from = { index, time: p.currentTime - at[index]! };
    }
  } catch {
    // No place on the server yet.
  }
  return { item, from };
}

// ---------- The place goes back ----------

let lastSent = 0;
let started = false;
/** The book that has really played since it was loaded: until then the player's place is only where it's loading. */
let heard = '';

/** Start sending Audiobookshelf books' places back (once, from the app's root). */
export function startAbsSync() {
  if (started) return;
  started = true;
  onTick((st: PlayerState) => {
    const key = st.item?.key;
    if (!key?.startsWith('abs:')) return;
    // A place is sent only once the book has played here, so loading it never overwrites the server's place with 0.
    if (st.playing && st.time > 0) heard = key;
    if (heard !== key) return;
    // Every half minute while it plays, and at once when it pauses or stops.
    if (st.playing && Date.now() - lastSent < 30_000) return;
    lastSent = Date.now();
    const [, sid, id] = key.split(':');
    const s = serverById(sid ?? '');
    const o = offsets.get(key);
    if (!s || !id || !o) return;
    const currentTime = (o.at[st.index] ?? 0) + st.time;
    const done = st.index >= o.at.length - 1 && st.duration > 0 && st.time >= st.duration - 2;
    api(s, `/api/me/progress/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ currentTime, duration: o.total, progress: o.total ? Math.min(1, currentTime / o.total) : 0, isFinished: done }),
    }).catch(() => {});
  });
}
