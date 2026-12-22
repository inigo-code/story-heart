// Words the offline dictionary doesn't have, and every Tamil word, are looked up on English Wiktionary (its definitions
// are in English, for words of every language). Only the word is sent, as with podcast search. CC BY-SA 4.0.

export type Sense = { def: string; ex?: string; also?: string[] };
export type Meaning = { pos: string; senses: Sense[] };
export type Definition = { word: string; say?: string; meanings: Meaning[]; source: 'wordnet' | 'wiktionary' | 'own' };
/** What a look-up found: definitions, nothing, or no answer because the phone is offline. */
export type Answer = { defs: Definition[]; offline?: boolean };

export const SOURCES = {
  wordnet: { name: 'Open English WordNet', licence: 'CC BY 4.0' },
  wiktionary: { name: 'Wiktionary', licence: 'CC BY-SA 4.0' },
  own: { name: 'Story Heart', licence: '' },
} as const;

const TAMIL = /[஀-௿]/;
export const isTamil = (s: string) => TAMIL.test(s);

/** The word as a dictionary would list it: no quotes or punctuation around it, no possessive "’s". */
export function cleanWord(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s"'“”‘’«»()[\]{}.,;:!?—–-]+|[\s"'“”‘’«»()[\]{}.,;:!?—–-]+$/g, '')
    .replace(/['’]s$/i, '');
}

/** Whether a selection is short enough to look up: a word or a short phrase. */
export function canLookUp(text: string): boolean {
  const w = cleanWord(text);
  return !!w && w.length <= 40 && w.split(' ').length <= 3 && /[\p{L}]/u.test(w);
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ', apos: "'" };
const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&(#?\w+);/g, (m, e: string) => ENTITIES[e] ?? (e.startsWith('#') ? String.fromCharCode(Number(e.slice(1))) : m))
    .replace(/\s+/g, ' ')
    .trim();

type WikiItem = { partOfSpeech?: string; definitions?: { definition?: string; examples?: string[] }[] };

const cache = new Map<string, Definition[]>();

export async function wiktionary(word: string): Promise<Answer> {
  const tamil = isTamil(word);
  const title = tamil ? word : word.toLowerCase();
  const hit = cache.get(title);
  if (hit) return { defs: hit };
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 9000);
  try {
    const res = await fetch(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(title)}?redirect=true`, {
      signal: abort.signal,
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) return { defs: [] };
    if (!res.ok) return { defs: [], offline: true };
    const data = (await res.json()) as Record<string, WikiItem[]>;
    const items = data[tamil ? 'ta' : 'en'] ?? [];
    const meanings: Meaning[] = [];
    for (const item of items) {
      const senses = (item.definitions ?? [])
        .map((d) => ({ def: plain(d.definition ?? ''), ex: d.examples?.[0] ? plain(d.examples[0]) : undefined }))
        .filter((s) => s.def)
        .slice(0, 3);
      if (senses.length) meanings.push({ pos: (item.partOfSpeech ?? '').toLowerCase(), senses });
      if (meanings.length >= 3) break;
    }
    const defs: Definition[] = meanings.length ? [{ word: title, meanings, source: 'wiktionary' }] : [];
    cache.set(title, defs);
    return { defs };
  } catch {
    return { defs: [], offline: true };
  } finally {
    clearTimeout(timer);
  }
}
