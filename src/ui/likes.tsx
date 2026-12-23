import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { BookRef } from '@/lib/diary';
import { like, unlike, useLiked } from '@/lib/likes';

import { tick } from './motion';
import { RoundButton } from './parts';
import { C } from './theme';
import { toast } from './toast';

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
