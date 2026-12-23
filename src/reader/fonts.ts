import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import type { FamilyId } from './look';

// The reader's fonts, as @font-face rules for the book's pages: the chosen typeface's files alone, with its Tamil partner
// (only Tamil letters, through unicode-range). On a phone they go in as data, since the page can't
// reach the app's files; the web preview points at the dev server's copies.

const TAMIL = 'U+0B80-0BFF, U+200C-200D, U+25CC';

type Face = { family: string; file: number; weight: number; style: string; range?: string; /** Percent: a face drawn small, brought level with the others. */ size?: number };

const SERIF: Face[] = [
  { family: 'Story Serif', file: require('../../assets/fonts/Newsreader-Regular.ttf'), weight: 400, style: 'normal' },
  { family: 'Story Serif', file: require('../../assets/fonts/Newsreader-Italic.ttf'), weight: 400, style: 'italic' },
  { family: 'Story Serif', file: require('../../assets/fonts/Newsreader-Title.ttf'), weight: 700, style: 'normal' },
  { family: 'Story Tamil Serif', file: require('../../assets/fonts/NotoSerifTamil-Regular.ttf'), weight: 400, style: 'normal', range: TAMIL },
  { family: 'Story Tamil Serif', file: require('../../assets/fonts/NotoSerifTamil-Bold.ttf'), weight: 700, style: 'normal', range: TAMIL },
];
const TAMIL_SERIF = SERIF.slice(3);
const TAMIL_SANS: Face[] = [
  { family: 'Story Sans Tamil', file: require('../../assets/fonts/NotoSansTamil-Regular.ttf'), weight: 400, style: 'normal', range: TAMIL },
  { family: 'Story Sans Tamil', file: require('../../assets/fonts/NotoSansTamil-Bold.ttf'), weight: 700, style: 'normal', range: TAMIL },
];

const three = (family: string, regular: number, bold: number, italic: number, size?: number): Face[] => [
  { family, file: regular, weight: 400, style: 'normal', size },
  { family, file: bold, weight: 700, style: 'normal', size },
  { family, file: italic, weight: 400, style: 'italic', size },
];

/** The upright file of each extra typeface, to show it by name in the app (`useFonts`). */
export const READER_FACES = {
  AtkinsonHyperlegible: require('../../assets/fonts/reader/AtkinsonHyperlegible-Regular.ttf') as number,
  EBGaramond: require('../../assets/fonts/reader/EBGaramond-Regular.ttf') as number,
  Literata: require('../../assets/fonts/reader/Literata-Regular.ttf') as number,
  Bitter: require('../../assets/fonts/reader/Bitter-Regular.ttf') as number,
  MuktaMalar: require('../../assets/fonts/reader/MuktaMalar-Regular.ttf') as number,
};

// The names are reader/main.js's, in its FAMILIES.
const FACES: Record<FamilyId, Face[]> = {
  serif: SERIF,
  sans: TAMIL_SANS,
  clear: [...three('Story Clear', READER_FACES.AtkinsonHyperlegible, require('../../assets/fonts/reader/AtkinsonHyperlegible-Bold.ttf'), require('../../assets/fonts/reader/AtkinsonHyperlegible-Italic.ttf')), ...TAMIL_SANS],
  classic: [...three('Story Classic', READER_FACES.EBGaramond, require('../../assets/fonts/reader/EBGaramond-Bold.ttf'), require('../../assets/fonts/reader/EBGaramond-Italic.ttf'), 110), ...TAMIL_SERIF],
  novel: [...three('Story Novel', READER_FACES.Literata, require('../../assets/fonts/reader/Literata-Bold.ttf'), require('../../assets/fonts/reader/Literata-Italic.ttf'), 96), ...TAMIL_SERIF],
  slab: [...three('Story Slab', READER_FACES.Bitter, require('../../assets/fonts/reader/Bitter-Bold.ttf'), require('../../assets/fonts/reader/Bitter-Italic.ttf'), 94), ...TAMIL_SERIF],
  // Tamil and Latin in one; it has no italic, so its emphasis leans by machine in Latin alone.
  malar: [
    { family: 'Story Malar', file: READER_FACES.MuktaMalar, weight: 400, style: 'normal' },
    { family: 'Story Malar', file: require('../../assets/fonts/reader/MuktaMalar-Bold.ttf'), weight: 700, style: 'normal' },
  ],
};

const made = new Map<FamilyId, Promise<string>>();

async function src(file: number) {
  const a = Asset.fromModule(file);
  // The book's pages are blob: documents, which can't resolve a relative address.
  if (Platform.OS === 'web') return `url("${new URL(a.uri, globalThis.location?.href).href}") format("truetype")`;
  await a.downloadAsync();
  const b64 = await new File(a.localUri ?? a.uri).base64();
  return `url(data:font/ttf;base64,${b64}) format("truetype")`;
}

/** A typeface's @font-face rules, made once a session. Resolves to '' when the fonts can't be read (the page falls back). */
export function readerFontCSS(family: FamilyId): Promise<string> {
  const kept = made.get(family);
  if (kept) return kept;
  const rules = Promise.all(
    FACES[family].map(async (f) => {
      try {
        return `@font-face{font-family:'${f.family}';src:${await src(f.file)};font-weight:${f.weight};font-style:${f.style};${f.range ? `unicode-range:${f.range};` : ''}${f.size ? `size-adjust:${f.size}%;` : ''}font-display:block}`;
      } catch {
        return '';
      }
    }),
  ).then((all) => all.join('\n'));
  made.set(family, rules);
  return rules;
}
