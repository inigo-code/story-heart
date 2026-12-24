import { XMLParser } from 'fast-xml-parser';
import { AppState, PixelRatio, Platform } from 'react-native';

import { UA, fetchIn } from './net';
import { whenShown } from './start';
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

// The first new thing shows almost at once; while more keep coming (forty feeds answering one by one), the screens
// redraw about once a second, not at each, which kept the phone too busy to read the rest.
let lastTold = 0;
function told() {
  if (freshTimer) return;
  freshTimer = setTimeout(
    () => {
      freshTimer = null;
      lastTold = Date.now();
      freshers.forEach((f) => f());
    },
    Math.max(150, lastTold + 900 - Date.now()),
  );
}

/** Pull to refresh: what is asked for next is fetched again, not taken from the phone. */
export function refreshPodcasts() {
  forcedAt = Date.now();
}

// What was read from the phone is held in memory too: Your podcasts asks for every followed show's episodes at each
// visit, and reading forty shows' kept feeds again each time (100 KB apiece) held up the page.
const memo = new Map<string, Kept<unknown>>();
// Shows only looked at (a chart's, a search's) are let go from memory after a while: each is a whole feed, and a long
// browse kept every one for as long as the app ran. Followed shows stay, as Your podcasts reads them all at each visit.
const LOOKED_AT = 16;
function letGo() {
  const shows = [...memo.keys()].filter((k) => k.startsWith('pod:show:'));
  if (shows.length <= LOOKED_AT + following().length) return;
  const keep = new Set(following().map((id) => `pod:show:${id}`));
  let extra = shows.filter((k) => !keep.has(k)).length - LOOKED_AT;
  // The oldest first: a show read again goes to the back (`kept`).
  for (const k of shows) {
    if (extra <= 0) break;
    if (keep.has(k) || unsaved.has(k) || inflight.has(k)) continue;
    memo.delete(k);
    extra--;
  }
}
// What the phone doesn't have is remembered as well: shows never read were looked for again at every redraw.
const none = new Set<string>();
function kept<T>(k: string): Kept<T> | null {
  const m = memo.get(k);
  if (m) {
    if (k.startsWith('pod:show:')) {
      memo.delete(k);
      memo.set(k, m);
    }
    return m as Kept<T>;
  }
  if (none.has(k)) return null;
  try {
    const raw = storage.getItemSync(k);
    const v = raw ? (JSON.parse(raw) as Kept<T>) : null;
    if (v) {
      memo.set(k, v);
      if (k.startsWith('pod:show:')) letGo();
    }
    else none.add(k);
    return v;
  } catch {
    return null;
  }
}
function keep<T>(k: string, data: T) {
  put(k, { at: Date.now(), data });
}

// Answers are in memory at once and written to the phone a little later, one at a time and off this thread: each write
// held the phone up for 30 to 100 ms, and forty shows' feeds come in together. When each feed was looked at is written
// last (`saveChecks`), so a feed is never marked as read when its episodes didn't land.
const unsaved = new Set<string>();
let saving = false;
function put(k: string, v: Kept<unknown>) {
  memo.delete(k);
  memo.set(k, v);
  if (k.startsWith('pod:show:')) setTimeout(letGo, 0);
  none.delete(k);
  unsaved.add(k);
  saveSoon();
}
function saveSoon() {
  if (saving) return;
  saving = true;
  setTimeout(saveNext, 800);
}
function saveNext() {
  const k = unsaved.values().next().value;
  if (k === undefined) {
    saving = false;
    return saveChecks();
  }
  unsaved.delete(k);
  const v = memo.get(k);
  const next = () => setTimeout(saveNext, 30);
  if (!v) return void next();
  // A full disk only loses the cache; the feed is then read again next time.
  storage.setItem(k, JSON.stringify(v)).catch(() => dropCheck(k)).finally(next);
}

// Kept shows are read a few at a time, about 8 ms of reading a turn, the rest after the phone has drawn a frame. Your
// podcasts asks for every followed show at once, and forty kept feeds read in one go (100 KB apiece) held the phone up
// for nearly two seconds the first time Podcasts was opened.
const reads: (() => void)[] = [];
let reading = false;
function keptSoon<T>(k: string): Promise<Kept<T> | null> {
  const m = memo.get(k);
  if (m) return Promise.resolve(m as Kept<T>);
  if (none.has(k)) return Promise.resolve(null);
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

// ---------- Shows Apple's search leaves out, from the Podcast Index ----------
// Asked through the app's own server (supabase/functions/podcasts), which holds the Index's key. Its Tamil "trending"
// list isn't used: looked at on 2026-12-23, it was 22 shows, mostly news and sermons.

type IndexShow = { apple?: string; title: string; author: string; image?: string; description?: string; categories: string[]; lang: string; feedUrl: string; episodes?: number; newest?: number; explicit?: boolean };

const INDEX = process.env.EXPO_PUBLIC_SUPABASE_URL ? `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/podcasts` : null;
const plainName = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
/** What tells two shows are one: Apple's number, the feed, and the name with its author (or a long name alone). */
const marksOf = (s: Show) => [s.id, s.feedUrl ? sameFeed(s.feedUrl) : s.id, plainName(s.title).length > 12 ? plainName(s.title) : plainName(s.title + s.author)];

async function indexSearch(term: string, wanted?: (f: IndexShow) => boolean): Promise<Show[]> {
  if (!INDEX) return [];
  const found = await json<IndexShow[]>(`${INDEX}?op=search&q=${encodeURIComponent(term)}`);
  const seen = new Set<string>();
  const shows: Show[] = [];
  for (const f of found) {
    if (wanted && !wanted(f)) continue;
    const s: Show = {
      // Apple's own number where it has one, so a show followed from a chart is the same show here.
      id: f.apple ?? `rss-${hashOf(feedLink(f.feedUrl))}`,
      title: f.title,
      author: f.author,
      image: f.image?.replace(/^http:/i, 'https:'),
      categories: f.categories,
      feedUrl: feedLink(f.feedUrl),
    };
    const marks = marksOf(s);
    if (marks.some((m) => seen.has(m))) continue;
    marks.forEach((m) => seen.add(m));
    shows.push(s);
  }
  keepFeeds(shows);
  return shows;
}

/** Shows by name or topic that aren't among `have` (Apple's answer). None when the Index can't be reached. */
export async function moreShows(term: string, have: Show[]): Promise<Show[]> {
  const known = new Set(have.flatMap(marksOf));
  const found = await indexSearch(term).catch(() => [] as Show[]);
  return found.filter((s) => !marksOf(s).some((m) => known.has(m)));
}

/** Tamil story shows, by the language and the kind each says it is: those for children, or all the others. Only shows
 * with ten episodes or more and one in the last four years, those still being made first. Empty (and not drawn) without a connection. */
export function tamilStories(children: boolean): Promise<Show[]> {
  const words = children ? ['tamil kids stories', 'tamil stories', 'kadhai tamil'] : ['tamil short stories', 'kadhai tamil', 'tamil stories'];
  return cached(`index:ta:${children ? 'kids' : 'stories'}`, 24 * HOUR, async () => {
    const newest = new Map<string, number>();
    const wanted = (f: IndexShow) => {
      const ok = f.lang === 'ta' && Date.now() - (f.newest ?? 0) * 1000 < 4 * 365 * 24 * HOUR && !f.explicit && (f.episodes ?? 0) >= 10 && f.categories.includes('Kids') === children;
      if (ok) newest.set(sameFeed(feedLink(f.feedUrl)), (f.newest ?? 0) * 1000);
      return ok;
    };
    const found = (await Promise.all(words.map((w) => indexSearch(w, wanted)))).flat();
    const seen = new Set<string>();
    const shows = found.filter((s) => {
      const marks = marksOf(s);
      if (marks.some((m) => seen.has(m))) return false;
      marks.forEach((m) => seen.add(m));
      return true;
    });
    const alive = (s: Show) => Date.now() - (newest.get(sameFeed(s.feedUrl!)) ?? 0) < 270 * 24 * HOUR;
    return [...shows.filter(alive), ...shows.filter((s) => !alive(s))];
  }).catch(() => []);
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

const strip = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    // The line a feed's host adds to its foot says nothing of the show.
    .replace(/\s*(Hosted on Acast\. See acast\.com\/privacy for more information\.|See omnystudio\.com\/listener for privacy information\.|Learn more about your ad choices\. Visit (megaphone\.fm\/adchoices|podcastchoices\.com\/adchoices)\.?)/gi, '')
    .trim();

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

/** The start of a feed, up to its first episodes. Only the first part of the file is asked for, and it is read as it
 * comes: once it holds those episodes the rest isn't waited for. Most servers send just the part; some of the biggest
 * (Megaphone's: Joe Rogan, Ramsey, The Rest Is History) send the whole file, 3 to 7 MB, whatever is asked, and waiting
 * for all of it ran past the time allowed on a phone, so those shows had no cover, genre or episodes.
 *
 * Two sizes: a show's page wants its first FEED_ITEMS episodes; a look for new ones wants only the top of the feed, as
 * new episodes come first. 400 KB a show (servers don't compress a part) took 0.5 to 6 s each on a fast connection;
 * the top 64 KB takes a tenth of that, and a feed that hasn't changed since the last look answers in a line (304). */
type Part = { bytes: number; most: number; items: number; ms: number };
/** `most`: past this much without `items` episodes (each one long), the feed is cut before the episode it cuts through. */
const WHOLE: Part = { bytes: 400_000, most: 2_000_000, items: FEED_ITEMS, ms: 20_000 };
const TOP: Part = { bytes: 65_536, most: 98_304, items: 12, ms: 12_000 };
/** Whether a feed's text runs to its end. */
const ended = (body: string) => /<\/rss>\s*$/i.test(body.slice(-64));
type FeedText = { same: true } | { same?: false; text: string; all: boolean; etag?: string; modified?: string };
function feedStart(feedUrl: string, part: Part, since?: Check): Promise<FeedText> {
  const req = feedRequest(feedUrl);
  return new Promise<FeedText>((resolve, reject) => {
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
        if (++counted > part.items) {
          cutAt = m.index;
          return;
        }
      }
      // A tag the piece cuts through ("<ite") is looked at again with the next piece.
      from = Math.max(end, body.length - 5);
    };
    const finish = (text: string | null, err?: Error, all = false) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      if (text !== null) resolve({ text, all, etag: x.getResponseHeader('etag') ?? undefined, modified: x.getResponseHeader('last-modified') ?? undefined });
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
    }, part.ms);
    /** What has come so far, cut to its first episodes; null while more is wanted. */
    const enough = (body: string, all: boolean): string | null => {
      if (cutAt < 0) count(body);
      if (cutAt >= 0) return `${body.slice(0, cutAt)}</channel></rss>`;
      if (all && (x.status !== 206 || ended(body))) return body;
      if (!all && body.length < part.most) return null;
      // A part (asked for, or too long to wait for) with fewer episodes: end it before the one it cuts through.
      const starts = [...body.matchAll(/<item[\s>]/g)];
      const last = starts[starts.length - 1];
      return last && last.index! > 0 && starts.length > 1 ? `${body.slice(0, last.index)}</channel></rss>` : all ? body : null;
    };
    x.open('GET', req.url);
    const asked: Record<string, string> = { ...UA, ...req.headers, Range: `bytes=0-${part.bytes - 1}` };
    // Only what's new since the last look (a browser would have to ask the server's leave to send these).
    if (since && Platform.OS !== 'web') {
      if (since.etag) asked['If-None-Match'] = since.etag;
      else if (since.modified) asked['If-Modified-Since'] = since.modified;
    }
    for (const [k, v] of Object.entries(asked)) x.setRequestHeader(k, v);
    x.onprogress = () => {
      if (over || x.status >= 300) return;
      const body = x.responseText;
      // Looked at every so often as it comes, not at each piece.
      if (body.length - looked < Math.min(65_536, part.bytes / 4)) return;
      looked = body.length;
      const got = enough(body, false);
      if (got !== null) stop(got);
    };
    x.onload = () => {
      if (over) return;
      if (x.status === 304 && since) {
        over = true;
        clearTimeout(timer);
        return resolve({ same: true });
      }
      if (x.status < 200 || x.status >= 300) return finish(null, new Error(`feed ${x.status}`));
      const body = x.responseText;
      const got = enough(body, true) ?? body;
      finish(got, undefined, got.length === body.length && (x.status !== 206 || ended(body)));
    };
    x.onerror = () => finish(null, new TypeError('Network request failed'));
    x.send();
  });
}

/** A show as the phone keeps it. `part`: only the top of its feed has been read so far (the rest when it's opened). */
type Feed = { show: Show; episodes: Episode[]; part?: boolean };

/** Read a show's RSS feed, as far as its page shows it. */
async function readFeed(feedUrl: string, id: string, base?: Show): Promise<Feed> {
  const got = await feedStart(feedUrl, WHOLE);
  if (got.same) throw new Error('not a feed');
  return parseFeed(got.text, feedUrl, id, base);
}

/** A feed without its episodes' full show notes (`content:encoded`), which nothing here shows: they are most of many
 * feeds, and reading them as XML was most of the time a feed took on a phone. */
function lighter(body: string) {
  const open = '<content:encoded>';
  const close = '</content:encoded>';
  let out = '';
  let from = 0;
  for (;;) {
    const a = body.indexOf(open, from);
    const b = a < 0 ? -1 : body.indexOf(close, a);
    if (b < 0) return out + body.slice(from);
    out += body.slice(from, a);
    from = b + close.length;
  }
}

/** A feed's text read: the show as the feed gives it, and its episodes that carry their own audio. */
function parseFeed(text_: string, feedUrl: string, id: string, base?: Show): Feed {
  const doc = xml.parse(lighter(text_)) as { rss?: { channel?: Record<string, unknown> } };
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
export function show(id: string, cc = homeCountry()): Promise<Feed | null> {
  return showIn(id, cc, false);
}

/** A show read behind the page (lists of new episodes, downloads): after the shows the reader opens. */
export function showLater(id: string): Promise<Feed | null> {
  return showIn(id, homeCountry(), true);
}

// Feeds are read a few at a time. Asked for all at once (forty shows imported from another app), the phone's own limit
// of a few requests to one server (most podcasts share a handful of hosts) queued them, their time ran out while they
// waited, and pull to refresh, the covers and the folders all waited for the slowest. A show opened goes first.
const LANE = 10;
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

// When each feed was last looked at, and what its server called that copy of it (for asking only what's new since).
// Kept apart from the episodes, so a look that finds nothing new writes a line and not the whole show again.
// `whole`: the kept episodes were read in full from that copy, not only its top.
type Check = { at: number; etag?: string; modified?: string; whole?: boolean; full?: number };
const CHECKED = 'pod:checked';
let checked: Record<string, Check> | null = null;
let checksChanged = false;
function checks() {
  if (checked) return checked;
  try {
    checked = JSON.parse(storage.getItemSync(CHECKED) ?? '{}') as Record<string, Check>;
  } catch {
    checked = {};
  }
  return checked;
}
function noteCheck(id: string, c: Check) {
  checks()[id] = c;
  checksChanged = true;
  saveSoon();
}
function dropCheck(k: string) {
  if (k.startsWith('pod:show:')) delete checks()[k.slice('pod:show:'.length)];
}
function saveChecks() {
  if (!checksChanged) return;
  checksChanged = false;
  // If it doesn't land, the feeds are only looked at sooner next time.
  storage.setItem(CHECKED, JSON.stringify(checks())).catch(() => {});
}

/** A followed show is looked at again after this long (a look costs a line when nothing is new); a show opened has its
 * whole feed read again after `OPENED`. Pull to refresh looks at once. */
const LOOK = 20 * 60_000;
const OPENED = 2 * HOUR;
/** A feed that didn't answer is left alone for a while when read behind the page: a minute when the connection may be to
 * blame, longer when its server said no. */
const failures = new Map<string, { at: number; wait: number; why: unknown }>();

/** The shows being looked at now, behind the page (the lists say they're still checking). */
let looking = 0;
const lookers = new Set<() => void>();
function lookingNow(by: number) {
  looking += by;
  lookers.forEach((f) => f());
}
export const lookStore = {
  sub: (f: () => void) => {
    lookers.add(f);
    return () => void lookers.delete(f);
  },
  get: () => looking > 0,
};

const showKey = (id: string) => `pod:show:${id}`;

async function showIn(id: string, cc: string, behind: boolean, wait = false): Promise<Feed | null> {
  const old = await keptSoon<Feed>(showKey(id));
  const c = checks()[id];
  const at = Math.max(old?.at ?? 0, c?.at ?? 0);
  const asked = at < forcedAt;
  const now = Date.now();
  const stale = !old || asked || (behind ? now - at >= LOOK : !!old.data.part || now - (c?.full ?? old.at) >= OPENED);
  const down = behind ? failures.get(id) : undefined;
  const leave = !!down && down.at >= forcedAt && now - down.at < down.wait;
  if (old && (!stale || leave)) return settle(id, old.data);
  if (leave) throw down!.why;
  const p = lookAt(id, cc, behind);
  if (old && !asked && !wait) {
    p.catch(() => {});
    return settle(id, old.data);
  }
  try {
    return settle(id, await p);
  } catch (e) {
    answered(id);
    if (old) return old.data;
    if (e instanceof ClosedShow) throw e;
    if (__DEV__) {
      const s = DEMO.find((x) => x.id === id);
      return s ? { show: s, episodes: demoEpisodes(s) } : null;
    }
    throw e;
  }
}

function settle(id: string, got: Feed) {
  // The name, cover and genres kept for the followed list, put back when they were lost or never came (a show
  // imported from another app, whose feed was kept before its cover was).
  const k = knownShow(id);
  if (!k || (!k.image && got.show.image) || (!k.categories.length && got.show.categories.length)) remember({ ...got.show, title: k?.title || got.show.title });
  answered(id);
  appleArt(id, got.show);
  return got;
}

/** Look at a show's feed now (one look at a time, however many ask). The screens are told only when something is new. */
function lookAt(id: string, cc: string, behind: boolean): Promise<Feed> {
  const whole = inflight.get(`${showKey(id)}:whole`);
  const k = `${showKey(id)}:${behind ? 'top' : 'whole'}`;
  const going = (whole ?? inflight.get(k)) as Promise<Feed> | undefined;
  if (going) return going;
  if (behind) lookingNow(1);
  const p = inLane(() => readShow(id, cc, behind), behind)
    .then(
      ({ data, changed }) => {
        failures.delete(id);
        if (changed) told();
        return data;
      },
      (e: unknown) => {
        const connection = (e as Error)?.name === 'AbortError' || e instanceof TypeError;
        failures.set(id, { at: Date.now(), wait: connection ? 60_000 : 30 * 60_000, why: e });
        throw e;
      },
    )
    .finally(() => {
      inflight.delete(k);
      if (behind) lookingNow(-1);
    });
  inflight.set(k, p);
  return p;
}

async function readShow(id: string, cc: string, behind: boolean): Promise<{ data: Feed; changed: boolean }> {
  const old = kept<Feed>(showKey(id))?.data;
  // The feed already known (from a chart, a search or the last visit) is read straight away; Apple is asked only when
  // it isn't, or when the feed has moved (not when the connection is slow or gone: asking Apple too would only wait).
  const base = old?.show ?? knownShow(id) ?? metShow(id);
  const feed = base?.feedUrl;
  if (feed) {
    try {
      return await readAgain(feed, id, base, old, behind);
    } catch (e) {
      if ((e as Error)?.name === 'AbortError' || e instanceof TypeError || id.startsWith('rss-')) throw e;
    }
  }
  if (id.startsWith('rss-')) throw new Error('not found');
  const found = await json<{ results?: LookupResult[] }>(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&entity=podcast&country=${cc}`);
  const r = found.results?.[0];
  if (r && !r.feedUrl) throw new ClosedShow('closed');
  if (!r?.feedUrl) throw new Error('not found');
  return readAgain(r.feedUrl, id, fromLookup(r), undefined, false);
}

/** Whether a show lists its newest episode first (nearly all do), so new ones are at the top of its feed. */
const newestFirst = (eps: Episode[]) => !!eps.length && eps.every((e) => e.date <= eps[0]!.date);

/** A feed read again: only its top when looking for new episodes, joined to those the phone has; in full when the show
 * is opened, when its newest aren't at the top, or when more came out since than the top holds. */
async function readAgain(feedUrl: string, id: string, base: Show | undefined, old: Feed | undefined, behind: boolean): Promise<{ data: Feed; changed: boolean }> {
  const c = old ? checks()[id] : undefined;
  const now = Date.now();
  const same = (next: Check) => {
    noteCheck(id, next);
    // What's kept is cleared when it hasn't been fetched for weeks (tidy.ts): a quiet show's is marked as fresh.
    const k = memo.get(showKey(id));
    if (k && now - k.at > 7 * 24 * HOUR) keep(showKey(id), old!);
    return { data: old!, changed: false };
  };
  const save = (data: Feed, next: Check) => {
    noteCheck(id, next);
    keep(showKey(id), data);
    return { data, changed: true };
  };

  if (behind && (!old || newestFirst(old.episodes))) {
    const got = await feedStart(feedUrl, TOP, c);
    if (got.same) return same({ ...c!, at: now });
    const next: Check = { at: now, etag: got.etag, modified: got.modified, full: c?.full ?? kept<Feed>(showKey(id))?.at };
    // A top with less than one whole episode in it (very long notes) says nothing: the feed is read in full below.
    const usable = got.all || got.text.endsWith('</channel></rss>');
    if (!usable) {
      // Below.
    } else if (!old) {
      const read = parseFeed(got.text, feedUrl, id, base);
      if (read.episodes.length) return save(got.all ? read : { ...read, part: true }, got.all ? { ...next, whole: true, full: now } : next);
    } else {
      const have = new Set(old.episodes.map((e) => e.id));
      const upTo = firstKnown(got.text, have);
      if (upTo === 0) return same(next);
      const top = parseFeed(upTo ? `${got.text.slice(0, upTo)}</channel></rss>` : got.text, feedUrl, id, old.show).episodes;
      const fresh = top.filter((e) => !have.has(e.id));
      if (upTo || fresh.length < top.length) return fresh.length ? save({ ...old, episodes: [...fresh, ...old.episodes].slice(0, FEED_ITEMS) }, next) : same(next);
    }
  }

  const got = await feedStart(feedUrl, WHOLE, c?.whole && !old?.part ? c : undefined);
  if (got.same) return same({ ...c!, at: now, full: now });
  return save(parseFeed(got.text, feedUrl, id, base), { at: now, etag: got.etag, modified: got.modified, whole: true, full: now });
}

/** Where in a feed's text the first episode the phone already has begins: 0 when it's the very first (nothing new),
 * null when none is there. Found without reading the feed as XML, which is the slow part on a phone. */
function firstKnown(body: string, have: Set<string>): number | null {
  const starts = [...body.matchAll(/<item[\s>]/g)].map((m) => m.index!);
  for (let i = 0; i < starts.length; i++) {
    const guid = /<guid[^>]*>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/guid>/i.exec(body.slice(starts[i], starts[i + 1]))?.[1];
    if (guid && have.has(guid.trim().replace(/&amp;/g, '&'))) return i ? starts[i]! : 0;
  }
  return null;
}

/** Shows in the order to look at them: those never read first, then the ones that brought something most lately, which
 * are the likeliest to have something new (a daily show before one that ended last year). */
function likeliest(ids: string[]): string[] {
  const last = (id: string) => kept<Feed>(showKey(id))?.data.episodes.reduce((a, e) => Math.max(a, e.date), 0) ?? Infinity;
  return ids
    .map((id) => ({ id, at: last(id) }))
    .sort((a, b) => (a.at === b.at ? 0 : b.at - a.at))
    .map((x) => x.id);
}

/** Look for new episodes of every show followed, if it has been a while: as the app opens or comes back, and as Your
 * podcasts is opened, so they're there without waiting. Resolves once every feed has answered or given up. */
export async function checkFollowed(): Promise<void> {
  const ids = following();
  await Promise.all(ids.map((id) => keptSoon<Feed>(showKey(id))));
  await Promise.all(likeliest(ids).map((id) => showIn(id, homeCountry(), true, true).catch(() => null)));
}

/** Started once, by the root layout. */
export function startFollowedCheck() {
  if (Platform.OS === 'web') return;
  whenShown(() => void checkFollowed(), 1500);
  AppState.addEventListener('change', (st) => {
    if (st !== 'active') return;
    // Back, perhaps with a connection again.
    for (const [id, f] of failures) if (f.wait <= 60_000) failures.delete(id);
    void checkFollowed();
  });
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
        put(`pod:show:${id}`, { at: c.at, data });
        told();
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
  const was = k[sh.id];
  if (was && was.title === small.title && was.author === small.author && was.image === small.image && was.feedUrl === small.feedUrl && was.categories.join() === small.categories.join()) return;
  k[sh.id] = small;
  knownUnsaved ??= setTimeout(saveKnown, 700);
  ping();
}

// Written once for a burst of shows; at once when shows are followed, as an added show's feed is only known from here.
let knownUnsaved: ReturnType<typeof setTimeout> | null = null;
function saveKnown() {
  if (!knownUnsaved) return;
  clearTimeout(knownUnsaved);
  knownUnsaved = null;
  try {
    storage.setItemSync(KNOWN, JSON.stringify(knownShows()));
  } catch {
    // Kept for this session.
  }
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
  // Only a show without a cover yet counts towards Getting your shows ready: the others change nothing on screen.
  if (!knownShows()[id]?.image) ping();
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

/** How long the rest of the feeds are given once the first has answered, when the phone has none yet. */
const GATHER = 400;

/** New episodes from the shows the reader follows (or only `only` of them), newest first. What the phone has comes at
 * once, and the screens are told (`onFresh`) as each feed brings something new; only when the phone has nothing yet is
 * the first answer waited for. `wait`: for every feed, as pull to refresh does. Rejects when nothing could be read. */
export async function fromFollowed(days = 30, max = 40, only?: string[], wait = false): Promise<Episode[]> {
  const ids = only ?? following();
  const got: (Feed | null)[] = await Promise.all(ids.map((id) => keptSoon<Feed>(showKey(id)).then((k) => k?.data ?? null)));
  const had = got.some(Boolean);
  let first = () => {};
  const one = new Promise<void>((go) => (first = go));
  const asked = Promise.all(
    likeliest(ids).map((id) =>
      showLater(id).then(
        (g) => {
          if (g) got[ids.indexOf(id)] = g;
          first();
        },
        () => {},
      ),
    ),
  );
  if (wait) await asked;
  else if (!had) await Promise.race([asked, one.then(() => new Promise((go) => setTimeout(go, GATHER)))]);
  if (ids.length && !got.some(Boolean)) throw new Error('no feeds');
  const since = Date.now() - days * 24 * HOUR;
  return got
    .flatMap((g) => (g ? g.episodes.filter((e) => e.date >= since).sort((a, b) => b.date - a.date).slice(0, 10) : []))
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
  saveKnown();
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
  saveKnown();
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
