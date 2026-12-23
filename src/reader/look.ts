// The reader's page: its themes, type sizes and spacing. The page is the one place the app takes colours that aren't
// a book's or the flame's: paper, sepia, night and black, for reading by day and in the dark (DESIGN.md).

import { extraAccess } from '@/lib/extras';
import { DARK } from '@/ui/theme';

export type ThemeId = 'paper' | 'sepia' | 'night' | 'black' | 'rose' | 'sage' | 'mist' | 'dusk' | 'forest' | 'plum';

export type ReaderTheme = {
  id: ThemeId;
  name: string;
  bg: string;
  fg: string;
  /** Quiet text: the chapter at the top, the place at the foot. */
  mute: string;
  line: string;
  /** The controls' surface over the page. */
  bar: string;
  dark: boolean;
  /** One of Reader+'s, part of Premium. */
  plus?: boolean;
};

export const THEMES: ReaderTheme[] = [
  { id: 'paper', name: 'Paper', bg: '#FFFFFF', fg: '#1A1A1A', mute: '#76767A', line: '#EAE8E4', bar: '#FFFFFF', dark: false },
  { id: 'sepia', name: 'Sepia', bg: '#F5EDDC', fg: '#3B2F23', mute: '#786A56', line: '#E4D8BE', bar: '#F5EDDC', dark: false },
  { id: 'night', name: 'Night', bg: '#1F1E1C', fg: '#DCD7CE', mute: '#959086', line: '#36342F', bar: '#2A2926', dark: true },
  { id: 'black', name: 'Black', bg: '#000000', fg: '#BFBBB4', mute: '#817D77', line: '#242322', bar: '#141414', dark: true },
];

/** Reader+'s six pages: three papers for the day and three deep ones for the night, as quiet as the four above. */
export const MORE_THEMES: ReaderTheme[] = [
  { id: 'rose', name: 'Rose', bg: '#FAEDE9', fg: '#3A2523', mute: '#7F605B', line: '#EDD6D0', bar: '#FAEDE9', dark: false, plus: true },
  { id: 'sage', name: 'Sage', bg: '#E8EFE2', fg: '#22301E', mute: '#5B6A55', line: '#D1DDC8', bar: '#E8EFE2', dark: false, plus: true },
  { id: 'mist', name: 'Mist', bg: '#E6EDF2', fg: '#1F2A34', mute: '#586775', line: '#CDD9E2', bar: '#E6EDF2', dark: false, plus: true },
  { id: 'dusk', name: 'Dusk', bg: '#161F2D', fg: '#D2D9E3', mute: '#8996A8', line: '#293547', bar: '#1F2A3B', dark: true, plus: true },
  { id: 'forest', name: 'Forest', bg: '#14201A', fg: '#D1DACF', mute: '#879686', line: '#27372F', bar: '#1D2C24', dark: true, plus: true },
  { id: 'plum', name: 'Plum', bg: '#25171F', fg: '#E1D2D5', mute: '#A38D95', line: '#3C2933', bar: '#31202A', dark: true, plus: true },
];
const EVERY = [...THEMES, ...MORE_THEMES];

/** The ten together, the light ones and then the dark: two rows of five where Reader+ shows. */
export const ALL_THEMES = [...EVERY.filter((t) => !t.dark), ...EVERY.filter((t) => t.dark)];

export type FamilyId = 'serif' | 'sans' | 'clear' | 'classic' | 'novel' | 'slab' | 'malar';

/** The typefaces to read in. `face` is the file's name in assets/fonts/reader (none: the app's own Newsreader or Inter). */
export type ReaderFace = { id: FamilyId; name: string; says: string; face?: string; sample?: string; plus?: boolean };

export const FAMILIES: ReaderFace[] = [
  { id: 'serif', name: 'Book', says: 'Serif, like a printed book' },
  { id: 'sans', name: 'Plain', says: 'Sans, plain and open' },
  { id: 'clear', name: 'Clear', says: 'Letters made to be told apart, for tired or weak eyes', face: 'AtkinsonHyperlegible' },
  { id: 'classic', name: 'Classic', says: 'Garamond, as books were set for four hundred years', face: 'EBGaramond', plus: true },
  { id: 'novel', name: 'Novel', says: 'Literata, drawn for long reading on a screen', face: 'Literata', plus: true },
  { id: 'slab', name: 'Sturdy', says: 'Bitter, with firm feet', face: 'Bitter', plus: true },
  { id: 'malar', name: 'Malar', says: 'Mukta Malar, drawn for Tamil', face: 'MuktaMalar', sample: 'அஆ', plus: true },
];

export const themeOf = (id: ThemeId) => EVERY.find((t) => t.id === id) ?? THEMES[0]!;

/** The page's theme: the reader's choice, or Night when the app is dark and they haven't chosen one. One of Reader+'s
 * without Premium (it ended, or this phone never had it) reads on the plain page nearest to it; the choice is kept. */
export const themeIdOf = (l: ReaderLook): ThemeId => {
  if (l.theme === 'paper' && !l.themeSet && DARK) return 'night';
  const t = themeOf(l.theme);
  return t.plus && extraAccess() !== 'open' ? (t.dark ? 'night' : 'paper') : t.id;
};

/** The typeface to read in, with the same care. */
export const familyOf = (l: ReaderLook): FamilyId => {
  const f = FAMILIES.find((x) => x.id === l.family);
  return !f || (f.plus && extraAccess() !== 'open') ? 'serif' : f.id;
};

/** Type sizes in CSS pixels; 18 is the default, so 36 is 200%. */
export const SIZES = [14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 32, 36];
export const LEADINGS = [
  { id: 1.35, name: 'Snug' },
  { id: 1.55, name: 'Normal' },
  { id: 1.8, name: 'Airy' },
];

// Highlights are the reader's own ink on the page, like a highlighter pen on paper: five tints, seen only on the page,
// in the reader's highlight bar and on the quote page's swatches. The interface around them stays black and white.

export type HighlightId = 'yellow' | 'green' | 'blue' | 'pink' | 'orange';

export const HIGHLIGHTS: { id: HighlightId; name: string; color: string }[] = [
  { id: 'yellow', name: 'Yellow', color: '#F5C531' },
  { id: 'green', name: 'Green', color: '#6CC46A' },
  { id: 'blue', name: 'Blue', color: '#5AA7EE' },
  { id: 'pink', name: 'Pink', color: '#F07AAE' },
  { id: 'orange', name: 'Orange', color: '#F2843A' },
];

export const highlightColor = (id?: string) => (HIGHLIGHTS.find((h) => h.id === id) ?? HIGHLIGHTS[0]!).color;

/** How the reader likes comics shown, whichever comic it is (its direction is kept with the comic). */
export type ComicLook = {
  /** The whole page on the screen, or a tall page at the screen's width, read down. */
  fit: 'page' | 'width';
  /** Blank paper round the page is cut away. */
  trim: boolean;
  /** Read panel by panel: each picture fills the screen in turn. */
  panels: boolean;
  /** Two pages side by side where the screen is wider than tall (a tablet, an open foldable). */
  two: boolean;
  /** As it was printed, its yellowed paper cleared, softened for the evening, or without its colours. */
  tone: 'as' | 'clean' | 'soft' | 'grey';
};

export const COMIC_LOOK: ComicLook = { fit: 'page', trim: true, panels: false, two: true, tone: 'as' };

export type ReaderLook = {
  theme: ThemeId;
  size: number;
  family: FamilyId;
  leading: number;
  justify: boolean;
  flow: 'paginated' | 'scrolled';
  /** The same for articles and web pages, which read scrolled unless the reader turns them to pages (as a book reads
   * in pages unless they scroll it). */
  articleFlow?: 'paginated' | 'scrolled';
  /** Volume down turns forward and volume up back, on Android. */
  volumeKeys: boolean;
  /** The colour the last highlight was made in; the next one takes it. */
  highlight: HighlightId;
  /** Read aloud's speed (1 is the voice's own). */
  aloudRate?: number;
  /** The reader picked the theme themselves (else the page follows the app: Paper by day, Night when it's dark). */
  themeSet?: boolean;
  comic?: Partial<ComicLook>;
};

export const READER_LOOK: ReaderLook = { theme: 'paper', size: 18, family: 'serif', leading: 1.55, justify: false, flow: 'paginated', volumeKeys: true, highlight: 'yellow' };

/** A chapter's name as the book gives it, with "Chapter" added when the book gives only a number ("IV", "12"). */
export const chapterName = (label?: string) => {
  const l = label?.trim() ?? '';
  if (/^([IVXLCDM]+|\d+)\.?$/.test(l)) return `Chapter ${l.replace(/\.$/, '')}`;
  return /^titlepage$/i.test(l) ? 'Title page' : l;
};

/** What the reader's page needs to draw it (sent into the WebView). */
export function pageLook(l: ReaderLook, margin: number) {
  const t = themeOf(themeIdOf(l));
  return {
    bg: t.bg,
    fg: t.fg,
    line: t.line,
    dark: t.dark,
    accent: '#F2843A',
    select: t.dark ? 'rgba(242,132,58,0.38)' : 'rgba(242,132,58,0.26)',
    size: l.size,
    family: familyOf(l),
    leading: l.leading,
    justify: l.justify,
    flow: l.flow,
    margin,
    gap: 6,
    // Highlights darken a light page under the text (multiply) and lie thinly over a dark one.
    highlightOpacity: t.dark ? 0.32 : 0.42,
    highlightBlend: t.dark ? 'normal' : 'multiply',
  };
}
