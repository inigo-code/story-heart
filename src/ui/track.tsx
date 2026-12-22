import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

import { EASE_OUT } from './motion';
import { C, R } from './theme';

// A bar to drag or tap anywhere along: how far through a book. It reports while moving, and once when let go, and
// glides to a new value that comes from elsewhere. The diary's progress uses the thick ink one; the reader a thin one
// in its page's colours.

/** `wave`: drawn as a sound wave (the player), the part heard in `fill` and a thin playhead in `ring`. */
export type TrackLook = { rail: string; fill: string; ring: string; thick: number; knob: number; wave?: boolean };

export const INK_TRACK: TrackLook = { rail: C.band, fill: C.ink, ring: C.ink, thick: 10, knob: 24 };

export function Track({
  value,
  onMove,
  onDone,
  label,
  step = 0.05,
  look = INK_TRACK,
  playing = false,
}: {
  value: number;
  onMove: (p: number) => void;
  onDone: (p: number) => void;
  label: string;
  step?: number;
  look?: TrackLook;
  /** Sound is playing: a wave's playhead bounces, three bars like an equaliser's. */
  playing?: boolean;
}) {
  const width = useRef(1);
  const [w, setW] = useState(0);
  const fill = useSharedValue(value);
  // The bar's width on the screen's thread: the fill and the knob slide by it (a transform), rather than the fill
  // changing width, which laid the whole wave out again on every frame while sound played.
  const wide = useSharedValue(0);
  // One clock for the playhead's bars, going round once a second while it plays; still when motion is reduced.
  const clock = useSharedValue(0);
  const still = useReducedMotion();
  const live = !!look.wave && playing && !still;
  useEffect(() => {
    if (!live) {
      cancelAnimation(clock);
      clock.set(withTiming(0, { duration: 200 }));
      return;
    }
    clock.set(0);
    clock.set(withRepeat(withTiming(1, { duration: 1000, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(clock);
  }, [live, clock]);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (active) return;
    // Playback moves it a little every half second: at an even speed over that half second, so the bar flows rather
    // than surging and stopping. A jump (a seek, a chapter) gets there quickly.
    const step = Math.abs(value - fill.get()) < 0.02;
    fill.set(withTiming(value, step ? { duration: 500, easing: Easing.linear, reduceMotion: ReduceMotion.System } : { duration: 240, easing: EASE_OUT, reduceMotion: ReduceMotion.System }));
  }, [value, active, fill]);
  const at = (x: number) => Math.max(0, Math.min(1, x / width.current));
  const last = useRef(value);
  const move = (x: number) => {
    last.current = at(x);
    fill.set(last.current);
    onMove(last.current);
  };
  const letGo = () => {
    setActive(false);
    onDone(last.current);
  };
  const from = useRef({ x: 0, y: 0 });
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: -(1 - fill.get()) * wide.get() }] }));
  const barBack = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - fill.get()) * wide.get() }] }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: fill.get() * wide.get() }] }));
  const { rail, thick, knob: k } = look;
  return (
    <View
      // A finger going sideways takes the bar, and from then on the page can't scroll away under it (the grant's `true`).
      // One going up or down is the page's: a scroll that began on the bar moved the book to wherever it touched.
      onStartShouldSetResponderCapture={(e) => {
        from.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        return false;
      }}
      onMoveShouldSetResponderCapture={(e) => {
        const dx = Math.abs(e.nativeEvent.pageX - from.current.x);
        return dx > 5 && dx > Math.abs(e.nativeEvent.pageY - from.current.y);
      }}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        setActive(true);
        move(e.nativeEvent.locationX);
        return true;
      }}
      onResponderMove={(e) => move(e.nativeEvent.locationX)}
      onResponderRelease={letGo}
      onResponderTerminate={letGo}
      onLayout={(e) => {
        width.current = e.nativeEvent.layout.width || 1;
        wide.set(e.nativeEvent.layout.width);
        if (look.wave) setW(e.nativeEvent.layout.width);
      }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100), text: `${Math.round(value * 100)} percent` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onDone(Math.max(0, Math.min(1, value + (e.nativeEvent.actionName === 'increment' ? step : -step))))}
      style={{ height: look.wave ? 56 : 44, justifyContent: 'center' }}>
      {/* A tap goes there, as the finger lifts. */}
      <View
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => true}
        onResponderRelease={(e) => {
          move(e.nativeEvent.locationX);
          onDone(last.current);
        }}
      />
      {look.wave ? (
        <View pointerEvents="none" style={{ height: 44 }}>
          <Wave w={w} color={rail} />
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w, overflow: 'hidden' }, bar]}>
            <Animated.View style={barBack}>
              <Wave w={w} color={look.fill} />
            </Animated.View>
          </Animated.View>
        </View>
      ) : (
        <View pointerEvents="none" style={{ height: thick, borderRadius: thick / 2, backgroundColor: rail, overflow: 'hidden' }}>
          <Animated.View style={[{ height: thick, borderRadius: thick / 2, backgroundColor: look.fill }, bar]} />
        </View>
      )}
      {look.wave ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, marginLeft: -6.5, width: 13, top: 2, bottom: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 }, knob]}>
          {[0, 1, 2].map((i) => (
            <LiveBar key={i} i={i} clock={clock} color={look.ring} />
          ))}
        </Animated.View>
      ) : (
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', left: 0, marginLeft: -k / 2, width: k, height: k, borderRadius: k / 2, backgroundColor: look.ring === look.fill ? C.white : look.fill, borderWidth: 3, borderColor: look.ring }, knob]}
        />
      )}
    </View>
  );
}

/** A sound wave's bars across `w`: the same shape every time (it shows where you are, not the sound itself). */
function Wave({ w, color }: { w: number; color: string }) {
  const n = Math.max(0, Math.floor((w + 2) / 5));
  return (
    <View style={{ width: w, height: 44, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {Array.from({ length: n }, (_, i) => {
        const r = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const h = 8 + Math.round((0.35 + 0.65 * Math.abs(Math.sin(i * 0.55))) * Math.abs(r) * 34);
        return <View key={i} style={{ width: 3, height: h, borderRadius: R.pill, backgroundColor: color }} />;
      })}
    </View>
  );
}

/** One of the playhead's three bars: still at rest (three heights, a little wave), and while playing rising and falling out of step with the
 * others (each its own speed and start), as a sound meter does. */
function LiveBar({ i, clock, color }: { i: number; clock: SharedValue<number>; color: string }) {
  const a = useAnimatedStyle(() => {
    const t = clock.get();
    const speed = [2, 3, 2.5][i]!;
    const wave = Math.sin((t * speed + i * 0.33) * Math.PI * 2);
    return { transform: [{ scaleY: 0.55 + 0.45 * Math.abs(wave) }] };
  });
  return <Animated.View style={[{ width: 3, height: 40, borderRadius: R.pill, backgroundColor: color }, a]} />;
}

