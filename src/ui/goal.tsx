import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { counts, dayKey } from '@/lib/progress';

import { Flame } from './flame';
import { Tap } from './motion';
import { Burst } from './streakFx';
import { Icon, T } from './parts';
import { C, R, alpha } from './theme';

// The day's reading: a ring that fills with minutes read and listened, and the streak beside it, as Headway shows its
// streak and Apple Books its reading goal at the top of Home. A missed day is never a mark against the reader.

const ACircle = Animated.createAnimatedComponent(Circle);

/** A ring of `size`, filling smoothly to `done` of `goal`. */
export function Ring({ done, goal, size = 40, stroke = 3.5, children }: { done: number; goal: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const part = goal ? Math.min(1, done / goal) : 0;
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(250, withTiming(part, { duration: 900, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System })));
  }, [part, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - p.get()) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(C.flame, 0.16)} strokeWidth={stroke} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke={C.flame} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c} ${c}`} animatedProps={props} />
      </Svg>
      {children}
    </View>
  );
}

/** The streak and today's ring, for the top of Home. A long press plays the celebration in development builds. */
export function DayBadges({ streak, minutes, goal, done, onPress, onLongPress }: { streak: number; minutes: number; /** 0 when any reading counts. */ goal: number; done: boolean; onPress?: () => void; onLongPress?: () => void }) {
  // When the streak grows while Home is open (the day's goal just met), the flame jumps and throws sparks.
  const was = useRef(streak);
  const [won, setWon] = useState(0);
  const pop = useSharedValue(1);
  useEffect(() => {
    if (streak > was.current) {
      pop.set(withSequence(withTiming(1.6, { duration: 180, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }), withSpring(1, { damping: 7, stiffness: 180, reduceMotion: ReduceMotion.System })));
      setWon((n) => n + 1);
    }
    was.current = streak;
  }, [streak, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  return (
    <Tap
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${streak} day streak. ${goal ? `${Math.round(minutes)} of ${goal}` : Math.round(minutes)} minutes today`}
      scale={0.94}
      style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40, borderRadius: R.pill, backgroundColor: C.card, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: C.line, paddingLeft: 9, paddingRight: 4, gap: 6 }}>
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        {won ? <Burst key={won} size={46} /> : null}
        <Animated.View style={popStyle}>
          <Flame size={20} lit={streak > 0} flicker={streak > 0 && done} />
        </Animated.View>
      </View>
      <T v="control">
        {streak}
      </T>
      <View style={{ width: StyleSheet.hairlineWidth * 2, height: 20, backgroundColor: C.line, marginHorizontal: 2 }} />
      <Ring done={done ? goal || 1 : minutes} goal={goal || 1} size={32} stroke={3.2}>
        <T v="small" style={{ lineHeight: 12 }} allowFontScaling={false}>
          {Math.round(minutes)}
        </T>
      </Ring>
    </Tap>
  );
}

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** This week, Monday first, from the reading days. */
export function Week({ days }: { days: Record<string, number> }) {
  const now = new Date();
  const today = (now.getDay() + 6) % 7;
  const read = DAYS.map((_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (today - i));
    return i <= today && counts(days[dayKey(d)] ?? 0, dayKey(d));
  });
  const n = read.filter(Boolean).length;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessible accessibilityLabel={n ? `Read on ${n} days this week` : 'No reading yet this week'}>
      {DAYS.map((d, i) => {
        const on = read[i];
        const isToday = i === today;
        return (
          <View key={i} style={{ alignItems: 'center', gap: 6 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: R.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? C.flame : isToday ? C.card : 'transparent',
                borderWidth: on ? 0 : 1.5,
                borderColor: isToday ? C.ink : C.line,
              }}>
              {on ? <Icon name="check" size={18} color={C.onFlame} /> : null}
            </View>
            <T v="small" color={isToday ? C.ink : C.mute} allowFontScaling={false}>
              {d}
            </T>
          </View>
        );
      })}
    </View>
  );
}
