import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { BookRef } from '@/lib/diary';
import { like, unlike, useLiked } from '@/lib/likes';

import { Rise, Tap, tick } from './motion';
import { RoundButton, T } from './parts';
import { RefCover } from './refCover';
import { C, GUTTER, PLANK } from './theme';
import { toast } from './toast';

const COLS = 3;
const GAP = 18;

/** Books cut into rows of three, for `LikedRow`. */
export const likedRows = (books: BookRef[]): BookRef[][] => Array.from({ length: Math.ceil(books.length / COLS) }, (_, i) => books.slice(i * COLS, (i + 1) * COLS));

/** A row of liked books standing on their planks: the reader's own, and a friend's on their page. `n`: which row. */
export function LikedRow({ books, n, onOpen }: { books: BookRef[]; n: number; onOpen: (b: BookRef) => void }) {
  const { width } = useWindowDimensions();
  const tile = Math.floor((Math.min(width, 520) - GUTTER * 2 - GAP * (COLS - 1)) / COLS);
  return (
    <Rise i={Math.min(n * COLS, 8)} style={{ flexDirection: 'row', columnGap: GAP, paddingHorizontal: GUTTER, paddingTop: n ? 26 : 18 }}>
      {books.map((b) => (
        <Tap key={b.key} onPress={() => onOpen(b)} accessibilityRole="button" accessibilityLabel={`${b.title}, ${b.authors}`} style={{ width: tile }}>
          <RefCover b={b} width={tile} />
          <View style={{ ...PLANK, marginLeft: -8, marginRight: -8 }} />
          <T v="metaM" numberOfLines={2} style={{ marginTop: 6 }}>
            {b.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {b.authors}
          </T>
        </Tap>
      ))}
    </Rise>
  );
}

/** The heart on a book's page: one tap likes the book, another takes it back. `glass`: over the book's own colour. */
export function LikeButton({ b, glass }: { b: BookRef; glass?: boolean }) {
  const router = useRouter();
  const on = useLiked(b.key);
  // It beats once as it fills; never on a page that opens with it filled.
  const was = useRef(on);
  const t = useSharedValue(1);
  useEffect(() => {
    if (on && !was.current)
      t.set(withSequence(withTiming(0.82, { duration: 70, reduceMotion: ReduceMotion.System }), withSpring(1, { duration: 420, dampingRatio: 0.45, reduceMotion: ReduceMotion.System })));
    was.current = on;
  }, [on, t]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: t.get() }] }));
  const press = () => {
    tick();
    if (on) return toast('Off your liked books', { label: 'Undo', run: unlike(b.key) }, 'favorite-border');
    like(b);
    toast('With your liked books', { label: 'See them', run: () => router.push('/liked') }, 'favorite');
  };
  return (
    <Animated.View style={a}>
      <RoundButton name={on ? 'favorite' : 'favorite-border'} label={on ? 'Liked. Take it back' : 'Like this book'} glass={glass} filled={on} color={on ? (glass ? C.white : C.flame) : undefined} onPress={press} />
    </Animated.View>
  );
}
