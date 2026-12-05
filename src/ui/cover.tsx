import { Image } from 'expo-image';
import { useState } from 'react';
import { Image as Picture, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { bundledCover } from '../lib/covers';

import { DARK, F, bookShadow, fontFor, hasTamil, shade } from './theme';

// Covers. A book with cover art shows it; a book without (most free Tamil books, any book offline) gets a cover Story
// Heart designs for it, like a new paperback: one strong colour, one big shape, a big title. Both get a spine shade
// and a book's shadow, so they sit on the page like real books.

export type ShapeKind = 'arches' | 'rings' | 'bolt' | 'sun' | 'stripes' | 'dots' | 'waves' | 'petals' | 'grid';

/** A designed cover: its ground, the colour of its shape and type, and the shape. */
export type CoverArt = { bg: string; fg: string; kind: ShapeKind };

const PALETTE: [string, string][] = [
  ['#B8322A', '#FFD9B8'],
  ['#1B2B5E', '#F7C843'],
  ['#1E7A5C', '#E8F27A'],
  ['#E0592A', '#FFF0D0'],
  ['#F2B705', '#1D1D1F'],
  ['#F29FB4', '#5A0F2A'],
  ['#2E2E38', '#F06A43'],
  ['#0F8B8D', '#FFE29A'],
  ['#5B7FFF', '#FFE6F0'],
  ['#7A2E8E', '#FFD166'],
  ['#3A2A21', '#E9A23B'],
];
const KINDS: ShapeKind[] = ['arches', 'rings', 'bolt', 'sun', 'stripes', 'dots', 'waves', 'petals', 'grid'];

/** A cover for any book, chosen from its title so the same book always gets the same one. */
export function artFor(key: string): CoverArt {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  const [bg, fg] = PALETTE[Math.abs(h) % PALETTE.length]!;
  return { bg, fg, kind: KINDS[Math.abs(h >> 8) % KINDS.length]! };
}

function luminance(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/**
 * The colour a book lends the page around it (its Continue card, its book page, its player), as Apple Books takes
 * colour from a cover: deep enough for white text on it.
 */
/** A book's colour for a small mark on the page (a bar, a dot): its tint in the light look; on the dark page, where
 * the tint all but vanishes, the brighter of its cover's two colours. */
export function markOf(art: CoverArt): string {
  if (!DARK) return tintOf(art);
  return luminance(art.bg) >= luminance(art.fg) ? art.bg : art.fg;
}

export function tintOf(art: CoverArt): string {
  if (luminance(art.bg) > 0.6) return luminance(art.fg) < 0.4 ? shade(art.fg, 0.08) : shade(art.bg, -0.55);
  return shade(art.bg, -0.32);
}

export function Shapes({ kind, bg, fg }: CoverArt) {
  const d = shade(bg, -0.22);
  const l = shade(bg, 0.18);
  switch (kind) {
    case 'arches':
      return (
        <G>
          {[70, 52, 34, 16].map((r, i) => (
            <Path key={r} d={`M${100 - r} 300 V${232 - r * 0.2} A${r} ${r} 0 0 1 ${100 + r} ${232 - r * 0.2} V300Z`} fill={i % 2 ? bg : i === 0 ? fg : d} />
          ))}
          <Circle cx={150} cy={128} r={16} fill={fg} />
        </G>
      );
    case 'rings':
      return (
        <G>
          <Circle cx={132} cy={206} r={92} fill={d} />
          <Circle cx={132} cy={206} r={66} fill="none" stroke={fg} strokeWidth={10} />
          <Circle cx={132} cy={206} r={36} fill={fg} />
          <Rect x={40} y={250} width={64} height={12} rx={6} fill={fg} transform="rotate(-38 72 256)" />
        </G>
      );
    case 'bolt':
      return (
        <G>
          <Rect x={0} y={180} width={200} height={120} fill={d} />
          <Path d="M118 118 L70 208 H102 L84 290 L146 186 H112 L132 118Z" fill={fg} />
        </G>
      );
    case 'sun':
      return (
        <G>
          <Circle cx={100} cy={206} r={64} fill={fg} />
          <Rect x={0} y={214} width={200} height={86} fill={d} />
          {[0, 1, 2, 3].map((i) => (
            <Rect key={i} x={30 + i * 8} y={232 + i * 16} width={140 - i * 16} height={5} rx={2.5} fill={fg} opacity={0.8 - i * 0.15} />
          ))}
        </G>
      );
    case 'stripes':
      return (
        <G transform="rotate(-18 100 220)">
          {[0, 1, 2, 3, 4].map((i) => (
            <Rect key={i} x={-40} y={150 + i * 34} width={300} height={17} fill={i % 2 ? fg : d} />
          ))}
        </G>
      );
    case 'dots':
      return (
        <G>
          {Array.from({ length: 20 }, (_, i) => (
            <Circle key={i} cx={28 + (i % 5) * 36} cy={150 + Math.floor(i / 5) * 34} r={i % 3 === 0 ? 11 : 6} fill={i % 3 === 0 ? fg : l} />
          ))}
        </G>
      );
    case 'waves':
      return (
        <G>
          {[0, 1, 2, 3].map((i) => (
            <Path key={i} d={`M0 ${178 + i * 30} q25 -18 50 0 t50 0 t50 0 t50 0 V300 H0Z`} fill={i % 2 ? fg : d} />
          ))}
          <Circle cx={150} cy={140} r={14} fill={fg} />
        </G>
      );
    case 'petals':
      return (
        <G>
          {[-60, -30, 0, 30, 60].map((r) => (
            <Path key={r} d="M0 0 C-22 -40 -14 -76 0 -92 C14 -76 22 -40 0 0Z" fill={r ? d : fg} transform={`translate(100 210) rotate(${r})`} />
          ))}
          <Rect x={0} y={256} width={200} height={44} fill={fg} />
        </G>
      );
    case 'grid':
      return (
        <G>
          {Array.from({ length: 9 }, (_, i) => {
            const x = 30 + (i % 3) * 52;
            const y = 150 + Math.floor(i / 3) * 50;
            return (
              <Path
                key={i}
                d={`M${x - 20} ${y + 20} A20 20 0 0 1 ${x + 20} ${y + 20}Z`}
                fill={i % 4 ? fg : d}
                transform={`rotate(${(i * 90) % 360} ${x} ${y + 10})`}
              />
            );
          })}
        </G>
      );
  }
}

/** The light along a book's spine and its slight curve, over any cover. */
// The spine's light and shade, as one small picture stretched over the cover: a list of covers draws many at once,
// and a picture costs far less to draw than a gradient each.
const SPINE = require('../../assets/covers/spine.png');

function Spine() {
  return <Picture source={SPINE} resizeMode="stretch" style={StyleSheet.absoluteFill} pointerEvents="none" />;
}

// Measured widths of the cover faces, in ems a character, at their widest (tools: a word in each face at 100px):
// Bricolage Grotesque ExtraBold up to 0.58 for Latin, Noto Sans Tamil ExtraBold up to 0.87 a code point, DM Sans
// capitals 0.62 plus their tracking. Rounded up a little, so the estimate never comes out narrower than the real thing.
// Tamil is taken wider (1.0): words of wide letters (ண, ஞ, ஷ) ran past 0.88 and Android broke them mid-word
// ("கண் / ணன்" on Kannan Pattu's cover, 2026-12-03).
const EM = { latin: 0.6, tamil: 1.0, space: 0.22, caps: 0.69 };

/** How many lines `text` takes at `size` in a box `width` wide, or Infinity if one word alone is too wide. */
function lines(text: string, size: number, width: number, perChar: number) {
  let count = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = word.length * perChar * size;
    if (w > width) return Infinity;
    const next = used ? used + EM.space * size + w : w;
    if (next > width) {
      count += 1;
      used = w;
    } else used = next;
  }
  return count;
}

/**
 * The biggest title size at which every word fits on a line (a word broken in the middle reads as two) and the title
 * and author together stay in the cover's top text zone, clear of the shape below.
 */
export function fitTitle(title: string, author: string | undefined, width: number, height: number) {
  // Worked out once per cover and size: a shelf of a thousand designed covers redraws them as it scrolls, and each try
  // walks the title word by word, up to sixty sizes.
  const key = `${width}|${height}|${title}|${author ?? ''}`;
  const kept = fits.get(key);
  if (kept) return kept;
  const fit = fitTitleNow(title, author, width, height);
  if (fits.size > 3000) fits.clear();
  fits.set(key, fit);
  return fit;
}

const fits = new Map<string, { size: number; by: number; lead: number }>();

function fitTitleNow(title: string, author: string | undefined, width: number, height: number) {
  const tamil = hasTamil(title);
  const per = tamil ? EM.tamil : EM.latin;
  const lead = tamil ? 1.32 : 1;
  const box = width * 0.82;
  const by = Math.max(5.5, width * 0.058);
  const byLines = author ? Math.min(2, lines(author, by, box, hasTamil(author) ? EM.tamil : EM.caps)) : 0;
  const byHeight = author ? (Number.isFinite(byLines) ? byLines : 2) * by * 1.25 + width * 0.05 : 0;
  const zone = height * 0.48 - width * 0.1;
  // Small covers (a stack on a collection card) may go below 6: their titles are a picture of a title at that size.
  const least = Math.min(6, width * 0.07);
  for (let size = width * 0.18; size >= least; size -= 0.25) {
    const n = lines(title, size, box, per);
    if (n <= 4 && n * size * lead + byHeight <= zone) return { size, by, lead };
  }
  return { size: least, by, lead };
}

export type CoverProps = {
  width: number;
  title: string;
  author?: string;
  /** Cover art, when the book has some. */
  uri?: string;
  /** The designed cover, when it has none (or the art can't load). */
  art: CoverArt;
  /** Covers in lists and grids carry no shadow of their own when they sit tight together. */
  flat?: boolean;
};

/** A book's cover at any width (height is 1.5 times). Its title and author are read by TalkBack. */
export function Cover({ width, title, author, uri, art, flat }: CoverProps) {
  const height = Math.round(width * 1.5);
  const [failed, setFailed] = useState(false);
  const [wide, setWide] = useState(false);
  const local = uri ? bundledCover(uri) : undefined;
  const source = local ?? (uri ? { uri } : undefined);
  const tamil = hasTamil(title);
  const fit = fitTitle(title, author, width, height);
  const fs = fit.size;
  const by = fit.by;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={author ? `${title}, ${author}` : title}
      style={[{ width, height, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 7, borderBottomRightRadius: 7, backgroundColor: art.bg }, flat ? null : bookShadow]}>
      <View style={{ flex: 1, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 7, borderBottomRightRadius: 7, overflow: 'hidden' }}>
        {uri && !failed ? (
          <>
            {/* Art wider than tall (a comic episode's picture) is shown whole, over a blur of itself, not cut to a strip. */}
            <Image source={source} style={{ width, height }} contentFit="cover" cachePolicy="memory-disk" blurRadius={wide ? 18 : 0} transition={local ? 0 : 150} onLoad={(e) => setWide(e.source.width > e.source.height * 1.1)} onError={() => setFailed(true)} />
            {wide ? <Image source={source} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}
          </>
        ) : (
          <>
            <Svg width={width} height={height} viewBox="0 0 200 300" style={StyleSheet.absoluteFill}>
              {/* The shape sits in the lower half, under the text zone; what runs past the foot is cut off. */}
              <G transform="translate(0 34)">
                <Shapes {...art} />
              </G>
            </Svg>
            <View style={{ position: 'absolute', left: width * 0.09, right: width * 0.09, top: width * 0.1 }}>
              <Text
                allowFontScaling={false}
                style={{ fontFamily: fontFor(F.cover, title), fontSize: fs, lineHeight: fs * fit.lead, letterSpacing: tamil ? 0 : -0.02 * fs, color: art.fg }}>
                {title}
              </Text>
              {author ? (
                <Text
                  allowFontScaling={false}
                  numberOfLines={2}
                  style={{
                    marginTop: width * 0.05,
                    fontFamily: fontFor(F.coverBy, author),
                    fontSize: by,
                    lineHeight: by * 1.25,
                    letterSpacing: hasTamil(author) ? 0 : 0.06 * by,
                    textTransform: hasTamil(author) ? 'none' : 'uppercase',
                    color: art.fg,
                    opacity: 0.9,
                  }}>
                  {author}
                </Text>
              ) : null}
            </View>
          </>
        )}
        <Spine />
      </View>
    </View>
  );
}
