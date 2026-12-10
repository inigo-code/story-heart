import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { StyleProp, TextStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Flame } from './flame';
import { T } from './parts';
import { C, DARK, F } from './theme';

// The streak's effects: embers rising from the flame, a burst of sparks when a day is won, a number that rolls over to
// the new day, and the badges a streak earns on the way (3 days, a week, a fortnight, a month...). All of it rests still
// for readers who turn motion down.

const RM = ReduceMotion.System;
const EMBER = ['#FFD66E', '#FFB347', '#F2843A', '#FF6B4A', '#FFE7A3'];

/** The streaks that earn a badge, with their names. */
export const MILESTONES: { n: number; name: string }[] = [
  { n: 3, name: 'Three days' },
  { n: 7, name: 'One week' },
  { n: 14, name: 'Two weeks' },
  { n: 30, name: 'One month' },
  { n: 50, name: 'Fifty days' },
  { n: 100, name: 'A hundred days' },
  { n: 200, name: 'Two hundred days' },
  { n: 365, name: 'A whole year' },
  { n: 500, name: 'Five hundred days' },
  { n: 1000, name: 'A thousand days' },
];

export const milestoneOf = (n: number) => MILESTONES.find((m) => m.n === n);
export const nextMilestone = (n: number) => MILESTONES.find((m) => m.n > n);
export const lastMilestone = (n: number) => [...MILESTONES].reverse().find((m) => m.n <= n);

// Fixed scatter, so embers fall the same way every time (and render purely).
const SCATTER = Array.from({ length: 24 }, (_, i) => {
  const r = (k: number) => {
    const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return { x: r(1), drift: r(2) - 0.5, size: 3 + r(3) * 5, delay: r(4) * 1400, dur: 1300 + r(5) * 1200, color: EMBER[i % EMBER.length]! };
});

function Ember({ e, width, height, loops }: { e: (typeof SCATTER)[number]; width: number; height: number; loops: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(e.delay, withRepeat(withTiming(1, { duration: e.dur, easing: Easing.out(Easing.quad), reduceMotion: RM }), loops, false)));
  }, [t, e, loops]);
  const a = useAnimatedStyle(() => {
    const p = t.get();
    return {
      opacity: p <= 0 || p >= 1 ? 0 : p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85,
      transform: [{ translateX: e.drift * width * 0.6 * p + Math.sin(p * 9) * 4 }, { translateY: -height * p }, { scale: 1 - p * 0.6 }],
    };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: 0, left: width * (0.25 + e.x * 0.5) - e.size / 2, width: e.size, height: e.size, borderRadius: e.size / 2, backgroundColor: e.color }, a]} />;
}

/** Embers rising from the foot of a `width` by `height` box: `loops` times (-1: for ever). */
export function Embers({ width, height, count = 16, loops = -1 }: { width: number; height: number; count?: number; loops?: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, width, height }}>
      {SCATTER.slice(0, count).map((e, i) => (
        <Ember key={i} e={e} width={width} height={height} loops={loops} />
      ))}
    </View>
  );
}

/** A ring of light and twelve sparks flying out, once, after `delay`. Centred in a `size` box. */
export function Burst({ size, delay = 0, color = C.flame }: { size: number; delay?: number; color?: string }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic), reduceMotion: RM })));
  }, [t, delay]);
  const ring = useAnimatedStyle(() => ({ opacity: t.get() > 0 ? (1 - t.get()) * 0.9 : 0, transform: [{ scale: 0.2 + t.get() * 1.1 }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(2, size / 40), borderColor: color }, ring]} />
      {Array.from({ length: 12 }, (_, i) => (
        <Spark key={i} t={t} angle={(i / 12) * Math.PI * 2} reach={size * (i % 2 ? 0.42 : 0.52)} color={EMBER[i % EMBER.length]!} len={size / (i % 2 ? 14 : 10)} />
      ))}
    </View>
  );
}

function Spark({ t, angle, reach, color, len }: { t: ReturnType<typeof useSharedValue<number>>; angle: number; reach: number; color: string; len: number }) {
  const a = useAnimatedStyle(() => {
    const p = t.get();
    return {
      opacity: p <= 0 ? 0 : 1 - p,
      transform: [{ translateX: Math.cos(angle) * reach * p }, { translateY: Math.sin(angle) * reach * p }, { rotate: `${angle + Math.PI / 2}rad` }, { scaleY: 1 - p * 0.5 }],
    };
  });
  return <Animated.View style={[{ position: 'absolute', width: Math.max(2, len / 3), height: len, borderRadius: len, backgroundColor: color }, a]} />;
}

/** A number rolling up from `from` to `to`, digit by digit, like a counter, after `delay`. */
export function RollNumber({ from, to, delay = 0, style, height }: { from: number; to: number; delay?: number; style: StyleProp<TextStyle>; height: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withSpring(1, { damping: 14, stiffness: 120, reduceMotion: RM })));
  }, [t, delay]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -height * t.get() }] }));
  const old = useAnimatedStyle(() => ({ opacity: 1 - t.get() }));
  if (from === to) return <T style={style}>{String(to)}</T>;
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={a}>
        <Animated.View style={old}>
          <T style={[style, { height }]}>{String(from)}</T>
        </Animated.View>
        <T style={[style, { height }]}>{String(to)}</T>
      </Animated.View>
    </View>
  );
}

/** A bar of the week growing up from its foot, `delay` ms in: an entering animation for an Animated.View whose
 * transformOrigin is 'bottom'. */
export function growUp(delay: number) {
  return () => {
    'worklet';
    return {
      initialValues: { transform: [{ scaleY: 0 }] },
      animations: { transform: [{ scaleY: withDelay(delay, withSpring(1, { duration: 520, dampingRatio: 0.62, reduceMotion: ReduceMotion.System })) }] },
    };
  };
}

/** A round of the week filling, `delay` ms in: it pops from nothing to a little past full, and settles. */
export function popIn(delay: number) {
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ scale: 0.2 }] },
      animations: {
        opacity: withDelay(delay, withTiming(1, { duration: 120, reduceMotion: ReduceMotion.System })),
        transform: [{ scale: withDelay(delay, withSpring(1, { duration: 420, dampingRatio: 0.5, reduceMotion: ReduceMotion.System })) }],
      },
    };
  };
}

/** A number counting up from zero to `to` over a moment, for a page's big figure. */
export function useCountUp(to: number, ms = 900): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (to <= 0) return;
    const start = Date.now();
    let raf = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / ms);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return to <= 0 ? 0 : n;
}

let medalIds = 0;

/** A streak badge: a medal with the flame and its number. Earned ones glow (and shine when `shine`); others are grey. */
export function Medal({ n, earned, size = 64, shine = false }: { n: number; earned: boolean; size?: number; shine?: boolean }) {
  const [id] = useState(() => `md${++medalIds}`);
  const sweep = useSharedValue(-1);
  const pop = useSharedValue(shine ? 0 : 1);
  useEffect(() => {
    if (!shine) return;
    pop.set(withSpring(1, { damping: 9, stiffness: 140, reduceMotion: RM }));
    sweep.set(withDelay(500, withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad), reduceMotion: RM }), withDelay(1600, withTiming(-1, { duration: 0 }))), -1, false)));
  }, [shine, pop, sweep]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }, { rotate: `${(1 - pop.get()) * -40}deg` }] }));
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: sweep.get() * size * 1.2 }, { rotate: '20deg' }] }));
  const top = earned ? '#FFD66E' : DARK ? '#3A3A3E' : '#E4E2DE';
  const bottom = earned ? '#F2843A' : DARK ? '#2C2C30' : '#CFCCC7';
  return (
    <Animated.View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, a]}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        {/* A scalloped rosette. */}
        <Path
          d={Array.from({ length: 24 }, (_, i) => {
            const r = i % 2 ? 44 : 49;
            const ang = (i / 24) * Math.PI * 2 - Math.PI / 2;
            return `${i ? 'L' : 'M'}${50 + Math.cos(ang) * r} ${50 + Math.sin(ang) * r}`;
          }).join(' ') + ' Z'}
          fill={`url(#${id})`}
        />
        <Circle cx={50} cy={50} r={36} fill={earned ? (DARK ? '#2A1A10' : '#FFF6E8') : DARK ? '#232326' : '#F3F2EF'} />
      </Svg>
      <View style={{ alignItems: 'center', marginTop: -size * 0.04 }}>
        <Flame size={size * 0.3} lit={earned} />
        <T allowFontScaling={false} style={{ fontFamily: F.sansBold, fontSize: size * (n >= 100 ? 0.17 : 0.21), lineHeight: size * 0.24, color: earned ? (DARK ? '#FFE7A3' : '#7A3B0E') : C.mute }}>
          {String(n)}
        </T>
      </View>
      {shine && earned ? (
        <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
          <Animated.View style={[{ position: 'absolute', top: -size * 0.2, left: size * 0.35, width: size * 0.18, height: size * 1.4, backgroundColor: 'rgba(255,255,255,0.45)' }, s]} />
        </View>
      ) : null}
    </Animated.View>
  );
}
