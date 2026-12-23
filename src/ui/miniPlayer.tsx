// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { Image } from 'expo-image';
import { useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, FadeOutDown, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { book as findBook } from '@/lib/catalog';
import { fractionOf, seekBy, stop, toggle, usePlayerQuiet, usePlayerWith } from '@/lib/player';
import { sized } from '@/lib/podcasts';
import { BookCover } from '@/ui/books';
import { Tap, TapCard, tick } from '@/ui/motion';
import { Icon, T, useMiniRoom } from '@/ui/parts';
import { C, R } from '@/ui/theme';

// What's playing, over the tab bar: its cover, title and part, a hairline of how far it has got, back 10 seconds, play
// or pause, and on 30 (as Pocket Casts and Audible have them).
// A tap opens the player. It shows whenever something has been put on, playing or paused, until it's stopped: while
// it's paused a cross beside Play stops it and puts it away (its place is kept). Off the
// tabs (a book, a show, Downloads, Stats) the same bar sits at the foot of the page (PageMini), as in Audible and the
// podcast apps, so what's playing can always be paused.

export const MINI_HEIGHT = 60;

export function MiniPlayer({ ink, light }: { ink: string; light: string }) {
  const router = useRouter();
  // Redrawn on play, pause and a new part; only its hairline follows the place.
  const s = usePlayerQuiet();
  // With large text, the skips step aside (they're in the player) so the title has room, and the words stop growing at
  // 1.5x: at 200% only "Alice's ..." was left (design review FINDING-027).
  const big = useWindowDimensions().fontScale >= 1.3;
  const item = s.item;
  if (!item) return null;
  const b = item.bookId ? findBook(item.bookId) : undefined;
  const part = item.tracks.length > 1 ? item.tracks[s.index]?.title : item.by;
  return (
    <Animated.View entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)} exiting={FadeOutDown.duration(160).reduceMotion(ReduceMotion.System)} style={{ marginBottom: 8 }}>
      <TapCard
        onPress={() => {
          tick();
          router.push('/player');
        }}
        accessibilityLabel={`${item.title}, ${part ?? ''}. Open the player`}
        scale={0.98}
        style={{ minHeight: MINI_HEIGHT, borderRadius: R.card, backgroundColor: ink, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 10, paddingRight: 6, overflow: 'hidden' }}>
        {/* Seen through to the card's own tap area, which lies behind. */}
        <View pointerEvents="none" style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {b ? <BookCover b={b} width={30} flat /> : item.art ? <Image source={{ uri: sized(item.art, 40) }} style={{ width: 40, height: 40, borderRadius: R.xs }} contentFit="cover" cachePolicy="memory-disk" /> : <View style={{ width: 30, height: 45, borderRadius: R.xs, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}><Icon name="podcasts" size={18} color={light} /></View>}
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="control" color={light} numberOfLines={1} maxFontSizeMultiplier={1.5}>
              {item.title}
            </T>
            <T v="small" color="rgba(251,243,226,0.62)" numberOfLines={1} maxFontSizeMultiplier={1.5}>
              {part ?? ''}
            </T>
          </View>
        </View>
        {big ? null : (
          <Tap onPress={() => seekBy(-10)} accessibilityRole="button" accessibilityLabel="Back 10 seconds" scale={0.88} style={{ width: 40, height: 46, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="replay-10" size={24} color={light} />
          </Tap>
        )}
        <Tap
          onPress={() => {
            tick();
            toggle();
          }}
          accessibilityRole="button"
          accessibilityLabel={s.buffering ? 'Loading. Pause' : s.playing ? 'Pause' : s.failed ? 'Try again' : 'Play'}
          scale={0.88}
          style={{ width: 46, height: 46, borderRadius: R.pill, backgroundColor: C.flame, alignItems: 'center', justifyContent: 'center' }}>
          {s.buffering ? <ActivityIndicator size={46} color={C.onFlame} style={StyleSheet.absoluteFill} /> : null}
          <Icon name={s.failed ? 'refresh' : s.playing ? 'pause' : 'play-arrow'} size={s.buffering ? 20 : 26} color={C.onFlame} filled />
        </Tap>
        {big ? null : (
          <Tap onPress={() => seekBy(30)} accessibilityRole="button" accessibilityLabel="On 30 seconds" scale={0.88} style={{ width: 40, height: 46, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="forward-30" size={24} color={light} />
          </Tap>
        )}
        {s.playing ? null : (
          <Animated.View entering={FadeIn.duration(120).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(100).reduceMotion(ReduceMotion.System)}>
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
          </Animated.View>
        )}
        <Hairline />
      </TapCard>
    </Animated.View>
  );
}

/** Pages off the tabs where the mini player shows at the foot: everywhere one might look while listening, not the
 * reader or the player, and not a page for typing (its field and keyboard need the room). */
const WITH_MINI = new Set(['book', 'likes', 'whats-new', 'credits', 'show', 'collection', 'kind', 'entry', 'shelf', 'downloads', 'mine', 'server', 'chart', 'stats', 'streak', 'goal', 'recap', 'profile', 'about', 'backup', 'sources', 'podcast-folder', 'summaries', 'articles']);

export function PageMini() {
  const insets = useSafeAreaInsets();
  const segments = useSegments() as string[];
  const room = useMiniRoom();
  if (!WITH_MINI.has(segments[0] ?? '')) return null;
  return (
    <>
      {/* Solid from the foot to the player's middle, so no sliver of the page shows under or beside it. */}
      {room ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: insets.bottom + 4 + MINI_HEIGHT / 2, backgroundColor: C.page }} /> : null}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 4 }}>
        <MiniPlayer ink={C.deep} light={C.cream} />
      </View>
    </>
  );
}

/** How far it has got: a hairline along the foot that runs at an even speed between the player's half-second reports,
 * as the player's own bar does, and moves quickly to a new place after a skip. Out of the layout, so only it is drawn. */
function Hairline() {
  // A thousandth at a time: the bar redraws when it would move a pixel, not at every report.
  const fraction = usePlayerWith((s) => Math.round(fractionOf(s) * 1000) / 1000);
  const at = useSharedValue(fraction);
  useEffect(() => {
    const jump = Math.abs(fraction - at.get()) > 0.01;
    at.set(withTiming(fraction, { duration: jump ? 180 : 500, easing: jump ? Easing.bezier(0.23, 1, 0.32, 1) : Easing.linear, reduceMotion: ReduceMotion.System }));
  }, [fraction, at]);
  // Slid in from the left (a transform), never re-laid out.
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${(at.get() - 1) * 100}%` }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: 'rgba(251,243,226,0.7)' }, style]} />;
}
