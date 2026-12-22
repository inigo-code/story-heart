import { XMLParser } from 'fast-xml-parser';
import { useSyncExternalStore } from 'react';

import { artFor } from '@/ui/cover';

import { keepText } from './bookFiles';
import type { Book } from './catalog';
import { addDownloaded, downloadedIds, isDownloaded, removeDownload } from './downloads';
import { fetchIn, UA } from './net';
import { readerMinutes } from './pace';
import { hashOf } from './podcasts';
import { storage } from './storage';
import { syncable, touch } from './sync';
import { ENTITIES } from './xml';

// Articles: Read later and feeds, as Instapaper, Raindrop and Feedly do them. A web page shared to Story Heart from
// the browser (modules/share-intake), or saved by its link, is fetched once and kept on the phone with the date and
// time it was saved; the reader shows only the article (Mozilla's Readability, in reader/documents.js), with its title,
// site, writer and lead picture, and reads it like a book: themes, sizes, highlights, Look up, read aloud. Feeds are
// any site's RSS or Atom feed, read on the phone; an item opens the same way and can be saved for later. Nothing about
// the reader is sent anywhere: the page and the feed are asked for directly, as a browser would. Signed in, Read later
// and the feeds followed go to the reader's other phones (the link and what was kept of it; each phone fetches the page
// itself), with what was read and how far.

export type Article = {
  id: string;
  url: string;
  title: string;
  site: string;
  byline?: string;
  excerpt?: string;
  /** Its lead picture's address (the page's og:image), for the list. */
  image?: string;
  published?: number;
  savedAt: number;
  /** Read to its end. */
  readAt?: number;
  words?: number;
  lang: 'en' | 'ta';
  /** In Read later. An article opened from a feed and not saved is kept a week, then goes. */
  saved: boolean;
  /** Its page hasn't come: `waiting` (no connection; fetched when there is one) or `failed` (the site wouldn't give it). */
  state?: 'waiting' | 'failed';
  /** How far it has been read, 0 to 1. */
  progress?: number;
};

export type Feed = { id: string; url: string; title: string; site?: string; image?: string; lang?: 'en' | 'ta'; at: number; /** The address it was followed by (a page of the site, or a feed that moved). */ asked?: string };

export type FeedItem = { id: string; feed: string; title: string; link: string; date: number; excerpt: string; image?: string; author?: string };

type State = { list: Article[]; feeds: Feed[] };

const KEY = 'articles';
const WEEK = 7 * 24 * 3600 * 1000;
const FRESH = 30 * 60 * 1000;

let state: State = load();
const listeners = new Set<() => void>();

function load(): State {
  try {
    const raw = storage.getItemSync(KEY);
    const s = raw ? (JSON.parse(raw) as Partial<State>) : {};
    return { list: s.list ?? [], feeds: s.feeds ?? [] };
  } catch {
    return { list: [], feeds: [] };
  }
}

function set(next: State) {
  state = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(state));
  } catch {
    // Still holds for this session.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useArticles(): State {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}

export const articleById = (id: string) => state.list.find((a) => a.id === id);

function update(id: string, patch: Partial<Article>) {
  set({ ...state, list: state.list.map((a) => (a.id === id ? { ...a, ...patch } : a)) });
}

// ---------- Saving a page ----------

/** The page's address without what only tracks the click (utm_ and the like) and without its #part. */
export function canonical(url: string): string {
  try {
    const u = new URL(url.trim());
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|mc_|ref$|ref_src|igshid|si$|cmpid|ito)/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch {
    return url.trim();
  }
}

/** The first web address in a shared text ("Title https://…"), or null. */
export function linkIn(text: string): string | null {
  const m = /https?:\/\/[^\s<>"']+/i.exec(text);
  return m ? m[0].replace(/[).,;!?»”’]+$/, '') : null;
}

const idOf = (url: string) => `ar-${hashOf(canonical(url))}`;

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^(www|m|amp)\./, '');
  } catch {
    return '';
  }
};

const ENT: Record<string, string> = { amp: '&', quot: '"', apos: '’', '#39': '’', lt: '<', gt: '>', nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
/** A numbered letter; one that names no letter is dropped (it used to stop the whole feed from being read). */
const letter = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
export const unescape = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, d: string) => letter(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, x: string) => letter(parseInt(x, 16)))
    .replace(/&([a-z0-9#]+);/gi, (all, e: string) => ENT[e.toLowerCase()] ?? all)
    .replace(/\s+/g, ' ')
    .trim();

/** A <meta> in the page by its property or name. */
function metaOf(html: string, ...names: string[]): string | undefined {
  for (const n of names) {
    const a = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html);
    const b = a ?? new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name|itemprop)=["']${n}["']`, 'i').exec(html);
    const v = b?.[1] && unescape(b[1]);
    if (v) return v;
  }
  return undefined;
}

const absolute = (href: string | undefined, base: string) => {
  if (!href) return undefined;
  try {
    return new URL(unescape(href), base).toString();
  } catch {
    return undefined;
  }
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "5 Dec 2026, 2:32 pm", the way the article's own top line says when it was saved. */
export function whenSaved(at: number): string {
  const d = new Date(at);
  const h = d.getHours();
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** The day it was saved, for a list: "today", "yesterday", "5 Dec", with the year only when it's another. */
export function savedOn(at: number, now = new Date()): string {
  const d = new Date(at);
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`}`;
}

/** Minutes to read, at an unhurried pace. */
// At the reader's own pace, and counted as the reader counts (1,600 letters a minute, about 267 words), so the list and
// the open article agree: one said 13 minutes and the other 5.
export const minutesOf = (a: Pick<Article, 'words'>) => (a.words ? Math.max(1, Math.round(readerMinutes(a.words / 267))) : 0);

/** A picture as a data: address (the reader's page shows only what the phone hands it), or undefined past `max`. */
async function dataUrl(url: string, max = 700_000): Promise<string | undefined> {
  try {
    const res = await fetchIn(url, { headers: UA }, 15_000);
    if (!res.ok || !/^image\//i.test(res.headers.get('content-type') ?? 'image/')) return undefined;
    const blob = await res.blob();
    if (blob.size > max || blob.size < 200) return undefined;
    return await new Promise<string | undefined>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(typeof r.result === 'string' ? r.result : undefined);
      r.onerror = () => resolve(undefined);
      r.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

/** An attribute's value in one tag, `&amp;` read as `&`. */
function attrOf(tag: string, name: string): string | undefined {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
  const v = (m?.[1] ?? m?.[2])?.trim();
  return v ? v.replace(/&amp;/g, '&') : undefined;
}

/** The picture a tag means: a lazily loaded one's real address, else the one of a sensible size in its set, else its
 * own. Logos, faces, icons, trackers and spacers are none. */
function pictureOf(tag: string, base: string): string | undefined {
  const w = Number(attrOf(tag, 'width')) || 0;
  const h = Number(attrOf(tag, 'height')) || 0;
  if ((w && w < 80) || (h && h < 60)) return undefined;
  const set = attrOf(tag, 'data-srcset') ?? attrOf(tag, 'srcset');
  let fromSet: string | undefined;
  if (set) {
    const sizes = set
      .split(/\s*,\s+/)
      .map((c) => {
        const [url, d] = c.trim().split(/\s+/);
        return { url, w: d && /w$/i.test(d) ? parseInt(d, 10) : 0 };
      })
      .filter((c): c is { url: string; w: number } => !!c.url);
    const fit = sizes.filter((c) => c.w && c.w <= 1200).sort((a, b) => b.w - a.w)[0];
    fromSet = (fit ?? sizes.sort((a, b) => a.w - b.w)[0])?.url;
  }
  const own = attrOf(tag, 'src');
  const url = [attrOf(tag, 'data-src'), attrOf(tag, 'data-lazy-src'), attrOf(tag, 'data-original'), attrOf(tag, 'data-hi-res-src'), fromSet, own].find((u) => u && !/^data:/i.test(u));
  if (!url || /\.svg(\?|$)/i.test(url)) return undefined;
  if (/logo|avatar|icon|sprite|pixel|badge|spacer|blank\.|gravatar|emoji|tracking|beacon|1x1/i.test(`${url} ${attrOf(tag, 'class') ?? ''}`)) return undefined;
  try {
    return new URL(url, base).toString();
  } catch {
    return undefined;
  }
}

const PICTURES = 16;
const PICTURES_BYTES = 3_500_000;

/** One picture at another size (the same address but for its query). */
const samePicture = (a: string, b: string) => a.split(/[?#]/)[0] === b.split(/[?#]/)[0];

/** The pictures of the article (in its <article> or <main>, else from its title on), fetched into data: addresses in
 * the page itself, so they show in the reader and with no connection. A few at a time, at most 16 and about 3.5 MB;
 * what doesn't come is left out by the reader. `have` holds pictures already fetched (the lead), by address; `lead`
 * says whether the lead picture is among the article's own. */
async function withPictures(html: string, base: string, have: Map<string, string | undefined>, lead?: string): Promise<{ html: string; lead: boolean }> {
  const region = /<article[\s>][\s\S]*<\/article>/i.exec(html) ?? /<main[\s>][\s\S]*<\/main>/i.exec(html);
  // With neither, what comes before the title is the site's own (its logo, its menus).
  const from = region?.index ?? Math.max(0, html.search(/<h1[\s>]/i));
  const to = region ? from + region[0].length : html.length;
  const tags = [...html.slice(from, to).matchAll(/<img\b[^>]*>/gi)].map((m) => ({ tag: m[0], url: pictureOf(m[0], base) }));
  const urls = [...new Set(tags.map((t) => t.url).filter((u): u is string => !!u))].slice(0, PICTURES);
  let bytes = 0;
  const queue = urls.filter((u) => !have.has(u));
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let u = queue.shift(); u; u = queue.shift()) {
        if (bytes >= PICTURES_BYTES) return;
        const data = await dataUrl(u, 600_000);
        if (data) bytes += data.length;
        have.set(u, bytes <= PICTURES_BYTES ? data : undefined);
      }
    }),
  );
  const part = html.slice(from, to).replace(/<img\b[^>]*>/gi, (tag) => {
    const u = pictureOf(tag, base);
    const data = u ? have.get(u) : undefined;
    if (!data) return tag;
    const alt = attrOf(tag, 'alt');
    return `<img src="${data}"${alt ? ` alt="${esc(alt)}"` : ''}>`;
  });
  return { html: html.slice(0, from) + part + html.slice(to), lead: !!lead && urls.some((u) => samePicture(u, lead) && have.get(u)) };
}

const inFlight = new Map<string, Promise<Article | undefined>>();

/** Whether this page is in Read later already. */
export const isSaved = (url: string) => !!articleById(idOf(url))?.saved;

/** Save a page for later (or open one from a feed, `saved: false`). Resolves to its article, which holds `state` when
 * the page didn't come. A page saved before is not fetched again; saving it marks it for Read later. */
export function saveArticle(url: string, hint: { title?: string; site?: string; image?: string; excerpt?: string; saved?: boolean } = {}): Promise<Article | undefined> {
  const link = canonical(url);
  const id = idOf(link);
  const saved = hint.saved ?? true;
  const old = articleById(id);
  if (old && !old.state && isDownloaded(id)) {
    if (saved && !old.saved) update(id, { saved: true, savedAt: Date.now() });
    return Promise.resolve(articleById(id));
  }
  const busy = inFlight.get(id);
  if (busy) {
    if (saved) void busy.then((a) => a && !a.saved && update(id, { saved: true }));
    return busy;
  }
  if (saved && !old?.saved) touch('article', id);
  if (!old) {
    const a: Article = {
      id,
      url: link,
      title: hint.title || hostOf(link),
      site: hint.site || hostOf(link),
      excerpt: hint.excerpt,
      image: hint.image,
      savedAt: Date.now(),
      lang: 'en',
      saved,
      state: 'waiting',
    };
    set({ ...state, list: [a, ...state.list] });
  } else update(id, { state: 'waiting', ...(saved && !old.saved ? { saved: true, savedAt: Date.now() } : null) });
  const job = fetchPage(id, link).finally(() => inFlight.delete(id));
  inFlight.set(id, job);
  return job;
}

async function fetchPage(id: string, link: string): Promise<Article | undefined> {
  let html: string;
  let where = link;
  try {
    const res = await fetchIn(link, { headers: { ...UA, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' } }, 25_000);
    if (!res.ok || !/html|xml/i.test(res.headers.get('content-type') ?? 'text/html')) {
      update(id, { state: 'failed' });
      return articleById(id);
    }
    where = res.url || link;
    html = await res.text();
  } catch {
    update(id, { state: 'waiting' });
    return articleById(id);
  }
  const a = articleById(id);
  if (!a) return undefined;
  // What the page says of itself.
  const ld = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]!).join(' ');
  const ldDate = /"datePublished"\s*:\s*"([^"]+)"/.exec(ld)?.[1];
  const ldAuthor = /"author"\s*:\s*(?:\[\s*)?\{[^}]*?"name"\s*:\s*"([^"]+)"/.exec(ld)?.[1];
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const title = metaOf(html, 'og:title', 'twitter:title') || (titleTag && unescape(titleTag)) || a.title;
  const site = metaOf(html, 'og:site_name', 'application-name') || a.site;
  // A writer's name, never an address (some sites put the writer's Facebook page there).
  const byline = [metaOf(html, 'author', 'parsely-author', 'sailthru.author', 'article:author'), ldAuthor && unescape(ldAuthor)].find((n) => n && !isLink(n));
  const excerpt = metaOf(html, 'og:description', 'description', 'twitter:description') || a.excerpt;
  const image = absolute(metaOf(html, 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src'), where) || a.image;
  const when = Date.parse(metaOf(html, 'article:published_time', 'datePublished', 'date', 'pubdate') ?? ldDate ?? '');
  const langAttr = /<html[^>]*\blang=["']?([a-z-]+)/i.exec(html)?.[1] ?? '';
  const lang: 'en' | 'ta' = /^ta/i.test(langAttr) || /[஀-௿]/.test(title) ? 'ta' : 'en';
  // A rough count from its paragraphs, for the minutes it takes.
  const words = [...html.matchAll(/<p[\s>][\s\S]*?<\/p>/gi)].reduce((n, m) => n + m[0].replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length, 0);
  // What runs is dropped before it is kept (the reader drops it too); the page's own marks of an article stay for
  // Readability. The saved date and the lead picture go in as two marks of Story Heart's own; the article's own
  // pictures are fetched into it, and when the lead is one of them it isn't shown twice.
  const lead = image ? await dataUrl(image) : undefined;
  const have = new Map<string, string | undefined>(image ? [[image, lead]] : []);
  const page = await withPictures(html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<link[^>]*>/gi, ''), where, have, image);
  const marks =
    `<meta name="story-heart-article" content="${esc(`Saved ${whenSaved(a.savedAt)}`)}">` +
    (lead && !page.lead ? `<meta name="story-heart-image" content="${lead}">` : '') +
    `<meta name="story-heart-site" content="${esc(site)}">`;
  const body = page.html;
  const kept = /<head[^>]*>/i.test(body) ? body.replace(/<head[^>]*>/i, (h) => h + marks) : `<head>${marks}</head>${body}`;
  try {
    const size = keepText(id, kept);
    addDownloaded(id, size);
  } catch {
    update(id, { state: 'failed' });
    return articleById(id);
  }
  update(id, { title: untail(title, site), site, byline, excerpt, image, published: Number.isFinite(when) ? when : undefined, words: words || undefined, lang, state: undefined });
  return articleById(id);
}

/** A page's title without its site's name after it ("… - BBC News", "… | The Guardian"). */
function untail(title: string, site: string): string {
  const parts = title.trim().split(/\s+[-|–—:]\s+/);
  if (parts.length < 2) return title.trim();
  const last = parts[parts.length - 1]!.toLowerCase();
  const s = site.toLowerCase();
  const t = title.trim();
  return s && last.length > 2 && (last === s || s.includes(last) || last.includes(s)) ? t.slice(0, t.length - parts[parts.length - 1]!.length).replace(/\s+[-|–—:]\s*$/, '') : t;
}

const isLink = (s: string) => /^(https?:|www\.)|\.(com|org|net)\b|\//i.test(s.trim());

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Fetch the pages that didn't come (saved with no connection). Quietly; the list shows them as they arrive. */
export function retryWaiting(): Promise<unknown> {
  return fetchBehind(state.list.filter((a) => a.state === 'waiting' && !inFlight.has(a.id)).map((a) => a.id));
}

// Pages fetched behind (a new phone's first sync can bring a hundred): two at a time, as each brings its pictures too.
const behind: string[] = [];
let lanes: Promise<unknown> | null = null;
function fetchBehind(ids: string[]): Promise<unknown> {
  for (const id of ids) if (!behind.includes(id)) behind.push(id);
  const lane = async () => {
    for (let id = behind.shift(); id; id = behind.shift()) {
      const a = articleById(id);
      if (a?.state === 'waiting') await saveArticle(a.url, { saved: a.saved }).catch(() => undefined);
    }
  };
  lanes ??= Promise.all([lane(), lane()]).finally(() => {
    lanes = null;
    if (behind.length) void fetchBehind([]);
  });
  return lanes;
}

/** Try a page again that the site wouldn't give. */
export const retryArticle = (a: Article) => saveArticle(a.url, { saved: a.saved });

/** Keep an article in Read later, or take it out (it stays read in the list of a feed). */
export function setSaved(id: string, saved: boolean) {
  update(id, saved ? { saved, savedAt: Date.now() } : { saved });
  touch('article', id);
}

export function markRead(id: string, read = true) {
  update(id, { readAt: read ? Date.now() : undefined, ...(read ? { progress: 1 } : { progress: 0 }) });
  touchSaved(id);
}

/** Only Read later goes to the account: an article merely opened from a feed stays on this phone, unsaid. */
const touchSaved = (id: string) => {
  if (articleById(id)?.saved) touch('article', id);
};

export function noteProgress(id: string, fraction: number) {
  const a = articleById(id);
  if (!a) return;
  if (fraction >= 0.97 && !a.readAt) {
    update(id, { progress: 1, readAt: Date.now() });
    return touchSaved(id);
  }
  if (Math.abs((a.progress ?? 0) - fraction) >= 0.02) {
    update(id, { progress: Math.min(1, fraction) });
    touchSaved(id);
  }
}

/** Delete an article and its page from the phone. Returns the undo (the page stays a few seconds for it). */
export function removeArticle(id: string): () => void {
  const a = articleById(id);
  const at = state.list.findIndex((x) => x.id === id);
  if (!a) return () => {};
  set({ ...state, list: state.list.filter((x) => x.id !== id) });
  if (a.saved) touch('article', id);
  const t = setTimeout(() => removeDownload(id), 6500);
  return () => {
    clearTimeout(t);
    const list = [...state.list];
    list.splice(Math.min(at, list.length), 0, a);
    set({ ...state, list });
    touchSaved(id);
  };
}

/** Articles opened from a feed and never saved go after a week. */
export function tidyArticles() {
  const now = Date.now();
  const gone = state.list.filter((a) => !a.saved && now - a.savedAt > WEEK);
  if (gone.length) set({ ...state, list: state.list.filter((a) => !gone.includes(a)) });
  // Their pages go with them, and any page whose article has gone (the app closed in its moment for Undo).
  for (const id of downloadedIds()) if (id.startsWith('ar-') && !articleById(id)) removeDownload(id);
}

/** An article as the reader's Book: its own page, never downloaded again. */
export function articleBook(id: string): Book | undefined {
  const a = articleById(id);
  if (!a) return undefined;
  return {
    id,
    title: a.title,
    author: (a.byline && !isLink(a.byline) ? a.byline : '') || a.site,
    lang: a.lang,
    about: a.excerpt ?? '',
    kind: 'Article',
    source: a.site,
    licence: `Saved ${whenSaved(a.savedAt)} from ${hostOf(a.url)}, for your own reading`,
    tags: [],
    art: artFor(a.title),
    cover: a.image,
    file: `${id}.html`,
    mine: true,
  };
}

// ---------- Feeds ----------

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text', processEntities: ENTITIES, isArray: (n) => n === 'item' || n === 'entry' || n === 'link' || n === 'media:content' || n === 'media:thumbnail' || n === 'enclosure' });

type Node = Record<string, unknown> | string | undefined;
const text = (n: unknown): string => {
  if (n == null) return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n);
  if (Array.isArray(n)) return text(n[0]);
  const o = n as Record<string, unknown>;
  return text(o['#text'] ?? o['@href'] ?? '');
};
const plain = (html: string) => unescape(html.replace(/<[^>]+>/g, ' ')).slice(0, 400);

/** A feed's items, newest first, from its RSS, Atom or RDF. */
function itemsOf(body: string, feed: string, base: string): { title: string; site?: string; image?: string; items: FeedItem[] } | null {
  let doc: Record<string, Node>;
  try {
    doc = xml.parse(body.slice(0, 1_500_000)) as Record<string, Node>;
  } catch {
    return null;
  }
  const rss = (doc.rss as Record<string, Node> | undefined)?.channel as Record<string, unknown> | undefined;
  const rdf = doc['rdf:RDF'] as Record<string, unknown> | undefined;
  const atom = doc.feed as Record<string, unknown> | undefined;
  const ch = rss ?? (rdf?.channel as Record<string, unknown> | undefined) ?? atom;
  if (!ch) return null;
  const raw = ((rss?.item ?? rdf?.item ?? atom?.entry) as Record<string, unknown>[] | undefined) ?? [];
  const items: FeedItem[] = [];
  for (const it of raw.slice(0, 60)) {
    const links = (it.link as unknown[] | undefined) ?? [];
    const alt = links.find((l) => typeof l === 'object' && l && (!(l as Record<string, string>)['@rel'] || (l as Record<string, string>)['@rel'] === 'alternate'));
    const link = absolute(text(alt ?? links[0]) || text(it.guid), base);
    if (!link || !/^https?:/i.test(link)) continue;
    const content = text(it['content:encoded'] ?? it.content ?? it.description ?? it.summary);
    const media = ((it['media:content'] as Record<string, string>[] | undefined) ?? []).find((m) => !m['@medium'] || m['@medium'] === 'image' || /^image/.test(m['@type'] ?? ''));
    const thumb = (it['media:thumbnail'] as Record<string, string>[] | undefined)?.[0];
    const enc = ((it.enclosure as Record<string, string>[] | undefined) ?? []).find((e) => /^image/.test(e['@type'] ?? ''));
    const inline = /<img[^>]+src=["']([^"']+)["']/i.exec(content)?.[1];
    const date = Date.parse(text(it.pubDate ?? it.published ?? it.updated ?? it['dc:date']));
    const author = text(it['dc:creator'] ?? (it.author as Record<string, unknown> | undefined)?.name ?? it.author);
    items.push({
      id: hashOf(canonical(link)),
      feed,
      title: plain(text(it.title)) || hostOf(link),
      link,
      date: Number.isFinite(date) ? date : 0,
      excerpt: plain(content).slice(0, 220),
      image: absolute(media?.['@url'] ?? thumb?.['@url'] ?? enc?.['@url'] ?? inline, base),
      author: author && !/@/.test(author) ? plain(author) : undefined,
    });
  }
  items.sort((a, b) => b.date - a.date);
  const img = ch.image as Record<string, unknown> | undefined;
  return {
    title: plain(text(ch.title)) || hostOf(base),
    site: absolute(text(Array.isArray(ch.link) ? (ch.link as unknown[]).find((l) => typeof l === 'string' || !(l as Record<string, string>)['@rel'] || (l as Record<string, string>)['@rel'] === 'alternate') : ch.link), base),
    image: absolute(text(img?.url) || text(ch.icon) || text(ch.logo), base),
    items,
  };
}

const looksLikeFeed = (s: string) => /<(rss|feed|rdf:RDF)[\s>]/i.test(s.slice(0, 3000));

/** Follow a site's feed: its RSS or Atom address, or any page of the site (its feed is found in the page). Resolves to
 * the feed's id; rejects when there is none. */
export async function addFeed(input: string, hint: { title?: string; lang?: 'en' | 'ta' } = {}): Promise<string> {
  let url = input.trim();
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  const res = await fetchIn(url, { headers: { ...UA, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8' } }, 20_000);
  if (!res.ok) throw new Error('none');
  let body = await res.text();
  let feedUrl = res.url || url;
  if (!looksLikeFeed(body)) {
    // A page: its <link rel="alternate" type="application/rss+xml">.
    const tag = [...body.matchAll(/<link[^>]+>/gi)].map((m) => m[0]).find((t) => /rel=["']?alternate/i.test(t) && /application\/(rss|atom)\+xml/i.test(t));
    const href = tag && /href=["']([^"']+)["']/i.exec(tag)?.[1];
    const next = absolute(href, feedUrl);
    if (!next) throw new Error('none');
    const r2 = await fetchIn(next, { headers: UA }, 20_000);
    if (!r2.ok) throw new Error('none');
    body = await r2.text();
    feedUrl = r2.url || next;
    if (!looksLikeFeed(body)) throw new Error('none');
  }
  const id = `fd-${hashOf(feedUrl)}`;
  const got = itemsOf(body, id, feedUrl);
  if (!got) throw new Error('none');
  keepItems(id, got.items);
  if (!state.feeds.some((f) => f.id === id)) {
    const f: Feed = { id, url: feedUrl, title: hint.title || got.title, site: got.site, image: got.image, lang: hint.lang, at: Date.now(), asked: url };
    set({ ...state, feeds: [...state.feeds, f] });
    touch('feed', id);
  }
  return id;
}

export function removeFeed(id: string) {
  set({ ...state, feeds: state.feeds.filter((f) => f.id !== id) });
  touch('feed', id);
  try {
    storage.removeItemSync(`feeditems:${id}`);
  } catch {
    // Left to be overwritten.
  }
}

export const feedByUrl = (url: string) => state.feeds.find((f) => f.url === url || f.asked === url || f.id === `fd-${hashOf(url)}`);

function keptItems(id: string): { at: number; items: FeedItem[] } | null {
  try {
    const raw = storage.getItemSync(`feeditems:${id}`);
    return raw ? (JSON.parse(raw) as { at: number; items: FeedItem[] }) : null;
  } catch {
    return null;
  }
}

function keepItems(id: string, items: FeedItem[]) {
  try {
    storage.setItemSync(`feeditems:${id}`, JSON.stringify({ at: Date.now(), items }));
  } catch {
    // Asked again next time.
  }
}

/** What the phone has of a feed's items, at once (empty before it was first read). */
export const itemsKept = (id: string): FeedItem[] => keptItems(id)?.items ?? [];

/** A feed's items: what the phone has when it was read in the last half hour, else the feed asked again (what the
 * phone has when it can't be). */
export async function feedItems(f: Feed, force = false): Promise<FeedItem[]> {
  const old = keptItems(f.id);
  if (old && !force && Date.now() - old.at < FRESH) return old.items;
  try {
    const res = await fetchIn(f.url, { headers: UA }, 20_000);
    if (!res.ok) return old?.items ?? [];
    const got = itemsOf(await res.text(), f.id, f.url);
    if (!got) return old?.items ?? [];
    keepItems(f.id, got.items);
    return got.items;
  } catch {
    return old?.items ?? [];
  }
}

/** Every followed feed's items together, newest first. */
export async function allItems(force = false): Promise<FeedItem[]> {
  const lists = await Promise.all(state.feeds.map((f) => feedItems(f, force)));
  return lists.flat().sort((a, b) => b.date - a.date);
}

/** The article an item opens, when it has been opened before. */
export const articleOfItem = (it: FeedItem) => articleById(idOf(it.link));

/** Open a feed's item: its page is fetched and kept (not in Read later until saved). */
export function openItem(it: FeedItem, f?: Feed) {
  return saveArticle(it.link, { title: it.title, site: f?.title, image: it.image, excerpt: it.excerpt, saved: false });
}

// ---------- Feeds to suggest ----------

/** Popular feeds that give their whole articles to an app (each checked: the feed reads, its articles open). */
export const POPULAR: { topic: string; feeds: { title: string; url: string; lang?: 'ta' }[] }[] = [
  {
    topic: 'News',
    feeds: [
      { title: 'BBC News', url: 'https://feeds.bbci.co.uk/news/rss.xml' },
      { title: 'The Guardian', url: 'https://www.theguardian.com/world/rss' },
      { title: 'NPR', url: 'https://feeds.npr.org/1001/rss.xml' },
      { title: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
      { title: 'The Hindu', url: 'https://www.thehindu.com/news/national/feeder/default.rss' },
      { title: 'The Indian Express', url: 'https://indianexpress.com/feed/' },
      { title: 'DW', url: 'https://rss.dw.com/rdf/rss-en-all' },
      { title: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
    ],
  },
  {
    topic: 'தமிழ்',
    feeds: [
      { title: 'BBC தமிழ்', url: 'https://feeds.bbci.co.uk/tamil/rss.xml', lang: 'ta' },
      { title: 'Oneindia தமிழ்', url: 'https://tamil.oneindia.com/rss/tamil-news-fb.xml', lang: 'ta' },
      { title: 'ஆனந்த விகடன்', url: 'https://www.vikatan.com/api/v1/collections/latest-news.rss', lang: 'ta' },
      { title: 'விகடன் வணிகம்', url: 'https://www.vikatan.com/api/v1/collections/business.rss', lang: 'ta' },
    ],
  },
  {
    topic: 'Books',
    feeds: [
      { title: 'Literary Hub', url: 'https://lithub.com/feed/' },
      { title: 'Book Riot', url: 'https://bookriot.com/feed/' },
      { title: 'Guardian Books', url: 'https://www.theguardian.com/books/rss' },
      { title: 'The Public Domain Review', url: 'https://publicdomainreview.org/rss.xml' },
      { title: 'Open Culture', url: 'https://www.openculture.com/feed' },
      { title: 'Electric Literature', url: 'https://electricliterature.com/feed/' },
      { title: 'The Paris Review', url: 'https://www.theparisreview.org/blog/feed/' },
    ],
  },
  {
    topic: 'Ideas',
    feeds: [
      { title: 'Aeon', url: 'https://aeon.co/feed.rss' },
      { title: 'Psyche', url: 'https://psyche.co/feed' },
      { title: 'The Marginalian', url: 'https://www.themarginalian.org/feed/' },
      { title: 'Farnam Street', url: 'https://fs.blog/feed/' },
      { title: 'Seth’s Blog', url: 'https://seths.blog/feed/' },
    ],
  },
  {
    topic: 'Technology',
    feeds: [
      { title: 'The Verge', url: 'https://www.theverge.com/rss/index.xml' },
      { title: 'Hacker News', url: 'https://hnrss.org/frontpage' },
      { title: 'TechCrunch', url: 'https://techcrunch.com/feed/' },
      { title: 'BBC Technology', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
      { title: 'Wired', url: 'https://www.wired.com/feed/rss' },
      { title: 'MIT Technology Review', url: 'https://www.technologyreview.com/feed/' },
    ],
  },
  {
    topic: 'Science and health',
    feeds: [
      { title: 'Quanta Magazine', url: 'https://www.quantamagazine.org/feed/' },
      { title: 'NASA', url: 'https://www.nasa.gov/news-release/feed/' },
      { title: 'ScienceDaily', url: 'https://www.sciencedaily.com/rss/all.xml' },
      { title: 'Guardian Science', url: 'https://www.theguardian.com/science/rss' },
      { title: 'New Scientist', url: 'https://www.newscientist.com/feed/home/' },
      { title: 'NPR Health', url: 'https://feeds.npr.org/1128/rss.xml' },
    ],
  },
  {
    topic: 'Culture and travel',
    feeds: [
      { title: 'Smithsonian', url: 'https://www.smithsonianmag.com/rss/latest_articles/' },
      { title: 'Atlas Obscura', url: 'https://www.atlasobscura.com/feeds/latest' },
      { title: 'BBC Culture', url: 'https://www.bbc.com/culture/feed.rss' },
    ],
  },
  {
    // Business sites whose articles open in full (checked 2026-12-05); Forbes, NDTV and others refuse an app or give
    // only a few lines, so they aren't offered.
    topic: 'Business',
    feeds: [
      { title: 'BBC Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
      { title: 'Guardian Business', url: 'https://www.theguardian.com/uk/business/rss' },
      { title: 'Guardian Economics', url: 'https://www.theguardian.com/business/economics/rss' },
      { title: 'CNBC', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html' },
      { title: 'Fortune', url: 'https://fortune.com/feed/' },
      { title: 'Mint', url: 'https://www.livemint.com/rss/news' },
      { title: 'Moneycontrol', url: 'https://www.moneycontrol.com/rss/latestnews.xml' },
      { title: 'BusinessLine', url: 'https://www.thehindubusinessline.com/feeder/default.rss' },
    ],
  },
  {
    topic: 'Sport',
    feeds: [
      { title: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/rss.xml' },
      { title: 'Guardian Sport', url: 'https://www.theguardian.com/uk/sport/rss' },
    ],
  },
];

// ---------- On the reader's other phones (sync.ts sends them once they sign in) ----------

type ArticleRecord = Omit<Article, 'id' | 'saved' | 'state'>;

syncable('article', {
  // Only Read later goes: an article opened from a feed and not kept stays on this phone.
  read: (id) => {
    const a = articleById(id);
    if (!a?.saved) return undefined;
    const { id: _id, saved: _saved, state: _state, ...r } = a;
    return r satisfies ArticleRecord;
  },
  apply: (id, data) => {
    const r = data as ArticleRecord | null;
    const here = articleById(id);
    if (!r) {
      if (!here?.saved) return;
      set({ ...state, list: state.list.filter((x) => x.id !== id) });
      return removeDownload(id);
    }
    if (here) return update(id, { ...r, saved: true });
    // Saved on another phone: listed at once, its page fetched here (as a link saved with no connection is).
    set({ ...state, list: [{ ...r, id, saved: true, state: 'waiting' as const }, ...state.list].sort((a, b) => b.savedAt - a.savedAt) });
    setTimeout(() => void fetchBehind([id]), 0);
  },
  all: () => Object.fromEntries(state.list.filter((a) => a.saved).map((a) => [a.id, Math.max(a.savedAt, a.readAt ?? 0)])),
});

syncable('feed', {
  read: (id) => {
    const f = state.feeds.find((x) => x.id === id);
    if (!f) return undefined;
    const { id: _id, ...r } = f;
    return r;
  },
  apply: (id, data) => {
    const r = data as Omit<Feed, 'id'> | null;
    if (!r) return removeFeed(id);
    if (!state.feeds.some((f) => f.id === id)) set({ ...state, feeds: [...state.feeds, { ...r, id }] });
  },
  all: () => Object.fromEntries(state.feeds.map((f) => [f.id, f.at])),
});
