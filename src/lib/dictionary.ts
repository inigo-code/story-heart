// The reader's dictionary: English words from Open English WordNet, built into the app (assets/dictionary/en.db, made
// by tools/dictionary/make_dictionary.py), so a look-up needs no network and tells no one. Tamil words, and English ones
// WordNet lacks, go to Wiktionary (src/lib/wiktionary.ts).
import * as SQLite from 'expo-sqlite';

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

/** The forms a dictionary might list a word under: walked -> walk, studies -> study, stopped -> stop, bigger -> big. */
function bases(w: string): string[] {
  const out: string[] = [];
  const add = (s: string) => s.length > 1 && !out.includes(s) && out.push(s);
  const rules: [string, string][] = [
    ['ies', 'y'], ['ves', 'f'], ['ves', 'fe'], ['ses', 's'], ['xes', 'x'], ['zes', 'z'], ['ches', 'ch'], ['shes', 'sh'], ['men', 'man'],
    ['es', 'e'], ['es', ''], ['s', ''],
    ['ied', 'y'], ['ed', 'e'], ['ed', ''], ['ing', 'e'], ['ing', ''],
    ['iest', 'y'], ['ier', 'y'], ['est', 'e'], ['est', ''], ['er', 'e'], ['er', ''],
  ];
  for (const [end, put] of rules) {
    if (!w.endsWith(end) || w.length <= end.length + 1) continue;
    const stem = w.slice(0, -end.length);
    add(stem + put);
    // stopped -> stop, bigger -> big
    if (!put && /([b-df-hj-np-tv-z])\1$/.test(stem)) add(stem.slice(0, -1));
  }
  return out;
}

type Row = { word: string; shown: string | null; pos: string; synset: number; def: string; ex: string };

async function offline(word: string): Promise<Definition[]> {
  const db = await open();
  const w = word.toLowerCase();
  const heads: string[] = [w];
  const irregular = await db.getFirstAsync<{ word: string }>('SELECT word FROM form WHERE form = ?', w);
  if (irregular && !heads.includes(irregular.word)) heads.push(irregular.word);
  for (const b of bases(w)) if (!heads.includes(b)) heads.push(b);

  const defs: Definition[] = [];
  for (const head of heads) {
    if (defs.length >= 2) break;
    const rows = await db.getAllAsync<Row>(
      'SELECT e.word, e.shown, e.pos, e.synset, s.def, s.ex FROM entry e JOIN synset s ON s.id = e.synset WHERE e.word = ? ORDER BY e.pos, e.rank',
      head,
    );
    // The word's own entry comes first, then its base form: "acknowledged" (adjective), then "acknowledge" (verb).
    if (!rows.length) continue;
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
    // Parts of speech with the most senses first: "dear" is an adjective before it is a noun.
    const meanings = [...groups.values()].sort((a, b) => b.senses.length - a.senses.length || POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos));
    defs.push({ word: rows[0]!.shown ?? head, say: say?.ipa, meanings, source: 'wordnet' });
  }
  return defs;
}

/** Look up a selected word or short phrase. Never throws: an empty answer means nothing was found. */
export async function lookUp(text: string): Promise<Answer> {
  const word = cleanWord(text);
  if (!word) return { defs: [] };
  if (!isTamil(word)) {
    try {
      const defs = await offline(word);
      if (defs.length) return { defs };
    } catch {
      // The built-in dictionary couldn't open: Wiktionary may still answer.
    }
  }
  return wiktionary(word);
}
