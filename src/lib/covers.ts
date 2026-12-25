import { BUNDLED } from './coverFiles';
import comicCovers from './comicCovers.json';
import nasa from './nasaBooks.json';
import pictureCovers from './pictureCovers.json';
import data from './realCovers.json';
import tamilCovers from './tamilCovers.json';

// Real covers for the library's classics: a painting with the title on it, made by Standard Ebooks and given to the
// public domain (CC0). They're served from Story Heart's own site, since Standard Ebooks' addresses change whenever a
// cover is redone; the best-known books' come with the app (coverFiles.ts), so Home and the Library's first shelves
// show theirs at once and with no connection. Every other book keeps the cover Story Heart designs for it. The list
// (realCovers.json), the site's pictures and the bundled ones are all made by tools/library/make_covers.py, which
// leaves out a painting whose painter died after the library's own cutoff.
//
// The picture books (catalog.ts) have covers of their own, made from each book's cover picture and served from the same
// folder; pictureCovers.json holds each one's ground colour. So are the modern Tamil books' own covers (tamilCovers.json,
// make_covers.py tamil): small copies, as the Internet Archive takes many seconds to send one; and the comics'
// (comicCovers.json, make_comics.py), and NASA's books' (nasaBooks.json, make_nasa.py).

type Row = [file: string, tone: string, painting: string, painter: string];
const COVERS = data.covers as unknown as Record<string, Row>;
const OWN = { ...pictureCovers, ...tamilCovers, ...comicCovers, ...Object.fromEntries(nasa.books.map((b) => [b.id, b.tone])) } as Record<string, string>;

/** The address covers had before they moved to the app's own site; diaries kept then still hold it. */
const OLD = 'https://standardebooks.org/images/covers/';
/** A real cover whose colour isn't known: a warm neutral, which sits with any picture. */
const NEUTRAL = '#5A4A3A';

const tones = new Map([...Object.values(COVERS).map((r): [string, string] => [r[0], r[1]]), ...Object.entries(OWN)]);

/** A free book's real cover, when it has one. */
export function realCover(id: string): string | undefined {
  const file = COVERS[id]?.[0] ?? (OWN[id] ? id : undefined);
  return file && `${data.base}${file}.webp`;
}

/** The painting on a free book's real cover: "The Wanderer, by Caspar David Friedrich". */
export function coverCredit(id: string): string | undefined {
  const row = COVERS[id];
  if (!row) return undefined;
  return [row[2], row[3]].filter(Boolean).join(', by ');
}

/** The cover a diary (or a friend's) book shows: a free book's as the library has it now, else the one kept with it. */
export function refCoverUri(b: { freeId?: string; cover?: string }): string | undefined {
  return (b.freeId && realCover(b.freeId)) || (b.cover?.startsWith(OLD) ? undefined : b.cover);
}

const fileOf = (uri: string) => (uri.startsWith(data.base) ? uri.slice(data.base.length).replace(/\.webp$/, '') : undefined);

/** The colour of the real cover at `uri`: its painting's own (its strongest colour, a little richer), so the page and
 * player around it are lit by what the reader sees (design review FINDING-021); a warm neutral when it isn't known. */
export function pictureTone(uri: string): string {
  return tones.get(fileOf(uri) ?? '') ?? NEUTRAL;
}

/** The bundled picture for a cover address, if the app has one. */
export function bundledCover(uri: string): number | undefined {
  return BUNDLED[fileOf(uri) ?? ''];
}

/** Whether the colour of the picture at `uri` is known before it loads (the library's own covers). */
export const toneKnown = (uri: string) => tones.has(fileOf(uri) ?? '');

/** Open Library keeps its covers of these numbers at the Internet Archive, and sends every request on there: asked for
 * where it is, a cover comes in two thirds of the time (measured 2026-12-23: 1.7 s for 2.6). Any other address, as it is. */
export function quickCover(uri: string): string {
  const m = /^https:\/\/covers\.openlibrary\.org\/b\/id\/(\d+)-([SML])\.jpg$/.exec(uri);
  const n = Number(m?.[1]);
  if (!m || !(n >= 8_000_000 && n < 14_550_000)) return uri;
  const id = String(n).padStart(10, '0');
  const item = `${m[2] === 'S' ? 's' : m[2] === 'M' ? 'm' : 'l'}_covers_${id.slice(0, 4)}`;
  return `https://archive.org/download/${item}/${item}_${id.slice(4, 6)}.zip/${id}-${m[2]}.jpg`;
}
