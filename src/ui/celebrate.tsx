import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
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
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { counts, dayKey, onCelebrate, useProgress } from '@/lib/progress';

import { Flame } from './flame';
import { Button, Icon, T } from './parts';
import { C, F } from './theme';

// The streak celebration, after Duolingo's: the day's goal met, the screen turns flame-coloured, the flame bursts in,
// the count rolls over to the new number and the week ticks off day by day. Once a day, then back to reading.

const RM = ReduceMotion.System;
const BOUNCE = { damping: 9, stiffness: 160, mass: 0.8, reduceMotion: RM };
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function Spark({ angle, delay }: { angle: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic), reduceMotion: RM })));
  }, [delay, t]);
  const a = useAnimatedStyle(() => {
    const r = 70 + t.get() * 90;
    return {
      opacity: t.get() < 0.15 ? t.get() / 0.15 : 1 - (t.get() - 0.15) / 0.85,
      transform: [{ translateX: Math.cos(angle) * r }, { translateY: Math.sin(angle) * r }, { scale: 1 - t.get() * 0.5 }],
    };
  });
  return <Animated.View style={[styles.spark, a]} />;
}

function WeekDot({ i, on, today, delay }: { i: number; on: boolean; today: boolean; delay: number }) {
  const s = useSharedValue(on ? 0 : 1);
  useEffect(() => {
    if (on) s.set(withDelay(delay, withSpring(1, BOUNCE)));
  }, [on, delay, s]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: on ? 0.4 + s.get() * 0.6 : 1 }], opacity: on ? Math.min(1, s.get() * 1.4) : 1 }));
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <T v="small" color="rgba(255,255,255,0.85)" allowFontScaling={false}>
        {DAYS[i]}
      </T>
      <View style={[styles.dot, { backgroundColor: 'rgba(0,0,0,0.12)' }]}>
        <Animated.View style={[styles.dot, { position: 'absolute', backgroundColor: today ? C.white : '#FFD8B8', alignItems: 'center', justifyContent: 'center' }, on ? a : { opacity: 0 }]}>
          <Icon name="check" size={20} color={C.flame} />
        </Animated.View>
      </View>
    </View>
  );
}

function Celebration({ streak, onDone }: { streak: number; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { days } = useProgress();
  const flame = useSharedValue(0);
  const glow = useSharedValue(0);
  const roll = useSharedValue(0);
  const rest = useSharedValue(0);

  useEffect(() => {
    flame.set(withSequence(withTiming(0, { duration: 120 }), withSpring(1, BOUNCE)));
    glow.set(withDelay(400, withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin), reduceMotion: RM }), -1, true)));
    roll.set(withDelay(700, withSpring(1, { damping: 14, stiffness: 140, reduceMotion: RM })));
    rest.set(withDelay(1500, withTiming(1, { duration: 400, reduceMotion: RM })));
    const t = setTimeout(() => {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, 750);
    return () => clearTimeout(t);
  }, [flame, glow, roll, rest]);

  const flameStyle = useAnimatedStyle(() => ({ transform: [{ scale: 0.2 + flame.get() * 0.8 }, { rotate: `${(1 - flame.get()) * -14}deg` }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.18 + glow.get() * 0.14, transform: [{ scale: 1 + glow.get() * 0.08 }] }));
  const oldNum = useAnimatedStyle(() => ({ opacity: 1 - roll.get(), transform: [{ translateY: -roll.get() * 60 }] }));
  const newNum = useAnimatedStyle(() => ({ opacity: roll.get(), transform: [{ translateY: (1 - roll.get()) * 60 }, { scale: 0.9 + roll.get() * 0.1 }] }));
  const restStyle = useAnimatedStyle(() => ({ opacity: rest.get(), transform: [{ translateY: (1 - rest.get()) * 16 }] }));

  // This week, Monday first: the days already counted, and today's, which ticks last.
  const now = new Date();
  const weekday = (now.getDay() + 6) % 7;
  const week = DAYS.map((_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (weekday - i));
    return i <= weekday && counts(days[dayKey(d)] ?? 0);
  });

  return (
    <View style={{ flex: 1, backgroundColor: C.flame, paddingTop: insets.top, paddingBottom: insets.bottom + 18 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 300, height: 260, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[styles.glow, glowStyle]} />
          {Array.from({ length: 10 }, (_, i) => (
            <Spark key={i} angle={(i / 10) * Math.PI * 2 - Math.PI / 2} delay={350 + (i % 3) * 60} />
          ))}
          <Animated.View style={flameStyle}>
            <Flame size={210} flicker />
          </Animated.View>
        </View>
        <View style={{ height: 112, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
          {streak > 1 ? (
            <Animated.Text style={[styles.num, oldNum]} allowFontScaling={false}>
              {streak - 1}
            </Animated.Text>
          ) : null}
          <Animated.Text style={[styles.num, streak > 1 ? { position: 'absolute' } : null, newNum]} allowFontScaling={false}>
            {streak}
          </Animated.Text>
        </View>
        <T v="title" color={C.white} style={{ fontSize: 30, lineHeight: 34 }}>
          {streak === 1 ? 'day streak' : 'day streak!'}
        </T>
        <Animated.View style={[{ alignItems: 'center', marginTop: 10, paddingHorizontal: 40 }, restStyle]}>
          <T v="body" color="rgba(255,255,255,0.9)" style={{ textAlign: 'center', fontSize: 16 }}>
            {streak === 1 ? 'Your streak starts today. Read a little tomorrow to keep it going.' : `You’ve read ${streak} days in a row. Keep the flame going.`}
          </T>
        </Animated.View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 30 }}>
          {week.map((on, i) => (
            <WeekDot key={i} i={i} on={on || i === weekday} today={i === weekday} delay={1100 + i * 110} />
          ))}
        </View>
      </View>
      <Animated.View style={[{ paddingHorizontal: 22 }, restStyle]}>
        <Button label="Continue" kind="light" onPress={onDone} />
      </Animated.View>
    </View>
  );
}

/** Mounted once at the root: shows the celebration whenever progress reports today's goal met. */
export function CelebrationHost() {
  const [streak, setStreak] = useState(0);
  useEffect(() => onCelebrate((n) => setStreak(n)), []);
  return (
    <Modal visible={streak > 0} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setStreak(0)}>
      {streak > 0 ? <Celebration streak={streak} onDone={() => setStreak(0)} /> : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  num: { fontFamily: F.sansDisplay, fontSize: 104, lineHeight: 112, color: C.white, letterSpacing: -3 },
  glow: { position: 'absolute', width: 250, height: 250, borderRadius: 125, backgroundColor: C.white },
  spark: { position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFE7A3' },
  dot: { width: 38, height: 38, borderRadius: 19 },
});
