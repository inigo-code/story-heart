import type { Book } from './catalog';
import { fromCatalog } from './diary';
import { UA } from './net';
import type { Playable } from './player';

// LibriVox: free audiobooks recorded by volunteers, public domain like the books. Which books have one is decided by
// tools/library/make_librivox.py (librivox.json); the sections, their audio on archive.org and the readers' names are
// fetched when someone listens, and kept for the session.

type LvSection = { title?: string; listen_url?: string; playtime?: string; readers?: { display_name?: string }[] };

const cache = new Map<number, Playable>();

/** The readers, without the years LibriVox adds to some names ("Kara Shallenberg (1969-2023)"). */
const readerName = (n: string) => n.replace(/\s*\([^)]*\)\s*$/, '').trim();

/** A book's LibriVox recording as something the player can play, or null when it can't be had (no connection). */
export async function audiobookOf(b: Book): Promise<Playable | null> {
  const lv = b.librivox;
  if (!lv) return null;
  const [id] = lv;
  const kept = cache.get(id);
  if (kept) return kept;
  try {
    const url = `https://librivox.org/api/feed/audiobooks/?id=${id}&extended=1&format=json&fields={id,sections}`;
    const res = await fetch(url, { headers: UA });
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
        url: s.listen_url!.replace(/^http:/, 'https:'),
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
