import { useSyncExternalStore } from 'react';

import { knownFace } from './authorFaces';
import { fetchIn, UA } from './net';
import { storage } from './storage';

// Writers' photos, by name. The best known are chosen ahead (authorFaces.ts). For the rest, Wikipedia answers for a whole list of writers in one question (half a second for twenty),
// with a small picture from Wikimedia Commons that comes in a fifth of a second. Open Library, asked first until
// 2026-12-23, has far fewer and takes one to three seconds each; it stands in where Wikipedia has none (authors.ts).
// Only free pictures are asked for, and only the names are sent. What was found is kept, and asked again in time.

const KEY = 'authorPhotos';
const DAY = 86_400_000;
/** Kept this long: a photo found, and a name without one. */
const FOUND = 90 * DAY;
const NONE = 14 * DAY;
const MOST = 1500;

/** A photo's address and its file's name (for its credit), or nothing for a writer without one. */
type Kept = { at: number; photo?: string; file?: string; /** 2: looked for among namesakes too. */ v?: 2; /** Several of the name, and none could be told to be the one. */ unsure?: true };
let kept: Record<string, Kept> = load();
const listeners = new Set<() => void>();

function load(): Record<string, Kept> {
  try {
    return JSON.parse(storage.getItemSync(KEY) ?? '{}') as Record<string, Kept>;
  } catch {
    return {};
  }
}

const idOf = (name: string) => name.trim().toLowerCase();
const fresh = (k?: Kept) => !!k && Date.now() - k.at < (k.photo ? FOUND : k.v ? NONE : 0);

/** What people who write (or are written about) are called there: a namesake who plays football isn't the writer. */
const WRITES =
  /writer|author|polymath|laureate|novelist|poet|playwright|dramatist|essayist|journalist|historian|philosopher|scholar|scientist|econom|psycho|psychiatr|physician|theolog|activist|lyricist|screen|columnist|critic|lectur|professor|illustrator|cartoonist|comics|monk|saint|nun\b|states|politic|parliament|sabha|president|minister|emperor|leader|spiritual|teacher|educat|entrepreneur|business|investor|translat|editor|publisher|biograph|naturalist|explorer|humou?rist|satirist|storyteller|folklor|artist|neuro|mathemat|physicist|biolog|chemist|astronom|lawyer|diplomat|soldier|general\b|guru|mystic|speaker|philolog|linguist|anthropolog|sociolog|critic|reformer|missionary|engineer|எழுத்தாளர்|எழுத்தாளரும்|கவிஞர்|புலவர்|நாவல|ஆசிரிய|அறிஞர்|இதழாளர்|பத்திரிகையாளர்|வரலாற்/i;

type Page = {
  title: string;
  missing?: string;
  description?: string;
  thumbnail?: { source: string };
  pageimage?: string;
  /** Only on a page that asks which one is meant. */
  pageprops?: { disambiguation?: string };
  links?: { title: string }[];
  extract?: string;
  pageviews?: Record<string, number | null>;
};
type Answer = { query?: { normalized?: Hop[]; redirects?: Hop[]; pages?: Record<string, Page> } };
type Hop = { from: string; to: string };

/** The names a writer's page may have, the surest first. */
const titlesOf = (name: string) => (/[஀-௿]/.test(name) ? [`${name} (எழுத்தாளர்)`, name] : [`${name} (writer)`, `${name} (author)`, name]);

/** Said of someone who writes, in the first lines about them: a surgeon or an athlete can be the author all the same. */
const AUTHOR = /\b(author|writer|novelist|poet|playwright|dramatist|essayist|journalist|columnist|historian|philosopher|psychologist|memoir|books?)\b|எழுத்தாளர|கவிஞர|புலவர|நாவல/i;

async function query(wiki: 'en' | 'ta', params: Record<string, string>): Promise<Answer['query']> {
  const q = new URLSearchParams({ action: 'query', format: 'json', redirects: '1', origin: '*', ...params });
  const res = await fetchIn(`https://${wiki}.wikipedia.org/w/api.php?${q}`, { headers: UA }, 8000);
  if (!res.ok) throw new Error(`photos ${res.status}`);
  return ((await res.json()) as Answer).query;
}
const PICTURE = { piprop: 'thumbnail|name', pithumbsize: '250', pilimit: '50', pilicense: 'free' };
const pagesOf = (q: Answer['query']) => new Map(Object.values(q?.pages ?? {}).map((p) => [p.title, p]));

async function ask(names: string[], wiki: 'en' | 'ta') {
  const q = await query(wiki, { prop: 'pageimages|description|pageprops', ppprop: 'disambiguation', ...PICTURE, titles: names.flatMap(titlesOf).join('|') });
  const pages = pagesOf(q);
  const hops = new Map([...(q?.normalized ?? []), ...(q?.redirects ?? [])].map((h) => [h.from, h.to]));
  const at = Date.now();
  const unsure: { name: string; from: string; own?: string }[] = [];
  for (const name of names) {
    let own: Page | undefined;
    let hit: Page | undefined;
    for (const title of titlesOf(name)) {
      let t = title;
      for (let k = 0; k < 3 && hops.has(t); k++) t = hops.get(t)!;
      const p = pages.get(t);
      if (!p || p.missing !== undefined || p.pageprops) {
        if (p?.pageprops) own = p;
        continue;
      }
      // A page called "Sujatha (writer)" says what it is by its name; the first page that's a writer's is theirs, with a
      // photo or without.
      if (title !== name || WRITES.test(p.description ?? '')) hit = p;
      else own = p;
      if (hit) break;
    }
    // One name alone ("Robert") could be anybody.
    if (!hit && own && (/\s/.test(name) || !/[a-z]/i.test(name))) unsure.push({ name, from: own.pageprops ? own.title : `${name} (disambiguation)`, own: own.pageprops ? undefined : own.title });
    kept[idOf(name)] = found(hit, at, name);
  }
  if (unsure.length) await tellApart(unsure, wiki, at).catch(() => {});
}

/** A page's first free picture can be of something else (chakras, on a preacher's page): a photo is taken for theirs when
 * its file is named after them, near enough for "Asokamitran". A name in its own script can't be held against it. */
function namedAfter(file: string, name: string) {
  const flat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const words = flat(name).match(/[a-z]+/g);
  if (!words) return true;
  const f = flat(file);
  const long = words.filter((w) => w.length > 3);
  return long.length ? long.some((w) => Array.from({ length: w.length - 3 }, (_, i) => w.slice(i, i + 4)).some((x) => f.includes(x))) : words.some((w) => f.includes(w));
}

const found = (p: Page | undefined, at: number, name: string): Kept => (p?.thumbnail && namedAfter(p.pageimage ?? name, name) ? { at, v: 2, photo: p.thumbnail.source.split('?')[0], file: p.pageimage } : { at, v: 2 });

/** Two people of one name (Robert Greene, who wrote plays in 1590 or The 48 Laws of Power), or one described by other
 * work: everyone Wikipedia lists under the name, in two more questions for all such names together. The one whose first
 * lines name a book known to be theirs, else the writer most looked up by far; nobody when it can't be told. */
async function tellApart(unsure: { name: string; from: string; own?: string }[], wiki: 'en' | 'ta', at: number) {
  const listed = pagesOf(await query(wiki, { prop: 'links', plnamespace: '0', pllimit: '500', titles: unsure.map((u) => u.from).join('|') }));
  const people = unsure.map((u) => {
    // "Robert Greene (American author)" and "John N. Gray", not the towns and films on the same page.
    const words = u.name.toLowerCase().split(/\s+/);
    const named = (listed.get(u.from)?.links ?? []).map((l) => l.title).filter((t) => words.every((w) => t.toLowerCase().split(/[\s(),]+/).includes(w)));
    const exact = named.filter((t) => t.toLowerCase().startsWith(`${u.name.toLowerCase()} (`));
    return { ...u, titles: [...new Set([...(u.own ? [u.own] : []), ...exact.sort((a, b) => Number(AUTHOR.test(b)) - Number(AUTHOR.test(a))), ...named])].slice(0, 8) };
  });
  const every = [...new Set(people.flatMap((p) => p.titles))];
  const pages = new Map<string, Page>();
  // First lines come for twenty pages a question.
  for (let i = 0; i < Math.min(every.length, 60); i += 20) {
    const q = await query(wiki, { prop: 'pageimages|description|extracts|pageviews', exintro: '1', explaintext: '1', exlimit: '20', pvipdays: '30', ...PICTURE, titles: every.slice(i, i + 20).join('|') });
    for (const [t, p] of pagesOf(q)) pages.set(t, p);
    for (const h of q?.redirects ?? []) if (pages.has(h.to)) pages.set(h.from, pages.get(h.to)!);
  }
  for (const { name, titles } of people) {
    const them = [...new Set(titles.map((t) => pages.get(t)).filter((p): p is Page => !!p && AUTHOR.test(`${p.title} ${p.description ?? ''} ${(p.extract ?? '').slice(0, 900)}`)))];
    const books = (hints.get(idOf(name)) ?? []).map(plainOf).filter((b) => b.length > 3);
    const seen = (p: Page) => Object.values(p.pageviews ?? {}).reduce<number>((a, n) => a + (n ?? 0), 0);
    const byBook = them.filter((p) => books.some((b) => plainOf(p.extract ?? '').includes(b)));
    const [first, next] = [...them].sort((a, b) => seen(b) - seen(a));
    const who = byBook.length === 1 ? byBook[0] : first && (!next || seen(first) > 4 * seen(next)) ? first : undefined;
    kept[idOf(name)] = !who && them.length > 1 ? { at, v: 2, unsure: true } : found(who, at, name);
  }
}
const plainOf = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
/** Books known to be a writer's, to tell namesakes apart. They stay on the phone: only names are asked about. */
const hints = new Map<string, string[]>();

function save() {
  const all = Object.entries(kept);
  if (all.length > MOST) kept = Object.fromEntries(all.sort((a, b) => b[1].at - a[1].at).slice(0, MOST - 200));
  try {
    storage.setItemSync(KEY, JSON.stringify(kept));
  } catch {
    // Kept for this session.
  }
}

let waiting = new Set<string>();
const asked = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let version = 0;

/** Ask for these writers' photos: names that arrive together go in one question. `books`: what's known of theirs. */
export function wantPhotos(names: readonly string[], books?: Record<string, readonly string[]>) {
  for (const [n, b] of Object.entries(books ?? {})) {
    const id = idOf(n);
    if (!b.length || hints.get(id)?.join() === b.slice(0, 12).join()) continue;
    hints.set(id, b.slice(0, 12));
    // Not told apart before a book of theirs was known: asked once more.
    if (kept[id]?.unsure && asked.delete(id)) kept[id] = { ...kept[id]!, at: 0 };
  }
  for (const n of names) if (n.trim() && !n.includes('|') && !knownFace(n) && !fresh(kept[idOf(n)]) && !asked.has(idOf(n))) waiting.add(n.trim());
  if (!waiting.size || timer) return;
  timer = setTimeout(async () => {
    timer = null;
    const list = [...waiting];
    waiting = new Set();
    list.forEach((n) => asked.add(idOf(n)));
    const tamil = list.filter((n) => /[஀-௿]/.test(n));
    const latin = list.filter((n) => !/[஀-௿]/.test(n));
    // Fifty pages a question is the most Wikipedia takes.
    const lots: [string[], 'en' | 'ta'][] = [];
    for (let i = 0; i < latin.length; i += 16) lots.push([latin.slice(i, i + 16), 'en']);
    for (let i = 0; i < tamil.length; i += 24) lots.push([tamil.slice(i, i + 24), 'ta']);
    for (const [part, wiki] of lots) {
      try {
        await ask(part, wiki);
      } catch {
        // No connection: asked again the next time the names are on screen.
        part.forEach((n) => asked.delete(idOf(n)));
        continue;
      }
      version++;
      listeners.forEach((l) => l());
    }
    save();
  }, 40);
}

/** A writer's photo: an address, null when there's none to be had, undefined while it isn't known. */
export function photoFor(name: string): string | null | undefined {
  const known = knownFace(name);
  if (known) return known.photo;
  const k = kept[idOf(name)];
  return k ? (k.photo ?? null) : undefined;
}

/** Redraw as photos are found. */
export function usePhotos() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => version,
  );
}

/** Who took a writer's photo and how it's shared: "Jim Ankan Deka, CC BY-SA 3.0". */
export async function photoCredit(name: string): Promise<string | undefined> {
  const file = (knownFace(name) ?? kept[idOf(name)])?.file;
  if (!file) return photoFor(name)?.includes('covers.openlibrary.org') ? 'Open Library' : undefined;
  const q = new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', origin: '*', titles: `File:${file}` });
  const res = await fetchIn(`https://en.wikipedia.org/w/api.php?${q}`, { headers: UA }, 8000);
  const d = (await res.json()) as { query?: { pages?: Record<string, { imageinfo?: { extmetadata?: Record<string, { value: string }> }[] }> } };
  const m = Object.values(d.query?.pages ?? {})[0]?.imageinfo?.[0]?.extmetadata;
  const plain = (s?: string) => s?.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&[#\w]+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return [plain(m?.Artist?.value), plain(m?.LicenseShortName?.value)].filter(Boolean).join(', ') || undefined;
}
