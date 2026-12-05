import { useEffect } from 'react';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { DARK } from './theme';

// The streak's flame (the story flame, with a heart at its core), from the paths of Story Heart's first icon (until
// 2026-12-04). Lit, it flickers gently; out, it is grey and still.

const FLAME =
  'M512 692 C412 688 338 612 338 500 C338 420 376 362 418 312 C420 360 440 392 470 404 C452 316 476 226 540 140 C560 230 650 290 680 400 C704 486 690 600 616 656 C586 678 552 690 512 692 Z';
const INNER = 'M512 676 C446 672 400 622 400 552 C400 476 452 430 488 378 C504 354 516 326 526 296 C540 360 604 408 620 478 C640 566 596 668 512 676 Z';
const HEART = 'M512 652 C452 606 402 566 402 512 C402 472 430 444 466 444 C486 444 502 454 512 470 C522 454 538 444 558 444 C594 444 622 472 622 512 C622 566 572 606 512 652 Z';

let ids = 0;

/** The flame at `size` (its height). `lit` false draws it grey. `flicker` sways it softly for a while, then it rests. */
export function Flame({ size = 24, lit = true, flicker = false }: { size?: number; lit?: boolean; flicker?: boolean }) {
  const id = `fl${++ids}`;
  const s = useSharedValue(0);
  useEffect(() => {
    if (!flicker || !lit) return;
    s.set(
      withRepeat(
        withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 1100, easing: Easing.inOut(Easing.sin) })),
        // A few sways, then still: a flame flickering forever kept Home drawing every frame.
        6,
        true,
        () => {
          'worklet';
          s.set(withTiming(0, { duration: 600 }));
        },
        ReduceMotion.System,
      ),
    );
  }, [flicker, lit, s]);
  const a = useAnimatedStyle(() => ({
    transform: [{ translateY: size * 0.5 }, { rotate: `${s.get() * 3}deg` }, { scaleY: 1 + s.get() * 0.035 }, { translateY: -size * 0.5 }],
  }));
  const w = size * (400 / 590);
  return (
    <Animated.View style={[{ width: w, height: size }, a]}>
      <Svg width={w} height={size} viewBox="320 120 400 590">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lit ? '#FFD66E' : DARK ? '#4A4A4E' : '#D9D7D3'} />
            <Stop offset="1" stopColor={lit ? '#F2843A' : DARK ? '#38383C' : '#BDBAB5'} />
          </LinearGradient>
        </Defs>
        <Path d={FLAME} fill={`url(#${id})`} />
        <Path d={INNER} fill={lit ? '#FFE7A3' : DARK ? '#55555A' : '#E8E6E2'} />
        <Path d={HEART} fill={lit ? '#FF4D6D' : DARK ? '#444448' : '#C9C6C1'} />
      </Svg>
    </Animated.View>
  );
}
