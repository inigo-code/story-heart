import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { TAIL_AT, TAIL_WORD } from '@/lib/growth';
import { useProgress } from '@/lib/progress';

import { tick } from './motion';
import { FLAME_ART, POSE_ART, RIG, TAIL_ART, type Flame, type Pose } from './sudarRig';
import { BLOCKS, C, DARK } from './theme';

// Sudar (சுடர், "flame"): Story Heart's companion, a nine-tailed fire fox kit (Inigo, 2026-12-18). Painted in Canva's
// AI from Inigo's reference sheet and enlarged with Real-ESRGAN (design/sudar, tools/sudar). Cream cheeks, chest and
// muzzle, dark socks and ear tips, the app's orange; a flame on its head that shows how it feels, and a tail of fire
// for each step of the reader's reading (growth.ts: one at the start, nine after a year of reading days).
//
// Drawn as layers so each can move: the tails rise from its hips and curl up, each swaying on its root; the head's
// flame flickers; the body breathes from its feet. It moves for a few breaths when it appears and then rests (a still
// page draws no frames). Tapped, it hops, throws sparks and giggles. When a streak has gone out its flame is smoke.

export type Mood = 'glad' | 'waiting' | 'cheer' | 'asleep' | 'curious' | 'out' | 'love' | 'proud' | 'listen' | 'sad' | 'giggle';

/** Each mood's pose and head flame (the streak-out pose has its smoke painted in). */
const LOOK: Record<Mood, { pose: Pose; flame: Flame | null }> = {
  glad: { pose: 'wave', flame: 'joy' },
  waiting: { pose: 'sit', flame: 'calm' },
  curious: { pose: 'read', flame: 'curious' },
  cheer: { pose: 'leap', flame: 'joy' },
  asleep: { pose: 'sleep', flame: 'sleepy' },
  out: { pose: 'smoke', flame: null },
  love: { pose: 'hug', flame: 'love' },
  proud: { pose: 'proud', flame: 'proud' },
  listen: { pose: 'listen', flame: 'calm' },
  sad: { pose: 'sad', flame: 'sad' },
  giggle: { pose: 'giggle', flame: 'joy' },
};

type Spot = { left: number; top: number; width: number; height: number };
type TailSpot = Spot & { k: 'A' | 'B'; angle: number; base: number; mirror: boolean; n: number };

/** Where every layer of a pose goes in a square of side `size`, with `tails` tails (1 to 9) and its flame: the square
 * fits what is drawn closely, centred across, standing on its bottom edge. */
function layout(pose: Pose, flame: Flame | null, tails: number, size: number) {
  const P = RIG.poses[pose];
  const [hx, hy] = P.hip;
  const angles = (P.lean === 0 ? RIG.front : RIG.side.map((o) => P.lean + o)).slice(0, tails);
  const spots: TailSpot[] = angles.map((a, i) => {
    const t: 'A' | 'B' = i % 2 === 0 ? 'B' : 'A';
    const L = P.length * (1 - 0.18 * Math.min(1, Math.abs(a - P.lean) / 72));
    const w = L * RIG.tails[t].aspect;
    // The tip curls back up toward the sky: a tail leaning right is the painting turned over.
    const mirror = a >= 0;
    const base = mirror ? 1 - RIG.tails[t].base : RIG.tails[t].base;
    return { k: t, angle: a, base, mirror, n: i, left: hx - base * w, top: hy - L * (1 - RIG.sinkTail), width: w, height: L };
  });
  // The outer tails go behind the inner ones.
  spots.sort((p, q) => Math.abs(q.angle - P.lean) - Math.abs(p.angle - P.lean));
  const [bx, by, bw, bh] = P.box;
  let head: (Spot & { tilt: number }) | null = null;
  if (flame && P.head) {
    const [x, y, tilt, s] = P.head;
    const h = RIG.flameHeight * s * RIG.flameRel[flame];
    const w = h * RIG.flames[flame];
    head = { left: x - w / 2, top: y - h * (1 - RIG.sinkFlame), width: w, height: h, tilt };
  }
  // What is drawn: the pose, its tails as turned (their pictures' corners, a little inside since a tail is curved),
  // and the flame.
  let x0: number = bx;
  let x1: number = bx + bw;
  let y0: number = by;
  const y1: number = by + bh;
  const take = (x: number, y: number) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
  };
  for (const t of spots) {
    const r = (t.angle * Math.PI) / 180;
    const inset = t.width * 0.12;
    for (const [px, py] of [
      [t.left + inset, t.top],
      [t.left + t.width - inset, t.top],
      [t.left + inset, t.top + t.height * 0.6],
      [t.left + t.width - inset, t.top + t.height * 0.6],
    ] as const)
      take(hx + (px - hx) * Math.cos(r) - (py - hy) * Math.sin(r), hy + (px - hx) * Math.sin(r) + (py - hy) * Math.cos(r));
  }
  if (head) take(head.left + head.width / 2, head.top);
  const side = Math.max(x1 - x0, y1 - y0) * 1.04;
  const k = size / side;
  const fx = (x0 + x1) / 2 - side / 2;
  const fy = y1 + side * 0.02 - side;
  const at = <T extends Spot>(s: T): T => ({ ...s, left: (s.left - fx) * k, top: (s.top - fy) * k, width: s.width * k, height: s.height * k });
  return {
    pose: at({ left: bx, top: by, width: bw, height: bh }),
    tails: spots.map(at),
    head: head ? at(head) : null,
    feet: { x: ((hx - fx) * k) / size, y: ((by + bh - fy) * k) / size },
    crown: head ? { x: (head.left - fx + head.width / 2) * k, y: (head.top - fy + head.height * 0.3) * k } : { x: size / 2, y: size * 0.2 },
  };
}

type Motion = { sway: SharedValue<number>; breath: SharedValue<number>; flicker: SharedValue<number>; squash: SharedValue<number>; flare: SharedValue<number> };

/** One tail on its root, swaying a little out of step with the others. */
function Tail({ s, m, grow, sleepy }: { s: TailSpot; m: Motion; grow: boolean; sleepy: boolean }) {
  const reduced = useReducedMotion();
  const born = useSharedValue(grow && !reduced ? 0 : 1);
  useEffect(() => {
    if (grow && !reduced) born.set(withDelay(700, withSpring(1, { duration: 900, dampingRatio: 0.55 })));
  }, [grow, reduced, born]);
  const amp = (sleepy ? 2 : 5) * (s.n % 2 === 0 ? 1 : -0.8) * (1 + s.n * 0.06);
  const st = useAnimatedStyle(() => ({
    opacity: Math.min(1, born.get() * 1.5),
    transform: [{ rotate: `${s.angle + m.sway.get() * amp}deg` }, { scale: 0.3 + 0.7 * born.get() }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left: s.left, top: s.top, width: s.width, height: s.height, transformOrigin: `${s.base * 100}% ${(1 - RIG.sinkTail) * 100}%` }, st]}>
      <Image source={TAIL_ART[s.k]} style={{ width: '100%', height: '100%', transform: s.mirror ? [{ scaleX: -1 }] : undefined }} contentFit="fill" transition={0} />
    </Animated.View>
  );
}

/** A pose with its tails and head flame. */
const Fox = memo(function Fox({ pose, flame, tails, size, m, grow, sleepy }: { pose: Pose; flame: Flame | null; tails: number; size: number; m: Motion; grow: number; sleepy: boolean }) {
  const L = layout(pose, flame, tails, size);
  const feet = `${L.feet.x * 100}% ${L.feet.y * 100}%`;
  const body = useAnimatedStyle(() => {
    const s = m.squash.get();
    const b = m.breath.get() * 0.018;
    return { transform: [{ scaleX: 1 + s * 0.06 - b * 0.4 }, { scaleY: 1 - s * 0.08 + b }] };
  });
  const fire = useAnimatedStyle(() => {
    const f = m.flicker.get();
    const up = m.flare.get();
    return { transform: [{ rotate: `${(L.head?.tilt ?? 0) + f * 3}deg` }, { scaleX: 1 - f * 0.04 + up * 0.15 }, { scaleY: 1 + f * 0.07 + up * 0.35 }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size, transformOrigin: feet }, body]}>
      {L.tails.map((s) => (
        <Tail key={`${pose}${s.n}`} s={s} m={m} grow={grow === s.n + 1} sleepy={sleepy} />
      ))}
      <Image source={POSE_ART[pose]} style={{ position: 'absolute', ...L.pose }} contentFit="fill" transition={0} />
      {L.head && flame ? (
        <Animated.View style={[{ position: 'absolute', left: L.head.left, top: L.head.top, width: L.head.width, height: L.head.height, transformOrigin: `50% ${(1 - RIG.sinkFlame) * 100}%` }, fire]}>
          <Image source={FLAME_ART[flame]} style={{ width: '100%', height: '100%' }} contentFit="fill" transition={0} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
});

/** Sudar at `size` (the side of its square), in a `mood`, with the reader's tails (or `tails`). `lit` gives it its
 * glow on the night stage. `still` draws it without motion (a small picture beside text). `grow` (1 to 9) is a tail
 * just grown, which grows in. With `onPress`, a tap makes it hop, throw sparks and giggle, then calls it. */
export function Sudar({ size = 64, mood = 'glad', tails, lit = true, still = false, grow = 0, onPress, a11y }: { size?: number; mood?: Mood; tails?: number; lit?: boolean; still?: boolean; grow?: number; onPress?: () => void; a11y?: string }) {
  const own = useProgress().tails;
  const n = Math.max(1, Math.min(9, tails ?? own ?? 1));
  const sleepy = mood === 'asleep' || mood === 'out';
  const reduced = useReducedMotion();
  const m: Motion = { sway: useSharedValue(0), breath: useSharedValue(0), flicker: useSharedValue(0), squash: useSharedValue(0), flare: useSharedValue(0) };
  const { sway, breath, flicker, squash, flare } = m;
  const hop = useSharedValue(0);
  const sparks = useSharedValue(0);
  const giggle = useSharedValue(0);
  const [tapped, setTapped] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const RM = ReduceMotion.System;

  // A few sways, breaths and flickers as it appears, then rest. Nothing runs between them.
  useEffect(() => {
    if (still) return;
    const slow = sleepy ? 1.8 : 1;
    const sine = Easing.inOut(Easing.sin);
    sway.set(withRepeat(withSequence(withTiming(1, { duration: 1000 * slow, easing: sine, reduceMotion: RM }), withTiming(-1, { duration: 1200 * slow, easing: sine, reduceMotion: RM })), 3, true, () => {
      'worklet';
      sway.set(withTiming(0, { duration: 800, reduceMotion: RM }));
    }, RM));
    breath.set(withRepeat(withSequence(withTiming(1, { duration: 1300 * slow, easing: sine, reduceMotion: RM }), withTiming(0, { duration: 1500 * slow, easing: sine, reduceMotion: RM })), 3, false, undefined, RM));
    flicker.set(withRepeat(withSequence(withTiming(1, { duration: 260, easing: sine, reduceMotion: RM }), withTiming(-0.6, { duration: 320, easing: sine, reduceMotion: RM }), withTiming(0.4, { duration: 240, easing: sine, reduceMotion: RM }), withTiming(-1, { duration: 300, easing: sine, reduceMotion: RM })), 4, false, () => {
      'worklet';
      flicker.set(withTiming(0, { duration: 300, reduceMotion: RM }));
    }, RM));
  }, [still, sleepy, sway, breath, flicker, RM]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const jump = useCallback(() => {
    if (reduced) return;
    squash.set(withSequence(withTiming(1, { duration: 90, easing: Easing.out(Easing.quad) }), withTiming(-1, { duration: 160 }), withDelay(170, withTiming(0.8, { duration: 70 })), withSpring(0, { duration: 420, dampingRatio: 0.45 })));
    hop.set(withSequence(withDelay(80, withTiming(1, { duration: 250, easing: Easing.bezier(0.23, 1, 0.32, 1) })), withTiming(0, { duration: 230, easing: Easing.bezier(0.55, 0, 0.9, 0.5) })));
    sway.set(withSequence(withTiming(1, { duration: 120 }), withTiming(-1, { duration: 140 }), withTiming(1, { duration: 140 }), withTiming(0, { duration: 260 })));
    flare.set(withSequence(withTiming(1, { duration: 140, easing: Easing.bezier(0.23, 1, 0.32, 1) }), withSpring(0, { duration: 600, dampingRatio: 0.5 })));
    sparks.set(0);
    sparks.set(withDelay(120, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })));
  }, [reduced, squash, hop, sway, flare, sparks]);
  // A cheer hops twice as it appears.
  useEffect(() => {
    if (still || mood !== 'cheer') return;
    const a = setTimeout(jump, 500);
    const b = setTimeout(jump, 1250);
    return () => (clearTimeout(a), clearTimeout(b));
  }, [still, mood, jump]);

  const whole = useAnimatedStyle(() => ({ transform: [{ translateY: -hop.get() * size * 0.12 }] }));
  const main = useAnimatedStyle(() => ({ opacity: 1 - giggle.get() }));
  const laugh = useAnimatedStyle(() => ({ opacity: giggle.get() }));

  const look = LOOK[mood];
  const L = layout(look.pose, look.flame, n, size);
  const fox = (
    <Animated.View style={[{ width: size, height: size }, whole]}>
      {/* Its own light on the night stage. */}
      {DARK && lit && !sleepy ? (
        <Svg width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
          <Defs>
            <RadialGradient id="sudarFloor" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={C.flame} stopOpacity={0.3} />
              <Stop offset="1" stopColor={C.flame} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={size * L.feet.x} cy={size * L.feet.y} rx={size * 0.42} ry={size * 0.06} fill="url(#sudarFloor)" />
        </Svg>
      ) : null}
      <Animated.View style={[{ position: 'absolute', width: size, height: size }, main]}>
        <Fox pose={look.pose} flame={look.flame} tails={n} size={size} m={m} grow={grow} sleepy={sleepy} />
      </Animated.View>
      {tapped ? (
        <Animated.View style={[{ position: 'absolute', width: size, height: size }, laugh]}>
          <Fox pose={LOOK.giggle.pose} flame={LOOK.giggle.flame} tails={n} size={size} m={m} grow={0} sleepy={false} />
        </Animated.View>
      ) : null}
      {still ? null : <Sparks t={sparks} size={size} at={L.crown} />}
    </Animated.View>
  );
  if (!onPress) {
    return (
      <View style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
        {fox}
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => {
        tick();
        jump();
        // It giggles for a moment, then is itself again.
        if (mood !== 'giggle') {
          setTapped(true);
          giggle.set(withTiming(1, { duration: 140 }));
          clearTimeout(timer.current);
          timer.current = setTimeout(() => giggle.set(withTiming(0, { duration: 260 })), 1400);
        }
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? 'Sudar'}
      hitSlop={6}
      style={{ width: size, height: size }}>
      {fox}
    </Pressable>
  );
}

/** A handful of sparks flung up from Sudar's flame as it hops: `t` runs 0 to 1. Gold is the first colour block. */
const GOLD = BLOCKS[0]!.bg;
const SPARKS = [
  { x: -0.34, y: -0.5, r: 0.026, c: GOLD },
  { x: -0.12, y: -0.66, r: 0.02, c: C.flame },
  { x: 0.1, y: -0.6, r: 0.03, c: GOLD },
  { x: 0.3, y: -0.46, r: 0.022, c: C.flame },
  { x: 0.4, y: -0.66, r: 0.018, c: GOLD },
  { x: -0.44, y: -0.3, r: 0.018, c: C.flame },
];
function Sparks({ t, size, at }: { t: SharedValue<number>; size: number; at: { x: number; y: number } }) {
  return (
    <>
      {SPARKS.map((s, i) => (
        <Spark key={i} t={t} size={size} s={s} at={at} />
      ))}
    </>
  );
}
function Spark({ t, size, s, at }: { t: SharedValue<number>; size: number; s: (typeof SPARKS)[number]; at: { x: number; y: number } }) {
  const r = Math.max(2, s.r * size);
  const st = useAnimatedStyle(() => {
    const k = t.get();
    return {
      opacity: k > 0 && k < 1 ? (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) : 0,
      transform: [{ translateX: s.x * size * k }, { translateY: s.y * size * k + size * 0.25 * k * k }, { scale: 1 - k * 0.6 }],
    };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: at.x - r, top: at.y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: s.c }, st]} />;
}

/** What Sudar says on Home, by the day's reading and the streak (which counts today once its goal is met). A streak
 * that has gone out shows its smoke; a reader who hasn't begun finds it asleep. */
export function sudarLine(streak: number, minutes: number, goal: number, name?: string, daysRead = 0): { mood: Mood; line: string } {
  const first = name?.trim().split(/\s+/)[0];
  const you = first ? `, ${first}` : '';
  if (minutes >= goal) return { mood: 'glad', line: streak > 1 ? `Day ${streak}, done. See you tomorrow${you}.` : `Lit for today. See you tomorrow${you}.` };
  if (minutes > 0) {
    const left = Math.max(1, Math.ceil(goal - minutes));
    return { mood: 'curious', line: `${left} more ${left === 1 ? 'minute' : 'minutes'} and today counts.` };
  }
  if (streak <= 0) return daysRead > 0 ? { mood: 'out', line: 'My flame went out. Read a while and light it again?' } : { mood: 'asleep', line: 'Read or listen for a while, and I’ll light up.' };
  const h = new Date().getHours();
  if (h >= 20) return { mood: 'waiting', line: `${streak} ${streak === 1 ? 'day' : 'days'} lit so far. A few pages before bed?` };
  return { mood: 'waiting', line: `${streak} ${streak === 1 ? 'day' : 'days'} lit. Today is one page away${you}.` };
}

/** What Sudar says when it's tapped: a few short lines for the moment (one line in its bubble), one after another at
 * each tap. */
export function sudarCheers(streak: number, minutes: number, goal: number, best: number, tails = 1, daysRead = 0): string[] {
  const left = Math.max(1, Math.ceil(goal - minutes));
  // How far the next tail is, in reading days (growth.ts).
  const toTail = tails < 9 ? TAIL_AT[tails]! - daysRead : 0;
  const tail = tails >= 9 ? 'All nine tails, lit by your reading.' : `${toTail} more reading ${toTail === 1 ? 'day' : 'days'} and I grow a ${TAIL_WORD[tails]} tail.`;
  if (minutes >= goal)
    return ['Today’s done. I’m glowing.', streak >= best && streak > 1 ? `${streak} days. Your best yet!` : `Tomorrow makes ${streak + 1}.`, tail, 'Every page keeps me warm.', 'One more chapter? I won’t tell.'];
  if (streak <= 0) return ['Read a while and I’ll light up again.', 'A page is enough to begin.', 'Listening counts too.', `${goal} minutes lights me up.`];
  return [`${left} ${left === 1 ? 'minute' : 'minutes'} to go today.`, tail, 'Listening counts too.', best > streak ? `Your best is ${best} days. Beat it?` : 'Your longest run yet. Keep it lit.', 'A page or two is all it takes.'];
}
