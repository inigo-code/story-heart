import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from 'react-native-reanimated';

import { book as findBook } from '@/lib/catalog';
import { fractionOf, toggle, usePlayer } from '@/lib/player';
import { BookCover } from '@/ui/books';
import { Tap, tick } from '@/ui/motion';
import { Icon, T } from '@/ui/parts';
import { R } from '@/ui/theme';

// What's playing, over the tab bar: its cover, title and part, a hairline of how far it has got, and play or pause.
// A tap opens the player. It shows whenever something has been put on, playing or paused, until it's stopped.

export const MINI_HEIGHT = 60;

export function MiniPlayer({ ink, cream }: { ink: string; cream: string }) {
  const router = useRouter();
  const s = usePlayer();
  const item = s.item;
  if (!item) return null;
  const b = item.bookId ? findBook(item.bookId) : undefined;
  const part = item.tracks.length > 1 ? item.tracks[s.index]?.title : item.by;
  return (
    <Animated.View entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)} exiting={FadeOutDown.duration(160).reduceMotion(ReduceMotion.System)} style={{ marginBottom: 8 }}>
      <Tap
        onPress={() => {
          tick();
          router.push('/player');
        }}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${part ?? ''}. Open the player`}
        scale={0.98}
        style={{ minHeight: MINI_HEIGHT, borderRadius: R.card, backgroundColor: ink, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 10, paddingRight: 6, overflow: 'hidden' }}>
        {b ? <BookCover b={b} width={30} flat /> : item.art ? <Image source={{ uri: item.art }} style={{ width: 40, height: 40, borderRadius: 6 }} contentFit="cover" /> : <View style={{ width: 30, height: 45, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}><Icon name="podcasts" size={18} color={cream} /></View>}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="label" color={cream} numberOfLines={1} style={{ fontSize: 14 }}>
            {item.title}
          </T>
          <T v="small" color="rgba(251,243,226,0.62)" numberOfLines={1}>
            {part ?? ''}
          </T>
        </View>
        <Tap
          onPress={() => {
            tick();
            toggle();
          }}
          accessibilityRole="button"
          accessibilityLabel={s.playing ? 'Pause' : 'Play'}
          scale={0.88}
          style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={s.playing ? 'pause' : 'play-arrow'} size={30} color={cream} filled />
        </Tap>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, height: 2, width: `${Math.round(fractionOf(s) * 1000) / 10}%`, backgroundColor: 'rgba(251,243,226,0.7)' }} />
      </Tap>
    </Animated.View>
  );
}
