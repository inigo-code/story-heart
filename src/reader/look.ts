// The reader's page: its themes, type sizes and spacing. The page is the one place the app takes colours that aren't
// a book's or the flame's: paper, sepia, night and black, for reading by day and in the dark (DESIGN.md).

import { DARK } from '@/ui/theme';

export type ThemeId = 'paper' | 'sepia' | 'night' | 'black';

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
};

export const THEMES: ReaderTheme[] = [
  { id: 'paper', name: 'Paper', bg: '#FFFFFF', fg: '#1A1A1A', mute: '#76767A', line: '#EAE8E4', bar: '#FFFFFF', dark: false },
  { id: 'sepia', name: 'Sepia', bg: '#F5EDDC', fg: '#3B2F23', mute: '#786A56', line: '#E4D8BE', bar: '#F5EDDC', dark: false },
  { id: 'night', name: 'Night', bg: '#1F1E1C', fg: '#DCD7CE', mute: '#959086', line: '#36342F', bar: '#2A2926', dark: true },
  { id: 'black', name: 'Black', bg: '#000000', fg: '#BFBBB4', mute: '#817D77', line: '#242322', bar: '#141414', dark: true },
];

export const themeOf = (id: ThemeId) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** The page's theme: the reader's choice, or Night when the app is dark and they haven't chosen one. */
export const themeIdOf = (l: ReaderLook): ThemeId => (l.theme === 'paper' && !l.themeSet && DARK ? 'night' : l.theme);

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
  family: 'serif' | 'sans';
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
    family: l.family,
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
