// Story Heart's look (DESIGN.md), drawn from Apple Books, Blinkist, Headway and Audible (design/fresh/D.png).
// Covers lead and lend their colour; the interface itself is black, white and grey; titles are big; each screen has
// one hero. The only brand colour is the story flame's orange, kept for the streak and the day's ring.

/** Colours. */
export const C = {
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
  flame: '#F2843A',
  flameSoft: '#FFF1E6',
  /** Free, public domain: the one place green appears. */
  free: '#1F7A4D',
  freeSoft: '#E6F3EC',
  white: '#FFFFFF',
  /** Paper: the ground of a kept quote, and the library's open-book spreads. */
  paper: '#FBF6EC',
} as const;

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
export const TAB_BAR = { height: 62, gap: 14 };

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
