// Story Heart's podcast lists, search and shows, from the Podcast Index (https://podcastindex-org.github.io/docs-api/).
// The Index needs a key and secret and signed requests; they live here, as the function's secrets
// (PODCAST_INDEX_KEY, PODCAST_INDEX_SECRET, set by Inigo with `supabase secrets set`), never in the app.
//
//   ?op=trending&cat=Books&lang=en&max=20   top shows
//   ?op=recent&cat=Books&lang=en&max=10     newest episodes of top shows
//   ?op=search&q=history                    shows by name
//   ?op=show&id=123                          a show and its latest episodes
//
// Answers are trimmed to what the app shows and cached for a few hours. Nothing about the reader is sent or kept.

const API = 'https://api.podcastindex.org/api/1.0';
const UA = 'StoryHeart/0.1 (+https://heartapps.github.io/)';

async function signed(path: string): Promise<any> {
  const key = Deno.env.get('PODCAST_INDEX_KEY') ?? '';
  const secret = Deno.env.get('PODCAST_INDEX_SECRET') ?? '';
  const now = Math.floor(Date.now() / 1000).toString();
  const hash = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(key + secret + now));
  const auth = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const res = await fetch(API + path, { headers: { 'User-Agent': UA, 'X-Auth-Key': key, 'X-Auth-Date': now, Authorization: auth } });
  if (!res.ok) throw new Error(`index ${res.status}`);
  return res.json();
}

const show = (f: any) => ({
  id: String(f.id ?? f.feedId),
  title: f.title ?? '',
  author: f.author ?? f.ownerName ?? '',
  image: f.artwork || f.image || undefined,
  description: f.description ?? undefined,
  categories: Object.values(f.categories ?? {}) as string[],
  lang: (f.language ?? '').slice(0, 2),
});

const episode = (e: any) => ({
  id: String(e.id),
  title: e.title ?? '',
  show: e.feedTitle ?? '',
  showId: String(e.feedId),
  image: e.image || e.feedImage || undefined,
  date: (e.datePublished ?? 0) * 1000,
  minutes: Math.round((e.duration ?? 0) / 60),
  audio: e.enclosureUrl ?? undefined,
});

const q = (p: Record<string, string | null>) =>
  Object.entries(p)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v!)}`)
    .join('&');

Deno.serve(async (req) => {
  const u = new URL(req.url);
  const op = u.searchParams.get('op');
  const cat = u.searchParams.get('cat');
  const lang = u.searchParams.get('lang');
  const max = String(Math.min(40, Number(u.searchParams.get('max') ?? 20) || 20));
  try {
    let body: unknown;
    if (op === 'trending') body = (await signed(`/podcasts/trending?${q({ max, cat, lang })}`)).feeds.map(show);
    else if (op === 'recent') {
      // The newest episode of each top show (the Index's recent-episodes list can't be filtered by category).
      const feeds = (await signed(`/podcasts/trending?${q({ max, cat, lang })}`)).feeds as any[];
      const ids = feeds.map((f) => f.id).join(',');
      const items = ids ? ((await signed(`/episodes/byfeedid?id=${ids}&max=${feeds.length * 2}`)).items as any[]) : [];
      const seen = new Set<string>();
      body = items.filter((e) => !seen.has(String(e.feedId)) && seen.add(String(e.feedId))).map(episode);
    }
    else if (op === 'search') body = (await signed(`/search/byterm?${q({ q: u.searchParams.get('q'), max: '30' })}`)).feeds.map(show);
    else if (op === 'show') {
      const id = u.searchParams.get('id') ?? '';
      const [f, e] = await Promise.all([signed(`/podcasts/byfeedid?id=${encodeURIComponent(id)}`), signed(`/episodes/byfeedid?id=${encodeURIComponent(id)}&max=40`)]);
      body = { show: show(f.feed), episodes: e.items.map(episode) };
    } else return new Response('unknown op', { status: 400 });
    return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=10800' } });
  } catch {
    return new Response('[]', { status: 502, headers: { 'Content-Type': 'application/json' } });
  }
});
