import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { DARK } from './theme';

// A page in the colour of what the reader is in the middle of (Inigo, 2026-12-05: a look of Story Heart's own): the
// book's colour (`tintOf`, the same as its Continue card) washes down from the top of Home, Library, Quotes or a shelf
// and fades into the page before the first section ends. It scrolls away with the page; the bars stay solid. One
// still picture, drawn once: nothing moves in it.

let ids = 0;

export function BookGlow({ color, top = 0, height = 420 }: { color?: string; top?: number; height?: number }) {
  if (!color) return null;
  const id = `bg${++ids}`;
  return (
    <View pointerEvents="none" style={[styles.glow, { top, height }]} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height={height}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={DARK ? 0.55 : 0.34} />
            <Stop offset="0.45" stopColor={color} stopOpacity={DARK ? 0.22 : 0.13} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height={height} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', left: 0, right: 0 },
});
