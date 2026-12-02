import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

// The reader's fonts, as @font-face rules for the book's pages: Newsreader for Latin text, Noto Serif Tamil and Noto
// Sans Tamil for Tamil (only Tamil letters, through unicode-range). On a phone they go in as data, since the page can't
// reach the app's files; the web preview points at the dev server's copies.

const TAMIL = 'U+0B80-0BFF, U+200C-200D, U+25CC';

const FACES: { family: string; file: number; weight: number; style: string; range?: string }[] = [
  { family: 'Story Serif', file: require('../../assets/fonts/Newsreader-Regular.ttf'), weight: 400, style: 'normal' },
  { family: 'Story Serif', file: require('../../assets/fonts/Newsreader-Italic.ttf'), weight: 400, style: 'italic' },
  { family: 'Story Serif', file: require('../../assets/fonts/Newsreader-Title.ttf'), weight: 700, style: 'normal' },
  { family: 'Story Tamil Serif', file: require('../../assets/fonts/NotoSerifTamil-Regular.ttf'), weight: 400, style: 'normal', range: TAMIL },
  { family: 'Story Tamil Serif', file: require('../../assets/fonts/NotoSerifTamil-Bold.ttf'), weight: 700, style: 'normal', range: TAMIL },
  { family: 'Story Sans Tamil', file: require('../../assets/fonts/NotoSansTamil-Regular.ttf'), weight: 400, style: 'normal', range: TAMIL },
  { family: 'Story Sans Tamil', file: require('../../assets/fonts/NotoSansTamil-Bold.ttf'), weight: 700, style: 'normal', range: TAMIL },
];

let made: Promise<string> | null = null;

async function src(file: number) {
  const a = Asset.fromModule(file);
  // The book's pages are blob: documents, which can't resolve a relative address.
  if (Platform.OS === 'web') return `url("${new URL(a.uri, globalThis.location?.href).href}") format("truetype")`;
  await a.downloadAsync();
  const b64 = await new File(a.localUri ?? a.uri).base64();
  return `url(data:font/ttf;base64,${b64}) format("truetype")`;
}

/** The @font-face rules, made once a session. Resolves to '' when the fonts can't be read (the page falls back). */
export function readerFontCSS(): Promise<string> {
  made ??= Promise.all(
    FACES.map(async (f) => {
      try {
        return `@font-face{font-family:'${f.family}';src:${await src(f.file)};font-weight:${f.weight};font-style:${f.style};${f.range ? `unicode-range:${f.range};` : ''}font-display:block}`;
      } catch {
        return '';
      }
    }),
  ).then((rules) => rules.join('\n'));
  return made;
}
