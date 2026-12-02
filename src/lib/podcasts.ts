import Constants from 'expo-constants';

import { storage } from './storage';

// Podcasts: the built-in lists (top shows, top episodes, categories, curated lists), search and a show's episodes,
// all from the Podcast Index through our own edge function (supabase/functions/podcasts), which holds the key and
// secret. Answers are cached on the phone, so the lists still show offline. Following a show is kept on the phone.
//
// Until the edge function is deployed (`extra.podcastsUrl` in app.json), development builds show demonstration shows
// with made-up names, so the screens can be checked; release builds say podcasts are coming.

export type Show = { id: string; title: string; author: string; image?: string; description?: string; categories: string[]; lang: string };
export type Episode = { id: string; title: string; show: string; showId: string; image?: string; date: number; minutes: number; audio?: string };

export type ListKind = { id: string; title: string; sub?: string; cat?: string; lang?: string };

/** The categories offered as pills, by the Podcast Index's own category names. */
export const CATEGORIES: { id: string; label: string; cat?: string; lang?: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'books', label: 'Books', cat: 'Books' },
  { id: 'learning', label: 'Learning', cat: 'Education,Science,History' },
  { id: 'stories', label: 'Stories', cat: 'Fiction,Drama' },
  { id: 'self', label: 'Self-help', cat: 'Self-Improvement' },
  { id: 'business', label: 'Business', cat: 'Business' },
  { id: 'crime', label: 'True crime', cat: 'True Crime' },
  { id: 'tamil', label: 'தமிழ்', lang: 'ta' },
];

/** The curated lists under the charts, each a query the edge function answers. */
export const LISTS: ListKind[] = [
  { id: 'books', title: 'For readers', sub: 'Books, authors and the craft of writing', cat: 'Books' },
  { id: 'learning', title: 'Learn something', sub: 'Science, history and ideas', cat: 'Education,Science,History' },
  { id: 'stories', title: 'Stories to listen to', sub: 'Fiction and audio drama', cat: 'Fiction,Drama' },
  { id: 'self', title: 'Mind and habits', sub: 'Self-help, done calmly', cat: 'Self-Improvement' },
  { id: 'business', title: 'Money and work', cat: 'Business' },
  { id: 'tamil', title: 'In Tamil', lang: 'ta' },
];

const URL_BASE = (Constants.expoConfig?.extra as { podcastsUrl?: string } | undefined)?.podcastsUrl;

/** Whether real podcast lists are available (the edge function is configured), or demonstration ones (development). */
export const PODCASTS_LIVE = !!URL_BASE;
export const PODCASTS_DEMO = !URL_BASE && __DEV__;

const DAY = 24 * 60 * 60 * 1000;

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

async function call<T>(params: Record<string, string | number | undefined>): Promise<T> {
  const q = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
  const res = await fetch(`${URL_BASE}?${q}`);
  if (!res.ok) throw new Error(`podcasts ${res.status}`);
  return (await res.json()) as T;
}

/** Top shows, overall or for a category or language. */
export function topShows(opts: { cat?: string; lang?: string; max?: number } = {}): Promise<Show[]> {
  if (!URL_BASE) return PODCASTS_DEMO ? Promise.resolve(demoShows(opts)) : Promise.resolve([]);
  return cached(`top:${opts.cat ?? ''}:${opts.lang ?? ''}`, DAY / 4, () => call<Show[]>({ op: 'trending', cat: opts.cat, lang: opts.lang, max: opts.max ?? 20 }));
}

/** The newest episodes of the top shows. */
export function topEpisodes(opts: { cat?: string; lang?: string } = {}): Promise<Episode[]> {
  if (!URL_BASE) return PODCASTS_DEMO ? Promise.resolve(demoEpisodes(opts)) : Promise.resolve([]);
  return cached(`eps:${opts.cat ?? ''}:${opts.lang ?? ''}`, DAY / 4, () => call<Episode[]>({ op: 'recent', cat: opts.cat, lang: opts.lang, max: 10 }));
}

export function searchShows(term: string): Promise<Show[]> {
  if (!URL_BASE) return Promise.resolve(PODCASTS_DEMO ? DEMO.filter((s) => s.title.toLowerCase().includes(term.toLowerCase())) : []);
  return call<Show[]>({ op: 'search', q: term });
}

export function show(id: string): Promise<{ show: Show; episodes: Episode[] } | null> {
  if (!URL_BASE) {
    const s = PODCASTS_DEMO ? DEMO.find((x) => x.id === id) : undefined;
    return Promise.resolve(s ? { show: s, episodes: demoEpisodes({}).filter((e) => e.showId === id).concat(moreEpisodes(s)) } : null);
  }
  return cached(`show:${id}`, DAY / 8, () => call<{ show: Show; episodes: Episode[] }>({ op: 'show', id }));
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

export function setFollowing(ids: string[]) {
  try {
    storage.setItemSync(FOLLOW, JSON.stringify(ids));
  } catch {
    // Kept for this session.
  }
}

// ---------- Demonstration data (development builds only; every name is made up) ----------

const DEMO: Show[] = [
  { id: 'd1', title: 'The Reading Room', author: 'Demo Studio', categories: ['Books'], lang: 'en', description: 'Writers talk about the books that made them. A demonstration show.' },
  { id: 'd2', title: 'Margins and Footnotes', author: 'Demo Studio', categories: ['Books'], lang: 'en', description: 'Short talks on classic novels. A demonstration show.' },
  { id: 'd3', title: 'Plain History', author: 'Demo Studio', categories: ['History', 'Education'], lang: 'en', description: 'One past event, told plainly, in twenty minutes. A demonstration show.' },
  { id: 'd4', title: 'Small Hours Stories', author: 'Demo Studio', categories: ['Fiction'], lang: 'en', description: 'Quiet stories for late at night. A demonstration show.' },
  { id: 'd5', title: 'Thinking Slowly', author: 'Demo Studio', categories: ['Self-Improvement'], lang: 'en', description: 'Calm habits, one at a time. A demonstration show.' },
  { id: 'd6', title: 'Money, Simply', author: 'Demo Studio', categories: ['Business'], lang: 'en', description: 'Money questions, answered simply. A demonstration show.' },
  { id: 'd7', title: 'Case Files Weekly', author: 'Demo Studio', categories: ['True Crime'], lang: 'en', description: 'Old cases, carefully told. A demonstration show.' },
  { id: 'd8', title: 'Science in Ten', author: 'Demo Studio', categories: ['Science', 'Education'], lang: 'en', description: 'One idea from science in ten minutes. A demonstration show.' },
  { id: 'd9', title: 'சிறுகதை மாலை', author: 'Demo Studio', categories: ['Fiction'], lang: 'ta', description: 'தமிழ்ச் சிறுகதைகள், மாலை நேரத்துக்கு. A demonstration show.' },
  { id: 'd10', title: 'கவிதை நேரம்', author: 'Demo Studio', categories: ['Books'], lang: 'ta', description: 'தமிழ்க் கவிதைகள் வாசிப்பு. A demonstration show.' },
];

function demoShows({ cat, lang }: { cat?: string; lang?: string }) {
  const cats = cat?.split(',');
  return DEMO.filter((s) => (!lang || s.lang === lang) && (!cats || s.categories.some((c) => cats.includes(c))));
}

const EP_TITLES = ['Why we still read the classics', 'The first line', 'A year of reading slowly', 'On rereading', 'Libraries we loved', 'Letters and diaries', 'The art of the short story', 'Ten minutes on habits'];

function demoEpisodes(opts: { cat?: string; lang?: string }): Episode[] {
  return demoShows(opts).map((s, i) => ({
    id: `${s.id}e1`,
    title: s.lang === 'ta' ? `${s.title}: பகுதி ${i + 3}` : EP_TITLES[i % EP_TITLES.length]!,
    show: s.title,
    showId: s.id,
    date: Date.now() - (i + 1) * 9 * 60 * 60 * 1000,
    minutes: 18 + ((i * 7) % 40),
  }));
}

function moreEpisodes(s: Show): Episode[] {
  return [2, 3, 4, 5].map((n) => ({
    id: `${s.id}e${n}`,
    title: s.lang === 'ta' ? `பகுதி ${n}` : `${EP_TITLES[(n + s.title.length) % EP_TITLES.length]} (part ${n})`,
    show: s.title,
    showId: s.id,
    date: Date.now() - n * 7 * DAY,
    minutes: 20 + n * 6,
  }));
}
