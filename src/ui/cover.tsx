import { Image } from 'expo-image';
import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { T } from './parts';
import { F, K, TONES, bookShadow, fontFor } from './theme';
import type { BookTone } from './theme';

// Covers. A book with cover art shows it; a book without one (most free Tamil books) gets a cover Story Heart prints
// for it: a fine two-colour lotus block print, cut as a half-drop repeat as real blocks are, with a framed title plate.
// Both get a spine shade and a book's shadow, so they sit on the shelf like real books.

// A lotus in a 24 box, placed twice per 48 tile.
const LOTUS = [
  'M12 3C14.6 6.4 14.6 10.2 12 14C9.4 10.2 9.4 6.4 12 3Z',
  'M12 14C8.2 13.2 5.6 10.4 4.8 6.6C8.2 7.6 10.8 10 12 14Z',
  'M12 14C15.8 13.2 18.4 10.4 19.2 6.6C15.8 7.6 13.2 10 12 14Z',
];
const BASE = 'M6 16.5Q12 19.6 18 16.5';

function Motif({ ink, dot }: { ink: string; dot: string }) {
  return (
    <G>
      {LOTUS.map((d) => (
        <Path key={d} d={d} fill={ink} />
      ))}
      <Path d={BASE} fill="none" stroke={ink} strokeWidth={1.4} strokeLinecap="round" />
      <Circle cx={12} cy={21.5} r={1.3} fill={dot} />
    </G>
  );
}

/** The block print as an SVG pattern fill, for covers and the book page's endpaper. */
export function BlockPrint({ width, height, tone, scale = 1 }: { width: number; height: number; tone: BookTone; scale?: number }) {
  const id = `bp${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const t = 48 * scale;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <Pattern id={id} width={t} height={t} patternUnits="userSpaceOnUse">
          <Rect width={t} height={t} fill={tone.ground} />
          <G scale={scale}>
            <Motif ink={tone.ink} dot={tone.dot} />
            <G x={24} y={24}>
              <Motif ink={tone.ink} dot={tone.dot} />
            </G>
            <Circle cx={24} cy={0} r={1} fill={tone.dot} />
            <Circle cx={0} cy={24} r={1} fill={tone.dot} />
            <Circle cx={24} cy={48} r={1} fill={tone.dot} />
            <Circle cx={48} cy={24} r={1} fill={tone.dot} />
          </G>
        </Pattern>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

/** A soft fade from clear to `color`, top to bottom: the endpaper running into the page. */
export function Fade({ width, height, color }: { width: number; height: number; color: string }) {
  const id = `fd${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={width} height={height} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0} />
          <Stop offset="1" stopColor={color} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

/** The light along a book's spine and its slight curve, laid over any cover. */
function Spine({ width, height }: { width: number; height: number }) {
  const id = `sp${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity={0.28} />
          <Stop offset="0.022" stopColor="#fff" stopOpacity={0.22} />
          <Stop offset="0.06" stopColor="#fff" stopOpacity={0} />
          <Stop offset="0.08" stopColor="#000" stopOpacity={0.05} />
          <Stop offset="0.12" stopColor="#000" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

export type CoverProps = {
  width: number;
  height: number;
  title: string;
  author?: string;
  /** Cover art, when the book has some. */
  uri?: string;
  /** The printed cover's colours, when it has none. */
  tone?: BookTone;
};

/** A book's cover at any size: its art, or a printed cover. Its title is read by TalkBack either way. */
export function Cover({ width, height, title, author, uri, tone = TONES.indigo }: CoverProps) {
  const pw = width * 0.86;
  const ph = height * 0.36;
  // The plate's title size follows the cover's width, as on the board (13.5 at 146 wide).
  // The plate's title size follows the cover's width, shrunk if its longest word wouldn't fit on one line (a Tamil
  // word broken in the middle reads as two words). Glyph widths are estimated per letter, roughly.
  const longest = Math.max(...title.split(/\s+/).map((w) => w.replace(/[\u0BBE-\u0BCD\u0BD7]/g, '').length));
  const ts = Math.max(4.5, Math.min(width * 0.084, (pw - 12) / (longest * (/[\u0B80-\u0BFF]/.test(title) ? 0.95 : 0.55))));
  // Cover art that can't load (no connection, a moved file) falls back to the printed cover.
  const [failed, setFailed] = useState(false);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={author ? `${title}, ${author}` : title}
      style={[{ width, height, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, borderTopRightRadius: 5, borderBottomRightRadius: 5, backgroundColor: tone.ground }, bookShadow]}>
      <View style={{ flex: 1, borderRadius: 4, overflow: 'hidden' }}>
        {uri && !failed ? (
          <Image source={{ uri }} style={{ width, height }} contentFit="cover" transition={150} onError={() => setFailed(true)} />
        ) : (
          <>
            <BlockPrint width={width} height={height} tone={tone} scale={Math.max(0.42, width / 260)} />
            <View
              style={{
                position: 'absolute',
                left: (width - pw) / 2,
                top: height * 0.32,
                width: pw,
                height: ph,
                backgroundColor: '#FFFDF9',
                padding: 2.5,
              }}>
              <View style={{ flex: 1, borderWidth: 0.8, borderColor: tone.ground, padding: 1.2 }}>
                <View
                  style={{
                    flex: 1,
                    borderWidth: 0.4,
                    borderColor: tone.ground,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 1,
                  }}>
                  <T
                    numberOfLines={3}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                    allowFontScaling={false}
                    color={K.ink}
                    style={{ fontFamily: fontFor(F.heading, title), fontSize: ts, lineHeight: ts * 1.45, textAlign: 'center' }}>
                    {title}
                  </T>
                  {author && ph > 40 ? (
                    <>
                      <View style={{ width: pw * 0.22, height: 1, backgroundColor: tone.ground, marginVertical: ts * 0.35 }} />
                      <T
                        numberOfLines={1}
                        allowFontScaling={false}
                        color={K.ink2}
                        style={{ fontFamily: fontFor(F.sans, author), fontSize: Math.max(6.5, ts * 0.52), lineHeight: Math.max(9, ts * 0.9), textAlign: 'center' }}>
                        {author}
                      </T>
                    </>
                  ) : null}
                </View>
              </View>
            </View>
          </>
        )}
        <Spine width={width} height={height} />
      </View>
    </View>
  );
}
