// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { Image } from 'expo-image';
import { useRouter, useSegments } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeOutDown, ReduceMotion } from 'react-native-reanimated';

import { book as findBook } from '@/lib/catalog';
import { fractionOf, seekBy, stop, toggle, usePlayer } from '@/lib/player';
import { sized } from '@/lib/podcasts';
import { BookCover } from '@/ui/books';
import { Tap, tick } from '@/ui/motion';
import { Icon, T } from '@/ui/parts';
import { C, R } from '@/ui/theme';

// What's playing, over the tab bar: its cover, title and part, a hairline of how far it has got, back 10 seconds, play
// or pause, and on 30 (as Pocket Casts and Audible have them).
// A tap opens the player. It shows whenever something has been put on, playing or paused, until it's stopped: while
// it's paused a cross beside Play stops it and puts it away (its place is kept). Off the
// tabs (a book, a show, Downloads, Stats) the same bar sits at the foot of the page (PageMini), as in Audible and the
// podcast apps, so what's playing can always be paused.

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
        {b ? <BookCover b={b} width={30} flat /> : item.art ? <Image source={{ uri: sized(item.art, 40) }} style={{ width: 40, height: 40, borderRadius: 6 }} contentFit="cover" cachePolicy="memory-disk" /> : <View style={{ width: 30, height: 45, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}><Icon name="podcasts" size={18} color={cream} /></View>}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="label" color={cream} numberOfLines={1} style={{ fontSize: 14 }}>
            {item.title}
          </T>
          <T v="small" color="rgba(251,243,226,0.62)" numberOfLines={1}>
            {part ?? ''}
          </T>
        </View>
        <Tap onPress={() => seekBy(-10)} accessibilityRole="button" accessibilityLabel="Back 10 seconds" scale={0.88} style={{ width: 40, height: 46, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="replay-10" size={24} color={cream} />
        </Tap>
        <Tap
          onPress={() => {
            tick();
            toggle();
          }}
          accessibilityRole="button"
          accessibilityLabel={s.buffering ? 'Loading. Pause' : s.playing ? 'Pause' : s.failed ? 'Try again' : 'Play'}
          scale={0.88}
          style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
          {s.buffering ? <ActivityIndicator size={40} color={cream} style={StyleSheet.absoluteFill} /> : null}
          <Icon name={s.failed ? 'refresh' : s.playing ? 'pause' : 'play-arrow'} size={s.buffering ? 22 : 30} color={cream} filled />
        </Tap>
        <Tap onPress={() => seekBy(30)} accessibilityRole="button" accessibilityLabel="On 30 seconds" scale={0.88} style={{ width: 40, height: 46, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="forward-30" size={24} color={cream} />
        </Tap>
        {s.playing ? null : (
          <Tap
            onPress={() => {
              tick();
              stop();
            }}
            accessibilityRole="button"
            accessibilityLabel="Stop and put it away"
            scale={0.88}
            style={{ width: 40, height: 46, marginLeft: -6, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={22} color="rgba(251,243,226,0.72)" />
          </Tap>
        )}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, height: 2, width: `${Math.round(fractionOf(s) * 1000) / 10}%`, backgroundColor: 'rgba(251,243,226,0.7)' }} />
      </Tap>
    </Animated.View>
  );
}

/** Pages off the tabs where the mini player shows at the foot: everywhere one might look while listening, not the
 * reader or the player, and not a page for typing (its field and keyboard need the room). */
const WITH_MINI = new Set(['book', 'show', 'collection', 'kind', 'entry', 'shelf', 'downloads', 'mine', 'server', 'chart', 'stats', 'streak', 'goal', 'recap', 'profile', 'about', 'backup', 'sources', 'podcast-folder', 'summaries', 'summary', 'articles']);

export function PageMini() {
  const insets = useSafeAreaInsets();
  const segments = useSegments() as string[];
  if (!WITH_MINI.has(segments[0] ?? '')) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 4 }}>
      <MiniPlayer ink={C.deep} cream="#FBF3E2" />
    </View>
  );
}
