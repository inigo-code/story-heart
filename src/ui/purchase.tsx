import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { AccessibilityInfo, Modal, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { PatronBadge, usePatron, type PatronLevel } from '@/lib/premium';
import { PREMIUM_EXTRAS, PREMIUM_UI } from '@/lib/premiumSetup';

import { Button, T } from './parts';
import { THANKS, WICKS } from './purchaseArt';
import { LayerStatus } from './statusBar';
import { Burst, Embers } from './streakFx';
import { Sudar, type Mood } from './sudar';
import { C, F } from './theme';

// A purchase, celebrated: the same lamplit night as the streak's, with a toy from the badges' studio that tells what was
// bought. Monthly, the moon grows full; Yearly, a tree goes through its seasons; Once, a stamp seals a book as the
// reader's own. Those who support light lamps: one of clay, a brass one of five flames, then the great lamp, tier by
// tier. A chai fills its glass, and its steam makes a heart. Each plays once and rests, and none repeats another's move.

export type Bought = 'monthly' | 'yearly' | 'lifetime' | PatronLevel | 'chai';

const RM = ReduceMotion.System;
const NIGHT = '#1B1612';
const PAGE = '#FBF3E2';
const PAGE2 = 'rgba(251,243,226,0.72)';
const OUT = Easing.out(Easing.cubic);
const fill = StyleSheet.absoluteFill;

/** 0 to 1 once, `delay` ms in. */
function useRun(delay: number, ms: number, easing = OUT) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: ms, easing, reduceMotion: RM })));
  }, [t, delay, ms, easing]);
  return t;
}

/** 0 to 1 with a little give, `delay` ms in. */
function useSpringIn(delay: number, damping = 10, stiffness = 130) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withSpring(1, { damping, stiffness, reduceMotion: RM })));
  }, [t, delay, damping, stiffness]);
  return t;
}

/** Each beat's touch: [ms, how strong]. */
function useBeats(beats: [number, 'light' | 'medium' | 'heavy' | 'win'][]) {
  const [plan] = useState(beats);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const hs = plan.map(([ms, k]) =>
      setTimeout(() => {
        const f = k === 'win' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(k === 'light' ? Haptics.ImpactFeedbackStyle.Light : k === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy);
        f.catch(() => {});
      }, ms),
    );
    return () => hs.forEach(clearTimeout);
  }, [plan]);
}

// `needsOffscreenAlphaCompositing`: an object fades in as one picture, not its parts through each other.
const Pic = ({ k, style }: { k: keyof typeof THANKS; style?: ComponentProps<typeof Animated.View>['style'] }) => (
  <Animated.View pointerEvents="none" style={[fill, style]}>
    <Image source={THANKS[k]} style={fill} contentFit="contain" transition={0} />
  </Animated.View>
);

/** Sudar, once a celebration, at the object's foot. */
function Friend({ mood, size, delay, style }: { mood: Mood; size: number; delay: number; style: StyleProp<ViewStyle> }) {
  const t = useSpringIn(delay, 11, 140);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get() * 2), transform: [{ translateY: (1 - t.get()) * 36 }, { scale: 0.7 + t.get() * 0.3 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', transformOrigin: 'bottom center' }, style, a]}>
      <Sudar size={size} mood={mood} />
    </Animated.View>
  );
}

// ---------- Monthly: the moon grows full

const STARS = Array.from({ length: 13 }, (_, i) => {
  const r = (k: number) => {
    const x = Math.sin((i + 1) * 91.17 + k * 47.3) * 9731.13;
    return x - Math.floor(x);
  };
  const a = (i / 13) * Math.PI * 2 + r(1) * 0.3;
  const far = 0.56 + r(2) * 0.13;
  return { x: Math.max(-0.1, Math.min(1.1, 0.5 + Math.cos(a) * far * 1.02)), y: 0.44 + Math.sin(a) * far * 0.92, size: 5 + r(3) * 9, delay: 500 + i * 130 };
});

function Star({ s, S }: { s: (typeof STARS)[number]; S: number }) {
  const t = useSpringIn(s.delay, 8, 170);
  const glow = useSharedValue(1);
  useEffect(() => {
    glow.set(withDelay(s.delay + 900, withRepeat(withTiming(0.35, { duration: 1300 + s.size * 60, easing: Easing.inOut(Easing.sin), reduceMotion: RM }), -1, true)));
  }, [glow, s]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get()) * glow.get(), transform: [{ scale: t.get() }, { rotate: `${(1 - t.get()) * 90}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: s.x * S - s.size, top: s.y * S - s.size }, a]}>
      <Svg width={s.size * 2} height={s.size * 2} viewBox="-10 -10 20 20">
        <Path d="M0 -10 Q1.4 -1.4 10 0 Q1.4 1.4 0 10 Q-1.4 1.4 -10 0 Q-1.4 -1.4 0 -10 Z" fill="#FFE9B0" />
      </Svg>
    </Animated.View>
  );
}

function Moon({ S, glow }: { S: number; glow: SharedValue<number> }) {
  const rise = useRun(250, 1500);
  const wax = useRun(900, 1700, Easing.inOut(Easing.cubic));
  useEffect(() => {
    glow.set(withDelay(900, withTiming(1, { duration: 1800, reduceMotion: RM })));
  }, [glow]);
  useBeats([[400, 'light'], [2500, 'win']]);
  const M = S * 0.82;
  // The picture's moon is 1.12 of its half square of 1.3, seen a little nearer than its middle.
  const D = M * 0.868;
  const up = useAnimatedStyle(() => ({ opacity: Math.min(1, rise.get() * 2.5), transform: [{ translateX: (1 - rise.get()) * -S * 0.16 }, { translateY: (1 - rise.get()) * S * 0.5 }] }));
  const shade = useAnimatedStyle(() => ({ transform: [{ translateX: -D * (0.16 + wax.get() * 0.92) }, { translateY: D * 0.05 }] }));
  return (
    <>
      {STARS.map((s, i) => (
        <Star key={i} s={s} S={S} />
      ))}
      <View style={{ position: 'absolute', left: (S - M) / 2, top: S * 0.02, width: M, height: M, alignItems: 'center', justifyContent: 'center' }}>
        <Burst size={M * 1.15} delay={2450} color="#FFE3A0" />
        <Animated.View needsOffscreenAlphaCompositing style={[fill, up]}>
          <Pic k="moon" />
          <View style={{ position: 'absolute', left: (M - D) / 2, top: (M - D) / 2, width: D, height: D, borderRadius: D / 2, overflow: 'hidden' }}>
            <Animated.View style={[{ width: D * 1.02, height: D * 1.02, borderRadius: D, backgroundColor: 'rgba(38,28,22,0.93)' }, shade]} />
          </View>
        </Animated.View>
      </View>
      <Friend mood="curious" size={S * 0.44} delay={700} style={{ left: S * 0.28, bottom: -S * 0.02 }} />
    </>
  );
}

// ---------- Yearly: a tree through its seasons

const TURN = [750, 1500, 2250];
const LEAVES = Array.from({ length: 9 }, (_, i) => ({ x: 0.27 + ((i * 37) % 50) / 100, delay: 2700 + i * 420, sway: i % 2 ? 1 : -1, ms: 2600 + ((i * 53) % 9) * 120 }));

function Crown({ k, i }: { k: 'tree-bloom' | 'tree-green' | 'tree-gold'; i: number }) {
  const t = useSpringIn(TURN[i], 11, 130);
  const gone = useSharedValue(1);
  useEffect(() => {
    if (i < 2) gone.set(withDelay(TURN[i + 1] + 170, withTiming(0, { duration: 160, reduceMotion: RM })));
  }, [gone, i]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get() * 4) * gone.get(), transform: [{ scale: (i ? 0.6 : 0.1) + t.get() * (i ? 0.4 : 0.9) }] }));
  return <Pic k={k} style={[{ transformOrigin: '50% 52%' }, a]} />;
}

function Leaf({ l, S }: { l: (typeof LEAVES)[number]; S: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(l.delay, withRepeat(withTiming(1, { duration: l.ms, easing: Easing.linear, reduceMotion: RM }), 3, false)));
  }, [t, l]);
  const a = useAnimatedStyle(() => {
    const p = t.get();
    return {
      opacity: p <= 0 || p >= 1 ? 0 : Math.min(1, p * 8, (1 - p) * 5),
      transform: [{ translateX: Math.sin(p * 8) * 16 * l.sway }, { translateY: p * S * 0.5 }, { rotate: `${Math.sin(p * 8 + 1) * 50 * l.sway + p * 90}deg` }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: l.x * S, top: S * 0.4, width: S * 0.062, height: S * 0.062 }, a]}>
      <Image source={THANKS.leaf} style={fill} contentFit="contain" />
    </Animated.View>
  );
}

function Tree({ S, glow }: { S: number; glow: SharedValue<number> }) {
  const up = useSpringIn(250, 13, 120);
  useEffect(() => {
    glow.set(withDelay(500, withTiming(1, { duration: 2200, reduceMotion: RM })));
  }, [glow]);
  useBeats([[TURN[0], 'light'], [TURN[1], 'light'], [TURN[2], 'win']]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, up.get() * 2), transform: [{ translateY: (1 - up.get()) * 40 }] }));
  const W = S * 1.14;
  return (
    <View style={{ position: 'absolute', left: (S - W) / 2, top: S - W, width: W, height: W }}>
      <Animated.View needsOffscreenAlphaCompositing style={[fill, a]}>
        <Pic k="tree-bare" />
        <Crown k="tree-bloom" i={0} />
        <Crown k="tree-green" i={1} />
        <Crown k="tree-gold" i={2} />
      </Animated.View>
      {LEAVES.map((l, i) => (
        <Leaf key={i} l={l} S={W} />
      ))}
      <Friend mood="glad" size={W * 0.35} delay={900} style={{ left: W * 0.13, bottom: W * 0.065 }} />
    </View>
  );
}

// ---------- Once: a book sealed as the reader's own

const HIT = 1250;

function Sealed({ S, glow }: { S: number; glow: SharedValue<number> }) {
  const up = useSpringIn(250, 13, 120);
  const down = useSharedValue(0);
  const press = useSharedValue(0);
  const wax = useSharedValue(0);
  useEffect(() => {
    // Held above, brought down hard, pressed a moment, and lifted away.
    down.set(withDelay(550, withSequence(withTiming(0.22, { duration: 380, easing: OUT, reduceMotion: RM }), withTiming(1, { duration: HIT - 930, easing: Easing.in(Easing.cubic), reduceMotion: RM }), withDelay(420, withTiming(2, { duration: 620, easing: Easing.inOut(Easing.cubic), reduceMotion: RM })))));
    press.set(withDelay(HIT, withSequence(withTiming(1, { duration: 70, reduceMotion: RM }), withSpring(0, { damping: 7, stiffness: 190, reduceMotion: RM }))));
    wax.set(withDelay(HIT + 40, withTiming(1, { duration: 60, reduceMotion: RM })));
    glow.set(withDelay(HIT + 500, withTiming(1, { duration: 900, reduceMotion: RM })));
  }, [down, press, wax, glow]);
  useBeats([[HIT, 'heavy'], [HIT + 640, 'win']]);
  const bookStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, up.get() * 2), transform: [{ translateY: (1 - up.get()) * 50 + press.get() * 7 }, { scaleY: 1 - press.get() * 0.035 }] }));
  const stampStyle = useAnimatedStyle(() => {
    const d = down.get();
    const away = Math.max(0, d - 1);
    const above = Math.max(0, 1 - d);
    return { opacity: Math.min(1, d * 6) * (1 - Math.max(0, away - 0.45) / 0.55), transform: [{ translateX: away * S * 0.2 }, { translateY: -above * S * 0.34 - away * S * 0.36 }, { rotate: `${away * 16}deg` }] };
  });
  const waxStyle = useAnimatedStyle(() => ({ opacity: wax.get() }));
  return (
    <View style={{ position: 'absolute', left: -S * 0.04, top: S * 0.02, width: S * 1.08, height: S * 1.08 }}>
      <View style={{ position: 'absolute', left: S * 0.29, top: S * 0.19, width: S * 0.5, height: S * 0.5, alignItems: 'center', justifyContent: 'center' }}>
        <Burst size={S * 0.72} delay={HIT + 560} color={C.premium} />
      </View>
      <Animated.View needsOffscreenAlphaCompositing style={[fill, { transformOrigin: '50% 90%' }, bookStyle]}>
        <Pic k="book" />
        <Pic k="seal" style={waxStyle} />
      </Animated.View>
      <Pic k="stamp" style={stampStyle} />
      <Friend mood="proud" size={S * 0.42} delay={HIT + 750} style={{ left: -S * 0.03, bottom: S * 0.13 }} />
    </View>
  );
}

// ---------- The lamps

/** One flame standing on its wick: it springs up with a flare and flickers. */
function Lit({ x, y, h, delay, i }: { x: number; y: number; h: number; delay: number; i: number }) {
  const t = useSpringIn(delay, 13, 190);
  const f = useSharedValue(0);
  useEffect(() => {
    f.set(withDelay(delay + 300 + (i % 4) * 90, withRepeat(withTiming(1, { duration: 420 + ((i * 97) % 5) * 70, easing: Easing.inOut(Easing.sin), reduceMotion: RM }), -1, true)));
  }, [f, delay, i]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get() * 4), transform: [{ rotate: `${(f.get() - 0.5) * 7}deg` }, { scaleX: t.get() * (1.03 - f.get() * 0.07) }, { scaleY: t.get() * (0.94 + f.get() * 0.12) }] }));
  // The picture's flame stands with its foot 72 hundredths of the way down.
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - h / 2, top: y - h * 0.722, width: h, height: h, transformOrigin: '50% 72.2%' }, a]}>
      <Image source={THANKS.flame} style={fill} contentFit="contain" transition={0} />
    </Animated.View>
  );
}

function Lamp({ k, W, first, step, glow }: { k: 'clay' | 'five' | 'great'; W: number; first: number; step: number; glow: SharedValue<number> }) {
  const wicks = WICKS[k];
  const up = useSpringIn(250, 13, 120);
  const lit = useSharedValue(0);
  const ms = Math.max(350, wicks.length * step);
  useEffect(() => {
    lit.set(withDelay(first + 60, withTiming(1, { duration: ms, easing: Easing.linear, reduceMotion: RM })));
    glow.set(withDelay(first, withTiming(1, { duration: ms + 500, easing: Easing.linear, reduceMotion: RM })));
  }, [lit, glow, first, ms]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, up.get() * 2), transform: [{ translateY: (1 - up.get()) * 40 }] }));
  // Dim in the dark, and then in its own light.
  const dark = useAnimatedStyle(() => ({ opacity: 0.5 + lit.get() * 0.5 }));
  const light = useAnimatedStyle(() => ({ opacity: lit.get() }));
  const flame = (w: (typeof wicks)[number], i: number) => <Lit key={i} i={i} x={w.x * W} y={w.y * W} h={w.s * W} delay={first + i * step} />;
  return (
    <Animated.View needsOffscreenAlphaCompositing style={[fill, a]}>
      {wicks.map((w, i) => (w.back ? flame(w, i) : null))}
      <Pic k={k} style={dark} />
      <Pic k={`${k}-lit`} style={light} />
      {wicks.map((w, i) => (w.back ? null : flame(w, i)))}
    </Animated.View>
  );
}

function ClayLamp({ S, glow }: { S: number; glow: SharedValue<number> }) {
  const W = S * 1.08;
  const L = S * 0.05;
  const T0 = -S * 0.02;
  const w = WICKS.clay[0]!;
  const go = useRun(700, 620, Easing.inOut(Easing.quad));
  useBeats([[1330, 'win']]);
  // A spark crosses from Sudar to the wick, and is gone as the flame takes.
  const from = { x: S * 0.13, y: S * 0.6 };
  const to = { x: L + w.x * W, y: T0 + w.y * W - 6 };
  const spark = useAnimatedStyle(() => {
    const p = go.get();
    return { opacity: p <= 0 || p >= 1 ? 0 : 1, transform: [{ translateX: from.x + (to.x - from.x) * p }, { translateY: from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * S * 0.24 }, { scale: 1.3 - p * 0.5 }] };
  });
  return (
    <>
      <View style={{ position: 'absolute', left: L, top: T0, width: W, height: W }}>
        <View style={{ position: 'absolute', left: w.x * W - S * 0.3, top: w.y * W - S * 0.4, width: S * 0.6, height: S * 0.6 }}>
          <Burst size={S * 0.6} delay={1330} />
        </View>
        <Lamp k="clay" W={W} first={1310} step={350} glow={glow} />
      </View>
      <Friend mood="glad" size={S * 0.46} delay={350} style={{ left: -S * 0.1, bottom: S * 0.06 }} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -5, top: -5, width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFD66E', boxShadow: '0px 0px 12px 3px #FF6B2C' }, spark]} />
    </>
  );
}

function BrassLamp({ S, glow }: { S: number; glow: SharedValue<number> }) {
  const W = S * 1.12;
  useBeats([...WICKS.five.map((_, i): [number, 'light'] => [850 + i * 260, 'light']), [850 + 5 * 260, 'win']]);
  return (
    <>
      <View style={{ position: 'absolute', left: S * 0.04, top: S - W, width: W, height: W, alignItems: 'center' }}>
        <View style={{ position: 'absolute', top: -W * 0.17, width: W * 0.8, height: W * 0.8 }}>
          <Burst size={W * 0.8} delay={850 + 5 * 260} />
        </View>
        <Lamp k="five" W={W} first={850} step={260} glow={glow} />
      </View>
      <Friend mood="cheer" size={S * 0.42} delay={850 + 5 * 260} style={{ left: -S * 0.05, bottom: S * 0.03 }} />
    </>
  );
}

const TIERS = 850 + 15 * 120;

function GreatLamp({ S, glow }: { S: number; glow: SharedValue<number> }) {
  const W = S * 1.24;
  useBeats([...WICKS.great.map((_, i): [number, 'light'] => [850 + i * 120, 'light']), [TIERS, 'heavy'], [TIERS + 120, 'win']]);
  const rain = useRun(TIERS, 500);
  const a = useAnimatedStyle(() => ({ opacity: rain.get() }));
  return (
    <>
      <View style={{ position: 'absolute', left: S * 0.02, top: S - W, width: W, height: W, alignItems: 'center' }}>
        <View style={{ position: 'absolute', top: -W * 0.12, width: W, height: W }}>
          <Burst size={W} delay={TIERS} color={C.premium} />
          <View style={fill}>
            <Burst size={W} delay={TIERS + 260} />
          </View>
        </View>
        <Lamp k="great" W={W} first={850} step={120} glow={glow} />
      </View>
      {/* Gold falls from the top once the last flame is lit. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -S * 0.15, top: -S * 0.3, transform: [{ scaleY: -1 }] }, a]}>
        <Embers width={S * 1.3} height={S * 1.25} count={24} />
        <View style={{ transform: [{ scaleX: -1 }] }}>
          <Embers width={S * 1.5} height={S * 1.05} count={24} />
        </View>
      </Animated.View>
      <Friend mood="proud" size={S * 0.42} delay={TIERS} style={{ left: -S * 0.09, bottom: S * 0.02 }} />
    </>
  );
}

// ---------- A chai

const POUR = 700;
const FILL = 1500;
const PUFFS = [
  { x: -0.05, at: 0, s: 0.09, sway: 1 },
  { x: 0.05, at: 230, s: 0.11, sway: -1 },
  { x: -0.01, at: 460, s: 0.13, sway: 1 },
];
const HEART = POUR + FILL + 850;

/** A puff off the chai: it rises, swells and goes into the heart. */
function Puff({ p, W }: { p: (typeof PUFFS)[number]; W: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(POUR + FILL + 100 + p.at, withSequence(withTiming(1, { duration: 950, easing: Easing.out(Easing.quad), reduceMotion: RM }), withTiming(0, { duration: 0, reduceMotion: RM }))));
  }, [t, p]);
  const a = useAnimatedStyle(() => {
    const k = t.get();
    return { opacity: k <= 0 || k >= 1 ? 0 : Math.min(1, k * 5) * (1 - k) * 1.3, transform: [{ translateX: Math.sin(k * 5) * W * 0.03 * p.sway }, { translateY: -k * W * 0.27 }, { scale: 0.45 + k * 0.75 }] };
  });
  const s = p.s * W * 1.3;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: W * (0.5 + p.x) - s / 2, top: W * 0.24 - s / 2, width: s, height: s }, a]}>
      <Image source={THANKS.puff} style={fill} contentFit="contain" />
    </Animated.View>
  );
}

function Chai({ S, glow }: { S: number; glow: SharedValue<number> }) {
  const W = S * 1.12;
  const up = useSpringIn(250, 13, 120);
  const pour = useRun(POUR, FILL, Easing.inOut(Easing.quad));
  const stream = useSharedValue(0);
  const steam = useSpringIn(HEART, 9, 90);
  const sway = useSharedValue(0);
  useEffect(() => {
    // The stream comes down, runs while the glass fills, and its tail follows it in.
    stream.set(withDelay(POUR - 180, withSequence(withTiming(1, { duration: 200, easing: Easing.in(Easing.quad), reduceMotion: RM }), withDelay(FILL - 260, withTiming(2, { duration: 240, easing: Easing.in(Easing.quad), reduceMotion: RM })))));
    sway.set(withDelay(HEART + 700, withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin), reduceMotion: RM }), -1, true)));
    glow.set(withDelay(POUR, withTiming(1, { duration: FILL + 1200, reduceMotion: RM })));
  }, [stream, sway, glow]);
  useBeats([[POUR, 'light'], [POUR + FILL, 'medium'], [HEART + 150, 'win']]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, up.get() * 2), transform: [{ translateY: (1 - up.get()) * 40 }] }));
  // The full glass is uncovered from its foot to its brim; its surface rides on the edge.
  const TOP = 0.325;
  const FOOT = 0.73;
  const drop = (p: number) => {
    'worklet';
    return (TOP + (FOOT - TOP) * (1 - p)) * W;
  };
  const clip = useAnimatedStyle(() => ({ transform: [{ translateY: drop(pour.get()) }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateY: -drop(pour.get()) }] }));
  const face = useAnimatedStyle(() => ({ opacity: Math.min(1, pour.get() * 20), transform: [{ translateY: drop(pour.get()) - TOP * W }, { scaleX: 0.78 + pour.get() * 0.22 }] }));
  // Poured from above the top of any screen.
  const H = W * TOP + 480;
  const run = useAnimatedStyle(() => ({ transform: [{ translateY: (stream.get() - 1) * H }] }));
  const heart = useAnimatedStyle(() => ({ opacity: Math.min(0.94, steam.get() * 1.6), transform: [{ translateY: (1 - steam.get()) * W * 0.12 - sway.get() * 6 }, { rotate: `${(sway.get() - 0.5) * 6}deg` }, { scale: 0.2 + steam.get() * 0.8 }] }));
  const reach = useAnimatedStyle(() => ({ transform: [{ translateY: drop(pour.get()) - TOP * W }] }));
  return (
    <>
      <Animated.View needsOffscreenAlphaCompositing style={[{ position: 'absolute', left: S * 0.02, top: S - W, width: W, height: W }, a]}>
        <Pic k="saucer" />
        <Pic k="chai-empty" />
        <Animated.View pointerEvents="none" style={[fill, { overflow: 'hidden' }, clip]}>
          <Animated.View style={[fill, back]}>
            <Pic k="chai-full" />
          </Animated.View>
        </Animated.View>
        <Pic k="chai-top" style={[{ transformOrigin: `50% ${TOP * 100}%` }, face]} />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: W * 0.5 - W * 0.014, top: W * TOP - H, width: W * 0.028, height: H, overflow: 'hidden' }, reach]}>
          <Animated.View style={[{ width: '100%', height: H, borderBottomLeftRadius: W * 0.014, borderBottomRightRadius: W * 0.014, backgroundColor: '#C9793A' }, run]}>
            <View style={{ position: 'absolute', left: '22%', top: 0, bottom: 4, width: '26%', borderRadius: W * 0.01, backgroundColor: '#E8AE78' }} />
          </Animated.View>
        </Animated.View>
        {PUFFS.map((p) => (
          <Puff key={p.x} p={p} W={W} />
        ))}
        <View pointerEvents="none" style={{ position: 'absolute', left: W * 0.5 - W * 0.24, top: -W * 0.18, width: W * 0.48, height: W * 0.48 }}>
          <Burst size={W * 0.48} delay={HEART + 330} color="#FFE3C2" />
        </View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: W * 0.5 - W * 0.17, top: -W * 0.11, width: W * 0.34, height: W * 0.34, transformOrigin: '50% 80%' }, heart]}>
          <Image source={THANKS['steam-heart']} style={fill} contentFit="contain" />
        </Animated.View>
      </Animated.View>
      <Friend mood="love" size={S * 0.44} delay={500} style={{ left: -S * 0.1, bottom: S * 0.02 }} />
    </>
  );
}

// ---------- The page

type Show = { Scene: (p: { S: number; glow: SharedValue<number> }) => ReactNode; at: number; title: string; line: string; lamp: string; extras?: boolean; level?: PatronLevel };

const SHOW: Record<Bought, Show> = {
  monthly: { Scene: Moon, at: 1700, title: 'Premium is yours', line: 'Month by month, for as long as you like.', lamp: '#FFCB8A', extras: true },
  yearly: { Scene: Tree, at: 1700, title: 'A year of Premium', line: 'All the seasons, with a book in each.', lamp: '#FFB765', extras: true },
  lifetime: { Scene: Sealed, at: HIT + 450, title: 'Yours to keep', line: 'Premium, bought once, for good.', lamp: '#FFB765', extras: true },
  supporter: { Scene: ClayLamp, at: 1650, title: 'You lit a lamp', line: 'Thank you for helping Story Heart along.', lamp: '#FFB765', level: 'supporter' },
  patron: { Scene: BrassLamp, at: 1900, title: 'You lit five flames', line: 'Thank you for keeping Story Heart alight.', lamp: '#FFB765', level: 'patron' },
  grand_patron: { Scene: GreatLamp, at: TIERS - 200, title: 'You lit them all', line: 'Thank you, more than I can say.\nPremium is yours too, for good.', lamp: '#FFB765', level: 'grand_patron' },
  chai: { Scene: Chai, at: 1700, title: 'Thanks for the chai', line: 'It goes down well with a good book.', lamp: '#FFB765' },
};

const BADGE_UI = { ...PREMIUM_UI, colors: { ...PREMIUM_UI.colors, text: PAGE } };

function Thanks({ kind, onDone }: { kind: Bought; onDone: () => void }) {
  const { Scene, at, title, line, lamp, extras, level } = SHOW[kind];
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { chais, showBadge, level: held } = usePatron();
  // Said only where it's so: not with the badge switched off, nor under a higher one already worn.
  const beside = showBadge && (!held || held === level);
  const S = Math.min(320, width * 0.77, height * 0.38);
  const glow = useSharedValue(0);
  const words = useRun(at, 500);
  const signed = useRun(at + 450, 500);
  useEffect(() => AccessibilityInfo.announceForAccessibility?.(`${title}. ${line.replace('\n', ' ')}`), [title, line]);
  const lampStyle = useAnimatedStyle(() => ({ opacity: 0.14 + glow.get() * 0.66 }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: words.get(), transform: [{ translateY: (1 - words.get()) * 14 }] }));
  const signStyle = useAnimatedStyle(() => ({ opacity: signed.get(), transform: [{ translateY: (1 - signed.get()) * 10 }] }));
  return (
    <View style={{ flex: 1, backgroundColor: NIGHT, overflow: 'hidden', paddingBottom: insets.bottom + 18 }}>
      <LayerStatus look="light" />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: width / 2 - 360, top: height * 0.36 - 360, width: 720, height: 720 }, lampStyle]}>
        <Svg width={720} height={720}>
          <Defs>
            <RadialGradient id="thanks" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={lamp} stopOpacity={0.75} />
              <Stop offset="0.35" stopColor={C.flame} stopOpacity={0.3} />
              <Stop offset="1" stopColor={C.flame} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={360} cy={360} r={360} fill="url(#thanks)" />
        </Svg>
      </Animated.View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top + 22, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: S, height: S, marginTop: S * 0.26 }}>
          <Scene S={S} glow={glow} />
        </View>
        <Animated.View style={[{ alignSelf: 'stretch', alignItems: 'center', marginTop: 26, paddingHorizontal: 28, gap: 8 }, wordStyle]}>
          {/* Across the page: shrunk to fit, Android measured a tight title short and dropped its last word. */}
          <T accessibilityRole="header" style={{ alignSelf: 'stretch', fontFamily: F.display, fontSize: 32, lineHeight: 38, color: PAGE, letterSpacing: -0.8, textAlign: 'center' }}>
            {title}
          </T>
          <T v="body" color={PAGE2} textBreakStrategy="balanced" style={{ alignSelf: 'stretch', textAlign: 'center' }}>
            {line}
          </T>
          {kind === 'chai' && chais > 1 ? (
            <T v="label" color={PAGE}>
              {`${chais} chais so far`}
            </T>
          ) : null}
        </Animated.View>
        <Animated.View style={[{ alignSelf: 'stretch', alignItems: 'center', marginTop: 16, paddingHorizontal: 34, gap: 12 }, signStyle]}>
          {extras ? (
            <T v="meta" color={PAGE2} textBreakStrategy="balanced" style={{ alignSelf: 'stretch', textAlign: 'center' }}>
              {`Open now: ${PREMIUM_EXTRAS.map((x) => (x.title.startsWith('Reader') ? x.title : x.title.charAt(0).toLowerCase() + x.title.slice(1))).join(', ')}.`}
            </T>
          ) : null}
          {level ? (
            <View style={{ alignItems: 'center', gap: 8 }}>
              <PatronBadge ui={BADGE_UI} level={level} style={{ alignSelf: 'center' }} />
              {beside ? (
                <T v="meta" color={PAGE2}>
                  Now beside your name
                </T>
              ) : null}
            </View>
          ) : null}
          <T style={{ fontFamily: F.italic, fontSize: 23, lineHeight: 30, color: PAGE }}>Inigo</T>
        </Animated.View>
      </ScrollView>
      <View style={{ paddingHorizontal: 22, paddingTop: 10 }}>
        <Button label={extras ? 'Back to my books' : 'You’re welcome'} kind="light" onPress={onDone} />
      </View>
    </View>
  );
}

let show: ((k: Bought) => void) | null = null;
/** Marks a purchase that went through. */
export const celebratePurchase = (k: Bought) => show?.(k);

/** Mounted once at the root. */
export function PurchaseHost() {
  const [kind, setKind] = useState<Bought | null>(null);
  useEffect(() => {
    show = setKind;
    // The preview can't buy: `celebratePurchase('chai')` in its console shows one.
    if (__DEV__ && Platform.OS === 'web') (globalThis as { celebratePurchase?: typeof celebratePurchase }).celebratePurchase = celebratePurchase;
    return () => {
      show = null;
    };
  }, []);
  const close = () => setKind(null);
  return (
    <Modal visible={!!kind} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      {kind ? <Thanks key={kind} kind={kind} onDone={close} /> : null}
    </Modal>
  );
}
