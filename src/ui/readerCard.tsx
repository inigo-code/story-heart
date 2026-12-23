import { useRouter } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { BookRef } from '@/lib/diary';

import { Avatar } from './avatar';
import { EASE_OUT, Tap, tick } from './motion';
import { Icon, T } from './parts';
import { MyBadge } from './premium';
import { RefCover, refTint } from './refCover';
import { Sudar } from './sudar';
import { BLOCKS, C, F, GUTTER, R, shade } from './theme';

// The top of You: a reader's card, in the colour of the book they're reading, with the books they had open last leaning
// at its corner, their numbers, and how the year's goal stands. Under it, tiles that show what they open.

const SOFT = 'rgba(255,255,255,0.74)';
const HAIR = 'rgba(255,255,255,0.18)';

export type CardNumber = { n: string; label: string; onPress: () => void };

export function ReaderCard({ name, bio, photo, since, books, numbers, goal }: { name: string; bio: string; photo: string | null; /** "March 2024" */ since?: string; books: BookRef[]; numbers: CardNumber[]; goal?: { done: number; of: number; year: number } }) {
  const router = useRouter();
  const lead = books[0];
  const ground = lead ? refTint(lead) : C.stage;
  const fill = useSharedValue(0);
  const part = goal ? Math.min(1, goal.done / goal.of) : 0;
  useEffect(() => {
    fill.set(withDelay(160, withTiming(part, { duration: 700, easing: EASE_OUT, reduceMotion: ReduceMotion.System })));
  }, [part, fill]);
  const bar = useAnimatedStyle(() => ({ width: `${Math.max(0.02, fill.get()) * 100}%` }));
  return (
    <View style={{ marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: ground, overflow: 'hidden' }}>
      {/* Lamplight from the corner where the books lean, falling away to the card's foot. */}
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="card-lamp" cx="82%" cy="6%" rx="95%" ry="75%">
            <Stop offset="0" stopColor={lead ? shade(ground, 0.42) : C.flame} stopOpacity={lead ? 0.95 : 0.42} />
            <Stop offset="0.45" stopColor={lead ? shade(ground, 0.16) : C.flame} stopOpacity={lead ? 0.6 : 0.12} />
            <Stop offset="1" stopColor={lead ? shade(ground, -0.24) : C.flame} stopOpacity={lead ? 0.75 : 0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#card-lamp)" />
      </Svg>
      <Tap onPress={() => (tick(), router.push('/profile-edit'))} accessibilityRole="button" accessibilityLabel={`${name || 'Add your name'}. ${bio}. Edit your profile`} scale={0.985} style={{ padding: 20, paddingBottom: 18 }}>
        <View style={{ height: 116 }}>
          <Avatar uri={photo} name={name} size={88} ring={C.cream} />
          {/* The books leaning at the corner, the one being read in front. */}
          <View style={{ position: 'absolute', right: -6, top: -4, width: 176, height: 132 }} importantForAccessibility="no-hide-descendants">
            {lead ? null : (
              <View style={{ position: 'absolute', right: 10, top: 4 }}>
                <Sudar size={124} mood="glad" />
              </View>
            )}
            {books.slice(0, 3).map((b, i) => (
              <View key={b.key} style={{ position: 'absolute', right: i * 46, top: i * 7, zIndex: 3 - i, transform: [{ rotate: `${7 - i * 9}deg` }] }}>
                <RefCover b={b} width={78} />
              </View>
            ))}
          </View>
        </View>
        <View style={{ marginTop: 14, gap: 3 }}>
          <T v="title" color={C.white} numberOfLines={3} style={name.length > 22 ? null : { fontSize: 32, lineHeight: 38 }}>
            {name || 'Add your name'}
          </T>
          <MyBadge style={{ marginVertical: 3 }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 3 }}>
          <View style={{ flex: 1, gap: 3 }}>
            <T v="body" color={SOFT} numberOfLines={3}>
              {bio || (name ? 'Add a line about what you love to read' : 'And a photo, for Home and your friends')}
            </T>
            {since ? (
              <T v="small" color={SOFT} style={{ marginTop: 2 }}>
                {`Keeping a diary since ${since}`}
              </T>
            ) : null}
          </View>
          <View style={{ width: 36, height: 36, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="edit" size={18} color={C.white} />
          </View>
        </View>
      </Tap>
      <View style={{ flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: HAIR }}>
        {numbers.map((x, i) => (
          <Tap key={x.label} onPress={() => (tick(), x.onPress())} accessibilityRole="button" accessibilityLabel={`${x.n} ${x.label}`} scale={0.96} style={{ flex: 1, alignItems: 'center', paddingVertical: 14, borderLeftWidth: i ? StyleSheet.hairlineWidth * 2 : 0, borderLeftColor: HAIR }}>
            <T v="numeral" color={C.white}>
              {x.n}
            </T>
            <T v="small" color={SOFT} style={{ textAlign: 'center', paddingHorizontal: 6 }}>
              {x.label}
            </T>
          </Tap>
        ))}
      </View>
      {goal ? (
        <Tap onPress={() => (tick(), router.push('/goal'))} accessibilityRole="button" accessibilityLabel={`${goal.done} of ${goal.of} books in ${goal.year}. Your yearly goal`} scale={0.985} style={{ borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: HAIR, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 18, gap: 9 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
            <T v="metaM" color={C.white} style={{ flexGrow: 1 }}>
              {`${goal.year} so far`}
            </T>
            <T v="meta" color={SOFT}>
              {`${goal.done} of ${goal.of} books`}
            </T>
          </View>
          <View style={{ height: 6, borderRadius: R.pill, backgroundColor: 'rgba(0,0,0,0.28)', overflow: 'hidden' }}>
            <Animated.View style={[{ height: 6, borderRadius: R.pill, backgroundColor: C.flame }, bar]} />
          </View>
        </Tap>
      ) : null}
    </View>
  );
}

/** A tile on You: a picture of what it opens, then its name and a line. `block`: one of the bright grounds. */
export function DoorTile({ title, line, block, onPress, children }: { title: string; line: string; block?: number; onPress: () => void; children: ReactNode }) {
  const k = block === undefined ? null : BLOCKS[block]!;
  return (
    <Tap
      onPress={() => (tick(), onPress())}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}
      scale={0.97}
      style={{ flexBasis: '46%', flexGrow: 1, minHeight: 168, borderRadius: R.hero, borderWidth: 1, borderColor: k ? k.bg : C.line, backgroundColor: k ? k.bg : C.card, padding: 16, justifyContent: 'space-between', gap: 12, overflow: 'hidden' }}>
      <View style={{ height: 76, justifyContent: 'flex-end' }} importantForAccessibility="no-hide-descendants">
        {children}
      </View>
      <View style={{ gap: 2 }}>
        <T v="cardTitle" color={k ? k.fg : C.ink}>
          {title}
        </T>
        <T v="small" color={k ? k.fg : C.ink2} numberOfLines={2} style={k ? { opacity: 0.78 } : null}>
          {line}
        </T>
      </View>
    </Tap>
  );
}

/** The last seven days as bars, today's in the flame. */
export function WeekBars({ days }: { days: number[] }) {
  const top = Math.max(1, ...days);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 68 }}>
      {days.map((m, i) => (
        <View key={i} style={{ flex: 1, height: m ? Math.max(8, (m / top) * 68) : 4, borderRadius: m ? 5 : 2, backgroundColor: i === days.length - 1 && m ? C.flame : m ? C.ink : C.line, opacity: m && i < days.length - 1 ? 0.88 : 1 }} />
      ))}
    </View>
  );
}

/** Some books in a fan, for a tile. */
export function TileFan({ books, width = 46 }: { books: BookRef[]; width?: number }) {
  return (
    <View style={{ height: 76, flexDirection: 'row', alignItems: 'flex-end' }}>
      {books.slice(0, 4).map((b, i) => (
        <View key={b.key} style={{ marginLeft: i ? -width * 0.42 : 0, zIndex: 5 - i, transform: [{ rotate: `${(i - 1) * 5}deg` }] }}>
          <RefCover b={b} width={width} />
        </View>
      ))}
    </View>
  );
}

/** A month's Recap in small: its name and its hours, as its picture has them. */
export function RecapMini({ hours, month, color }: { hours: string; month: string; color: string }) {
  return (
    <View>
      <T style={{ fontFamily: F.italic, fontSize: 16, lineHeight: 20, color }}>{month}</T>
      <T style={{ fontFamily: F.display, fontSize: 27, lineHeight: 33, letterSpacing: -0.4, color }} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {hours}
      </T>
    </View>
  );
}
