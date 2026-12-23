import { useSyncExternalStore } from 'react';

import { fetchIn, UA } from './net';
import { storage } from './storage';

// Writers' photos, by name. Wikipedia answers for a whole list of writers in one question (half a second for twenty),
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
type Kept = { at: number; photo?: string; file?: string };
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
const fresh = (k?: Kept) => !!k && Date.now() - k.at < (k.photo ? FOUND : NONE);

/** What people who write (or are written about) are called there: a namesake who plays football isn't the writer. */
const WRITES =
  /writer|author|polymath|laureate|novelist|poet|playwright|dramatist|essayist|journalist|historian|philosopher|scholar|scientist|econom|psycho|psychiatr|physician|theolog|activist|lyricist|screen|columnist|critic|lectur|professor|illustrator|cartoonist|comics|monk|saint|nun\b|states|politic|parliament|sabha|president|minister|emperor|leader|spiritual|teacher|educat|entrepreneur|business|investor|translat|editor|publisher|biograph|naturalist|explorer|humou?rist|satirist|storyteller|folklor|artist|neuro|mathemat|physicist|biolog|chemist|astronom|lawyer|diplomat|soldier|general\b|guru|mystic|speaker|philolog|linguist|anthropolog|sociolog|critic|reformer|missionary|engineer|எழுத்தாளர்|எழுத்தாளரும்|கவிஞர்|புலவர்|நாவல|ஆசிரிய|அறிஞர்|இதழாளர்|பத்திரிகையாளர்|வரலாற்/i;

type Page = { title: string; description?: string; thumbnail?: { source: string }; pageimage?: string };
type Answer = { query?: { normalized?: Hop[]; redirects?: Hop[]; pages?: Record<string, Page> } };
type Hop = { from: string; to: string };

/** The names a writer's page may have, the surest first. */
const titlesOf = (name: string) => (/[஀-௿]/.test(name) ? [`${name} (எழுத்தாளர்)`, name] : [`${name} (writer)`, `${name} (author)`, name]);

async function ask(names: string[], wiki: 'en' | 'ta') {
  const q = new URLSearchParams({ action: 'query', format: 'json', redirects: '1', prop: 'pageimages|description', piprop: 'thumbnail|name', pithumbsize: '250', pilimit: '50', pilicense: 'free', origin: '*', titles: names.flatMap(titlesOf).join('|') });
  const res = await fetchIn(`https://${wiki}.wikipedia.org/w/api.php?${q}`, { headers: UA }, 8000);
  if (!res.ok) throw new Error(`photos ${res.status}`);
  const { query } = (await res.json()) as Answer;
  const pages = new Map(Object.values(query?.pages ?? {}).map((p) => [p.title, p]));
  const hops = new Map([...(query?.normalized ?? []), ...(query?.redirects ?? [])].map((h) => [h.from, h.to]));
  const at = Date.now();
  for (const name of names) {
    const hit = titlesOf(name)
      .map((t) => {
        // A page called "Sujatha (writer)" says what it is by its name.
        const sure = t !== name;
        for (let k = 0; k < 3 && hops.has(t); k++) t = hops.get(t)!;
        return { p: pages.get(t), sure };
      })
      .find(({ p, sure }) => p?.thumbnail && (sure || WRITES.test(p.description ?? '')))?.p;
    kept[idOf(name)] = hit ? { at, photo: hit.thumbnail!.source.split('?')[0], file: hit.pageimage } : { at };
  }
}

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

/** Ask for these writers' photos: names that arrive together go in one question. */
export function wantPhotos(names: readonly string[]) {
  for (const n of names) if (n.trim() && !n.includes('|') && !fresh(kept[idOf(n)]) && !asked.has(idOf(n))) waiting.add(n.trim());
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
  const file = kept[idOf(name)]?.file;
  if (!file) return undefined;
  const q = new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', origin: '*', titles: `File:${file}` });
  const res = await fetchIn(`https://commons.wikimedia.org/w/api.php?${q}`, { headers: UA }, 8000);
  const d = (await res.json()) as { query?: { pages?: Record<string, { imageinfo?: { extmetadata?: Record<string, { value: string }> }[] }> } };
  const m = Object.values(d.query?.pages ?? {})[0]?.imageinfo?.[0]?.extmetadata;
  const plain = (s?: string) => s?.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&[#\w]+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return [plain(m?.Artist?.value), plain(m?.LicenseShortName?.value)].filter(Boolean).join(', ') || undefined;
}
