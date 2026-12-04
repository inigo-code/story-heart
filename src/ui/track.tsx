import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { EASE_OUT } from './motion';
import { C } from './theme';

// A bar to drag or tap anywhere along: how far through a book. It reports while moving, and once when let go, and
// glides to a new value that comes from elsewhere. The diary's progress uses the thick ink one; the reader a thin one
// in its page's colours.

export type TrackLook = { rail: string; fill: string; ring: string; thick: number; knob: number };

export const INK_TRACK: TrackLook = { rail: C.band, fill: C.ink, ring: C.ink, thick: 10, knob: 24 };

export function Track({
  value,
  onMove,
  onDone,
  label,
  step = 0.05,
  look = INK_TRACK,
}: {
  value: number;
  onMove: (p: number) => void;
  onDone: (p: number) => void;
  label: string;
  step?: number;
  look?: TrackLook;
}) {
  const width = useRef(1);
  const fill = useSharedValue(value);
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
  const bar = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  const knob = useAnimatedStyle(() => ({ left: `${fill.get() * 100}%` }));
  const { rail, thick, knob: k } = look;
  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        setActive(true);
        move(e.nativeEvent.locationX);
      }}
      onResponderMove={(e) => move(e.nativeEvent.locationX)}
      onResponderRelease={() => {
        setActive(false);
        onDone(last.current);
      }}
      onResponderTerminate={() => setActive(false)}
      onLayout={(e) => (width.current = e.nativeEvent.layout.width || 1)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100), text: `${Math.round(value * 100)} percent` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onDone(Math.max(0, Math.min(1, value + (e.nativeEvent.actionName === 'increment' ? step : -step))))}
      style={{ height: 44, justifyContent: 'center' }}>
      <View pointerEvents="none" style={{ height: thick, borderRadius: thick / 2, backgroundColor: rail, overflow: 'hidden' }}>
        <Animated.View style={[{ height: thick, borderRadius: thick / 2, backgroundColor: look.fill }, bar]} />
      </View>
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', marginLeft: -k / 2, width: k, height: k, borderRadius: k / 2, backgroundColor: look.ring === look.fill ? C.white : look.fill, borderWidth: 3, borderColor: look.ring }, knob]}
      />
    </View>
  );
}
