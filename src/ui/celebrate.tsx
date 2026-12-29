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
import { usePathname } from 'expo-router';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { BADGES, TAIL_AT, TAIL_WORD, WEEK_DAYS, daysThisWeek, longestWeeks, milestoneOf, nextMilestone, weeksInRow } from '@/lib/growth';
import { counts, dayKey, onCelebrate, useProgress } from '@/lib/progress';
import { goodMoment, ratingDeed } from '@/lib/askRating';
import { shareView } from '@/lib/shareImage';

import { artFor } from './cover';
import { Sudar } from './sudar';
import { Flame } from './flame';
import { Button, T } from './parts';
import { LiveBadge } from './badge3d';
import { Burst, Embers, RollNumber } from './streakFx';
import { LayerStatus } from './statusBar';
import { toast } from './toast';
import { C, F, R } from './theme';

// The streak celebration, Story Heart's own: reading by lamplight. When the day's goal is met the screen dims to a
// lamp-lit page, Sudar rises cheering, and the day takes its place on this week's shelf as a new spine, coloured like a
// book. A streak is a shelf of days. (It used to open a book with the flame rising from its gutter: the icon idea that
// was dropped, so Sudar stands alone now.) It never covers a book being read: met in the reader, a quiet note says so,
// and the celebration waits until the book is closed.

const RM = ReduceMotion.System;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const NIGHT = '#1B1612';
const PAGE = '#FBF3E2';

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

function Celebration({ streak, grew, onDone }: { streak: number; grew: number; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { days } = useProgress();
  const lamp = useSharedValue(0);
  const rise = useSharedValue(0);
  const words = useSharedValue(0);

  useEffect(() => {
    lamp.set(withSequence(withTiming(1, { duration: 700, reduceMotion: RM }), withRepeat(withTiming(0.82, { duration: 1800, easing: Easing.inOut(Easing.sin), reduceMotion: RM }), -1, true)));
    rise.set(withDelay(600, withSpring(1, { damping: 10, stiffness: 120, reduceMotion: RM })));
    words.set(withDelay(1000, withTiming(1, { duration: 500, reduceMotion: RM })));
    const buzz = (ms: number, f: () => Promise<void>) => setTimeout(() => Platform.OS !== 'web' && f().catch(() => {}), ms);
    // The flame lands, the number rolls over, the day drops onto the shelf: a beat for each.
    const hs = [
      buzz(700, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
      buzz(1150, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
      buzz(1200 + weekdayNow() * 140 + 200, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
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
    return { read: i === weekday || (i < weekday && counts(m, dayKey(d))), minutes: m };
  });

  // What today brought, the rarest first: a new tail for Sudar, a streak badge, a week badge, a week that counts.
  const badge = milestoneOf(streak);
  const next = nextMilestone(streak);
  const weeks = weeksInRow(days);
  const weekWon = daysThisWeek(days) === WEEK_DAYS;
  const weekBadge = weekWon && longestWeeks(days) === weeks ? BADGES.weeks.find((t) => t.n === weeks) : undefined;
  const card = useRef<ComponentRef<typeof View>>(null);
  const share = async () => {
    const ok = await shareView(card, 'Share your streak').catch(() => false);
    if (!ok) toast('Sharing isn’t available on this phone.', undefined, 'ios-share');
  };

  return (
    <View ref={card} collapsable={false} style={{ flex: 1, backgroundColor: NIGHT, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 18 }}>
      <LayerStatus look="light" />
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
            <Burst size={260} delay={650} />
          </View>
          <Animated.View style={flameStyle}>
            {/* A new tail grows in as it stands proud; a badge makes it proud too; any other day it leaps. */}
            <Sudar size={200} mood={grew || badge || weekBadge ? 'proud' : 'cheer'} tails={grew || undefined} grow={grew} place="celebrate" />
          </Animated.View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -60, left: 0, width: 240, height: 230 }, wordStyle]}>
            <Embers width={240} height={230} count={badge ? 24 : 16} />
          </Animated.View>
        </View>

        <Animated.View style={[{ alignItems: 'center', marginTop: 22 }, wordStyle]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <T style={{ fontFamily: F.display, fontSize: 56, lineHeight: 62, color: PAGE, letterSpacing: -1.5 }}>Day </T>
            <RollNumber from={Math.max(0, streak - 1)} to={streak} delay={1100} height={62} style={{ fontFamily: F.display, fontSize: 56, lineHeight: 62, color: PAGE, letterSpacing: -1.5 }} />
          </View>
          <T v="bodyM" color="rgba(251,243,226,0.75)" style={{ fontSize: 16 }}>
            {streak === 1 ? now.getHours() < 17 ? 'Your reading streak begins today' : 'Your reading streak begins tonight' : 'of your reading streak'}
          </T>
          {grew ? (
            <View style={{ alignItems: 'center', marginTop: 18, gap: 4, paddingHorizontal: 24 }}>
              <T v="label" color={PAGE}>{`Sudar grew a ${TAIL_WORD[grew - 1]} tail`}</T>
              <T v="meta" color="rgba(251,243,226,0.7)" style={{ textAlign: 'center' }}>
                {grew < 9 ? `The ${TAIL_WORD[grew]} grows at ${TAIL_AT[grew]} reading days.` : 'All nine tails: a fox of legend.'}
                {badge ? ` And a new badge: ${badge.name}.` : ''}
              </T>
            </View>
          ) : badge || weekBadge ? (
            <View style={{ alignItems: 'center', marginTop: 18, gap: 6 }}>
              <LiveBadge family={badge ? 'days' : 'weeks'} n={(badge ?? weekBadge)!.n} size={132} fresh />
              <T v="label" color={PAGE}>{`New badge: ${(badge ?? weekBadge)!.name}`}</T>
            </View>
          ) : weekWon ? (
            <View style={{ alignItems: 'center', marginTop: 16, gap: 4 }}>
              <T v="label" color={PAGE}>{weeks > 1 ? `${weeks} weeks in a row` : 'Your weeks in a row begin'}</T>
              <T v="meta" color="rgba(251,243,226,0.7)">{`This week counts: ${WEEK_DAYS} days read.`}</T>
            </View>
          ) : next ? (
            <View style={{ alignItems: 'center', marginTop: 16, gap: 8, width: 220 }}>
              <T v="meta" color="rgba(251,243,226,0.7)">
                {`${next.n - streak} ${next.n - streak === 1 ? 'day' : 'days'} to your ${next.name} badge`}
              </T>
              <View style={{ alignSelf: 'stretch', height: 6, borderRadius: R.pill, backgroundColor: 'rgba(251,243,226,0.15)', overflow: 'hidden' }}>
                <Progress part={streak / next.n} />
              </View>
            </View>
          ) : null}
        </Animated.View>

        <View style={{ marginTop: 34, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end' }}>
            {week.map((d, i) => (
              <Spine key={i} i={i} read={d.read} today={i === weekday} height={46 + Math.min(40, d.minutes) * 0.9 + (i % 3) * 6} delay={1200 + i * 140} />
            ))}
          </View>
          <View style={{ width: 7 * 36 + 20, height: 6, borderRadius: R.pill, backgroundColor: '#6B4A2E', marginTop: 2 }} />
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
    p.set(withDelay(1700, withTiming(Math.min(1, part), { duration: 900, easing: Easing.out(Easing.cubic), reduceMotion: RM })));
  }, [p, part]);
  const a = useAnimatedStyle(() => ({ width: `${p.get() * 100}%` }));
  return <Animated.View style={[{ height: 6, borderRadius: R.pill, backgroundColor: C.flame }, a]} />;
}

let celebrating = false;
/** Whether the celebration is on screen, so the badge sheet waits for it. */
export const isCelebrating = () => celebrating;

/** Mounted once at the root: shows the celebration whenever progress reports today's goal met, but never over a book
 * being read: there a note says so, and the celebration follows once the reader has left the book. */
export function CelebrationHost() {
  const [streak, setStreak] = useState(0);
  const [held, setHeld] = useState(0);
  // The tail that grew with today's reading, if one did (0 when none).
  const [grew, setGrew] = useState(0);
  const path = usePathname();
  const reading = path.startsWith('/read/');
  const inBook = useRef(reading);
  useEffect(() => {
    inBook.current = reading;
  }, [reading]);
  useEffect(
    () =>
      onCelebrate((n, tail) => {
        ratingDeed();
        setGrew(tail);
        if (!inBook.current) return setStreak(n);
        setHeld(n);
        toast(n > 1 ? `Today counts: day ${n} of your streak` : 'Today counts: your streak begins', undefined, 'local-fire-department');
      }),
    [],
  );
  useEffect(() => {
    celebrating = streak > 0 || held > 0;
  }, [streak, held]);
  useEffect(() => {
    if (reading || !held) return;
    // A moment after the book has gone, so the page it returned to is in place first.
    const t = setTimeout(() => {
      setStreak(held);
      setHeld(0);
    }, 700);
    return () => clearTimeout(t);
  }, [reading, held]);
  // Put away: a good moment to ask for a rating, if it's time to.
  const done = () => {
    setStreak(0);
    goodMoment();
  };
  return (
    <Modal visible={streak > 0} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={done}>
      {streak > 0 ? <Celebration streak={streak} grew={grew} onDone={done} /> : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  lamp: { position: 'absolute', top: -330, alignSelf: 'center', width: 720, height: 720 },
});
