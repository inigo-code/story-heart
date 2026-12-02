// The web preview has no SQLite, so its dictionary is Wiktionary alone. Phones use src/lib/dictionary.ts.
import { cleanWord, wiktionary, type Answer } from './wiktionary';

export { canLookUp, SOURCES, type Answer, type Definition } from './wiktionary';

export async function lookUp(text: string): Promise<Answer> {
  const word = cleanWord(text);
  return word ? wiktionary(word) : { defs: [] };
}
