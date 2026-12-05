import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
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
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { counts, dayKey, onCelebrate, useProgress } from '@/lib/progress';
import { shareView } from '@/lib/shareImage';

import { artFor } from './cover';
import { Ember } from './ember';
import { Flame } from './flame';
import { Button, T } from './parts';
import { Burst, Embers, Medal, RollNumber, milestoneOf, nextMilestone } from './streakFx';
import { toast } from './toast';
import { C, F } from './theme';

// The streak celebration, Story Heart's own: reading by lamplight. When the day's goal is met the screen dims to a
// lamp-lit page, a book opens and turns its pages, the story flame rises from its gutter, and the day takes its place
// on this week's shelf as a new spine, coloured like a book. A streak is a shelf of days.

const RM = ReduceMotion.System;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const NIGHT = '#1B1612';
const PAGE = '#FBF3E2';
const PAGE2 = '#EFE0C2';

/** The open book, from the app icon's shapes: two cream pages on an amber binding. */
function OpenBook({ width }: { width: number }) {
  const h = width * (250 / 600);
  return (
    <Svg width={width} height={h} viewBox="210 640 604 250">
      <Path d="M512 694 C420 646 300 640 216 662 L216 852 C300 830 420 836 512 884 C604 836 724 830 808 852 L808 662 C724 640 604 646 512 694 Z" fill="#B97A1E" />
      <Path d="M512 666 C428 622 322 614 250 634 L250 818 C322 798 428 806 512 850 Z" fill={PAGE} />
      <Path d="M512 666 C596 622 702 614 774 634 L774 818 C702 798 596 806 512 850 Z" fill={PAGE2} />
      {[0, 1, 2, 3].map((i) => (
        <Path key={i} d={`M290 ${690 + i * 32} C350 ${678 + i * 32} 410 ${684 + i * 32} 470 ${704 + i * 32}`} stroke="#C9B48E" strokeWidth={12} strokeLinecap="round" fill="none" />
      ))}
    </Svg>
  );
}

/** A right-hand page turning over the spine, a few times, quickly. */
function TurningPage({ width }: { width: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(300, withRepeat(withTiming(1, { duration: 420, easing: Easing.inOut(Easing.cubic), reduceMotion: RM }), 3, false)));
  }, [t]);
  const a = useAnimatedStyle(() => ({ opacity: t.get() > 0 && t.get() < 1 ? 1 : 0, transform: [{ scaleX: 1 - t.get() * 2 }] }));
  const w = width * 0.43;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: width / 2, top: width * 0.04, width: w, height: width * 0.3, backgroundColor: PAGE, borderTopRightRadius: 10, borderBottomRightRadius: 4, transformOrigin: 'left center' }, a]}
    />
  );
}

/** One day on the shelf: a spine that drops into place. Read days are coloured like books; the rest stay empty. */
function Spine({ i, read, today, height, delay }: { i: number; read: boolean; today: boolean; height: number; delay: number }) {
  const t = useSharedValue(read ? 0 : 1);
  useEffect(() => {
    if (read) t.set(withDelay(delay, withSpring(1, { damping: 11, stiffness: 150, reduceMotion: RM })));
  }, [read, delay, t]);
  const art = artFor(`day-${i}-${today}`);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get() * 2), transform: [{ translateY: (1 - t.get()) * -160 }, { rotate: `${(1 - t.get()) * (i % 2 ? 12 : -12)}deg` }] }));
  const flame = useSharedValue(0);
  useEffect(() => {
    if (today) flame.set(withDelay(delay + 450, withSpring(1, { damping: 9, stiffness: 140, reduceMotion: RM })));
  }, [today, delay, flame]);
  const f = useAnimatedStyle(() => ({ opacity: flame.get(), transform: [{ scale: flame.get() }] }));
  return (
    <View style={{ width: 30, alignItems: 'center', justifyContent: 'flex-end', height: 104 }}>
      {read ? (
        <>
          {today ? (
            <Animated.View style={[{ marginBottom: 4 }, f]}>
              <Flame size={22} flicker />
            </Animated.View>
          ) : null}
          <Animated.View style={[{ width: 24, height, borderRadius: 3, backgroundColor: art.bg, overflow: 'hidden', justifyContent: 'center' }, a]}>
            <View style={{ height: 5, backgroundColor: art.fg, opacity: 0.9, marginBottom: height * 0.3 }} />
            <View style={{ height: 2, backgroundColor: art.fg, opacity: 0.7 }} />
          </Animated.View>
        </>
      ) : (
        <View style={{ width: 24, height: 10, borderRadius: 3, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }} />
      )}
    </View>
  );
}

function Celebration({ streak, onDone }: { streak: number; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { days } = useProgress();
  const lamp = useSharedValue(0);
  const rise = useSharedValue(0);
  const words = useSharedValue(0);

  useEffect(() => {
    lamp.set(withSequence(withTiming(1, { duration: 700, reduceMotion: RM }), withRepeat(withTiming(0.82, { duration: 1800, easing: Easing.inOut(Easing.sin), reduceMotion: RM }), -1, true)));
    rise.set(withDelay(1500, withSpring(1, { damping: 10, stiffness: 120, reduceMotion: RM })));
    words.set(withDelay(1900, withTiming(1, { duration: 500, reduceMotion: RM })));
    const buzz = (ms: number, f: () => Promise<void>) => setTimeout(() => Platform.OS !== 'web' && f().catch(() => {}), ms);
    // The flame lands, the number rolls over, the day drops onto the shelf: a beat for each.
    const hs = [
      buzz(1600, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
      buzz(2050, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
      buzz(2100 + weekdayNow() * 140 + 200, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
    ];
    return () => hs.forEach(clearTimeout);
  }, [lamp, rise, words]);

  const lampStyle = useAnimatedStyle(() => ({ opacity: lamp.get() * 0.8 }));
  const flameStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, rise.get() * 1.5), transform: [{ translateY: (1 - rise.get()) * 70 }, { scale: 0.3 + rise.get() * 0.7 }] }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: words.get(), transform: [{ translateY: (1 - words.get()) * 14 }] }));

  const now = new Date();
  const weekday = (now.getDay() + 6) % 7;
  const week = DAYS.map((_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (weekday - i));
    const m = days[dayKey(d)] ?? 0;
    return { read: i === weekday || (i < weekday && counts(m)), minutes: m };
  });

  const badge = milestoneOf(streak);
  const next = nextMilestone(streak);
  const card = useRef<ComponentRef<typeof View>>(null);
  const share = async () => {
    const ok = await shareView(card, 'Share your streak').catch(() => false);
    if (!ok) toast('Sharing isn’t available on this phone.', undefined, 'ios-share');
  };

  return (
    <View ref={card} collapsable={false} style={{ flex: 1, backgroundColor: NIGHT, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 18 }}>
      <Animated.View pointerEvents="none" style={[styles.lamp, lampStyle]}>
        <Svg width={720} height={720}>
          <Defs>
            <RadialGradient id="lamp" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFC27A" stopOpacity={0.9} />
              <Stop offset="0.35" stopColor={C.flame} stopOpacity={0.35} />
              <Stop offset="1" stopColor={C.flame} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={360} cy={360} r={360} fill="url(#lamp)" />
        </Svg>
      </Animated.View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 240, height: 230, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View style={{ position: 'absolute', top: -40, width: 240, height: 230, alignItems: 'center', justifyContent: 'center' }}>
            <Burst size={260} delay={1550} />
          </View>
          <Animated.View style={[{ position: 'absolute', top: 0 }, flameStyle]}>
            <Ember size={150} mood="cheer" />
          </Animated.View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -60, left: 0, width: 240, height: 230 }, wordStyle]}>
            <Embers width={240} height={230} count={badge ? 24 : 16} />
          </Animated.View>
          <View>
            <OpenBook width={240} />
            <TurningPage width={240} />
          </View>
        </View>

        <Animated.View style={[{ alignItems: 'center', marginTop: 22 }, wordStyle]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <T style={{ fontFamily: F.display, fontSize: 64, lineHeight: 70, color: PAGE, letterSpacing: -1.5 }}>Day </T>
            <RollNumber from={Math.max(0, streak - 1)} to={streak} delay={2000} height={70} style={{ fontFamily: F.display, fontSize: 64, lineHeight: 70, color: PAGE, letterSpacing: -1.5 }} />
          </View>
          <T v="bodyM" color="rgba(251,243,226,0.75)" style={{ fontSize: 16 }}>
            {streak === 1 ? 'Your reading streak begins tonight' : 'of your reading streak'}
          </T>
          {badge ? (
            <View style={{ alignItems: 'center', marginTop: 18, gap: 6 }}>
              <Medal n={badge.n} earned size={92} shine />
              <T v="label" color={PAGE}>{`New badge: ${badge.name}`}</T>
            </View>
          ) : next ? (
            <View style={{ alignItems: 'center', marginTop: 16, gap: 8, width: 220 }}>
              <T v="meta" color="rgba(251,243,226,0.7)">
                {`${next.n - streak} ${next.n - streak === 1 ? 'day' : 'days'} to your ${next.name.toLowerCase()} badge`}
              </T>
              <View style={{ alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: 'rgba(251,243,226,0.15)', overflow: 'hidden' }}>
                <Progress part={streak / next.n} />
              </View>
            </View>
          ) : null}
        </Animated.View>

        <View style={{ marginTop: 34, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end' }}>
            {week.map((d, i) => (
              <Spine key={i} i={i} read={d.read} today={i === weekday} height={46 + Math.min(40, d.minutes) * 0.9 + (i % 3) * 6} delay={2100 + i * 140} />
            ))}
          </View>
          <View style={{ width: 7 * 36 + 20, height: 6, borderRadius: 3, backgroundColor: '#6B4A2E', marginTop: 2 }} />
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
            {DAYS.map((d, i) => (
              <T key={i} v="small" color={i === weekday ? PAGE : 'rgba(251,243,226,0.45)'} allowFontScaling={false} style={{ width: 30, textAlign: 'center' }}>
                {d}
              </T>
            ))}
          </View>
          <T v="meta" color="rgba(251,243,226,0.6)" style={{ marginTop: 10 }}>
            This week’s shelf
          </T>
        </View>
      </View>
      <Animated.View style={[{ paddingHorizontal: 22, flexDirection: 'row', gap: 10 }, wordStyle]}>
        <Button label="Share" kind="glass" icon="ios-share" onPress={share} style={{ flex: 1 }} />
        <Button label="Keep reading" kind="light" onPress={onDone} style={{ flex: 1.6 }} />
      </Animated.View>
    </View>
  );
}

const weekdayNow = () => (new Date().getDay() + 6) % 7;

/** The way to the next badge, filling once the words are up. */
function Progress({ part }: { part: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(2600, withTiming(Math.min(1, part), { duration: 900, easing: Easing.out(Easing.cubic), reduceMotion: RM })));
  }, [p, part]);
  const a = useAnimatedStyle(() => ({ width: `${p.get() * 100}%` }));
  return <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: C.flame }, a]} />;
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
  lamp: { position: 'absolute', top: -330, alignSelf: 'center', width: 720, height: 720 },
});
