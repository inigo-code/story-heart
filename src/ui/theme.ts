// Story Heart's look (DESIGN.md), drawn from Apple Books, Blinkist, Headway and Audible (design/fresh/D.png).
// Covers lead and lend their colour; the interface itself is black, white and grey; titles are big; each screen has
// one hero. The only brand colour is the story flame's orange, kept for the streak and the day's ring.

import { Appearance } from 'react-native';

import { storage } from '../lib/storage';

/** The app's look: as the phone has it, or always light or dark (Settings, under You). */
export type Appearance_ = 'system' | 'light' | 'dark';

/** The look chosen for this run, read once at start (settings are read synchronously; theme.ts can't import them). A
 * change in You restarts the app, so every screen's styles are made again in the other colours. */
function chosen(): 'light' | 'dark' {
  let a: Appearance_ = 'system';
  try {
    const raw = storage.getItemSync('settings');
    a = (raw ? (JSON.parse(raw) as { appearance?: Appearance_ }).appearance : undefined) ?? 'system';
  } catch {
    // The phone's.
  }
  if (a === 'light' || a === 'dark') return a;
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

export const SCHEME = chosen();
export const DARK = SCHEME === 'dark';
try {
  // Native pieces (dialogs, pickers, the keyboard) follow the app's look, not the phone's.
  Appearance.setColorScheme?.(SCHEME);
} catch {
  // Older React Native: they follow the phone.
}

const LIGHT = {
  ink: '#111111',
  ink2: '#6B6B70',
  /** Quiet text, placeholders and chevrons: the lightest grey that keeps AA contrast (4.5:1) on the page and the band. */
  mute: '#6F6F74',
  line: '#EAE8E4',
  /** A slightly warmer line for outlined controls. */
  outline: '#E2E0DC',
  page: '#FFFFFF',
  /** The soft band behind a page section, and quiet fills. */
  band: '#F5F3F0',
  /** A pressed or selected quiet surface (the open tab's capsule). */
  press: '#EFEEEC',
  /** A card or a light button on the page (white by day). */
  card: '#FFFFFF',
  /** Type and icons on an ink surface (a selected chip, a filled button): white by day, near black at night. */
  onInk: '#FFFFFF',
  /** The deep surfaces that stay dark at night too: the tab bar, the mini player, a toast, the account card. */
  deep: '#111111',
  flame: '#F2843A',
  flameSoft: '#FFF1E6',
  /** Free, public domain: the one place green appears. */
  free: '#1F7A4D',
  freeSoft: '#E6F3EC',
  /** White itself: type on a book's colour, a picture or the flame. The same at night. */
  white: '#FFFFFF',
  /** Paper: the ground of a kept quote, and the library's open-book spreads. */
  paper: '#FBF6EC',
  /** Paper's deeper half (the open book's left page). */
  paper2: '#F4ECDD',
  /** The wooden plank a shelf of covers stands on, its lit top edge and the shadow under it. */
  plank: '#DCCFBD',
  plankLip: '#EEE5D7',
  plankShade: '#BFAE96',
};

/** Night: black, white and grey still, lifted surfaces a step lighter than the page, as Apple Books has it. Quiet text
 * keeps AA contrast on the page and the band. */
const NIGHT: typeof LIGHT = {
  ink: '#F2F2F2',
  ink2: '#A6A6AB',
  mute: '#94949A',
  line: '#2A2A2D',
  outline: '#38383B',
  page: '#0B0B0C',
  band: '#18181A',
  press: '#26262A',
  card: '#1D1D20',
  onInk: '#111111',
  deep: '#222225',
  flame: '#F2843A',
  flameSoft: '#3A2416',
  free: '#5CC48D',
  freeSoft: '#12301F',
  white: '#FFFFFF',
  paper: '#1E1B16',
  paper2: '#17150F',
  plank: '#3A332A',
  plankLip: '#51483B',
  plankShade: '#221E18',
};

/** Colours, for this run's look. */
export const C = DARK ? NIGHT : LIGHT;

/** A shelf seen from the front, as covers stand on it: the plank's lit top, its face and the shadow under it, in one
 * view (one per cover on a long shelf). */
export const PLANK = { height: 9, borderRadius: 2, backgroundColor: C.plank, borderTopWidth: 2, borderTopColor: C.plankLip, borderBottomWidth: 2, borderBottomColor: C.plankShade } as const;

/**
 * Font families, one static file per weight and optical size (tools/fonts/make_fonts.py). Never set fontWeight on
 * them: the family is the weight.
 */
export const F = {
  display: 'Newsreader-Display',
  title: 'Newsreader-Title',
  serif: 'Newsreader-Regular',
  italic: 'Newsreader-Italic',
  sans: 'Inter-Regular',
  sansMedium: 'Inter-Medium',
  sansSemi: 'Inter-SemiBold',
  sansBold: 'Inter-Bold',
  sansDisplay: 'Inter-Display',
  cover: 'Bricolage-Cover',
  coverBy: 'DMSans-Cover',
  taSans: 'NotoSansTamil-Regular',
  taSansMedium: 'NotoSansTamil-Medium',
  taSansSemi: 'NotoSansTamil-SemiBold',
  taSansBold: 'NotoSansTamil-Bold',
  taSansHeavy: 'NotoSansTamil-ExtraBold',
  taSerif: 'NotoSerifTamil-Regular',
  taSerifBold: 'NotoSerifTamil-Bold',
} as const;

/** Every Latin family's Tamil partner (Newsreader, Inter and the cover faces have no Tamil letters). */
const TAMIL_PARTNER: Record<string, string> = {
  [F.display]: F.taSerifBold,
  [F.title]: F.taSerifBold,
  [F.serif]: F.taSerif,
  [F.italic]: F.taSerif,
  [F.sans]: F.taSans,
  [F.sansMedium]: F.taSansMedium,
  [F.sansSemi]: F.taSansSemi,
  [F.sansBold]: F.taSansBold,
  [F.sansDisplay]: F.taSansBold,
  [F.cover]: F.taSansHeavy,
  [F.coverBy]: F.taSansSemi,
};

const TAMIL = /[஀-௿]/;

export const hasTamil = (text: string) => TAMIL.test(text);

/**
 * The family to draw `text` in. Android falls back to its own sans for letters a custom family lacks, so Tamil text
 * set in Newsreader or Inter would come out in the wrong face; it gets the role's Noto Tamil partner instead.
 */
export function fontFor(family: string, text: string): string {
  return hasTamil(text) ? (TAMIL_PARTNER[family] ?? family) : family;
}

/** Tamil's vowel signs sit high and low and clip in a tight line box: its lines are this much taller. */
export const TAMIL_LEADING = 1.3;

/** A text field's type for what is typed in it: Tamil gets its partner face and, where lines are set, taller ones. */
export function inputFont(family: string, size: number, value: string, line?: number) {
  const tamil = hasTamil(value);
  return { fontFamily: fontFor(family, value), fontSize: size, ...(line ? { lineHeight: Math.round(line * (tamil ? TAMIL_LEADING : 1)) } : null) };
}

/** The type scale, in dp at 100% text size. */
export const TYPE = {
  display: { family: F.display, size: 36, line: 40, tracking: -0.5 },
  title: { family: F.title, size: 27, line: 32, tracking: -0.2 },
  section: { family: F.title, size: 23, line: 28, tracking: -0.15 },
  cardTitle: { family: F.sansBold, size: 16, line: 21, tracking: -0.1 },
  hero: { family: F.cover, size: 26, line: 27, tracking: -0.5 },
  read: { family: F.serif, size: 18, line: 29, tracking: 0 },
  body: { family: F.sans, size: 15, line: 22, tracking: -0.1 },
  bodyM: { family: F.sansMedium, size: 15, line: 22, tracking: -0.1 },
  label: { family: F.sansBold, size: 15, line: 20, tracking: -0.1 },
  meta: { family: F.sans, size: 13, line: 18, tracking: 0 },
  metaM: { family: F.sansSemi, size: 13, line: 18, tracking: 0 },
  small: { family: F.sansSemi, size: 11.5, line: 15, tracking: 0.1 },
  numeral: { family: F.sansDisplay, size: 24, line: 28, tracking: -0.4 },
} as const;

export type TypeRole = keyof typeof TYPE;

/** Radii. Cards 16-20, buttons and the tab bar are pills, covers are books (3 at the spine, 7 at the fore-edge). */
export const R = { sm: 10, md: 14, card: 18, hero: 22, pill: 999 } as const;

/** Side gutter of every page. */
export const GUTTER = 22;

/** The floating tab bar's height and its gap from the bottom; pages leave this much room below their content. */
export const TAB_BAR = { height: 66, gap: 14 };

/** A soft lift for floating things (the tab bar, a card over a picture): an offset with a long blur. */
export const lift = {
  shadowColor: '#000000',
  shadowOpacity: 0.12,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 6,
} as const;

/** A book's own shadow, so covers sit on the page like real books. */
export const bookShadow = {
  shadowColor: '#000000',
  shadowOpacity: 0.3,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 10 },
  elevation: 8,
} as const;

export function alpha(hex: string, a: number): string {
  const n = Math.round(Math.max(0, Math.min(1, a)) * 255);
  return hex.slice(0, 7) + n.toString(16).padStart(2, '0');
}

/** Lighten (f > 0) or darken (f < 0) a colour by a fraction. */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
