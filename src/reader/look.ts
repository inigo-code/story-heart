// The reader's page: its themes, type sizes and spacing. The page is the one place the app takes colours that aren't
// a book's or the flame's: paper, sepia, night and black, for reading by day and in the dark (DESIGN.md).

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
  { id: 'paper', name: 'Paper', bg: '#FFFFFF', fg: '#1A1A1A', mute: '#8E8E93', line: '#EAE8E4', bar: '#FFFFFF', dark: false },
  { id: 'sepia', name: 'Sepia', bg: '#F5EDDC', fg: '#3B2F23', mute: '#8C7B64', line: '#E4D8BE', bar: '#F5EDDC', dark: false },
  { id: 'night', name: 'Night', bg: '#1F1E1C', fg: '#DCD7CE', mute: '#8A857C', line: '#36342F', bar: '#2A2926', dark: true },
  { id: 'black', name: 'Black', bg: '#000000', fg: '#BFBBB4', mute: '#6E6B66', line: '#242322', bar: '#141414', dark: true },
];

export const themeOf = (id: ThemeId) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** Type sizes in CSS pixels; 18 is the default, so 36 is 200%. */
export const SIZES = [14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 32, 36];
export const LEADINGS = [
  { id: 1.35, name: 'Snug' },
  { id: 1.55, name: 'Normal' },
  { id: 1.8, name: 'Airy' },
];

export type ReaderLook = {
  theme: ThemeId;
  size: number;
  family: 'serif' | 'sans';
  leading: number;
  justify: boolean;
  flow: 'paginated' | 'scrolled';
  /** Volume down turns forward and volume up back, on Android. */
  volumeKeys: boolean;
};

export const READER_LOOK: ReaderLook = { theme: 'paper', size: 18, family: 'serif', leading: 1.55, justify: false, flow: 'paginated', volumeKeys: true };

/** A chapter's name as the book gives it, with "Chapter" added when the book gives only a number ("IV", "12"). */
export const chapterName = (label?: string) => {
  const l = label?.trim() ?? '';
  if (/^([IVXLCDM]+|\d+)\.?$/.test(l)) return `Chapter ${l.replace(/\.$/, '')}`;
  return /^titlepage$/i.test(l) ? 'Title page' : l;
};

/** What the reader's page needs to draw it (sent into the WebView). */
export function pageLook(l: ReaderLook, margin: number) {
  const t = themeOf(l.theme);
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
  };
}
