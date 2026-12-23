import { Image } from 'expo-image';
import { useState } from 'react';
import { Image as Picture, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { bundledCover, pictureTone, quickCover, toneKnown } from '../lib/covers';

import { COVER_PICTURES } from './coverPictures';
import { KINDS, PALETTE, shapePaths, tonesOf } from './coverShapes';
import { DARK, F, bookShadow, fontFor, hasTamil, shade } from './theme';

// Covers. A book with cover art shows it; a book without (most free Tamil books, any book offline) gets a cover Story
// Heart designs for it, like a new paperback: one strong colour, one big shape, a big title. Both get a spine shade
// and a book's shadow, so they sit on the page like real books.

export type ShapeKind = 'arches' | 'rings' | 'bolt' | 'sun' | 'stripes' | 'dots' | 'waves' | 'petals' | 'grid';

/** A designed cover: its ground, the colour of its shape and type, and the shape. */
export type CoverArt = { bg: string; fg: string; kind: ShapeKind };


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

/** The colours to light a book's page by: its real cover's when it has one (`uri`), else its designed cover's. */
export function toneOf(art: CoverArt, uri?: string): CoverArt {
  return uri ? { ...art, bg: pictureTone(uri), fg: '#F6EFE6' } : art;
}

export function tintOf(art: CoverArt): string {
  if (luminance(art.bg) > 0.6) return luminance(art.fg) < 0.4 ? shade(art.fg, 0.08) : shade(art.bg, -0.55);
  return shade(art.bg, -0.32);
}

/** A designed cover's shape, in its 200 by 300 box: a few paths (coverShapes.ts), not a view for every dot. */
export function Shapes(art: CoverArt) {
  const tone = tonesOf(art.bg, art.fg);
  return shapePaths(art.kind).map((p, i) => <Path key={i} d={p.d} fill={tone[p.tone]} opacity={p.opacity} fillRule={p.evenOdd ? 'evenodd' : undefined} />);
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
// Tamil is taken wider (1.06): words of wide letters (ண, ஞ, ஷ) ran past 0.88, and at 1.0 filled the box to the last
// pixel on a book page's cover, and Android broke them mid-word
// ("கண் / ணன்" on Kannan Pattu's cover, 2026-12-03).
const EM = { latin: 0.6, tamil: 1.06, space: 0.22, caps: 0.69 };

// Each Latin letter's own width in that face, in hundredths of an em, from ! to ~: the 0.60 is right for most words, but
// one with two m's is wider, and broke in the middle ("The Dhamm / apada", 2026-12-23).
// prettier-ignore
const WIDTHS = [
  29, 37, 63, 62, 98, 73, 19, 32, 32, 46, 52, 21, 34, 25, 36, 64, 34, 59, 60, 63, 60, 64, 51, 64,
  64, 26, 24, 52, 52, 52, 42, 98, 69, 66, 67, 67, 60, 57, 70, 70, 28, 36, 67, 49, 90, 75, 70, 63,
  70, 66, 63, 56, 69, 67, 97, 68, 64, 57, 32, 36, 32, 57, 54, 29, 58, 62, 56, 62, 57, 40, 59, 61,
  27, 27, 58, 27, 92, 61, 60, 62, 62, 43, 54, 39, 61, 57, 85, 57, 58, 52, 34, 26, 34, 52,
];

/** A word's width in ems: never under the even guess, so only a word that would have broken makes its title smaller. */
function ems(word: string, perChar: number) {
  const even = word.length * perChar;
  if (perChar !== EM.latin) return even;
  let sum = 0;
  for (const ch of word.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) sum += WIDTHS[ch.charCodeAt(0) - 33] ?? 60;
  return Math.max(even, sum / 100);
}

/** How many lines `text` takes at `size` in a box `width` wide, or Infinity if one word alone is too wide. */
function lines(text: string, size: number, width: number, perChar: number) {
  let count = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = ems(word, perChar) * size;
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

/** The widest cover (dp) that shows its design as a picture: the pictures are 420 px across (make-cover-shapes.mjs). */
const PICTURE_UP_TO = 140;

/** A book's cover at any width (height is 1.5 times). Its title and author are read by TalkBack. */
export function Cover({ width, title, author, uri, art, flat }: CoverProps) {
  const height = Math.round(width * 1.5);
  const [failed, setFailed] = useState(false);
  const [wide, setWide] = useState(false);
  const local = uri ? bundledCover(uri) : undefined;
  // The quick address first, then the one the cover was given with, then the design.
  const quick = uri ? quickCover(uri) : undefined;
  const [slow, setSlow] = useState(false);
  const source = local ?? (uri ? { uri: slow ? uri : quick } : undefined);
  // A cover from the web can take seconds: until it's here its place has the book's name on it, not a blank.
  const [here, setHere] = useState(false);
  const named = !!uri && !failed && !here && !local && !toneKnown(uri);
  const tamil = hasTamil(title);
  const fit = fitTitle(title, author, width, height);
  const picture = width <= PICTURE_UP_TO ? COVER_PICTURES[`${art.kind}|${art.bg}|${art.fg}`] : undefined;
  // While a real cover is on its way, its place holds the painting's own colour.
  const ground = uri && !failed ? pictureTone(uri) : art.bg;
  const fs = fit.size;
  const by = fit.by;
  const face = (
    <>
        {uri && !failed ? (
          <>
            {named ? (
              <Text allowFontScaling={false} style={{ position: 'absolute', left: width * 0.09, right: width * 0.09, top: width * 0.1, fontFamily: fontFor(F.cover, title), fontSize: fs, lineHeight: fs * fit.lead, letterSpacing: tamil ? 0 : -0.02 * fs, color: 'rgba(246,239,230,0.82)' }}>
                {title}
              </Text>
            ) : null}
            {/* Art wider than tall (a comic episode's picture) is shown whole, over a blur of itself, not cut to a strip. */}
            <Image source={source} style={{ width, height }} contentFit="cover" cachePolicy="memory-disk" blurRadius={wide ? 18 : 0} transition={local ? 0 : 150} onLoad={(e) => (setWide(e.source.width > e.source.height * 1.1), named && setHere(true))} onError={() => (!slow && quick !== uri ? setSlow(true) : setFailed(true))} />
            {wide ? <Image source={source} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}
          </>
        ) : (
          <>
            {/* The shape sits in the lower half, under the text zone; what runs past the foot is cut off. A small cover
                shows its design as a picture (decoded away from the screen's thread and kept), a big one draws it. */}
            {picture ? (
              <Image source={picture} style={StyleSheet.absoluteFill} contentFit="fill" cachePolicy="memory" transition={0} accessibilityIgnoresInvertColors />
            ) : (
              <Svg width={width} height={height} viewBox="0 0 200 300" style={StyleSheet.absoluteFill}>
                <G transform="translate(0 34)">
                  <Shapes {...art} />
                </G>
              </Svg>
            )}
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
    </>
  );
  const label = author ? `${title}, ${author}` : title;
  // A shelf's covers cast a short shadow, a big cover the full one: Android draws every shadow afresh each frame a
  // shelf moves, and forty deep ones were a good part of a long page's scrolling.
  const shadow = flat ? null : width <= PICTURE_UP_TO ? shelfShadow : bookShadow;
  // Android draws a view's shadow from its outline, outside what the view clips, so one view can clip its face and
  // cast its shadow: a long shelf has a view fewer per cover. iOS clips the shadow too, so it keeps the two.
  if (ONE_VIEW)
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ width, height, backgroundColor: ground }, styles.oneView, shadow]}>
        {face}
      </View>
    );
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ width, height, backgroundColor: ground }, styles.round, shadow]}>
      <View style={[{ flex: 1 }, styles.face]}>{face}</View>
    </View>
  );
}

const ONE_VIEW = Platform.OS === 'android';
const shelfShadow = { ...bookShadow, shadowRadius: 8, shadowOffset: { width: 0, height: 5 }, elevation: 4 } as const;
const styles = StyleSheet.create({
  // One radius all round on Android: a rounded rectangle is clipped by the graphics chip for free, where corners of two
  // sizes (the spine's tighter) made a path that was clipped by hand for every cover, every frame.
  oneView: { borderRadius: 5, overflow: 'hidden' },
  round: { borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 7, borderBottomRightRadius: 7 },
  face: { borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 7, borderBottomRightRadius: 7, overflow: 'hidden' },
});
