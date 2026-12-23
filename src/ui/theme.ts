// Story Heart's look (DESIGN.md): warm and bold (design/fresh/F.png). Covers are the heroes; warm paper by day and a
// warm near-black stage for listening; the flame's orange for everything you can press; bright colour blocks for
// collections, podcast genres and quotes; big serif titles with an orange italic word.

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

/** Before a restart into "Same as phone": drop this run's own look first. The look set above outlives a restart (the
 * app restarts its code, not Android's window), so without this the next run would read this run's look as the phone's. */
export function followPhone() {
  try {
    Appearance.setColorScheme?.('unspecified');
  } catch {
    // Older React Native: the phone's look returns at the next start.
  }
}

const LIGHT = {
  /** Warm near-black: text, chosen chips, the tab bar. */
  ink: '#1C1712',
  ink2: '#6F665C',
  /** Quiet text, placeholders and chevrons: the lightest warm grey that keeps AA contrast (4.5:1) on the page. */
  mute: '#716659',
  line: '#ECE3D5',
  /** A slightly deeper line for outlined controls. */
  outline: '#E0D3C0',
  /** Warm paper: every page by day. */
  page: '#FBF6EE',
  /** The soft band behind a page section, and quiet fills. */
  band: '#F4ECE0',
  /** A pressed or selected quiet surface. */
  press: '#EFE5D6',
  /** A card or a light button on the page (white by day). */
  card: '#FFFFFF',
  /** Type and icons on an ink surface (a selected chip): paper by day, near black at night. */
  onInk: '#FBF6EE',
  /** The deep surfaces that stay dark at night too: the tab bar, the mini player, a toast, the account card. */
  deep: '#1C1712',
  /** The flame's orange: everything you can press (buttons, play, the open tab), progress, and the streak. */
  flame: '#FF6B2C',
  flameSoft: '#FFE6D8',
  /** Type and icons on the flame: warm near-black, by day and at night (white on orange is too faint to read). */
  onFlame: '#1C1712',
  /** The stage: the warm near-black of listening (the player, a hero card), the same at night. */
  stage: '#15110D',
  stage2: '#241D17',
  /** Type on the stage: cream, and its quiet second. */
  cream: '#F6EFE6',
  cream2: '#B3A595',
  /** Free, public domain: the one place green appears. */
  free: '#1F7A4D',
  freeSoft: '#E6F3EC',
  /** Premium's gold, apart from the flame: its mark, and the choice and button on its own page. */
  premium: '#FFC93C',
  onPremium: '#1C1712',
  premiumSoft: '#FFF2CC',
  /** What went wrong and needs seeing to (a payment that didn't go through). */
  danger: '#B3261E',
  /** White itself: type on a book's colour or a picture. The same at night. */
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

/** Night: the same warmth, the page a warm near black and lifted surfaces a step lighter. Quiet text keeps AA contrast
 * on the page and the band. */
const NIGHT: typeof LIGHT = {
  ink: '#F6EFE6',
  ink2: '#B3A595',
  mute: '#9C8F80',
  line: '#2E261F',
  outline: '#3D332A',
  page: '#15110D',
  band: '#1E1813',
  press: '#2E261F',
  card: '#241D17',
  onInk: '#15110D',
  deep: '#2A221B',
  flame: '#FF6B2C',
  flameSoft: '#3A2214',
  onFlame: '#1C1712',
  stage: '#0F0C09',
  stage2: '#241D17',
  cream: '#F6EFE6',
  cream2: '#B3A595',
  free: '#5CC48D',
  freeSoft: '#12301F',
  premium: '#FFC93C',
  onPremium: '#1C1712',
  premiumSoft: '#352A10',
  danger: '#F2A097',
  white: '#FFFFFF',
  paper: '#1E1B16',
  paper2: '#17150F',
  plank: '#3A332A',
  plankLip: '#51483B',
  plankShade: '#221E18',
};

/** The colour blocks: bright grounds for collections, podcast genres and kept quotes, each with the type that reads on
 * it. The same by day and at night. */
export const BLOCKS = [
  { bg: '#FFC93C', fg: '#1C1712' },
  { bg: '#FF5A3C', fg: '#1C1712' },
  { bg: '#2F5BEA', fg: '#F6EFE6' },
  { bg: '#CDB9FF', fg: '#1C1712' },
  { bg: '#8FE3B5', fg: '#1C1712' },
  { bg: '#FFB8CB', fg: '#1C1712' },
] as const;

/** Colours, for this run's look. */
export const C = DARK ? NIGHT : LIGHT;

/** Both looks' colours, for a picture drawn in a look the reader picks (a StoryLines picture on paper or at night). */
export const LOOKS = { paper: LIGHT, night: NIGHT } as const;
export type LookName = keyof typeof LOOKS;

/** A shelf seen from the front, as covers stand on it: the plank's lit top, its face and the shadow under it, in one
 * view (one per cover on a long shelf). */
export const PLANK = plankOf(C);

/** The plank in one look's colours. */
export function plankOf(t: Pick<typeof LIGHT, 'plank' | 'plankLip' | 'plankShade'>) {
  return { height: 9, borderRadius: 2, backgroundColor: t.plank, borderTopWidth: 2, borderTopColor: t.plankLip, borderBottomWidth: 2, borderBottomColor: t.plankShade } as const;
}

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

/** The type scale, in dp at 100% text size. Every size set in the app is one of these steps: 11.5, 13, 14, 15, 16, 18, 20,
 * 23, 27, 32, 40, 48, 56 (`npm run lint` says when one isn't). */
export const TYPE = {
  display: { family: F.display, size: 40, line: 43, tracking: -0.8 },
  // The serif titles keep their natural spacing: drawn tighter, Android measures them a hair short and drops the last
  // word ("My Test Book" stood as "My Test", "The Monk" as "The").
  title: { family: F.title, size: 27, line: 32, tracking: 0 },
  section: { family: F.title, size: 23, line: 28, tracking: 0 },
  cardTitle: { family: F.sansBold, size: 16, line: 21, tracking: -0.1 },
  read: { family: F.serif, size: 18, line: 29, tracking: 0 },
  body: { family: F.sans, size: 15, line: 22, tracking: -0.1 },
  bodyM: { family: F.sansMedium, size: 15, line: 22, tracking: -0.1 },
  /** What's on a chip, a small button or a tab of a row. */
  control: { family: F.sansBold, size: 14, line: 19, tracking: -0.1 },
  label: { family: F.sansBold, size: 15, line: 20, tracking: -0.1 },
  meta: { family: F.sans, size: 13, line: 18, tracking: 0 },
  metaM: { family: F.sansSemi, size: 13, line: 18, tracking: 0 },
  small: { family: F.sansSemi, size: 11.5, line: 15, tracking: 0.1 },
  numeral: { family: F.sansDisplay, size: 23, line: 28, tracking: -0.4 },
} as const;

export type TypeRole = keyof typeof TYPE;

/** Radii: thumbnails and small marks `xs`, small tiles `sm`, fields and chips `md`, cards `card`, wide cards `hero`, what
 * rises from the foot of the screen `sheet`, a page's coloured panel `panel`. Buttons, bars and rounds are pills. Covers are
 * books (3 at the spine, 7 at the fore-edge). */
export const R = { xs: 6, sm: 10, md: 14, card: 18, hero: 22, sheet: 26, panel: 36, pill: 999 } as const;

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
