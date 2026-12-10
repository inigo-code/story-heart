import { XMLParser } from 'fast-xml-parser';
import { PixelRatio } from 'react-native';

import { UA, fetchIn } from './net';
import { storage } from './storage';
import { touch } from './sync';
import { ENTITIES } from './xml';

// Podcasts: what is trending, by country and genre, from Apple Podcasts' public charts (no key, the same source the
// open-source AntennaPod uses for its discovery), a show's feed found with Apple's public lookup, and its episodes
// read straight from that RSS feed on the phone. Search uses Apple's public podcast search. Nothing about the reader
// is sent: only the country and genre being browsed, or the words searched. Answers are cached, so lists still show
// offline. Following a show is kept on the phone.
//
// The Podcast Index (supabase/functions/podcasts, once deployed) can add trending by language later.
//
// If the charts can't be reached in a development build (the cloud preview blocks Apple), demonstration shows with
// made-up names stand in, so the screens can still be checked; release builds say there's no connection.

export type Show = { id: string; title: string; author: string; image?: string; description?: string; categories: string[]; feedUrl?: string };
export type Episode = {
  id: string;
  title: string;
  show: string;
  showId: string;
  image?: string;
  date: number;
  minutes: number;
  audio?: string;
  /** What the episode is about, as plain text (the start of the feed's notes). */
  about?: string;
};

/** Apple Podcasts genre ids, by the names Story Heart shows. Sub-genres (Books, Self-Improvement) are real charts too. */
export const GENRES: { id: string; label: string; genre?: number }[] = [
  { id: 'all', label: 'All' },
  { id: 'books', label: 'Books', genre: 1482 },
  { id: 'self', label: 'Self-improvement', genre: 1500 },
  { id: 'history', label: 'History', genre: 1487 },
  { id: 'science', label: 'Science', genre: 1533 },
  { id: 'crime', label: 'True crime', genre: 1488 },
  { id: 'fiction', label: 'Fiction', genre: 1483 },
  { id: 'business', label: 'Business', genre: 1321 },
  { id: 'education', label: 'Education', genre: 1304 },
  { id: 'comedy', label: 'Comedy', genre: 1303 },
  { id: 'society', label: 'Society & culture', genre: 1324 },
  { id: 'health', label: 'Health', genre: 1512 },
  { id: 'religion', label: 'Spirituality', genre: 1314 },
  { id: 'tech', label: 'Technology', genre: 1318 },
  { id: 'news', label: 'News', genre: 1489 },
  { id: 'kids', label: 'Kids & family', genre: 1305 },
  { id: 'sports', label: 'Sports', genre: 1545 },
  { id: 'arts', label: 'Arts', genre: 1301 },
];

/** Countries whose charts a reader can browse; the phone's own region comes first. */
export const COUNTRIES: { cc: string; name: string }[] = [
  { cc: 'in', name: 'India' },
  { cc: 'us', name: 'United States' },
  { cc: 'gb', name: 'United Kingdom' },
  { cc: 'au', name: 'Australia' },
  { cc: 'ca', name: 'Canada' },
  { cc: 'sg', name: 'Singapore' },
  { cc: 'my', name: 'Malaysia' },
  { cc: 'lk', name: 'Sri Lanka' },
  { cc: 'ae', name: 'United Arab Emirates' },
  { cc: 'ie', name: 'Ireland' },
  { cc: 'nz', name: 'New Zealand' },
  { cc: 'za', name: 'South Africa' },
];

/** The phone's region, if it is one of the countries above; India otherwise. */
export function homeCountry(): string {
  try {
    const region = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale).maximize().region?.toLowerCase();
    if (region && COUNTRIES.some((c) => c.cc === region)) return region;
  } catch {
    // Older engines without Intl.Locale: fall through.
  }
  return 'in';
}

const HOUR = 60 * 60 * 1000;

// Answers are kept on the phone and shown at once, as the podcast apps do: a list older than its age is shown as it
// was while a fresh one is fetched behind it, and the screens are told when it comes (`onFresh`). Only a list never
// fetched, or one asked for again with pull to refresh (`refreshPodcasts`), waits for the network.
type Kept<T> = { at: number; data: T };
const inflight = new Map<string, Promise<unknown>>();
let forcedAt = 0;
const freshers = new Set<() => void>();
let freshTimer: ReturnType<typeof setTimeout> | null = null;

/** Called (once for a burst) when lists fetched in the background have come in. */
export function onFresh(f: () => void) {
  freshers.add(f);
  return () => void freshers.delete(f);
}

function told() {
  if (freshTimer) return;
  freshTimer = setTimeout(() => {
    freshTimer = null;
    freshers.forEach((f) => f());
  }, 250);
}

/** Pull to refresh: what is asked for next is fetched again, not taken from the phone. */
export function refreshPodcasts() {
  forcedAt = Date.now();
}

// What was read from the phone is held in memory too: Your podcasts asks for every followed show's episodes at each
// visit, and reading forty shows' kept feeds again each time (100 KB apiece) held up the page.
const memo = new Map<string, Kept<unknown>>();
function kept<T>(k: string): Kept<T> | null {
  const m = memo.get(k);
  if (m) return m as Kept<T>;
  try {
    const raw = storage.getItemSync(k);
    const v = raw ? (JSON.parse(raw) as Kept<T>) : null;
    if (v) memo.set(k, v);
    return v;
  } catch {
    return null;
  }
}
function keep<T>(k: string, data: T) {
  const v = { at: Date.now(), data };
  memo.set(k, v);
  try {
    storage.setItemSync(k, JSON.stringify(v));
  } catch {
    // A full disk only loses the cache.
  }
}

// Kept shows are read a few at a time, about 8 ms of reading a turn, the rest after the phone has drawn a frame. Your
// podcasts asks for every followed show at once, and forty kept feeds read in one go (100 KB apiece) held the phone up
// for nearly two seconds the first time Podcasts was opened.
const reads: (() => void)[] = [];
let reading = false;
function keptSoon<T>(k: string): Promise<Kept<T> | null> {
  const m = memo.get(k);
  if (m) return Promise.resolve(m as Kept<T>);
  return new Promise((done) => {
    reads.push(() => done(kept<T>(k)));
    if (!reading) {
      reading = true;
      setTimeout(readSome, 0);
    }
  });
}
function readSome() {
  const until = Date.now() + 8;
  while (reads.length && Date.now() < until) reads.shift()!();
  if (reads.length) setTimeout(readSome, 16);
  else reading = false;
}

/** What the phone holds for `key`, however old, without asking the network (for drawing a page at once). */
export function peek<T>(key: string): T | undefined {
  return kept<T>(`pod:${key}`)?.data;
}

async function cached<T>(key: string, maxAge: number, get: (old?: T) => Promise<T>): Promise<T> {
  const k = `pod:${key}`;
  const old = await keptSoon<T>(k);
  const fetchNew = () => {
    let p = inflight.get(k) as Promise<T> | undefined;
    if (!p) {
      p = get(old?.data)
        .then((data) => {
          keep(k, data);
          return data;
        })
        .finally(() => inflight.delete(k));
      inflight.set(k, p);
    }
    return p;
  };
  if (old && old.at >= forcedAt) {
    if (Date.now() - old.at >= maxAge) fetchNew().then(told, () => {});
    return old.data;
  }
  try {
    return await fetchNew();
  } catch (e) {
    if (old) return old.data;
    throw e;
  }
}

// A show as a chart or search names it (its feed and Apple's artwork), kept by its id, so opening the show reads the
// feed straight away instead of asking Apple for it first.
const metKey = (id: string) => `pod:met:${id}`;
function keepFeeds(shows: Show[]) {
  for (const s of shows) {
    if (!s.feedUrl) continue;
    const { description: _d, ...small } = s;
    const v = JSON.stringify(small);
    try {
      if (storage.getItemSync(metKey(s.id)) !== v) storage.setItemSync(metKey(s.id), v);
    } catch {
      // Found with Apple's lookup instead.
    }
  }
}
/** A show as a chart or search last named it (to draw its page while its feed loads). */
export function metShow(id: string): Show | undefined {
  try {
    const raw = storage.getItemSync(metKey(id));
    return raw ? (JSON.parse(raw) as Show) : undefined;
  } catch {
    return undefined;
  }
}

async function json<T>(url: string): Promise<T> {
  const res = await fetchIn(url);
  if (!res.ok) throw new Error(`podcasts ${res.status}`);
  return (await res.json()) as T;
}

// Apple's artwork comes as a PNG by default (750 KB at 600 px); asked for as a JPEG it is a quarter of that.
const big = (url?: string) => url?.replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)$/, '/600x600bb.jpg');

/** Apple's artwork at the size it is drawn (`dp` on this screen), rounded up to a few steps so the phone keeps one copy
 * a size; other pictures as they are. A tile's picture is then a tenth of the bytes of the 600 px one. */
export function sized(url: string | undefined, dp: number): string | undefined {
  if (!url || !/mzstatic\.com\//.test(url)) return url;
  const want = dp * PixelRatio.get();
  const px = [100, 200, 300, 400, 600].find((p) => p >= want) ?? 600;
  return url.replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)$/, `/${px}x${px}bb.jpg`);
}

type ChartEntry = {
  'im:name'?: { label: string };
  'im:artist'?: { label: string };
  'im:image'?: { label: string }[];
  id?: { attributes?: { 'im:id'?: string } };
  category?: { attributes?: { label?: string } };
  summary?: { label: string };
};

/** A chart's shows: the top `limit` in a country, overall or in one genre. */
export async function chart(cc: string, genre?: number, limit = 50): Promise<Show[]> {
  try {
    return await cached(`chart:${cc}:${genre ?? 0}:${limit}`, 6 * HOUR, async () => {
      const url = `https://itunes.apple.com/${cc}/rss/toppodcasts/limit=${limit}${genre ? `/genre=${genre}` : ''}/json`;
      const data = await json<{ feed?: { entry?: ChartEntry | ChartEntry[] } }>(url);
      const entries = data.feed?.entry ? (Array.isArray(data.feed.entry) ? data.feed.entry : [data.feed.entry]) : [];
      const shows: Show[] = entries
        .map((e) => ({
          id: e.id?.attributes?.['im:id'] ?? '',
          title: e['im:name']?.label ?? '',
          author: e['im:artist']?.label ?? '',
          image: big(e['im:image']?.[e['im:image'].length - 1]?.label),
          description: e.summary?.label,
          categories: e.category?.attributes?.label ? [e.category.attributes.label] : [],
        }))
        .filter((s) => s.id && s.title);
      // Everything plays inside Story Heart, so a show is offered only if it has an open RSS feed: shows locked to
      // one platform (subscription-only or exclusive) are left out of the chart. One lookup finds every feed.
      try {
        const found = await json<{ results?: LookupResult[] }>(`https://itunes.apple.com/lookup?id=${shows.map((s) => s.id).join(',')}&entity=podcast&country=${cc}`);
        const feeds = new Map((found.results ?? []).filter((r) => r.feedUrl).map((r) => [String(r.collectionId ?? r.trackId), r.feedUrl!]));
        const open = shows.filter((s) => feeds.has(s.id)).map((s) => ({ ...s, feedUrl: feeds.get(s.id) }));
        keepFeeds(open);
        return open;
      } catch {
        // Without the lookup the chart still shows; a show without a feed then says so on its page.
        return shows;
      }
    });
  } catch (e) {
    if (__DEV__) return demoShows(genre);
    throw e;
  }
}

type LookupResult = { collectionId?: number; trackId?: number; collectionName?: string; artistName?: string; artworkUrl600?: string; artworkUrl100?: string; feedUrl?: string; genres?: string[] };

function fromLookup(r: LookupResult): Show {
  return {
    id: String(r.collectionId ?? r.trackId ?? ''),
    title: r.collectionName ?? '',
    author: r.artistName ?? '',
    image: r.artworkUrl600 ?? big(r.artworkUrl100),
    categories: (r.genres ?? []).filter((g) => g !== 'Podcasts'),
    feedUrl: r.feedUrl,
  };
}

/** Shows by name or topic, from Apple's public podcast search. */
export async function searchShows(term: string, cc = homeCountry()): Promise<Show[]> {
  try {
    const data = await json<{ results?: LookupResult[] }>(`https://itunes.apple.com/search?media=podcast&entity=podcast&limit=30&country=${cc}&term=${encodeURIComponent(term)}`);
    const found = (data.results ?? []).map(fromLookup).filter((s) => s.id && s.feedUrl);
    keepFeeds(found);
    return found;
  } catch (e) {
    if (__DEV__) return DEMO.filter((s) => s.title.toLowerCase().includes(term.toLowerCase()));
    throw e;
  }
}

/** Shows in a language Apple has no chart for, found by searching for it in a country's store (Tamil shows in India). */
export function languageShows(word: string, cc = 'in'): Promise<Show[]> {
  return cached(`lang:${word}:${cc}`, 24 * HOUR, () => searchShows(word, cc));
}

// ---------- A show and its episodes, from its own RSS feed ----------

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text', removeNSPrefix: false, processEntities: ENTITIES });

/** The episodes a show page uses: the feed is cut after them before it is read, so a feed of thousands of episodes
 * (FT News Briefing's is 12 MB) doesn't hold up the phone. */
const FEED_ITEMS = 100;

function text(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'object' && '#text' in (v as object)) return String((v as { '#text': unknown })['#text']);
  return '';
}

/** "1:02:03", "62:03" or seconds, as minutes. */
function minutesOf(d: unknown) {
  const s = text(d).trim();
  if (!s) return 0;
  const parts = s.split(':').map(Number);
  const secs = parts.reduce((a, b) => a * 60 + (Number.isFinite(b) ? b : 0), 0);
  return Math.max(1, Math.round(secs / 60));
}

const strip = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

type RssItem = Record<string, unknown>;

/** An episode's picture: its own when it has one, else the show's. Where the feed repeats the show's picture for every
 * episode, the show's (Apple's copy, which comes in the size asked for, where the feed's is often 3000 px). */
function episodeImage(own: string | undefined, channel: string | undefined, show: string | undefined) {
  return !own || own === channel ? show : own;
}

/** A show with no open feed (locked to one platform): Story Heart plays everything itself, so it can't offer it. */
export class ClosedShow extends Error {}

/** A feed's address, split into the address and a sign-in, for private feeds given as https://name:key@host/... */
function feedRequest(url: string): { url: string; headers: Record<string, string> } {
  const m = /^(https?:\/\/)([^/@:]+):([^/@]*)@(.*)$/i.exec(url.trim());
  if (!m) return { url: url.trim(), headers: {} };
  return { url: `${m[1]}${m[4]}`, headers: { Authorization: `Basic ${btoa(`${decodeURIComponent(m[2]!)}:${decodeURIComponent(m[3]!)}`)}` } };
}

/** The start of a feed, up to its first FEED_ITEMS episodes. Only the first part of the file is asked for, and it is
 * read as it comes: once it holds those episodes the rest isn't waited for. Most servers send just the part; some of the
 * biggest (Megaphone's: Joe Rogan, Ramsey, The Rest Is History) send the whole file, 3 to 7 MB, whatever is asked, and
 * waiting for all of it ran past the time allowed on a phone, so those shows had no cover, genre or episodes. */
const FEED_START = 400_000;
/** Past this much without FEED_ITEMS episodes (each one long), the feed is cut before the episode it cuts through. */
const FEED_MOST = 2_000_000;
function feedStart(feedUrl: string, ms = 20_000): Promise<string> {
  const req = feedRequest(feedUrl);
  return new Promise<string>((resolve, reject) => {
    const x = new XMLHttpRequest();
    let over = false;
    let looked = 0;
    // Episodes counted as the feed comes, each piece looked at once (not the whole text again at every piece).
    let counted = 0;
    let from = 0;
    let cutAt = -1;
    const count = (body: string) => {
      const re = /<item[\s>]/g;
      re.lastIndex = from;
      let m: RegExpExecArray | null;
      let end = from;
      while ((m = re.exec(body))) {
        end = re.lastIndex;
        if (++counted > FEED_ITEMS) {
          cutAt = m.index;
          return;
        }
      }
      // A tag the piece cuts through ("<ite") is looked at again with the next piece.
      from = Math.max(end, body.length - 5);
    };
    const finish = (text: string | null, err?: Error) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      if (text !== null) resolve(text);
      else reject(err ?? new Error('feed'));
    };
    const stop = (text: string) => {
      finish(text);
      x.abort();
    };
    const timer = setTimeout(() => {
      const e = new Error('slow');
      e.name = 'AbortError';
      finish(null, e);
      x.abort();
    }, ms);
    /** What has come so far, cut to its first episodes; null while more is wanted. */
    const enough = (body: string, all: boolean): string | null => {
      if (cutAt < 0) count(body);
      if (cutAt >= 0) return `${body.slice(0, cutAt)}</channel></rss>`;
      if (all && x.status !== 206) return body;
      if (!all && body.length < FEED_MOST) return null;
      // A part (asked for, or too long to wait for) with fewer episodes: end it before the one it cuts through.
      const starts = [...body.matchAll(/<item[\s>]/g)];
      const last = starts[starts.length - 1];
      return last && last.index! > 0 && starts.length > 1 ? `${body.slice(0, last.index)}</channel></rss>` : all ? body : null;
    };
    x.open('GET', req.url);
    for (const [k, v] of Object.entries({ ...UA, ...req.headers, Range: `bytes=0-${FEED_START - 1}` })) x.setRequestHeader(k, v);
    x.onprogress = () => {
      if (over || x.status >= 300) return;
      const body = x.responseText;
      // Looked at every 64 KB as it comes, not at each piece.
      if (body.length - looked < 65_536) return;
      looked = body.length;
      const got = enough(body, false);
      if (got !== null) stop(got);
    };
    x.onload = () => {
      if (x.status < 200 || x.status >= 300) return finish(null, new Error(`feed ${x.status}`));
      finish(enough(x.responseText, true) ?? x.responseText);
    };
    x.onerror = () => finish(null, new TypeError('Network request failed'));
    x.send();
  });
}

/** Read a show's RSS feed: the show as the feed gives it, and its episodes that carry their own audio. */
async function readFeed(feedUrl: string, id: string, base?: Show): Promise<{ show: Show; episodes: Episode[] }> {
  const doc = xml.parse(await feedStart(feedUrl)) as { rss?: { channel?: Record<string, unknown> } };
  const ch = doc.rss?.channel;
  if (!ch) throw new Error('not a feed');
  const items = (Array.isArray(ch.item) ? ch.item : ch.item ? [ch.item] : []) as RssItem[];
  const channelImage = (ch['itunes:image'] as { '@href'?: string } | undefined)?.['@href'] ?? text((ch.image as Record<string, unknown> | undefined)?.url);
  const cats = (Array.isArray(ch['itunes:category']) ? ch['itunes:category'] : ch['itunes:category'] ? [ch['itunes:category']] : []) as { '@text'?: string }[];
  const shown: Show = {
    id,
    title: base?.title || text(ch.title).trim(),
    author: base?.author || text(ch['itunes:author']).trim(),
    image: base?.image || channelImage || undefined,
    categories: base?.categories.length ? base.categories : cats.map((c) => c['@text'] ?? '').filter(Boolean),
    feedUrl,
    description: strip(text(ch.description) || text(ch['itunes:summary'])).slice(0, 600),
  };
  const episodes: Episode[] = items
    .slice(0, 100)
    .map((it, i) => ({
      id: text(it.guid) || text((it.enclosure as { '@url'?: string } | undefined)?.['@url']) || `${id}-${i}`,
      title: text(it.title).trim(),
      show: shown.title,
      showId: id,
      image: episodeImage((it['itunes:image'] as { '@href'?: string } | undefined)?.['@href'], channelImage, shown.image),
      date: Date.parse(text(it.pubDate)) || 0,
      minutes: minutesOf(it['itunes:duration']),
      audio: (it.enclosure as { '@url'?: string } | undefined)?.['@url'],
      about: strip(text(it['itunes:summary']) || text(it.description)).slice(0, 400) || undefined,
    }))
    // Only episodes whose audio (or video) the feed itself carries: they play here, never elsewhere.
    .filter((e) => !!e.audio);
  remember(shown);
  return { show: shown, episodes };
}

/** A show by its id: an Apple id (its feed found once with Apple's lookup), or a show added by its own feed's link
 * (`rss-…`). Its episodes are read from the feed. */
export function show(id: string, cc = homeCountry()): Promise<{ show: Show; episodes: Episode[] } | null> {
  return showIn(id, cc, false);
}

/** A show read behind the page (lists of new episodes, downloads): after the shows the reader opens. */
export function showLater(id: string): Promise<{ show: Show; episodes: Episode[] } | null> {
  return showIn(id, homeCountry(), true);
}

// Feeds are read a few at a time. Asked for all at once (forty shows imported from another app), the phone's own limit
// of a few requests to one server (most podcasts share a handful of hosts) queued them, their time ran out while they
// waited, and pull to refresh, the covers and the folders all waited for the slowest. A show opened goes first.
const LANE = 6;
let running = 0;
const waiting: (() => void)[] = [];
async function inLane<T>(run: () => Promise<T>, behind: boolean): Promise<T> {
  if (running >= LANE) await new Promise<void>((go) => (behind ? waiting.push(go) : waiting.unshift(go)));
  else running++;
  try {
    return await run();
  } finally {
    // The place passes straight to the next in line.
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

async function showIn(id: string, cc: string, behind: boolean): Promise<{ show: Show; episodes: Episode[] } | null> {
  try {
    // Read behind the page (new episodes, downloads), a show is read again after six hours; opened, after two. Pull to
    // refresh reads it at once.
    const got = await cached<{ show: Show; episodes: Episode[] }>(`show:${id}`, behind ? 6 * HOUR : 2 * HOUR, (old) => inLane(() => readShow(id, cc, old), behind));
    // The name, cover and genres kept for the followed list, put back when they were lost or never came (a show
    // imported from another app, whose feed was kept before its cover was).
    const k = knownShow(id);
    if (!k || (!k.image && got.show.image) || (!k.categories.length && got.show.categories.length)) remember({ ...got.show, title: k?.title || got.show.title });
    answered(id);
    appleArt(id, got.show);
    return got;
  } catch (e) {
    answered(id);
    if (e instanceof ClosedShow) throw e;
    if (__DEV__) {
      const s = DEMO.find((x) => x.id === id);
      return s ? { show: s, episodes: demoEpisodes(s) } : null;
    }
    throw e;
  }
}

async function readShow(id: string, cc: string, old?: { show: Show; episodes: Episode[] }): Promise<{ show: Show; episodes: Episode[] }> {
  if (id.startsWith('rss-')) {
    const known = knownShow(id);
    if (!known?.feedUrl) throw new Error('not found');
    return readFeed(known.feedUrl, id, known);
  }
  // The feed already known (from a chart, a search or the last visit) is read straight away; Apple is asked only when
  // it isn't, or when the feed has moved (not when the connection is slow or gone: asking Apple too would only wait).
  const base = old?.show ?? knownShow(id) ?? metShow(id);
  const feed = base?.feedUrl;
  if (feed) {
    try {
      return await readFeed(feed, id, base);
    } catch (e) {
      if ((e as Error)?.name === 'AbortError' || e instanceof TypeError) throw e;
    }
  }
  const found = await json<{ results?: LookupResult[] }>(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&entity=podcast&country=${cc}`);
  const r = found.results?.[0];
  if (r && !r.feedUrl) throw new ClosedShow('closed');
  if (!r?.feedUrl) throw new Error('not found');
  return readFeed(r.feedUrl, id, fromLookup(r));
}

// A show added by its link or brought from another app has its feed's own cover, often 3000 px: decoding dozens of
// those at once kept the phone busy for seconds. Apple's copy of the same show comes in the size drawn, so it is looked
// for once a show (by its name, and kept only when its feed is the same one).
const ART_TRIED = 'pod:art-tried';
let artTried: Set<string> | null = null;
function appleArt(id: string, sh: Show) {
  if (!sh.image || /mzstatic\.com\//.test(sh.image) || !sh.feedUrl || !sh.title) return;
  if (!artTried) {
    try {
      artTried = new Set(JSON.parse(storage.getItemSync(ART_TRIED) ?? '[]') as string[]);
    } catch {
      artTried = new Set();
    }
  }
  if (artTried.has(id)) return;
  artTried.add(id);
  const feed = sameFeed(sh.feedUrl);
  const own = sh.image;
  inLane(() => json<{ results?: LookupResult[] }>(`https://itunes.apple.com/search?media=podcast&entity=podcast&limit=10&term=${encodeURIComponent(sh.title)}`), true)
    .then((found) => {
      const r = found.results?.find((x) => x.feedUrl && sameFeed(x.feedUrl) === feed);
      const art = r?.artworkUrl600 ?? big(r?.artworkUrl100);
      try {
        storage.setItemSync(ART_TRIED, JSON.stringify([...artTried!]));
      } catch {
        // Looked for again next time.
      }
      if (!art) return;
      const k = knownShow(id);
      if (k) remember({ ...k, image: art });
      // The kept feed too, and its episodes that carried the show's cover.
      const c = kept<{ show: Show; episodes: Episode[] }>(`pod:show:${id}`);
      if (c) {
        const data = { show: { ...c.data.show, image: art }, episodes: c.data.episodes.map((e) => (e.image === own ? { ...e, image: art } : e)) };
        memo.set(`pod:show:${id}`, { at: c.at, data });
        try {
          storage.setItemSync(`pod:show:${id}`, JSON.stringify({ at: c.at, data }));
        } catch {
          // Put right when the feed is read again.
        }
      }
    })
    .catch(() => {
      artTried?.delete(id);
    });
}

/** A short, steady name for a text (an address, an episode's id): two 32-bit hashes, in base 36. */
export function hashOf(t: string) {
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    a = (a * 33) ^ c;
    b = (b * 31 + c) | 0;
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** Add a show by its RSS link (private feeds too: a link with a name and key in it). Resolves to the show's id, which
 * is followed; rejects when the link isn't a podcast feed or can't be reached. */
/** A feed's link as kept: https, without the podcast-app schemes some links carry. */
function feedLink(link: string) {
  const url = link.trim();
  return /^https?:\/\//i.test(url) ? url : `https://${url.replace(/^(feed|podcast|pcast|itpc):\/*/i, '')}`;
}

export async function addFeed(link: string): Promise<string> {
  const url = feedLink(link);
  const id = `rss-${hashOf(url)}`;
  const got = await readFeed(url, id);
  if (!got.episodes.length) throw new Error('no episodes');
  keep(`pod:show:${id}`, got);
  const ids = following();
  if (!ids.includes(id)) setFollowing([id, ...ids]);
  return id;
}

// ---------- Shows met (kept small: names and artwork, so followed shows list offline) ----------

const KNOWN = 'pod:known';
let known: Record<string, Show> | null = null;

function knownShows() {
  if (known) return known;
  try {
    known = JSON.parse(storage.getItemSync(KNOWN) ?? '{}') as Record<string, Show>;
  } catch {
    known = {};
  }
  return known;
}

/** Keep a show's name and artwork (a show followed on another phone, so it lists here at once). What this phone
 * already knows is never lost to a poorer copy: a record sent before the show's feed was read (just after an import)
 * comes back from the account without its cover or genres, and once wiped them until each feed was read again.
 * Returns whether this phone knows more than the copy (then the account is sent the fuller one). */
export function rememberShow(sh: Show): boolean {
  const k = knownShows()[sh.id];
  if (!k) {
    remember(sh);
    return false;
  }
  remember({
    ...k,
    title: sh.title || k.title,
    author: sh.author || k.author,
    image: sh.image || k.image,
    categories: sh.categories?.length ? sh.categories : k.categories,
    feedUrl: sh.feedUrl || k.feedUrl,
  });
  return (!sh.image && !!k.image) || (!sh.categories?.length && !!k.categories.length) || (!sh.feedUrl && !!k.feedUrl);
}

function remember(sh: Show) {
  const k = knownShows();
  const { description: _d, ...small } = sh;
  if (JSON.stringify(k[sh.id]) === JSON.stringify(small)) return;
  k[sh.id] = small;
  try {
    storage.setItemSync(KNOWN, JSON.stringify(k));
  } catch {
    // Kept for this session.
  }
  ping();
}

function ping() {
  knownVersion++;
  if (!knownTimer)
    knownTimer = setTimeout(() => {
      knownTimer = null;
      knownListeners.forEach((f) => f());
    }, 300);
}

/** The shows whose feed has answered this session (or failed to). */
const tried = new Set<string>();
function answered(id: string) {
  if (tried.has(id)) return;
  tried.add(id);
  ping();
}

/** How many of these shows are ready to show: their feed answered (or gave up), or their cover is known from before.
 * Shows brought from another app count up as their feeds come in (Your podcasts shows the count). */
export const showsReady = (ids: string[]) => ids.filter((id) => tried.has(id) || !!knownShows()[id]?.image).length;

// The followed lists redraw as each show's cover and genres come in, not after the slowest feed.
let knownVersion = 0;
let knownTimer: ReturnType<typeof setTimeout> | null = null;
const knownListeners = new Set<() => void>();
/** For useSyncExternalStore: redraw when shows' names, covers or genres change. */
export const knownStore = {
  sub: (f: () => void) => {
    knownListeners.add(f);
    return () => void knownListeners.delete(f);
  },
  get: () => knownVersion,
};

export const knownShow = (id: string): Show | undefined => knownShows()[id];

/** New episodes from the shows the reader follows (or only `only` of them), newest first (from each show's feed, cached
 * for two hours). */
// New episodes don't wait for the slowest feed: what has answered by then is shown, and each show that answers later
// redraws the lists (told), so one host that's slow or down never keeps the reader looking at a skeleton.
const FOLLOWED_WAIT = 2500;

export async function fromFollowed(days = 30, max = 40, only?: string[]): Promise<Episode[]> {
  const ids = only ?? following();
  // Each show's answer is put in its place the moment it comes.
  const got: ({ show: Show; episodes: Episode[] } | null)[] = ids.map(() => null);
  let shown = false;
  const asked = ids.map((id, i) =>
    showLater(id)
      .catch(() => null)
      .then((g) => {
        got[i] = g;
        // One that comes after the list was drawn redraws it.
        if (shown && g) told();
      }),
  );
  await Promise.race([Promise.all(asked), new Promise((done) => setTimeout(done, FOLLOWED_WAIT))]);
  shown = true;
  const since = Date.now() - days * 24 * HOUR;
  return got
    .flatMap((g) => (g ? g.episodes.filter((e) => e.date >= since).slice(0, 10) : []))
    .sort((a, b) => b.date - a.date)
    .slice(0, max);
}

/** The newest episodes across the top few shows of a chart. */
export async function freshEpisodes(shows: Show[], count = 6): Promise<Episode[]> {
  const got = await Promise.all(shows.slice(0, count).map((s) => showLater(s.id).catch(() => null)));
  return got
    .map((g) => g?.episodes[0])
    .filter((e): e is Episode => !!e)
    .sort((a, b) => b.date - a.date);
}

// ---------- Following (on the phone, and on the reader's other phones once they sign in: podSync.ts) ----------

const FOLLOW = 'pod:following';
const FOLLOWED_AT = 'pod:followedAt';

/** When each show was followed, for sync (the newer follow or unfollow wins). */
export function followedAt(): Record<string, number> {
  try {
    return JSON.parse(storage.getItemSync(FOLLOWED_AT) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

export function following(): string[] {
  try {
    return JSON.parse(storage.getItemSync(FOLLOW) ?? '[]') as string[];
  } catch {
    return [];
  }
}

const followers = new Set<() => void>();

export function setFollowing(ids: string[]) {
  const before = new Set(following());
  const now = new Set(ids);
  const at = followedAt();
  // Each show followed or let go goes to the reader's other phones (nothing happens while signed out).
  for (const id of ids) {
    if (before.has(id)) continue;
    at[id] = Date.now();
    touch('show', id);
  }
  for (const id of before) {
    if (now.has(id)) continue;
    delete at[id];
    touch('show', id);
  }
  try {
    storage.setItemSync(FOLLOW, JSON.stringify(ids));
    storage.setItemSync(FOLLOWED_AT, JSON.stringify(at));
  } catch {
    // Kept for this session.
  }
  followers.forEach((f) => f());
}

/** A show followed (`at` when) or let go (null) on another phone, taken here as it was there. */
export function followFromSync(id: string, at: number | null) {
  const ids = following().filter((x) => x !== id);
  const when = followedAt();
  if (at) {
    when[id] = at;
    // Newest first, as a show followed here goes.
    ids.splice(ids.findIndex((x) => (when[x] ?? 0) < at) < 0 ? ids.length : ids.findIndex((x) => (when[x] ?? 0) < at), 0, id);
  } else delete when[id];
  try {
    storage.setItemSync(FOLLOW, JSON.stringify(ids));
    storage.setItemSync(FOLLOWED_AT, JSON.stringify(when));
  } catch {
    // Kept for this session.
  }
  followers.forEach((f) => f());
}

/** Called when the shows followed change (to refresh Following lists). */
export function onFollowing(f: () => void) {
  followers.add(f);
  return () => void followers.delete(f);
}

// ---------- Moving shows between podcast apps (OPML, the file every podcast app imports and exports) ----------

const opmlXml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', processEntities: ENTITIES, isArray: (name) => name === 'outline' });

/** The shows in an OPML file: each one's name and feed. Empty when the file isn't one. */
export function opmlShows(text: string): { title: string; feedUrl: string }[] {
  let doc: { opml?: { body?: { outline?: unknown[] } } };
  try {
    doc = opmlXml.parse(text) as typeof doc;
  } catch {
    return [];
  }
  const out: { title: string; feedUrl: string }[] = [];
  const walk = (list: unknown[] | undefined) => {
    for (const o of list ?? []) {
      const n = o as { '@xmlUrl'?: string; '@text'?: string; '@title'?: string; outline?: unknown[] };
      if (n['@xmlUrl']) out.push({ title: (n['@title'] || n['@text'] || '').trim(), feedUrl: n['@xmlUrl'].trim() });
      walk(n.outline);
    }
  };
  walk(doc.opml?.body?.outline);
  return out;
}

/** The feed a followed show reads, if known. */
const feedOfShow = (id: string) => knownShow(id)?.feedUrl ?? metShow(id)?.feedUrl;
const sameFeed = (a: string) => feedLink(a).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '').toLowerCase();

/** Follow the shows from another app's OPML file. A show already followed (by the same feed) isn't added twice. Their
 * names show at once; artwork and episodes come as each feed is read. */
export function followFromOpml(list: { title: string; feedUrl: string }[]): { added: number; had: number } {
  const ids = following();
  const have = new Set(ids.map(feedOfShow).filter((f): f is string => !!f).map(sameFeed));
  const next = [...ids];
  let added = 0;
  let had = 0;
  for (const { title, feedUrl } of list) {
    const key = sameFeed(feedUrl);
    if (have.has(key)) {
      had++;
      continue;
    }
    have.add(key);
    const url = feedLink(feedUrl);
    const id = `rss-${hashOf(url)}`;
    if (!knownShow(id)) remember({ id, title: title || 'A podcast', author: '', categories: [], feedUrl: url });
    next.push(id);
    added++;
  }
  if (added) setFollowing(next);
  return { added, had };
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The shows followed, as an OPML file another podcast app can import. */
export function opmlOf(): { text: string; count: number } {
  const rows = following()
    .map((id) => ({ s: knownShow(id) ?? metShow(id), id }))
    .filter((r) => r.s?.feedUrl)
    .map(({ s }) => `    <outline type="rss" text="${esc(s!.title)}" title="${esc(s!.title)}" xmlUrl="${esc(s!.feedUrl!)}"/>`);
  return {
    count: rows.length,
    text: `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>Story Heart podcasts</title></head>
  <body>
${rows.join('\n')}
  </body>
</opml>
`,
  };
}

// ---------- Demonstration data (development builds, when the charts can't be reached; every name is made up) ----------

const DEMO: Show[] = [
  { id: 'd1', title: 'The Reading Room', author: 'Demo Studio', categories: ['Books'], description: 'Writers talk about the books that made them. A demonstration show.' },
  { id: 'd2', title: 'Margins and Footnotes', author: 'Demo Studio', categories: ['Books'], description: 'Short talks on classic novels. A demonstration show.' },
  { id: 'd3', title: 'Plain History', author: 'Demo Studio', categories: ['History'], description: 'One past event, told plainly. A demonstration show.' },
  { id: 'd4', title: 'Small Hours Stories', author: 'Demo Studio', categories: ['Fiction'], description: 'Quiet stories for late at night. A demonstration show.' },
  { id: 'd5', title: 'Thinking Slowly', author: 'Demo Studio', categories: ['Self-Improvement'], description: 'Calm habits, one at a time. A demonstration show.' },
  { id: 'd6', title: 'Money, Simply', author: 'Demo Studio', categories: ['Business'], description: 'Money questions, answered simply. A demonstration show.' },
  { id: 'd7', title: 'Case Files Weekly', author: 'Demo Studio', categories: ['True Crime'], description: 'Old cases, carefully told. A demonstration show.' },
  { id: 'd8', title: 'Science in Ten', author: 'Demo Studio', categories: ['Science'], description: 'One idea from science in ten minutes. A demonstration show.' },
  { id: 'd9', title: 'சிறுகதை மாலை', author: 'Demo Studio', categories: ['Fiction'], description: 'தமிழ்ச் சிறுகதைகள். A demonstration show.' },
  { id: 'd10', title: 'Laughing Matters', author: 'Demo Studio', categories: ['Comedy'], description: 'A demonstration show.' },
  { id: 'd11', title: 'Daily Brief', author: 'Demo Studio', categories: ['News'], description: 'A demonstration show.' },
  { id: 'd12', title: 'Little Listeners', author: 'Demo Studio', categories: ['Kids & Family'], description: 'A demonstration show.' },
];

function demoShows(genre?: number): Show[] {
  const name = GENRES.find((g) => g.genre === genre)?.label;
  const map: Record<string, string> = { 'Self-improvement': 'Self-Improvement', 'True crime': 'True Crime', 'Kids & family': 'Kids & Family' };
  const want = name ? (map[name] ?? name) : undefined;
  const list = want ? DEMO.filter((s) => s.categories.includes(want)) : DEMO;
  return (list.length ? list : DEMO).slice(0, 12);
}

const EP = ['Why we still read the classics', 'The first line', 'A year of reading slowly', 'On rereading', 'Libraries we loved', 'Letters and diaries', 'The art of the short story', 'Ten minutes on habits'];

function demoEpisodes(s: Show): Episode[] {
  return [0, 1, 2, 3, 4].map((n) => ({
    id: `${s.id}e${n}`,
    title: EP[(n + s.title.length) % EP.length]!,
    show: s.title,
    showId: s.id,
    date: Date.now() - (n * 6 + s.title.length) * HOUR,
    minutes: 18 + ((n * 7 + s.title.length) % 40),
  }));
}
