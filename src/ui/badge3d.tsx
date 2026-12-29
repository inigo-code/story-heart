import { Image } from 'expo-image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { holdRating } from '@/lib/askRating';
import { WEAR, useBadges, wear } from '@/lib/badges';
import { badgeId, toGo, wonFor, type Family } from '@/lib/growth';

import { BADGE_ART, BADGE_BACK, BADGE_CAST, BADGE_GLINT } from './badgeArt';
import { CheerButton } from './friends';
import { SheetBackdrop, SheetModal, SheetPressable, tick } from './motion';
import { Button, T } from './parts';
import { BLOCKS, C, DARK, GUTTER, R } from './theme';
import { toast } from './toast';

// The badges (2026-12-22): each is an object of its own, modelled and lit in tools/badges/studio, standing out of an
// enamelled plate whose shape is its family's and whose rim is its step's paint (clay, paper, sunflower, flame, ink). A
// badge not yet won is the same object in clay. Held in the badge sheet or won in the celebration, a badge spins in
// showing its back, a shine crosses it as it lands, it sways a little on its own, and it tilts under the finger with
// the shine moving over it. With reduced motion it is simply there.

/** A badge, still: in colour if won, else in clay. `dim`: its strength, on a ground that isn't the page. */
export function Badge({ family, n, earned, size, dim }: { family: Family; n: number; earned: boolean; size: number; dim?: number }) {
  return (
    <Image
      source={earned ? BADGE_ART[family][n] : BADGE_CAST[family][n]}
      style={{ width: size, height: size, opacity: dim ?? (earned ? 1 : CLAY) }}
      contentFit="contain"
      accessible={false}
    />
  );
}

/** Clay sits back into the page: fainter on the dark one, where it would glare. */
const CLAY = DARK ? 0.5 : 0.8;

const TURNS = 1.5;
const DUST = 18;
const EASE = Easing.bezier(0.23, 1, 0.32, 1);
const GOLD = BLOCKS[0]!.bg;

// Fixed scatter, so the dust falls the same way every time (and renders purely).
const SPECKS = Array.from({ length: DUST }, (_, i) => {
  const r = (k: number) => {
    const x = Math.sin((i + 1) * 91.7 + k * 47.3) * 24634.6345;
    return x - Math.floor(x);
  };
  const a = (i / DUST) * Math.PI * 2 + r(1) * 0.4;
  const far = 0.56 + r(2) * 0.34;
  return { x: Math.cos(a) * far, y: Math.sin(a) * far, d: 2 + r(3) * 3.5, late: r(4) * 0.25, color: i % 3 ? GOLD : C.flame };
});

function Speck({ s, size, burst }: { s: (typeof SPECKS)[number]; size: number; burst: SharedValue<number> }) {
  const a = useAnimatedStyle(() => {
    const b = burst.get();
    return {
      opacity: interpolate(b, [0, s.late + 0.01, 0.6, 1], [0, 1, 0.8, 0], 'clamp'),
      transform: [{ translateX: b * s.x * size }, { translateY: interpolate(b, [0, 0.7, 1], [0, s.y * size * 0.92, s.y * size + 14]) }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: size / 2 - s.d / 2, top: size / 2 - s.d / 2, width: s.d, height: s.d, borderRadius: s.d / 2, backgroundColor: s.color }, a]}
    />
  );
}

/**
 * A badge to handle: it spins in and settles as the light crosses it, sways on its own, and tilts under the finger.
 * `fresh` adds a burst of gold dust, for one just won. A cast (not yet earned) swings in from the side instead.
 */
export function LiveBadge({ family, n, earned = true, size, fresh = false }: { family: Family; n: number; earned?: boolean; size: number; fresh?: boolean }) {
  const reduced = useReducedMotion();
  const spin = useSharedValue(reduced ? 1 : 0);
  const light = useSharedValue(0);
  const sway = useSharedValue(0);
  const burst = useSharedValue(0);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    spin.set(withTiming(1, { duration: earned ? 1150 : 700, easing: EASE }));
    if (earned) light.set(withDelay(520, withSequence(withTiming(1, { duration: 340, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 620, easing: Easing.inOut(Easing.quad) }))));
    if (fresh) burst.set(withDelay(430, withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) })));
    const ease = Easing.inOut(Easing.sin);
    sway.set(withDelay(1150, withRepeat(withSequence(withTiming(1, { duration: 2600, easing: ease }), withTiming(-1, { duration: 5200, easing: ease }), withTiming(0, { duration: 2600, easing: ease })), -1)));
    // The moment it lands, felt as well as seen.
    const landed = setTimeout(tick, earned ? 560 : 380);
    return () => clearTimeout(landed);
  }, [reduced, earned, fresh, spin, light, sway, burst]);

  // Under the finger it tilts both ways, with what's left of the turn given less and less, as a held medal does; let
  // go, it springs back with a little wobble.
  const start = useRef({ x: 0, y: 0 });
  const reach = size * 0.6;
  const responder = reduced
    ? {}
    : {
        onStartShouldSetResponder: () => true,
        onResponderGrant: (e: { nativeEvent: { pageX: number; pageY: number } }) => {
          start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          tick();
        },
        onResponderMove: (e: { nativeEvent: { pageX: number; pageY: number } }) => {
          tx.set(e.nativeEvent.pageX - start.current.x);
          ty.set(e.nativeEvent.pageY - start.current.y);
        },
        onResponderRelease: () => {
          tx.set(withSpring(0, { duration: 700, dampingRatio: 0.45 }));
          ty.set(withSpring(0, { duration: 700, dampingRatio: 0.45 }));
        },
        onResponderTerminate: () => {
          tx.set(withSpring(0, { duration: 500, dampingRatio: 0.8 }));
          ty.set(withSpring(0, { duration: 500, dampingRatio: 0.8 }));
        },
        onResponderTerminationRequest: () => false,
      };

  const from = earned ? -360 * TURNS : -75;
  const hand = useAnimatedStyle(() => {
    const k = (v: number, most: number) => most * Math.tanh(v / reach);
    return { transform: [{ perspective: size * 4 }, { rotateY: `${k(tx.get(), 38)}deg` }, { rotateX: `${-k(ty.get(), 18)}deg` }] };
  });
  const body = useAnimatedStyle(() => ({
    opacity: interpolate(spin.get(), [0, 0.12], [0, 1], 'clamp'),
    transform: [{ perspective: size * 4 }, { scale: 0.45 + 0.55 * spin.get() }, { rotateY: `${sway.get() * 9}deg` }],
  }));
  // Its two faces turn together, the back half a turn behind, each hidden while it faces away.
  const front = useAnimatedStyle(() => ({ transform: [{ perspective: size * 4 }, { rotateY: `${from * (1 - spin.get())}deg` }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ perspective: size * 4 }, { rotateY: `${from * (1 - spin.get()) + 180}deg` }] }));
  const flash = useAnimatedStyle(() => ({ opacity: Math.max(light.get(), interpolate(sway.get(), [-1, 0], [0.55, 0], 'clamp')) }));
  const tilted = useAnimatedStyle(() => ({ opacity: interpolate(tx.get(), [-reach, -8, 8, reach], [0.95, 0, 0, 0.8], 'clamp') }));

  const art = earned ? BADGE_ART[family][n] : BADGE_CAST[family][n];
  return (
    <View style={{ width: size, height: size }} {...responder} accessible={false} importantForAccessibility="no-hide-descendants">
      {fresh && !reduced ? SPECKS.map((s, i) => <Speck key={i} s={s} size={size} burst={burst} />) : null}
      <Animated.View style={[{ flex: 1 }, hand]}>
        <Animated.View style={[{ flex: 1 }, body]}>
          {earned ? (
            <Animated.View style={[StyleSheet.absoluteFill, { backfaceVisibility: 'hidden' }, back]}>
              <Image source={BADGE_BACK[family][n]} style={StyleSheet.absoluteFill} contentFit="contain" />
            </Animated.View>
          ) : null}
          <Animated.View style={[StyleSheet.absoluteFill, { backfaceVisibility: 'hidden' }, front]}>
            <Image source={art} style={[StyleSheet.absoluteFill, { opacity: earned ? 1 : CLAY }]} contentFit="contain" />
            {earned ? (
              <Animated.View style={[StyleSheet.absoluteFill, flash]}>
                <Image source={BADGE_GLINT[family]} style={StyleSheet.absoluteFill} contentFit="contain" />
              </Animated.View>
            ) : null}
          </Animated.View>
        </Animated.View>
        {/* As it tilts under the finger, a soft light moves across it. */}
        {earned ? (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, tilted]}>
            <Image source={BADGE_GLINT[family]} style={StyleSheet.absoluteFill} contentFit="contain" />
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

// ---- the badge sheet: a badge held up to look at (the reader's own, or a friend's), or one just won.

type Shown = {
  family: Family;
  n: number;
  name: string;
  fresh?: boolean;
  /** Whose it is, when it's a friend's: shown as theirs, with nothing to do but look. */
  whose?: string;
  /** That friend's id, to cheer them for it. */
  friend?: string;
  key: number;
};
let shown: Shown | null = null;
let keys = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function openBadge(b: Omit<Shown, 'key'>) {
  shown = { ...b, key: ++keys };
  holdRating(true);
  notify();
}

/** Whether a badge is held up now, so the next one won waits its turn. */
export const badgeUp = () => !!shown;

function close() {
  shown = null;
  holdRating(false);
  notify();
}

/** Mounted once at the root. */
export function BadgeHost() {
  const insets = useSafeAreaInsets();
  const b = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => shown,
    () => shown,
  );
  return (
    <SheetModal visible={!!b} onRequestClose={close}>
      <SheetBackdrop onPress={close} accessibilityLabel="Close">
        {b ? <Sheet key={b.key} b={b} bottom={insets.bottom} /> : null}
      </SheetBackdrop>
    </SheetModal>
  );
}

function Sheet({ b, bottom }: { b: Shown; bottom: number }) {
  // The badge comes in once the sheet has risen, so the turn is seen whole.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 220);
    return () => clearTimeout(t);
  }, []);
  const size = 232;
  const { list, worn } = useBadges();
  const id = badgeId(b.family, b.n);
  const mine = list[b.family].find((s) => s.n === b.n);
  const earned = !!b.whose || mine?.at !== undefined;
  const on = worn.includes(id);
  const line = earned ? wonFor(b.family, b.n) : toGo(b.family, b.n, mine?.left ?? b.n);
  const when = !b.whose && mine?.at ? new Date(mine.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const toggle = () => {
    tick();
    wear(id, !on);
    if (!on) toast(worn.length >= WEAR ? 'On your profile, in place of the first one.' : 'On your profile now.', undefined, 'person-outline');
    close();
  };
  return (
    <SheetPressable
      style={{ backgroundColor: C.page, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: 10, paddingBottom: bottom + 28, paddingHorizontal: GUTTER, alignItems: 'center' }}>
      <View style={{ width: 40, height: 5, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 18 }} />
      {b.fresh ? (
        <T v="label" color={C.flame} style={{ marginBottom: 6 }}>
          New badge
        </T>
      ) : null}
      <View style={{ width: size, height: size, marginVertical: 6 }}>{ready ? <LiveBadge family={b.family} n={b.n} earned={earned} size={size} fresh={b.fresh} /> : null}</View>
      <View style={{ alignSelf: 'stretch', alignItems: 'center', marginTop: 14, gap: 6 }}>
        <T v="title" style={{ alignSelf: 'stretch', textAlign: 'center' }}>
          {b.name}
        </T>
        <T v="body" color={C.ink2} style={{ textAlign: 'center', maxWidth: 300 }}>
          {b.whose ? `${b.whose}’s badge. ${line}` : line}
        </T>
        {when ? (
          <T v="meta" color={C.mute}>
            {`Yours since ${when}`}
          </T>
        ) : null}
        {!earned && mine && b.family !== 'special' ? (
          <View style={{ width: 220, height: 6, borderRadius: R.pill, backgroundColor: C.band, overflow: 'hidden', marginTop: 8 }}>
            <View style={{ width: `${Math.max(2, Math.round(mine.part * 100))}%`, height: 6, borderRadius: R.pill, backgroundColor: C.flame }} />
          </View>
        ) : null}
      </View>
      {earned && !b.whose ? <Button kind={on ? 'outline' : 'fill'} label={on ? 'Take off your profile' : 'Wear on your profile'} onPress={toggle} style={{ alignSelf: 'stretch', marginTop: 22 }} /> : null}
      {b.friend ? <CheerButton id={b.friend} about={`badge:${id}`} label={`Cheer ${b.whose}`} done={`${b.whose} will see your cheer`} style={{ alignSelf: 'stretch', marginTop: 22, minHeight: 52 }} /> : null}
    </SheetPressable>
  );
}
