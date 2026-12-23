import { allBooks, hayOf, nearness, plainText, wordsAlone, type Book, type Lang } from './catalog';

// The free library's own answers, from the phone with no connection: its books for some words (Search, choosing a
// favourite or a book for a list), and its writers.

/** The free books matching `q`. A story in both languages comes once: in English, or in Tamil when only that matches. */
export function searchBooks(langs: readonly Lang[], q: string): Book[] {
  const words = plainText(q).split(/\s+/).filter(Boolean);
  const found = allBooks().filter((b) => langs.includes(b.lang) && words.every((w) => hayOf(b).includes(w)));
  // The nearest first, and among equals the most read, which is how the library stands.
  const asked = wordsAlone(q);
  const near: Book[][] = [];
  for (const b of found) (near[nearness(b, asked, words)] ??= []).push(b);
  const hits = near.flat();
  const ids = new Set(hits.filter((b) => b.other && b.lang === 'en').map((b) => b.id));
  // A comic of eighty issues comes as its first one, which leads to the rest, unless a number is asked for.
  const comics = new Set<string>();
  const numbered = words.some((w) => /^\d+$/.test(w));
  return hits.filter((b) => {
    if (b.lang === 'ta' && b.other && ids.has(b.other)) return false;
    if (!b.series || numbered) return true;
    if (comics.has(b.series)) return false;
    comics.add(b.series);
    return true;
  });
}

type Writer = { name: string; /** In Latin letters too, for a Tamil writer. */ roman?: string; words: string; books: number };
let writers: Writer[] | null = null;

/** Every writer in the library, the most read first (as the library stands), made once. */
function allWriters(): Writer[] {
  if (writers) return writers;
  const by = new Map<string, Writer>();
  for (const b of allBooks()) {
    if (b.series || b.other) continue;
    for (const name of b.author.split(/ and |, /)) {
      const n = name.trim();
      if (!n || /^(various|unknown|anonymous|பல)/i.test(n)) continue;
      const w = by.get(n);
      if (w) w.books++;
      else by.set(n, { name: n, roman: b.author === name ? b.authorRoman : undefined, words: ` ${wordsAlone(`${n} ${b.author === name ? (b.authorRoman ?? '') : ''}`)}`, books: 1 });
    }
  }
  return (writers = [...by.values()]);
}

/** The library's writers with a name of which every word typed begins one, the nearest first. */
export function searchWriters(q: string, most = 6): Writer[] {
  const words = wordsAlone(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  return allWriters()
    .filter((w) => words.every((x) => w.words.includes(` ${x}`)))
    .sort((a, b) => Number(b.words.trim() === words.join(' ')) - Number(a.words.trim() === words.join(' ')) || Number(b.books > 2) - Number(a.books > 2))
    .slice(0, most);
}
