// Endpapers: Story Heart's look (DESIGN.md), approved at gate 3 from design/directions/make_premium.py.
// Real covers, room to breathe and one indigo. The block print lives only on the covers Story Heart prints for books
// that have none, and as the endpaper behind a book's page. Each book's own colour tints its card and its player.

/** Colours. Names follow the board's chips: Indigo, Madder, Turmeric, Page, Ink. */
export const K = {
  ink: '#17192B',
  ink2: '#4B4E64',
  mute: '#7C7F92',
  hair: '#E7E6E1',
  ground: '#FAF9F6',
  card: '#FFFFFF',
  indigo: '#24307C',
  indigoSoft: '#ECEEF8',
  /** Indigo's pressed state. */
  indigoDeep: '#1B2563',
  madder: '#A9303A',
  madderSoft: '#F6E9E6',
  turmeric: '#E2A11B',
  turmericSoft: '#FBEFD3',
  leaf: '#2C6C4D',
  leafSoft: '#E7F0EA',
  /** A soft ring for empty dots and quiet outlines. */
  ring: '#C9CCE0',
  outline: '#D6D7E0',
  /** The reader's white page. */
  page: '#FFFFFF',
  readerInk: '#222433',
} as const;

/** A book's own colour: its printed cover's ground and ink, and the soft tint for its card and player. */
export type BookTone = { ground: string; ink: string; dot: string; soft: string };

export const TONES: Record<'madder' | 'indigo' | 'leaf' | 'turmeric', BookTone> = {
  madder: { ground: K.madder, ink: '#C65A61', dot: K.turmeric, soft: K.madderSoft },
  indigo: { ground: K.indigo, ink: '#5560A6', dot: K.turmeric, soft: K.indigoSoft },
  leaf: { ground: K.leaf, ink: '#4F8A6C', dot: K.turmeric, soft: K.leafSoft },
  turmeric: { ground: '#B9800F', ink: '#D9A548', dot: K.madder, soft: K.turmericSoft },
};

/**
 * Font families, one static file per weight and optical size (tools/fonts/make_fonts.py). Never set fontWeight on
 * them: the family is the weight.
 */
export const F = {
  display: 'SourceSerif-Display',
  heading: 'SourceSerif-Heading',
  serif: 'SourceSerif-Regular',
  serifMedium: 'SourceSerif-Medium',
  italic: 'SourceSerif-Italic',
  sans: 'Figtree-Regular',
  sansMedium: 'Figtree-Medium',
  sansSemi: 'Figtree-SemiBold',
  sansBold: 'Figtree-Bold',
  taSans: 'NotoSansTamil-Regular',
  taSansMedium: 'NotoSansTamil-Medium',
  taSansSemi: 'NotoSansTamil-SemiBold',
  taSansBold: 'NotoSansTamil-Bold',
  taSerif: 'NotoSerifTamil-Regular',
  taSerifMedium: 'NotoSerifTamil-Medium',
  taSerifSemi: 'NotoSerifTamil-SemiBold',
} as const;

/** Every Latin family's Tamil partner. Figtree and Source Serif have no Tamil letters. */
const TAMIL_PARTNER: Record<string, string> = {
  [F.display]: F.taSerifSemi,
  [F.heading]: F.taSerifSemi,
  [F.serif]: F.taSerif,
  [F.serifMedium]: F.taSerifMedium,
  [F.italic]: F.taSerif,
  [F.sans]: F.taSans,
  [F.sansMedium]: F.taSansMedium,
  [F.sansSemi]: F.taSansSemi,
  [F.sansBold]: F.taSansBold,
};

const TAMIL = /[஀-௿]/;

export const hasTamil = (text: string) => TAMIL.test(text);

/**
 * The family to draw `text` in. Android falls back to its own sans for letters a custom family lacks, so a Tamil
 * title set in Source Serif would come out in the wrong face; Tamil text gets the role's Noto Tamil partner instead.
 */
export function fontFor(family: string, text: string): string {
  return hasTamil(text) ? (TAMIL_PARTNER[family] ?? family) : family;
}

/**
 * Tamil needs more room above and below than Latin: its vowel signs sit high and low, and clip in a tight line box.
 * Line heights for Tamil are this much taller.
 */
export const TAMIL_LEADING = 1.3;

/** The type scale. Sizes in dp at 100% text size; lineHeight is set for Latin and grown for Tamil. */
export const TYPE = {
  display: { family: F.display, size: 32, line: 38, tracking: -0.45 },
  title: { family: F.heading, size: 25, line: 32, tracking: -0.1 },
  headline: { family: F.heading, size: 20, line: 26, tracking: -0.1 },
  cardTitle: { family: F.heading, size: 19, line: 25, tracking: 0 },
  read: { family: F.serif, size: 17.5, line: 28, tracking: 0 },
  body: { family: F.sans, size: 15, line: 22, tracking: 0 },
  bodyM: { family: F.sansMedium, size: 15, line: 22, tracking: 0 },
  label: { family: F.sansSemi, size: 15, line: 20, tracking: 0 },
  meta: { family: F.sans, size: 13, line: 18, tracking: 0 },
  metaM: { family: F.sansSemi, size: 13, line: 18, tracking: 0 },
  small: { family: F.sansSemi, size: 12, line: 16, tracking: 0 },
  numeral: { family: F.display, size: 26, line: 30, tracking: 0 },
} as const;

export type TypeRole = keyof typeof TYPE;

/** Radii. Cards 18-22, buttons are pills, covers are books (2 at the spine, 5 at the fore-edge). */
export const R = { sm: 8, md: 12, card: 18, panel: 22, pill: 999 } as const;

/** Side gutter of every page. */
export const GUTTER = 18;

/** A soft lift for cards on the page: an offset with a long blur, never a halo. */
export const lift = {
  shadowColor: K.ink,
  shadowOpacity: 0.12,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 2,
} as const;

/** A book's own shadow, so covers sit on the shelf like real books. */
export const bookShadow = {
  shadowColor: K.ink,
  shadowOpacity: 0.28,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 8 },
  elevation: 6,
} as const;

export function alpha(hex: string, a: number): string {
  const n = Math.round(Math.max(0, Math.min(1, a)) * 255);
  return hex.slice(0, 7) + n.toString(16).padStart(2, '0');
}
