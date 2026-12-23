// Story Heart's podcast lists and search from the Podcast Index (https://podcastindex-org.github.io/docs-api/), for what
// Apple's charts lack: what's on air in Tamil, and shows Apple doesn't list. Set up: supabase/SETUP.md, section 5.
//
//   ?op=trending&lang=ta&cat=Books&max=30   the shows most listened to now, in a language, in a subject
//   ?op=search&q=history                    shows by name
//
// The Index needs a key and a secret and signed requests; they live here as the function's secrets (PODCAST_INDEX_KEY,
// PODCAST_INDEX_SECRET, set by Inigo), never in the app. Each show comes with its own feed: the app reads its episodes
// from there, as it does for every show. Deployed with JWT verification off, since readers needn't sign in; so it only
// answers these two questions, in a narrow form, and keeps each answer for a few hours. Nothing about the reader is
// sent on, kept or logged.

const API = 'https://api.podcastindex.org/api/1.0';
const KEEP = 3 * 60 * 60 * 1000;
const HEADERS = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };

const kept = new Map<string, { at: number; body: string }>();

type Feed = {
  id?: number;
  itunesId?: number | null;
  title?: string;
  author?: string;
  ownerName?: string;
  artwork?: string;
  image?: string;
  description?: string;
  url?: string;
  language?: string;
  categories?: Record<string, string> | null;
  dead?: number;
  explicit?: boolean;
  episodeCount?: number;
  newestItemPubdate?: number;
  newestItemPublishTime?: number;
  lastHttpStatus?: number;
};

async function index(path: string, key: string, secret: string): Promise<Feed[]> {
  const now = Math.floor(Date.now() / 1000).toString();
  const hash = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(key + secret + now));
  const signed = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const res = await fetch(API + path, {
    headers: { 'User-Agent': 'StoryHeart/1.0', 'X-Auth-Key': key, 'X-Auth-Date': now, Authorization: signed },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`index ${res.status}`);
  return ((await res.json()) as { feeds?: Feed[] }).feeds ?? [];
}

const show = (f: Feed) => ({
  apple: f.itunesId ? String(f.itunesId) : undefined,
  title: (f.title ?? '').trim(),
  author: (f.author || f.ownerName || '').trim(),
  image: f.artwork || f.image || undefined,
  description: f.description?.slice(0, 400),
  categories: Object.values(f.categories ?? {}).slice(0, 4),
  lang: (f.language ?? '').slice(0, 2).toLowerCase(),
  feedUrl: f.url,
  episodes: f.episodeCount,
  newest: f.newestItemPubdate ?? f.newestItemPublishTime,
  explicit: f.explicit || undefined,
});

/** A show that can be heard: its feed answers and has something in it. */
const heard = (f: Feed) => !f.dead && f.episodeCount !== 0 && ![404, 410].includes(f.lastHttpStatus ?? 0) && !!f.title && /^https?:\/\//i.test(f.url ?? '');

/** The question as a path of the Index, or null when it isn't one of the two. */
function pathOf(p: URLSearchParams): string | null {
  const op = p.get('op');
  if (op === 'trending') {
    const lang = p.get('lang') ?? '';
    const cat = p.get('cat') ?? '';
    if (!/^[a-z]{2}$/.test(lang) || !/^[A-Za-z &-]{0,40}$/.test(cat)) return null;
    const max = Math.min(50, Math.max(1, Math.floor(Number(p.get('max'))) || 30));
    return `/podcasts/trending?max=${max}&lang=${lang}${cat ? `&cat=${encodeURIComponent(cat)}` : ''}`;
  }
  if (op === 'search') {
    const q = (p.get('q') ?? '').trim().slice(0, 80);
    return q ? `/search/byterm?max=30&q=${encodeURIComponent(q)}` : null;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: { ...HEADERS, 'Access-Control-Allow-Headers': '*' } });
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const key = Deno.env.get('PODCAST_INDEX_KEY')?.trim();
  const secret = Deno.env.get('PODCAST_INDEX_SECRET')?.trim();
  if (!key || !secret) return new Response('Not set up', { status: 503, headers: HEADERS });
  const path = pathOf(new URL(req.url).searchParams);
  if (!path) return new Response('Bad request', { status: 400, headers: HEADERS });
  const had = kept.get(path);
  if (had && Date.now() - had.at < KEEP) return new Response(had.body, { headers: HEADERS });
  try {
    const shows = (await index(path, key, secret)).filter(heard).map(show);
    const body = JSON.stringify(shows);
    if (kept.size >= 200) kept.delete(kept.keys().next().value!);
    kept.set(path, { at: Date.now(), body });
    return new Response(body, { headers: HEADERS });
  } catch (e) {
    console.error('podcasts', e instanceof Error ? e.message : 'failed');
    // Better a few hours old than nothing.
    return had ? new Response(had.body, { headers: HEADERS }) : new Response('Try again', { status: 502, headers: HEADERS });
  }
});
