import { useSyncExternalStore } from 'react';

import { UA } from './net';
import { hostOf, tidyUrl, unsafe } from './servers';
import { storage } from './storage';

// Sources: where Story Heart finds books, comics and audiobooks besides its own free library. The comic apps (Kotatsu,
// Mihon) take extensions: code, downloaded, that reads other sites. Story Heart takes only catalogues: OPDS feeds,
// which say what they have and where each file is, and run nothing on the phone. So a source is an address.
//
// A reader adds one by its address, or adds a source list someone shares: a small JSON file naming catalogues,
//   { "name": "…", "sources": [ { "name": "…", "url": "https://…/opds", "about": "…" } ] }
// and then adds the ones they want from it. Story Heart's own suggestions are below; a source list's are the
// reader's choice, as with any catalogue they add.

export type Source = { name: string; url: string; about: string };
export type SourceList = { url: string; name: string; sources: Source[]; at: number };

/** Free catalogues Story Heart suggests: open about what they are, and free to read. */
export const SUGGESTED: Source[] = [
  { name: 'Unglue.it', url: 'https://unglue.it/api/opds/', about: 'Free ebooks under open licences, most of them Creative Commons: novels, history, science and more.' },
];

const KEY = 'source-lists';
let lists: SourceList[] = load();
const listeners = new Set<() => void>();

function load(): SourceList[] {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as SourceList[]) : [];
  } catch {
    return [];
  }
}

function save(next: SourceList[]) {
  lists = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(lists));
  } catch {
    // Kept for this session.
  }
  listeners.forEach((l) => l());
}

export function useSourceLists(): SourceList[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => lists,
    () => lists,
  );
}

export function removeList(url: string) {
  save(lists.filter((x) => x.url !== url));
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** A source list's catalogues, checked: names and addresses only, https (or home network), at most 200. */
function listOf(data: unknown, url: string): SourceList | null {
  const d = data as { name?: unknown; sources?: unknown };
  if (!d || !Array.isArray(d.sources)) return null;
  const sources: Source[] = [];
  for (const x of d.sources.slice(0, 200) as Record<string, unknown>[]) {
    const name = clean(x?.name, 80);
    const at = tidyUrl(clean(x?.url, 500));
    if (!name || !/^https?:\/\//i.test(at) || unsafe(at)) continue;
    sources.push({ name, url: at, about: clean(x?.about, 240) });
  }
  return sources.length ? { url, name: clean(d.name, 80) || hostOf(url), sources, at: Date.now() } : null;
}

export type Found = { kind: 'list'; list: SourceList } | { kind: 'catalogue'; url: string } | { kind: 'none' } | { kind: 'private' } | { kind: 'offline' };

/** What an address the reader gave holds: a source list (kept), a catalogue, or neither. */
export async function readLink(link: string): Promise<Found> {
  const url = tidyUrl(link);
  if (unsafe(url)) return { kind: 'none' };
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 20000);
  let body = '';
  try {
    const res = await fetch(url, { headers: { ...UA, Accept: 'application/json, application/atom+xml, application/xml;q=0.9, */*;q=0.5' }, signal: stop.signal });
    if (res.status === 401) return { kind: 'private' };
    if (!res.ok) return { kind: 'none' };
    body = (await res.text()).slice(0, 2_000_000);
  } catch {
    return { kind: 'offline' };
  } finally {
    clearTimeout(t);
  }
  if (/^\s*[{[]/.test(body)) {
    try {
      const list = listOf(JSON.parse(body), url);
      if (!list) return { kind: 'none' };
      save([list, ...lists.filter((x) => x.url !== url)]);
      return { kind: 'list', list };
    } catch {
      return { kind: 'none' };
    }
  }
  return /<feed[\s>]/.test(body) ? { kind: 'catalogue', url } : { kind: 'none' };
}
