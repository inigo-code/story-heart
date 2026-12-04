import type { Book } from './catalog';
import { fromCatalog } from './diary';
import { fetchIn, UA } from './net';
import { warm, type Playable } from './player';
import { storage } from './storage';

// LibriVox: free audiobooks recorded by volunteers, public domain like the books. Which books have one is decided by
// tools/library/make_librivox.py (librivox.json); the sections, their audio on archive.org and the readers' names are
// fetched when a book's page opens (LibriVox's site can take seconds to answer), and kept on the phone for the books
// listened to, so Listen starts at once.

type LvSection = { title?: string; listen_url?: string; playtime?: string; readers?: { display_name?: string }[] };

const KEY = 'librivox';
const cache = new Map<number, Playable>();
/** The recordings of books listened to, kept on the phone (a recording's parts don't change). */
const kept: Record<string, Playable> = (() => {
  try {
    return JSON.parse(storage.getItemSync(KEY) ?? '{}') as Record<string, Playable>;
  } catch {
    return {};
  }
})();

/** Keep a recording on the phone once it's listened to (the last forty). */
export function keepRecording(item: Playable) {
  const id = item.key.startsWith('lv:') ? item.key.slice(3) : '';
  if (!id || kept[id]) return;
  kept[id] = item;
  const ids = Object.keys(kept);
  for (const old of ids.slice(0, Math.max(0, ids.length - 40))) delete kept[old];
  try {
    storage.setItemSync(KEY, JSON.stringify(kept));
  } catch {
    // Kept for this session.
  }
}

const pending = new Map<number, Promise<Playable | null>>();

/** Fetch a book's recording ahead (its page opened), and find its first part, so Listen has nothing to wait for. */
export function prepareAudiobook(b: Book) {
  audiobookOf(b)
    .then(warm)
    .catch(() => {});
}

/** The readers, without the years LibriVox adds to some names ("Kara Shallenberg (1969-2023)"). */
const readerName = (n: string) => n.replace(/\s*\([^)]*\)\s*$/, '').trim();

/** A book's LibriVox recording as something the player can play, or null when it can't be had (no connection). */
export async function audiobookOf(b: Book): Promise<Playable | null> {
  const lv = b.librivox;
  if (!lv) return null;
  const [id] = lv;
  const had = cache.get(id) ?? kept[String(id)];
  if (had) return had;
  const asked = pending.get(id);
  if (asked) return asked;
  const p = fetchRecording(b, id);
  pending.set(id, p);
  p.finally(() => pending.delete(id));
  return p;
}

async function fetchRecording(b: Book, id: number): Promise<Playable | null> {
  try {
    const url = `https://librivox.org/api/feed/audiobooks/?id=${id}&extended=1&format=json&fields={id,sections}`;
    const res = await fetchIn(url, { headers: UA });
    if (!res.ok) return null;
    const data = (await res.json()) as { books?: { sections?: LvSection[] }[] };
    const sections = (data.books?.[0]?.sections ?? []).filter((s) => s.listen_url);
    if (!sections.length) return null;
    const readers = [...new Set(sections.flatMap((s) => (s.readers ?? []).map((r) => readerName(r.display_name ?? '')).filter(Boolean)))];
    const item: Playable = {
      key: `lv:${id}`,
      kind: 'audiobook',
      title: b.title,
      by: b.authorRoman ?? b.author,
      bookId: b.id,
      book: fromCatalog(b),
      art: b.cover,
      credit: readers.length === 1 ? `Read by ${readers[0]} for LibriVox` : readers.length ? `Read by ${readers.length} LibriVox volunteers` : 'Read by LibriVox volunteers',
      tracks: sections.map((s, i) => ({
        // archive.org's www address only redirects to its plain one, a round trip before every part.
        url: s.listen_url!.replace(/^http:/, 'https:').replace('://www.archive.org/', '://archive.org/'),
        title: s.title?.trim() || `Part ${i + 1}`,
        secs: Number(s.playtime) || 0,
        by: (s.readers ?? []).map((r) => readerName(r.display_name ?? '')).filter(Boolean).join(', ') || undefined,
      })),
    };
    cache.set(id, item);
    return item;
  } catch {
    return null;
  }
}

/** "9 hours 9 min", "48 min". */
export function lengthLabel(secs: number) {
  const m = Math.round(secs / 60);
  if (m < 60) return `${Math.max(1, m)} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return `${h} hour${h === 1 ? '' : 's'}${rest ? ` ${rest} min` : ''}`;
}
