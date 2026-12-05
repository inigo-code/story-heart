import { Text } from 'react-native';

import { GLYPHS } from './iconGlyphs';

// Solar's icons (480 Design, CC BY 4.0; credited in About, Credits), made into two fonts by
// tools/fonts/make_icon_fonts.py: Line Duotone for everything at rest, Bold Duotone for a chosen tab, a filled state or
// a primary action. Code keeps Material Icons' names; the builder's MAP says which Solar icon draws each.
// Each icon is two letters at one place: its second tone (no width), drawn in the same colour at half strength, then
// its main lines. So an icon stays a single text view, as fast to draw as a letter.

export type IconName = keyof typeof GLYPHS;

export const ICON_FONTS = {
  SolarLine: require('../../assets/fonts/SolarLine.otf'),
  SolarBold: require('../../assets/fonts/SolarBold.otf'),
};

const halves = new Map<string, string>();

/** The colour at half strength, for an icon's second tone. */
export function half(color: string): string {
  let out = halves.get(color);
  if (out) return out;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(color)?.[1];
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(color);
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    const alpha = full.length === 8 ? parseInt(full.slice(6), 16) / 255 : 1;
    out = `#${full.slice(0, 6)}${Math.round(alpha * 127.5)
      .toString(16)
      .padStart(2, '0')}`;
  } else if (rgb) {
    const a = rgb[4] == null ? 1 : rgb[4].endsWith('%') ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4]);
    out = `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${a / 2})`;
  } else {
    out = color;
  }
  halves.set(color, out);
  return out;
}

/** An icon's letters: its tone (or null when it has none) and its main lines, in the line or the bold font. */
export function letters(name: IconName, filled?: boolean): { family: 'SolarLine' | 'SolarBold'; tone: string | null; main: string } {
  const [code, tones] = GLYPHS[name] ?? GLYPHS.circle;
  const toned = tones & (filled ? 2 : 1);
  return { family: filled ? 'SolarBold' : 'SolarLine', tone: toned ? String.fromCharCode(code + 1) : null, main: String.fromCharCode(code) };
}

/** An icon set inside a line of text (one text view instead of a row of views). */
export function InlineIcon({ name, size, color }: { name: IconName; size: number; color: string }) {
  const l = letters(name);
  return (
    <Text style={{ fontFamily: l.family, fontSize: size, color }}>
      {l.tone ? <Text style={{ color: half(color) }}>{l.tone}</Text> : null}
      {l.main}
    </Text>
  );
}
