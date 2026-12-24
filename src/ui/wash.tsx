import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, Rect } from 'react-native-svg';

/**
 * Light or shade over the whole of the view it's in: `children` is one gradient (its `id` the same as here), its numbers
 * shares of the view. Drawn on a small square stretched to fit, never `<Rect width="100%">`: on Android a drawn shape
 * keeps the size it had first, so when the view grew (a badge came to You's card), the shade stopped short of its foot.
 */
export function Wash({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>{children}</Defs>
      <Rect width={100} height={100} fill={`url(#${id})`} />
    </Svg>
  );
}
