// The reader's dictionary: English words from Open English WordNet, built into the app (assets/dictionary/en.db, made
// by tools/dictionary/make_dictionary.py), so a look-up needs no network and tells no one. Tamil words, and English ones
// WordNet lacks, go to Wiktionary (src/lib/wiktionary.ts).
import * as SQLite from 'expo-sqlite';

import { smallWord } from './smallWords';
import { cleanWord, isTamil, wiktionary, type Answer, type Definition, type Meaning } from './wiktionary';

export { canLookUp, SOURCES, type Answer, type Definition } from './wiktionary';

// The edition is in the name: a new edition is copied in fresh instead of over the old one.
const NAME = 'dictionary-en-2025.db';
const POS_ORDER = ['noun', 'verb', 'adjective', 'adverb'];

let opening: Promise<SQLite.SQLiteDatabase> | null = null;
function open() {
  opening ??= (async () => {
    await SQLite.importDatabaseFromAssetAsync(NAME, { assetId: require('../../assets/dictionary/en.db') });
    return SQLite.openDatabaseAsync(NAME);
  })();
  opening.catch(() => {
    opening = null;
  });
  return opening;
}

/**
 * The forms a dictionary might list a word under, each with the part of speech its ending shows: walked -> walk (verb),
 * studies -> study, stopped -> stop (verb), bigger -> big (adjective).
 */
function bases(w: string): [string, string | undefined][] {
  const out: [string, string | undefined][] = [];
  const add = (s: string, pos?: string) => s.length > 1 && !out.some(([b]) => b === s) && out.push([s, pos]);
  const rules: [string, string, string?][] = [
    ['ies', 'y'], ['ves', 'f'], ['ves', 'fe'], ['ses', 's'], ['xes', 'x'], ['zes', 'z'], ['ches', 'ch'], ['shes', 'sh'], ['men', 'man', 'noun'],
    ['es', 'e'], ['es', ''], ['s', ''],
    ['ied', 'y', 'verb'], ['ed', 'e', 'verb'], ['ed', '', 'verb'], ['ing', 'e', 'verb'], ['ing', '', 'verb'],
    ['iest', 'y', 'adjective'], ['ier', 'y', 'adjective'], ['est', 'e', 'adjective'], ['est', '', 'adjective'], ['er', 'e', 'adjective'], ['er', '', 'adjective'],
  ];
  for (const [end, put, pos] of rules) {
    if (!w.endsWith(end) || w.length <= end.length + 1) continue;
    const stem = w.slice(0, -end.length);
    add(stem + put, pos);
    // stopped -> stop, bigger -> big
    if (!put && /([b-df-hj-np-tv-z])\1$/.test(stem)) add(stem.slice(0, -1), pos);
  }
  return out;
}

type Row = { word: string; shown: string | null; pos: string; synset: number; def: string; ex: string };

async function offline(word: string): Promise<Definition[]> {
  const db = await open();
  const w = word.toLowerCase();
  // Each headword with the part of speech the reader's word shows, when it shows one: "went" is go (verb).
  const heads: [string, string | undefined][] = [[w, undefined]];
  const add = (head: string, pos?: string) => !heads.some(([h]) => h === head) && heads.push([head, pos]);
  const irregular = await db.getFirstAsync<{ word: string; pos: string }>('SELECT word, pos FROM form WHERE form = ?', w);
  if (irregular) add(irregular.word, irregular.pos);
  for (const [b, pos] of bases(w)) add(b, pos);

  const defs: Definition[] = [];
  for (const [head, shows] of heads) {
    if (defs.length >= 2) break;
    let rows = await db.getAllAsync<Row>(
      'SELECT e.word, e.shown, e.pos, e.synset, s.def, s.ex FROM entry e JOIN synset s ON s.id = e.synset WHERE e.word = ? ORDER BY e.pos, e.rank',
      head,
    );
    // The word's own entry comes first, then its base form: "acknowledged" (adjective), then "acknowledge" (verb).
    if (!rows.length) continue;
    // A name or a symbol spelled the same comes after the word itself: "polish" before Polish, "may" before May.
    if (word === w) {
      const other = (r: Row) => !!r.shown && r.shown !== r.word;
      rows.sort((a, b) => Number(other(a)) - Number(other(b)));
      // In the shortest words those are symbols ("be" and beryllium), left out when the word means something itself.
      if (head.length < 3 && rows.some((r) => !other(r))) rows = rows.filter((r) => !other(r));
    }
    const say = await db.getFirstAsync<{ ipa: string }>('SELECT ipa FROM say WHERE word = ?', head);
    const groups = new Map<string, Meaning>();
    for (const r of rows) {
      const g = groups.get(r.pos) ?? { pos: r.pos, senses: [] };
      groups.set(r.pos, g);
      if (g.senses.length >= 3) continue;
      const also = await db.getAllAsync<{ word: string; shown: string | null }>(
        'SELECT word, shown FROM entry WHERE synset = ? AND word <> ? LIMIT 3',
        r.synset,
        head,
      );
      g.senses.push({ def: r.def, ex: r.ex || undefined, also: also.length ? also.map((a) => a.shown ?? a.word) : undefined });
    }
    // The part of speech the word's ending shows comes first ("walked" is walk the verb), then those with the most
    // senses: "dear" is an adjective before it is a noun.
    const first = (m: Meaning) => (m.pos === shows ? 0 : 1);
    const meanings = [...groups.values()].sort(
      (a, b) => first(a) - first(b) || b.senses.length - a.senses.length || POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos),
    );
    defs.push({ word: rows[0]!.shown ?? head, say: say?.ipa, meanings, source: 'wordnet' });
  }
  return defs;
}

/** Look up a selected word or short phrase. Never throws: an empty answer means nothing was found. */
export async function lookUp(text: string): Promise<Answer> {
  const word = cleanWord(text);
  if (!word) return { defs: [] };
  if (!isTamil(word)) {
    // "he", "as", "thou": what the small word means comes first, then anything else it can be ("may" the month).
    const small = smallWord(word);
    const own: Definition[] = small ? [{ word: word.toLowerCase(), meanings: [{ pos: small.pos, senses: [{ def: small.def }] }], source: 'own' }] : [];
    if (small?.alone) return { defs: own };
    try {
      const defs = await offline(word);
      if (defs.length || own.length) return { defs: [...own, ...defs].slice(0, 2) };
    } catch {
      // The built-in dictionary couldn't open: Wiktionary may still answer.
      if (own.length) return { defs: own };
    }
  }
  return wiktionary(word);
}
