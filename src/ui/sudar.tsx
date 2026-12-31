import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { TAIL_AT, TAIL_WORD } from '@/lib/growth';
import { useProgress } from '@/lib/progress';
import { storage } from '@/lib/storage';

import { useWhileSeen } from './live';
import { tick } from './motion';
import { FLAME_ART, POSE_ART, RIG, SMOKE_ART, TAIL_ART, type Flame, type Pose } from './sudarRig';
import { BLOCKS, C, DARK } from './theme';

// Sudar (சுடர், "flame"): Story Heart's companion, a nine-tailed fire fox kit (Inigo, 2026-12-18). Painted in Canva's
// AI from Inigo's reference sheet and enlarged with Real-ESRGAN (design/sudar, tools/sudar). Cream cheeks, chest and
// muzzle, dark socks and ear tips, the app's orange; a flame on its head that shows how it feels, and a tail of fire
// for each step of the reader's reading (growth.ts: one at the start, nine after a year of reading days).
//
// Drawn as layers so each can move: the tails rise from its hips and curl up, each swaying on its root; the head's
// flame flickers; the body breathes from its feet. It moves for a few breaths when it appears and then rests (a still
// page draws no frames). Its manner is a shy, warm kit's: a touch gets one small answer, never a show, and it warms to
// the reader the more they touch it (see `boop`). When a streak has gone out its flame is smoke, which keeps rising; once the reader is back (reading again,
// or the day's goal met) each place that showed the smoke lights it again, once: an ember glows in the smoke, then the
// flame bursts up as it springs.

/** The places that light Sudar again after they, or any other, showed its flame out (kept, so it waits for the next
 * time the place is seen; each lights it once). */
export type Place = 'home' | 'streak' | 'celebrate';
const PLACES: Place[] = ['home', 'streak', 'celebrate'];
const OUT_KEY = 'sudar-out';
/** Read from the phone once: it's asked for every time Sudar is drawn. */
let owed: Place[] | null = null;
function owedPlaces(): Place[] {
  if (owed) return owed;
  try {
    const v = JSON.parse(storage.getItemSync(OUT_KEY) ?? '[]') as unknown;
    owed = Array.isArray(v) ? (v as Place[]) : [];
  } catch {
    owed = [];
  }
  return owed;
}
function setOwed(to: Place[]) {
  if (owed && owed.length === to.length && to.every((p) => owed!.includes(p))) return;
  owed = to;
  storage.setItemSync(OUT_KEY, JSON.stringify(to));
}
/** Whether `place` still owes the reader a relight (`_seen` only makes a fresh reading after one is played). */
function owes(place: Place, _seen: number) {
  return owedPlaces().includes(place);
}

export type Mood = 'glad' | 'waiting' | 'cheer' | 'asleep' | 'curious' | 'out' | 'love' | 'proud' | 'listen' | 'sad' | 'giggle';

/** Each mood's pose and head flame (the streak-out poses have their smoke as a layer of their own). */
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

/** A pose's place in its square: its offset and scale, and where its feet stand (the bottom of its picture, in the middle). */
type Frame = { fx: number; fy: number; k: number; ax: number; ay: number };

/** Where every layer of a pose goes in a square of side `size`, with `tails` tails (1 to 9) and its flame: the square
 * fits what is drawn closely, centred across, standing on its bottom edge. Given another pose's `frame`, it is drawn at
 * that one's scale, standing where that one stands (so a change of face doesn't make it jump or shrink). */
function layout(pose: Pose, flame: Flame | null, tails: number, size: number, frame?: Frame) {
  const P = RIG.poses[pose];
  const [hx, hy] = P.hip;
  // The half of a fan that turns down closes up, so no tail dips below the ground (`low`).
  const down = Math.min(1, Math.max(0, P.low - Math.abs(P.lean)) / 54);
  const angles = (P.lean === 0 ? RIG.front : RIG.side.map((o) => P.lean + (o * P.lean > 0 ? o * down : o))).slice(0, tails);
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
  let smoke: Spot | null = null;
  if (P.smoke) {
    const [sx, sy, sw, sh] = P.smoke;
    smoke = { left: sx, top: sy, width: sw, height: sh };
    // Room for the puffs that drift up from it.
    take(sx, sy - sh * 0.2);
  }
  const side = Math.max(x1 - x0, y1 - y0) * 1.04;
  const ax = bx + bw / 2;
  const ay = by + bh;
  const k = frame?.k ?? size / side;
  const fx = frame ? frame.fx + (ax - frame.ax) : (x0 + x1) / 2 - side / 2;
  const fy = frame ? frame.fy + (ay - frame.ay) : y1 + side * 0.02 - side;
  const at = <T extends Spot>(s: T): T => ({ ...s, left: (s.left - fx) * k, top: (s.top - fy) * k, width: s.width * k, height: s.height * k });
  return {
    pose: at({ left: bx, top: by, width: bw, height: bh }),
    tails: spots.map(at),
    head: head ? at(head) : null,
    smoke: smoke ? at(smoke) : null,
    frame: { fx, fy, k, ax, ay } as Frame,
    feet: { x: ((hx - fx) * k) / size, y: ((by + bh - fy) * k) / size },
    crown: head ? { x: (head.left - fx + head.width / 2) * k, y: (head.top - fy + head.height * 0.3) * k } : { x: size / 2, y: size * 0.2 },
  };
}

type Motion = { sway: SharedValue<number>; breath: SharedValue<number>; flicker: SharedValue<number>; squash: SharedValue<number>; flare: SharedValue<number>; lean: SharedValue<number>; ignite: SharedValue<number> };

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

/** The smoke of a streak gone out: the wisp sways where it leaves the tuft, and puffs of it drift up and thin away, one
 * after another, for as long as its page is on top (only transforms, on the UI thread). Still, or with reduced motion, it
 * simply stands. */
function Smoke({ pose, s, still }: { pose: Pose; s: Spot; still: boolean }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  const rise = useCallback(() => {
    // On from where it stopped, so coming back to its page never shows it jump.
    const from = t.get() % 1;
    t.set(withSequence(withTiming(1, { duration: 4200 * (1 - from), easing: Easing.linear }), withTiming(0, { duration: 0 }), withRepeat(withTiming(1, { duration: 4200, easing: Easing.linear }), -1, false)));
    return () => cancelAnimation(t);
  }, [t]);
  useWhileSeen(still || reduced ? null : rise);
  const art = SMOKE_ART[pose];
  const stem = useAnimatedStyle(() => {
    const a = Math.sin(t.get() * 2 * Math.PI);
    const b = Math.sin(t.get() * 4 * Math.PI + 1);
    return { opacity: 0.9 + 0.1 * b, transform: [{ rotate: `${a * 6}deg` }, { scaleX: 1 + b * 0.06 }, { scaleY: 1 + a * 0.04 }] };
  });
  if (!art) return null;
  const box = { position: 'absolute' as const, left: s.left, top: s.top, width: s.width, height: s.height, transformOrigin: '50% 100%' };
  return (
    <>
      {still || reduced ? null : [0, 0.5].map((phase) => <Puff key={phase} t={t} phase={phase} s={s} art={art} />)}
      <Animated.View pointerEvents="none" style={[box, stem]}>
        <Image source={art} style={{ width: '100%', height: '100%' }} contentFit="fill" transition={0} />
      </Animated.View>
    </>
  );
}
function Puff({ t, phase, s, art }: { t: SharedValue<number>; phase: number; s: Spot; art: number }) {
  const st = useAnimatedStyle(() => {
    const k = (t.get() + phase) % 1;
    return {
      opacity: Math.sin(Math.PI * k) * 0.55 * (1 - k * 0.4),
      transform: [{ translateY: -k * s.height * 0.6 }, { translateX: Math.sin(k * 2 * Math.PI + phase * 6) * s.width * 0.12 }, { rotate: `${(phase ? -1 : 1) * (8 + k * 10)}deg` }, { scale: 0.7 + k * 0.5 }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: s.left, top: s.top, width: s.width, height: s.height, transformOrigin: '50% 100%' }, st]}>
      <Image source={art} style={{ width: '100%', height: '100%' }} contentFit="fill" transition={0} />
    </Animated.View>
  );
}

/** A pose with its tails and head flame. */
const Fox = memo(function Fox({ pose, flame, tails, size, m, grow, sleepy, still, frame }: { pose: Pose; flame: Flame | null; tails: number; size: number; m: Motion; grow: number; sleepy: boolean; still: boolean; frame?: Frame }) {
  const L = layout(pose, flame, tails, size, frame);
  const feet = `${L.feet.x * 100}% ${L.feet.y * 100}%`;
  // The body is the largest picture and comes last: until it's here nothing shows, or a tail and a flame hang in the air
  // for a moment. A second at most, whatever happens to the picture.
  const here = useSharedValue(0);
  useEffect(() => {
    const h = setTimeout(() => here.set(1), 1000);
    return () => clearTimeout(h);
  }, [here]);
  const body = useAnimatedStyle(() => {
    const s = m.squash.get();
    const b = m.breath.get() * 0.018;
    return { opacity: here.get(), transform: [{ rotate: `${m.lean.get() * 13}deg` }, { scaleX: 1 + s * 0.07 - b * 0.4 }, { scaleY: 1 - s * 0.1 + b }] };
  });
  const fire = useAnimatedStyle(() => {
    const f = m.flicker.get();
    const up = m.flare.get();
    const g = m.ignite.get();
    return { opacity: Math.min(1, g * 2.5), transform: [{ rotate: `${(L.head?.tilt ?? 0) + f * 3}deg` }, { scaleX: (1 - f * 0.04 + up * 0.15) * g }, { scaleY: (1 + f * 0.07 + up * 0.35) * g }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size, transformOrigin: feet }, body]}>
      {L.tails.map((s) => (
        <Tail key={`${pose}${s.n}`} s={s} m={m} grow={grow === s.n + 1} sleepy={sleepy} />
      ))}
      <Image source={POSE_ART[pose]} onLoad={() => here.set(1)} style={{ position: 'absolute', ...L.pose }} contentFit="fill" transition={0} />
      {L.head && flame ? (
        <Animated.View style={[{ position: 'absolute', left: L.head.left, top: L.head.top, width: L.head.width, height: L.head.height, transformOrigin: `50% ${(1 - RIG.sinkFlame) * 100}%` }, fire]}>
          <Image source={FLAME_ART[flame]} style={{ width: '100%', height: '100%' }} contentFit="fill" transition={0} />
        </Animated.View>
      ) : null}
      {L.smoke ? <Smoke pose={pose} s={L.smoke} still={still} /> : null}
    </Animated.View>
  );
});

/** Sudar at `size` (the side of its square), in a `mood`, with the reader's tails (or `tails`). `lit` gives it its
 * glow on the night stage. `still` draws it without motion (a small picture beside text). `grow` (1 to 9) is a tail
 * just grown, which grows in. With `onPress` it answers a touch as a shy kit would (`boop`): it looks up at a tap,
 * bobs hello at the next, hides a blush at the third; tapped and tapped it ducks bashfully; stroked it leans into the
 * finger, pleased; held, it hugs its heart. A tap calls `onPress`.
 * `place` makes it remember being seen out there, and light its flame again there once the reader is back. */
export function Sudar({ size = 64, mood = 'glad', tails, lit = true, still = false, grow = 0, onPress, a11y, place }: { size?: number; mood?: Mood; tails?: number; lit?: boolean; still?: boolean; grow?: number; onPress?: () => void; a11y?: string; place?: Place }) {
  const own = useProgress().tails;
  const n = Math.max(1, Math.min(9, tails ?? own ?? 1));
  const sleepy = mood === 'asleep' || mood === 'out';
  const reduced = useReducedMotion();
  // Lit again here, after its flame was seen out: shown smoking first, then the ember, then the flame.
  const [seen, setSeen] = useState(0);
  const relight = !!place && !still && !reduced && mood !== 'out' && mood !== 'asleep' && owes(place, seen);
  const m: Motion = { sway: useSharedValue(0), breath: useSharedValue(0), flicker: useSharedValue(0), squash: useSharedValue(0), flare: useSharedValue(0), lean: useSharedValue(0), ignite: useSharedValue(relight ? 0 : 1) };
  const { sway, breath, flicker, squash, flare, lean, ignite } = m;
  const relit = useSharedValue(relight ? 0 : 1);
  const ember = useSharedValue(0);
  const relitAtStart = useRef(relight);
  const hop = useSharedValue(0);
  const sparks = useSharedValue(0);
  const giggle = useSharedValue(0);
  const hug = useSharedValue(0);
  const pats = useRef({ n: 0, at: 0 });
  const held = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hugging = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const landed = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touch = useRef({ x: 0, y: 0, moved: false, side: 0 });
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
  useEffect(() => () => (clearTimeout(timer.current), clearTimeout(landed.current), clearTimeout(held.current)), []);

  const OUT = Easing.bezier(0.23, 1, 0.32, 1);
  // Seen out here: every place owes a relight.
  useEffect(() => {
    if (place && mood === 'out') setOwed(PLACES);
  }, [place, mood]);
  // The relight: the smoke for a breath, an ember glowing up in it, and then at once the flame, bursting up and settling
  // with a flare, the body springing from a crouch, sparks and a tick. Then this place is paid.
  useEffect(() => {
    if (!relight || !place) return;
    const IGNITE = 1250;
    relit.set(0);
    ignite.set(0);
    ember.set(0);
    ember.set(withSequence(withDelay(600, withTiming(1, { duration: 650, easing: OUT })), withTiming(2.4, { duration: 420, easing: OUT })));
    relit.set(withDelay(IGNITE, withTiming(1, { duration: 0 })));
    ignite.set(withDelay(IGNITE, withSpring(1, { duration: 750, dampingRatio: 0.42 })));
    flare.set(withDelay(IGNITE, withSequence(withTiming(1, { duration: 130, easing: OUT }), withSpring(0, { duration: 900, dampingRatio: 0.45 }))));
    squash.set(withDelay(IGNITE - 140, withSequence(withTiming(0.7, { duration: 140, easing: OUT }), withTiming(-0.9, { duration: 130, easing: OUT }), withSpring(0, { duration: 650, dampingRatio: 0.4 }))));
    sparks.set(0);
    sparks.set(withDelay(IGNITE, withTiming(1, { duration: 1000, easing: Easing.out(Easing.cubic) })));
    const a = setTimeout(tick, IGNITE);
    const b = setTimeout(() => {
      setOwed(owedPlaces().filter((p) => p !== place));
      setSeen((n) => n + 1);
    }, IGNITE + 1300);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
      relit.set(1);
      ignite.set(1);
      ember.set(0);
    };
  }, [relight, place, relit, ignite, ember, flare, squash, sparks, OUT]);
  // Let go, it springs: stretched as it leaves the ground, up, down, squashed as it lands, a wobble; its tails wag and
  // its flame flares. From a crouch (the finger's press) the spring is bigger.
  const jump = useCallback(() => {
    if (reduced) return;
    const up = 300;
    squash.set(withSequence(withTiming(-1, { duration: 110, easing: OUT }), withTiming(0, { duration: up - 110 }), withTiming(-0.4, { duration: 200 }), withTiming(0.9, { duration: 70 }), withSpring(0, { duration: 520, dampingRatio: 0.4 })));
    hop.set(withSequence(withTiming(1, { duration: up, easing: OUT }), withTiming(0, { duration: 260, easing: Easing.bezier(0.55, 0, 0.9, 0.5) })));
    sway.set(withSequence(withTiming(1, { duration: 110 }), withTiming(-1, { duration: 130 }), withTiming(1, { duration: 130 }), withTiming(-0.6, { duration: 130 }), withSpring(0, { duration: 500, dampingRatio: 0.5 })));
    flare.set(withSequence(withTiming(1, { duration: 140, easing: OUT }), withSpring(0, { duration: 700, dampingRatio: 0.45 })));
    sparks.set(0);
    sparks.set(withDelay(100, withTiming(1, { duration: 950, easing: Easing.out(Easing.cubic) })));
    clearTimeout(landed.current);
    landed.current = setTimeout(tick, up + 260);
  }, [reduced, squash, hop, sway, flare, sparks, OUT]);
  // A cheer hops twice as it appears.
  useEffect(() => {
    if (still || mood !== 'cheer') return;
    // After a relight, once its flame is up.
    const late = relitAtStart.current ? 1600 : 0;
    const a = setTimeout(jump, 500 + late);
    const b = setTimeout(jump, 1250 + late);
    return () => (clearTimeout(a), clearTimeout(b));
  }, [still, mood, jump]);

  // Its shy face (paws over its mouth, a blush) for a moment, and then itself again with a small settle.
  const shy = useCallback(
    (ms: number) => {
      if (mood === 'giggle' || reduced) return;
      giggle.set(1);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        giggle.set(0);
        squash.set(withSequence(withTiming(0.2, { duration: 90 }), withSpring(0, { duration: 500, dampingRatio: 0.7 })));
      }, ms);
    },
    [mood, reduced, giggle, squash],
  );
  // A tap, from `side` (-1 left to 1 right of its middle). Sudar is a shy, warm kit and answers softly, one small gesture
  // at a time, each a little warmer than the last while the taps come close together: it looks up toward the finger,
  // then bobs hello, then hides a blush. Tapped and tapped, it ducks bashfully and its flame shrinks a little ("that
  // tickles"), and starts over. Asleep or out, it only stirs. Soft springs throughout: no hop, no sparks (those are
  // kept for the goal and the relight).
  const boop = useCallback(
    (side: number) => {
      if (reduced) return;
      const now = Date.now();
      const p = pats.current;
      p.n = now - p.at < 4000 ? p.n + 1 : 0;
      p.at = now;
      const sine = Easing.inOut(Easing.sin);
      const soft = (duration: number) => withSpring(0, { duration, dampingRatio: 0.85 });
      squash.set(soft(500));
      if (sleepy) {
        lean.set(withSequence(withTiming(side * 0.12, { duration: 420, easing: sine }), soft(900)));
        return;
      }
      if (p.n >= 4) {
        p.n = -1;
        lean.set(withSequence(withTiming(-side * 0.2, { duration: 200, easing: OUT }), withDelay(650, soft(900))));
        squash.set(withSequence(withTiming(0.32, { duration: 200, easing: OUT }), withDelay(600, soft(700))));
        flare.set(withSequence(withTiming(-0.35, { duration: 220, easing: OUT }), withDelay(650, soft(900))));
        shy(1500);
        return;
      }
      const k = p.n % 3;
      if (k === 0) {
        // It looks up toward the finger: a tilt, the flame lifting, one lazy swish of its tails.
        lean.set(withSequence(withTiming(side * 0.22 || 0.12, { duration: 260, easing: OUT }), withDelay(300, soft(800))));
        flare.set(withSequence(withTiming(0.3, { duration: 200, easing: OUT }), soft(900)));
        sway.set(withSequence(withTiming(-(side || 1) * 0.6, { duration: 320, easing: sine }), soft(1000)));
      } else if (k === 1) {
        // A small bob of hello: a crouch, a little lift, a soft landing, two gentle wags.
        squash.set(withSequence(withTiming(0.22, { duration: 90, easing: OUT }), withTiming(-0.3, { duration: 130, easing: OUT }), withSpring(0, { duration: 600, dampingRatio: 0.6 })));
        hop.set(withSequence(withDelay(90, withTiming(0.2, { duration: 170, easing: OUT })), withSpring(0, { duration: 520, dampingRatio: 0.8 })));
        sway.set(withSequence(withTiming(0.7, { duration: 200, easing: sine }), withTiming(-0.7, { duration: 240, easing: sine }), soft(800)));
        flare.set(withSequence(withTiming(0.35, { duration: 180, easing: OUT }), soft(900)));
      } else {
        // It hides a blush behind its paws, its flame glowing.
        squash.set(withSequence(withTiming(0.18, { duration: 120, easing: OUT }), soft(600)));
        flare.set(withSequence(withTiming(0.45, { duration: 220, easing: OUT }), withDelay(400, soft(1000))));
        shy(1200);
      }
    },
    [reduced, sleepy, squash, lean, flare, sway, hop, shy, OUT],
  );
  // Held still a while, it hugs its heart and sinks into the hand; let go, it holds on a moment more.
  const hugNow = useCallback(() => {
    if (reduced || sleepy || mood === 'giggle') return;
    hugging.current = true;
    hug.set(1);
    giggle.set(0);
    clearTimeout(timer.current);
    squash.set(withTiming(0.16, { duration: 600, easing: Easing.inOut(Easing.sin) }));
    flare.set(withTiming(0.25, { duration: 600, easing: Easing.inOut(Easing.sin) }));
    tick();
  }, [reduced, sleepy, mood, hug, giggle, squash, flare]);
  const unhug = useCallback(() => {
    hugging.current = false;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      hug.set(0);
      squash.set(withSequence(withTiming(0.2, { duration: 90 }), withSpring(0, { duration: 600, dampingRatio: 0.7 })));
      flare.set(withSpring(0, { duration: 900, dampingRatio: 0.85 }));
    }, 900);
  }, [hug, squash, flare]);

  const whole = useAnimatedStyle(() => ({ transform: [{ translateY: -hop.get() * size * 0.2 }] }));
  const main = useAnimatedStyle(() => ({ opacity: giggle.get() > 0.5 || hug.get() > 0.5 || relit.get() < 0.5 ? 0 : 1 }));
  const smoking = useAnimatedStyle(() => ({ opacity: relit.get() < 0.5 ? 1 : 0 }));
  const glow = useAnimatedStyle(() => {
    const e = ember.get();
    const pulse = 1 + 0.1 * Math.sin(e * 18);
    return { opacity: e <= 1 ? e : Math.max(0, 1 - (e - 1) / 1.4), transform: [{ scale: e <= 1 ? (0.25 + 0.75 * e) * pulse : e }] };
  });
  const laugh = useAnimatedStyle(() => ({ opacity: giggle.get() > 0.5 && hug.get() < 0.5 ? 1 : 0 }));
  const hugs = useAnimatedStyle(() => ({ opacity: hug.get() > 0.5 ? 1 : 0 }));

  const look = LOOK[mood];
  const L = layout(look.pose, look.flame, n, size);
  const Lout = relight ? layout(LOOK.out.pose, null, n, size, L.frame) : null;
  const E = size * 0.26;
  const emberAt = Lout?.smoke ? { x: Lout.smoke.left + Lout.smoke.width / 2, y: Lout.smoke.top + Lout.smoke.height * 0.96 } : L.crown;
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
        <Fox pose={look.pose} flame={look.flame} tails={n} size={size} m={m} grow={grow} sleepy={sleepy} still={still} />
      </Animated.View>
      {/* Its flame out, shown until the relight catches; the ember glows where the smoke leaves its tuft. */}
      {relight ? (
        <>
          <Animated.View style={[{ position: 'absolute', width: size, height: size }, smoking]} pointerEvents="none">
            <Fox pose={LOOK.out.pose} flame={null} tails={n} size={size} m={m} grow={0} sleepy still={false} frame={L.frame} />
          </Animated.View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: emberAt.x - E / 2, top: emberAt.y - E / 2, width: E, height: E }, glow]}>
            <Svg width={E} height={E}>
              <Defs>
                <RadialGradient id="sudarEmber" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={GOLD} stopOpacity={1} />
                  <Stop offset="0.4" stopColor={C.flame} stopOpacity={0.75} />
                  <Stop offset="1" stopColor={C.flame} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={E / 2} cy={E / 2} r={E / 2} fill="url(#sudarEmber)" />
            </Svg>
          </Animated.View>
        </>
      ) : null}
      {/* Its shy face and its hug, ready and hidden (loaded with the rest, so a touch never finds them still coming). */}
      {onPress && !still && mood !== 'giggle' ? (
        <>
          <Animated.View style={[{ position: 'absolute', width: size, height: size }, laugh]} pointerEvents="none">
            <Fox pose={LOOK.giggle.pose} flame={LOOK.giggle.flame} tails={n} size={size} m={m} grow={0} sleepy={false} still={still} frame={L.frame} />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', width: size, height: size }, hugs]} pointerEvents="none">
            <Fox pose={LOOK.love.pose} flame={LOOK.love.flame} tails={n} size={size} m={m} grow={0} sleepy={false} still={still} frame={L.frame} />
          </Animated.View>
        </>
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
  type Touch = { nativeEvent: { pageX: number; pageY: number; locationX: number } };
  const settle = () => {
    clearTimeout(held.current);
    if (hugging.current) unhug();
    giggle.set(0);
    lean.set(withSpring(0, { duration: 700, dampingRatio: 0.85 }));
    squash.set(withSpring(0, { duration: 500, dampingRatio: 0.85 }));
    flare.set(withSpring(0, { duration: 700, dampingRatio: 0.85 }));
  };
  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={a11y ?? 'Sudar'}
      onAccessibilityTap={() => (boop(0), onPress())}
      hitSlop={10}
      style={{ width: size, height: size }}
      onStartShouldSetResponder={() => true}
      // A scroll that starts on it still scrolls the page.
      onResponderTerminationRequest={() => true}
      onResponderGrant={(e: Touch) => {
        touch.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, moved: false, side: Math.max(-1, Math.min(1, (e.nativeEvent.locationX / size - 0.5) * 2)) };
        tick();
        if (reduced) return;
        // A soft give under the finger.
        squash.set(withTiming(0.2, { duration: 140, easing: OUT }));
        clearTimeout(held.current);
        held.current = setTimeout(() => !touch.current.moved && hugNow(), 550);
      }}
      onResponderMove={(e: Touch) => {
        const dx = e.nativeEvent.pageX - touch.current.x;
        const dy = e.nativeEvent.pageY - touch.current.y;
        if (reduced || hugging.current) return;
        if (!touch.current.moved && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
          // Stroked: it closes its eyes, pleased, and its flame warms.
          touch.current.moved = true;
          clearTimeout(held.current);
          if (!sleepy) {
            shy(60000);
            flare.set(withTiming(0.3, { duration: 300, easing: OUT }));
          }
        }
        // It leans into the finger, less and less the further it goes.
        if (touch.current.moved) lean.set(Math.tanh(dx / (size * 0.5)) * 0.45);
      }}
      onResponderRelease={() => {
        clearTimeout(held.current);
        if (reduced) return onPress();
        if (hugging.current) return unhug();
        if (touch.current.moved) {
          // Let go after a stroke: it settles slowly, its tails swaying, content, and opens its eyes a moment later.
          const sine = Easing.inOut(Easing.sin);
          lean.set(withSpring(0, { duration: 900, dampingRatio: 0.85 }));
          squash.set(withSpring(0, { duration: 600, dampingRatio: 0.85 }));
          sway.set(withSequence(withTiming(0.6, { duration: 420, easing: sine }), withTiming(-0.6, { duration: 520, easing: sine }), withSpring(0, { duration: 900, dampingRatio: 0.85 })));
          flare.set(withDelay(300, withSpring(0, { duration: 1000, dampingRatio: 0.85 })));
          shy(900);
          return;
        }
        boop(touch.current.side);
        onPress();
      }}
      onResponderTerminate={settle}>
      {fox}
    </View>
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

/** The day as Sudar sees it: the streak (which counts today once it's done), today's minutes, the goal (0 when any
 * reading counts) and whether today is done. */
export type Day = { streak: number; minutes: number; goal: number; done: boolean; daysRead?: number };
/** The book on the reader's mind: the one being read, or one finished today. */
export type Minding = { title: string; percent: number; finished?: boolean };

const short = (t: string) => {
  const name = t.split(/[:;(]/)[0]!.trim() || t;
  return name.length > 26 ? `${name.slice(0, 24).trimEnd()}…` : name;
};
/** A title with a mark of its own at the end ("Wild Cat! Wild Cat!") takes no second one after it. */
const ended = (t: string, mark: string) => (/[!?.…]$/.test(t) ? t : `${t}${mark}`);
/** Minutes still to read today: with no goal a minute is enough. */
const leftOf = (d: Day) => Math.max(1, Math.ceil((d.goal || 1) - d.minutes));

/** What Sudar says on Home, by the day's reading and the streak. A streak that has gone out shows its smoke; a reader
 * who hasn't begun finds it asleep; a book finished today makes it proud. */
export function sudarLine(d: Day, name?: string, book?: Minding): { mood: Mood; line: string } {
  const { streak, minutes, done, daysRead = 0 } = d;
  const first = name?.trim().split(/\s+/)[0];
  const you = first ? `, ${first}` : '';
  if (book?.finished && (done || minutes > 0 || streak > 0)) return { mood: 'proud', line: `You finished ${ended(short(book.title), '!')} What shall we read next?` };
  if (done) return { mood: 'glad', line: streak > 1 ? `Day ${streak}, done. See you tomorrow${you}.` : `Lit for today. See you tomorrow${you}.` };
  if (minutes > 0) {
    const left = leftOf(d);
    return { mood: 'curious', line: `${left} more ${left === 1 ? 'minute' : 'minutes'} and today counts.` };
  }
  if (streak <= 0) return daysRead > 0 ? { mood: 'out', line: 'My flame went out. Read a while and light it again?' } : { mood: 'asleep', line: 'Read or listen for a while, and I’ll light up.' };
  const h = new Date().getHours();
  if (h >= 20) return { mood: 'waiting', line: `${streak} ${streak === 1 ? 'day' : 'days'} lit so far. A few pages before bed?` };
  return { mood: 'waiting', line: `${streak} ${streak === 1 ? 'day' : 'days'} lit. Today is one page away${you}.` };
}

/** What Sudar says when it's tapped: a few short lines for the moment (one line in its bubble), one after another at
 * each tap. With `book` (Home, where a line has more room) it asks after the book being read, too. */
export function sudarCheers(d: Day, best: number, tails = 1, book?: Minding): string[] {
  const { streak, minutes, goal, done, daysRead = 0 } = d;
  const left = leftOf(d);
  // How far the next tail is, in reading days (growth.ts).
  const toTail = tails < 9 ? TAIL_AT[tails]! - daysRead : 0;
  const tail = tails >= 9 ? 'All nine tails, lit by your reading.' : `${toTail} more reading ${toTail === 1 ? 'day' : 'days'} and I grow a ${TAIL_WORD[tails]} tail.`;
  const p = book && !book.finished ? Math.floor(book.percent * 100) : 0;
  const about = !book || book.finished ? [] : p >= 85 ? [`Only ${Math.max(1, 100 - p)}% of ${short(book.title)} left. I can’t look!`] : p >= 50 ? [`Past halfway in ${ended(short(book.title), '.')} What happens next?`] : [`How is ${short(book.title)} coming along?`];
  if (done) return ['Today’s done. I’m glowing.', ...about, streak >= best && streak > 1 ? `${streak} days. Your best yet!` : `Tomorrow makes ${streak + 1}.`, tail, 'Every page keeps me warm.', 'One more chapter? I won’t tell.'];
  // Lit by today's first minutes, it no longer asks to be lit.
  if (streak <= 0 && minutes <= 0) return ['Read a while and I’ll light up again.', ...about, 'A page is enough to begin.', 'Listening counts too.', goal > 1 ? `${goal} minutes lights me up.` : 'One minute lights me up.'];
  return [`${left} ${left === 1 ? 'minute' : 'minutes'} to go today.`, ...about, tail, 'Listening counts too.', best > streak ? `Your best is ${best} days. Beat it?` : 'Your longest run yet. Keep it lit.', 'A page or two is all it takes.'];
}
