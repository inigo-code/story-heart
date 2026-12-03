import { XMLParser } from 'fast-xml-parser';

import { storage } from './storage';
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

async function cached<T>(key: string, maxAge: number, get: () => Promise<T>): Promise<T> {
  const k = `pod:${key}`;
  let old: { at: number; data: T } | null = null;
  try {
    const raw = storage.getItemSync(k);
    old = raw ? (JSON.parse(raw) as { at: number; data: T }) : null;
  } catch {
    old = null;
  }
  if (old && Date.now() - old.at < maxAge) return old.data;
  try {
    const data = await get();
    try {
      storage.setItemSync(k, JSON.stringify({ at: Date.now(), data }));
    } catch {
      // A full disk only loses the cache.
    }
    return data;
  } catch (e) {
    if (old) return old.data;
    throw e;
  }
}

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`podcasts ${res.status}`);
  return (await res.json()) as T;
}

const big = (url?: string) => url?.replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)$/, '/600x600bb.$2');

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
        return shows.filter((s) => feeds.has(s.id)).map((s) => ({ ...s, feedUrl: feeds.get(s.id) }));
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
    return (data.results ?? []).map(fromLookup).filter((s) => s.id && s.feedUrl);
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

function firstItems(body: string, n = FEED_ITEMS): string {
  const re = /<item[\s>]/g;
  let m: RegExpExecArray | null = null;
  for (let i = 0; i <= n; i++) {
    m = re.exec(body);
    if (!m) return body;
  }
  return `${body.slice(0, m!.index)}</channel></rss>`;
}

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

/** A show with no open feed (locked to one platform): Story Heart plays everything itself, so it can't offer it. */
export class ClosedShow extends Error {}

/** A feed's address, split into the address and a sign-in, for private feeds given as https://name:key@host/... */
function feedRequest(url: string): { url: string; headers: Record<string, string> } {
  const m = /^(https?:\/\/)([^/@:]+):([^/@]*)@(.*)$/i.exec(url.trim());
  if (!m) return { url: url.trim(), headers: {} };
  return { url: `${m[1]}${m[4]}`, headers: { Authorization: `Basic ${btoa(`${decodeURIComponent(m[2]!)}:${decodeURIComponent(m[3]!)}`)}` } };
}

/** Read a show's RSS feed: the show as the feed gives it, and its episodes that carry their own audio. */
async function readFeed(feedUrl: string, id: string, base?: Show): Promise<{ show: Show; episodes: Episode[] }> {
  const req = feedRequest(feedUrl);
  const res = await fetch(req.url, { headers: req.headers });
  if (!res.ok) throw new Error(`feed ${res.status}`);
  const doc = xml.parse(firstItems(await res.text())) as { rss?: { channel?: Record<string, unknown> } };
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
      image: (it['itunes:image'] as { '@href'?: string } | undefined)?.['@href'] ?? shown.image,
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
export async function show(id: string, cc = homeCountry()): Promise<{ show: Show; episodes: Episode[] } | null> {
  try {
    return await cached(`show:${id}`, 2 * HOUR, async () => {
      if (id.startsWith('rss-')) {
        const known = knownShow(id);
        if (!known?.feedUrl) throw new Error('not found');
        return readFeed(known.feedUrl, id, known);
      }
      const found = await json<{ results?: LookupResult[] }>(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&entity=podcast&country=${cc}`);
      const r = found.results?.[0];
      if (r && !r.feedUrl) throw new ClosedShow('closed');
      if (!r?.feedUrl) throw new Error('not found');
      return readFeed(r.feedUrl, id, fromLookup(r));
    });
  } catch (e) {
    if (e instanceof ClosedShow) throw e;
    if (__DEV__) {
      const s = DEMO.find((x) => x.id === id);
      return s ? { show: s, episodes: demoEpisodes(s) } : null;
    }
    throw e;
  }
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
export async function addFeed(link: string): Promise<string> {
  let url = link.trim();
  if (!/^https?:\/\//i.test(url)) url = `https://${url.replace(/^(feed|podcast|pcast|itpc):\/*/i, '')}`;
  const id = `rss-${hashOf(url)}`;
  const got = await readFeed(url, id);
  if (!got.episodes.length) throw new Error('no episodes');
  try {
    storage.setItemSync(`pod:show:${id}`, JSON.stringify({ at: Date.now(), data: got }));
  } catch {
    // Read again when opened.
  }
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
}

export const knownShow = (id: string): Show | undefined => knownShows()[id];

/** New episodes from the shows the reader follows, newest first (from each show's feed, cached for two hours). */
export async function fromFollowed(days = 30, max = 40): Promise<Episode[]> {
  const ids = following();
  const got = await Promise.all(ids.map((id) => show(id).catch(() => null)));
  const since = Date.now() - days * 24 * HOUR;
  return got
    .flatMap((g) => (g ? g.episodes.filter((e) => e.date >= since).slice(0, 10) : []))
    .sort((a, b) => b.date - a.date)
    .slice(0, max);
}

/** The newest episodes across the top few shows of a chart. */
export async function freshEpisodes(shows: Show[], count = 6): Promise<Episode[]> {
  const got = await Promise.all(shows.slice(0, count).map((s) => show(s.id).catch(() => null)));
  return got
    .map((g) => g?.episodes[0])
    .filter((e): e is Episode => !!e)
    .sort((a, b) => b.date - a.date);
}

// ---------- Following (on the phone) ----------

const FOLLOW = 'pod:following';

export function following(): string[] {
  try {
    return JSON.parse(storage.getItemSync(FOLLOW) ?? '[]') as string[];
  } catch {
    return [];
  }
}

const followers = new Set<() => void>();

export function setFollowing(ids: string[]) {
  try {
    storage.setItemSync(FOLLOW, JSON.stringify(ids));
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
