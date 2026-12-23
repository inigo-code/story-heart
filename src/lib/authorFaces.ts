// The photos of the writers people look for most, chosen ahead (tools/library/make_author_faces.py): each matched by who
// they are, not by name alone, and looked over by eye. Nothing is asked of anyone for these but the picture itself, from
// Wikimedia Commons or Open Library. Everyone else's is looked up by name (authorPhotos.ts).

/** A line a writer: every way the name is written ("robertgreene|…"), where the picture is ("6/6b/…" on Commons, or Open
 * Library's number for them), and the name to show for the ones people read. Lines with more than plain letters are in
 * `other`, with their place in the list. */
type List = { plain: string; other: string };
type Known = { name: string; words: string };
let faces: Map<string, string> | null = null;
const ranks = new Map<string, number>();
const known: Known[] = [];

function all() {
  if (faces) return faces;
  faces = new Map();
  // Read when the first face is wanted, so the app's start doesn't pay for it.
  const list = require('./authorFaces.json') as List;
  const lines = list.plain.split('\n');
  for (const l of list.other.split('\n')) {
    const t = l.indexOf('\t');
    lines[Number(l.slice(0, t))] = l.slice(t + 1);
  }
  for (const line of lines) {
    const [names, place, shown] = line.split('\t');
    if (shown) known.push({ name: shown, words: ` ${wordsOf(shown)}` });
    for (const n of names.split('|'))
      if (!faces.has(n)) {
        faces.set(n, place);
        ranks.set(n, ranks.size);
      }
  }
  return faces;
}

const flat = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase();
const wordsOf = (s: string) => flat(s).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/** "J. K. Rowling", "J.K. Rowling" and "JK Rowling" are one, and "Brené" is "Brene". */
export const faceKey = (name: string) => flat(name).replace(/[^\p{L}\p{M}\p{N}]+/gu, '');

/** The same writer under two spellings ("Robert T. Kiyosaki", "Robert Kiyosaki") has one answer. */
export const whoIs = (name: string) => all().get(faceKey(name)) ?? faceKey(name);

/** The best-read writers with a name of which every word typed begins one, from the phone, while it's being typed. */
export function searchKnown(q: string, most = 6): string[] {
  all();
  const words = wordsOf(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  // "jk row" is J. K. Rowling.
  const whole = words.join('');
  const out: string[] = [];
  for (const w of known) if ((words.every((x) => w.words.includes(` ${x}`)) || (whole.length > 1 && w.words.replace(/ /g, '').startsWith(whole))) && out.push(w.name) >= most) break;
  return out;
}

/** How well read a writer is, the most read lowest: the list stands in that order. */
export function readRank(name: string): number {
  all();
  return ranks.get(faceKey(name)) ?? Infinity;
}

/** A known writer's photo and its file's name, for its credit. */
export function knownFace(name: string): { photo: string; file?: string } | undefined {
  const place = all().get(faceKey(name));
  if (!place) return undefined;
  // A photo of Open Library's own.
  if (/^OL\d+A$/.test(place)) return { photo: `https://covers.openlibrary.org/a/olid/${place}-M.jpg?default=false` };
  // "~": kept by the English Wikipedia itself. "=": smaller than the size asked for, so it comes as it is.
  const [, home, whole, dir, file] = /^(~?)(=?)(.\/..\/)(.+)$/.exec(place)!;
  const base = `https://upload.wikimedia.org/wikipedia/${home ? 'en' : 'commons'}/`;
  const path = dir + encodeURIComponent(file);
  return { file, photo: whole ? base + path : `${base}thumb/${path}/250px-${encodeURIComponent(file)}${/\.tiff?$/i.test(file) ? '.jpg' : ''}` };
}
