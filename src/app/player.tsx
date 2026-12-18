// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, PanResponder, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { book as findBook } from '@/lib/catalog';
import { SPEEDS, addClip, clipsOf, fractionOf, markHeard, play, playClip, queueClear, queueMove, queueRemove, removeClip, seekBy, seekTo, setRate, setSleep, skipTo, stop, toggle, usePlayer, usePlayerQuiet } from '@/lib/player';
import type { Clip, Playable } from '@/lib/player';
import { sized } from '@/lib/podcasts';
import { Backdrop } from '@/ui/podcast';
import { BookCover } from '@/ui/books';
import { Cover, artFor, tintOf, toneOf } from '@/ui/cover';
import { EASE_OUT, SheetBackdrop, SheetPressable, Tap, tick } from '@/ui/motion';
import { Icon, RoundButton, T } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { toast } from '@/ui/toast';
import { Track } from '@/ui/track';
import { PageStatus } from '@/ui/statusBar';
import { C, GUTTER, R } from '@/ui/theme';

// The player, as the audiobook and podcast apps have it: what's playing, large, on its book's own colour (the cover's
// tint, as on its page). The part's place with a slider; back 10 seconds, play, on 30; the part before and after.
// Under them a row of tools: the speed (any speed from half to three times), a sleep timer, the chapters, bookmarks
// for moments to come back to, Up next, and Stop, in reach of the thumb. Going to the book or show, an episode's
// notes and marking it played live in the menu at the top. The lock screen and notification carry the controls.

const clock = (secs: number) => {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};

/** "7 h 20 min", "45 min". */
const leftLabel = (secs: number) => {
  const m = Math.round(secs / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.max(1, m)} min`;
};

/** "1.2×", ".8×". */
const speedLabel = (r: number) => `${String(Math.round(r * 10) / 10).replace(/^0\./, '.')}×`;

const SLEEPS: { label: string; v: number | 'part' | null }[] = [
  { label: 'Off', v: null },
  { label: '5 minutes', v: 5 },
  { label: '10 minutes', v: 10 },
  { label: '15 minutes', v: 15 },
  { label: '30 minutes', v: 30 },
  { label: '45 minutes', v: 45 },
  { label: '1 hour', v: 60 },
  { label: 'End of this part', v: 'part' },
];

export default function PlayerPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // The page redraws when what plays or how changes; the place in the part (twice a second) redraws only the pieces
  // that show it (PlaceBar, TimeLeft).
  const s = usePlayerQuiet();
  const [sheet, setSheet] = useState<null | 'parts' | 'sleep' | 'speed' | 'clips' | 'notes' | 'more' | 'queue'>(null);
  // The height the artwork has, once the page is laid out.
  const [room, setRoom] = useState(0);
  // The page scrolls only when it's taller than the screen (very large type): a ScrollView with nothing to scroll still
  // takes a downward drag on Android, and the pull that closes the player never comes.
  const [box, setBox] = useState({ view: 0, content: 0 });
  const item = s.item;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Pulled down from anywhere (not the slider, not while the page is scrolled), the player follows the finger and goes
  // when let go far enough or with a flick, as the mini players of Spotify and Apple Podcasts do; short of that it
  // settles back. The page under it shows as it goes (the player is a see-through layer: app/_layout.tsx).
  const drag = useSharedValue(0);
  const scrollTop = useSharedValue(0);
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }] }));
  const [pull] = useState(() => {
    const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
    const back = () => drag.set(withSpring(0, { duration: 300, dampingRatio: 0.85, reduceMotion: ReduceMotion.System }));
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => scrollTop.get() <= 0 && g.dy > 10 && g.dy > Math.abs(g.dx) * 1.6,
      onPanResponderMove: (_e, g) => drag.set(Math.max(0, g.dy)),
      onPanResponderRelease: (_e, g) => {
        if (g.dy > 140 || (g.vy > 0.8 && g.dy > 24)) {
          drag.set(
            withTiming(height, { duration: Math.max(140, Math.min(260, (height - g.dy) / Math.max(1.2, g.vy))), easing: EASE_OUT, reduceMotion: ReduceMotion.Never }, (done) => {
              if (done) scheduleOnRN(leave);
            }),
          );
        } else back();
      },
      onPanResponderTerminate: back,
      onPanResponderTerminationRequest: () => false,
    });
  });
  if (!item) {
    return (
      <View style={{ flex: 1, backgroundColor: C.deep, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <T v="body" color={C.white}>
          Nothing is playing.
        </T>
        <RoundButton name="close" label="Close" glass onPress={close} />
      </View>
    );
  }
  const b = item.bookId ? findBook(item.bookId) : undefined;
  // A book's page colour, or a show's (as on its page).
  const bg = tintOf(b ? toneOf(b.art, b.cover) : artFor(item.by));
  // An episode's or the reader's own audiobook's picture, blurred behind the player (a library book keeps its colour).
  const blur = !b && item.art ? item.art : undefined;
  const part = item.tracks[s.index];
  const many = item.tracks.length > 1;
  // A square picture as wide as the page allows, a book's cover (2 by 3) as tall: both inside the room left.
  const square = Math.max(160, Math.min(width - GUTTER * 2, room));
  const tall = Math.max(110, Math.min(width - GUTTER * 2, Math.round(room / 1.5)));
  const dim = 'rgba(255,255,255,0.74)';
  const sleepOn = s.sleep !== null;
  const sleepLeft = s.sleepLeft;
  const button = { width: 56, height: 56, alignItems: 'center' as const, justifyContent: 'center' as const };
  const clips = clipsOf(item.key);
  const from = item.kind === 'episode' ? 'Podcast' : item.key.startsWith('abs:') ? 'Your library' : 'Audiobook';
  // Leave the player for the book's or the show's page.
  const goTo = (path: string) => {
    setSheet(null);
    close();
    setTimeout(() => router.push(path as never), 0);
  };
  const where = b ? `/book/${b.id}` : item.showId ? `/show/${item.showId}` : null;
  const mark = () => {
    tick();
    const c = addClip();
    if (c) toast(`Bookmarked at ${clock(c.time)}${many ? ` in part ${c.index + 1}` : ''}`, { label: 'See all', run: () => setSheet('clips') }, 'bookmark');
  };

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: C.stage, overflow: 'hidden' }, dragStyle]} {...pull.panHandlers}>
      {blur ? (
        <Backdrop uri={blur} bg={bg} />
      ) : (
        // The stage, lit from above in the book's colour (DESIGN.md: listening is on the stage).
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="lamp" cx="50%" cy="24%" rx="85%" ry="48%">
              <Stop offset="0" stopColor={bg} stopOpacity={0.85} />
              <Stop offset="0.55" stopColor={bg} stopOpacity={0.28} />
              <Stop offset="1" stopColor={bg} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#lamp)" />
        </Svg>
      )}
      {/* A shade deepening towards the controls, so white type reads on any picture, a white cover's too. */}
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity={blur ? 0.18 : 0} />
            <Stop offset="0.45" stopColor="#000" stopOpacity={blur ? 0.3 : 0.06} />
            <Stop offset="1" stopColor="#000" stopOpacity={blur ? 0.58 : 0.3} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shade)" />
      </Svg>
      <PageStatus look="light" />
      <ScrollView
        style={{ marginTop: insets.top, marginBottom: insets.bottom }}
        contentContainerStyle={{ flexGrow: 1, paddingTop: 8, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
        scrollEnabled={box.content > box.view + 1}
        onLayout={(e) => setBox((b) => ({ ...b, view: e.nativeEvent.layout.height }))}
        onContentSizeChange={(_w, h) => setBox((b) => ({ ...b, content: h }))}
        onScroll={(e) => scrollTop.set(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={32}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 }}>
          <RoundButton name="keyboard-arrow-down" label="Close the player" glass onPress={close} />
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
            <T v="metaM" color={dim} numberOfLines={1}>
              {from}
            </T>
          </View>
          <RoundButton name="more-horiz" label="More" glass onPress={() => setSheet('more')} />
        </View>

        {/* The artwork takes the room the controls leave, as Apple Podcasts and Spotify frame it. */}
        <View style={{ flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center', paddingVertical: 20 }} onLayout={(e) => setRoom(Math.round(e.nativeEvent.layout.height - 40))}>
          {!room ? null : b ? (
            <BookCover b={b} width={tall} />
          ) : item.art ? (
            <Image source={{ uri: item.art }} style={{ width: square, height: square, borderRadius: R.card }} contentFit="cover" cachePolicy="memory-disk" transition={150} />
          ) : item.key.startsWith('my:') ? (
            // The reader's own audiobook without a picture: a designed cover, as the library's books have.
            <Cover width={tall} title={item.title} author={item.by} art={artFor(item.title)} />
          ) : (
            <View style={{ width: square, height: square, borderRadius: R.card, backgroundColor: 'rgba(255,255,255,0.1)' }} />
          )}
        </View>

        <View style={{ paddingHorizontal: GUTTER, gap: 4 }}>
          <T v="title" color={C.white} numberOfLines={2} accessibilityRole="header">
            {item.title}
          </T>
          <T v="bodyM" color={dim} numberOfLines={1}>
            {item.credit && item.credit !== item.by ? `${item.by} · ${item.credit}` : item.by}
          </T>
          {many && part ? (
            <T v="meta" color={dim} numberOfLines={1} style={{ marginTop: 4 }}>
              {[`${s.index + 1} of ${item.tracks.length}: ${part.title}`].join('')}
            </T>
          ) : null}
          {many ? <TimeLeft color={dim} /> : null}
        </View>

        <PlaceBar color={dim} />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14 }}>
          {many ? (
            <Tap onPress={() => skipTo(s.index - 1)} disabled={s.index === 0} accessibilityRole="button" accessibilityLabel="The part before" scale={0.88} style={[button, { opacity: s.index === 0 ? 0.35 : 1 }]}>
              <Icon name="skip-previous" size={32} color={C.white} filled />
            </Tap>
          ) : null}
          <Tap onPress={() => seekBy(-10)} accessibilityRole="button" accessibilityLabel="Back 10 seconds" scale={0.88} style={button}>
            <Icon name="replay-10" size={34} color={C.white} />
          </Tap>
          <Tap
            onPress={() => {
              tick();
              toggle();
            }}
            accessibilityRole="button"
            accessibilityLabel={s.buffering ? 'Loading. Pause' : s.playing ? 'Pause' : s.failed ? 'Try again' : 'Play'}
            scale={0.92}
            style={{ width: 78, height: 78, borderRadius: R.pill, backgroundColor: C.flame, alignItems: 'center', justifyContent: 'center', marginHorizontal: 8 }}>
            {s.buffering ? <ActivityIndicator size={74} color={C.onFlame} style={StyleSheet.absoluteFill} /> : null}
            <Icon name={s.failed ? 'refresh' : s.playing ? 'pause' : 'play-arrow'} size={s.buffering ? 34 : 44} color={C.onFlame} filled />
          </Tap>
          <Tap onPress={() => seekBy(30)} accessibilityRole="button" accessibilityLabel="On 30 seconds" scale={0.88} style={button}>
            <Icon name="forward-30" size={34} color={C.white} />
          </Tap>
          {many ? (
            <Tap onPress={() => skipTo(s.index + 1)} disabled={s.index >= item.tracks.length - 1} accessibilityRole="button" accessibilityLabel="The next part" scale={0.88} style={[button, { opacity: s.index >= item.tracks.length - 1 ? 0.35 : 1 }]}>
              <Icon name="skip-next" size={32} color={C.white} filled />
            </Tap>
          ) : null}
        </View>
        {/* Always there, so the buttons under it don't jump when it comes and goes. */}
        <T v="small" color={dim} style={{ textAlign: 'center', marginTop: 6 }} accessibilityLiveRegion="polite">
          {s.failed ? 'This part didn’t come. Tap play to try again.' : s.buffering ? 'Loading…' : ' '}
        </T>

        <View style={{ flexDirection: 'row', justifyContent: 'space-evenly', marginTop: 18, paddingHorizontal: 10 }}>
          <Tool icon="speed" label={speedLabel(s.rate)} a11y={`Speed ${s.rate} times. Change it`} on={s.rate !== 1} onPress={() => setSheet('speed')} />
          <Tool icon="bedtime" label={sleepOn ? (sleepLeft ? `${sleepLeft} min` : 'End') : 'Sleep'} a11y="Sleep timer" on={sleepOn} onPress={() => setSheet('sleep')} />
          {many ? <Tool icon="format-list-bulleted" label="Chapters" a11y="All the chapters" onPress={() => setSheet('parts')} /> : null}
          <Tool icon="bookmark-add" label="Bookmark" a11y="Bookmark this moment" onPress={mark} onLongPress={() => setSheet('clips')} />
          {item.kind === 'episode' || s.queue.length ? <Tool icon="queue-music" label={s.queue.length ? `Up next ${s.queue.length}` : 'Up next'} a11y={`Up next: ${s.queue.length || 'nothing yet'}`} on={s.queue.length > 0} onPress={() => setSheet('queue')} /> : null}
          <Tool
            icon="stop-circle"
            label="Stop"
            a11y="Stop and close the player"
            onPress={() => {
              tick();
              stop();
              close();
            }}
          />
        </View>
        {clips.length ? (
          <Tap onPress={() => setSheet('clips')} accessibilityRole="button" scale={0.97} style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, marginTop: 10 }}>
            <Icon name="bookmarks" size={16} color={dim} />
            <T v="metaM" color={dim}>
              {`${clips.length} ${clips.length === 1 ? 'bookmark' : 'bookmarks'}`}
            </T>
            <Icon name="chevron-right" size={16} color={dim} />
          </Tap>
        ) : null}

      </ScrollView>

      <Modal visible={!!sheet} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setSheet(null)}>
        <SheetBackdrop onPress={() => setSheet(null)} accessibilityLabel="Close">
          <SheetPressable style={{ backgroundColor: C.page, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, maxHeight: '78%', paddingBottom: insets.bottom + 16 }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: C.line, marginTop: 10, marginBottom: 10 }} />
            {sheet === 'more' ? null : (
              <T v="section" style={{ paddingHorizontal: GUTTER, marginBottom: 6 }}>
                {SHEET_TITLES[sheet ?? 'parts']}
              </T>
            )}
            <ScrollView>
              {sheet === 'more' ? (
                <>
                  {where ? <Row icon={b ? 'menu-book' : 'podcasts'} label={b ? 'Go to the book' : 'Go to the show'} onPress={() => goTo(where)} /> : null}
                  {item.about ? <Row icon="notes" label="Episode notes" onPress={() => setSheet('notes')} /> : null}
                  <Row icon="bookmarks" label={clips.length ? `Bookmarks (${clips.length})` : 'Bookmarks'} onPress={() => setSheet('clips')} />
                  <Row icon="queue-music" label={s.queue.length ? `Up next (${s.queue.length})` : 'Up next'} onPress={() => setSheet('queue')} />
                  {item.kind === 'episode' ? (
                    <Row
                      icon="check-circle-outline"
                      label="Mark as played"
                      onPress={() => {
                        tick();
                        const key = item.key;
                        const next = s.queue[0];
                        setSheet(null);
                        stop();
                        markHeard([key], true);
                        // On to Up next, as at an episode's end.
                        if (next) play(next);
                        else close();
                      }}
                    />
                  ) : null}
                  <Row
                    icon="stop-circle"
                    label="Stop and close the player"
                    onPress={() => {
                      tick();
                      setSheet(null);
                      stop();
                      close();
                    }}
                  />
                </>
              ) : sheet === 'queue' ? (
                <Queue
                  queue={s.queue}
                  onPlay={(q) => {
                    tick();
                    setSheet(null);
                    play(q);
                  }}
                />
              ) : sheet === 'speed' ? (
                <SpeedPicker rate={s.rate} />
              ) : sheet === 'notes' ? (
                <View style={{ paddingHorizontal: GUTTER, paddingBottom: 8, gap: 8 }}>
                  <T v="label">{item.title}</T>
                  {item.date ? (
                    <T v="meta" color={C.mute}>
                      {new Date(item.date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}
                    </T>
                  ) : null}
                  <T v="body" color={C.ink2} selectable>
                    {item.about}
                  </T>
                </View>
              ) : sheet === 'clips' ? (
                <Clips
                  clips={clips}
                  partTitle={(c) => (many ? item.tracks[c.index]?.title : undefined)}
                  onPlay={(c) => {
                    tick();
                    playClip(c);
                    setSheet(null);
                  }}
                  onRemove={(c) => {
                    tick();
                    removeClip(c.at);
                  }}
                  onAdd={mark}
                />
              ) : sheet === 'sleep'
                ? SLEEPS.map((o) => {
                    const on = o.v === null ? !sleepOn : o.v === 'part' ? s.sleep === 'part' : false;
                    return (
                      <Tap
                        key={o.label}
                        onPress={() => {
                          tick();
                          setSleep(o.v);
                          setSheet(null);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        scale={0.99}
                        style={styles.row}>
                        <T v={on ? 'label' : 'body'} style={{ flex: 1 }}>
                          {o.v === 'part' && !many ? (item.kind === 'episode' ? 'End of this episode' : 'At the end') : o.label}
                        </T>
                        {on ? <Icon name="check" size={20} color={C.ink} /> : null}
                      </Tap>
                    );
                  })
                : item.tracks.map((t, i) => {
                    const on = i === s.index;
                    return (
                      <Tap
                        key={`${i}`}
                        onPress={() => {
                          tick();
                          skipTo(i);
                          setSheet(null);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        scale={0.99}
                        style={styles.row}>
                        <T v="small" color={C.mute} style={{ width: 28 }}>
                          {String(i + 1)}
                        </T>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <T v={on ? 'label' : 'body'} numberOfLines={2}>
                            {t.title}
                          </T>
                          {t.by ? (
                            <T v="small" color={C.mute} numberOfLines={1}>
                              {t.by}
                            </T>
                          ) : null}
                        </View>
                        <T v="small" color={C.mute}>
                          {t.secs ? clock(t.secs) : ''}
                        </T>
                      </Tap>
                    );
                  })}
            </ScrollView>
          </SheetPressable>
        </SheetBackdrop>
      </Modal>
    </Animated.View>
  );
}

const SHEET_TITLES = { parts: 'Chapters', sleep: 'Sleep timer', speed: 'Speed', clips: 'Bookmarks', notes: 'Episode notes', queue: 'Up next', more: '' };

/** One of the tools under the controls: an icon over its name, white when it's set. */
function Tool({ icon, label, a11y, on, onPress, onLongPress }: { icon: IconName; label: string; a11y: string; on?: boolean; onPress: () => void; onLongPress?: () => void }) {
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={a11y} scale={0.92} style={{ minWidth: 56, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 5 }}>
      <View style={{ width: 44, height: 36, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.flame : 'rgba(255,255,255,0.14)' }}>
        <Icon name={icon} size={21} color={on ? C.onFlame : C.white} fixed />
      </View>
      {/* Five or six names in one row: they grow a little with the phone's text, then hold, or they ran together. */}
      <T v="small" color={on ? C.white : 'rgba(255,255,255,0.78)'} numberOfLines={1} maxFontSizeMultiplier={1.15}>
        {label}
      </T>
    </Tap>
  );
}

/** A row of the menu. */
function Row({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" scale={0.99} style={styles.row}>
      <Icon name={icon} size={22} color={C.ink} />
      <T v="body" style={{ flex: 1 }}>
        {label}
      </T>
    </Tap>
  );
}

const STEP = 0.1;
const SLOWEST = 0.5;
const FASTEST = 3;

/** Any speed from half to three times, a tenth at a time, and the usual ones a tap away. */
function SpeedPicker({ rate }: { rate: number }) {
  const to = (r: number) => {
    tick();
    setRate(Math.round(Math.max(SLOWEST, Math.min(FASTEST, r)) * 10) / 10);
  };
  const round = { width: 56, height: 56, borderRadius: R.pill, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: C.band };
  return (
    <View style={{ paddingHorizontal: GUTTER, paddingBottom: 8, gap: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Tap onPress={() => to(rate - STEP)} disabled={rate <= SLOWEST} accessibilityRole="button" accessibilityLabel="Slower" scale={0.9} style={[round, { opacity: rate <= SLOWEST ? 0.4 : 1 }]}>
          <Icon name="remove" size={26} color={C.ink} />
        </Tap>
        <T v="numeral" style={{ fontSize: 48, lineHeight: 54 }} accessibilityLiveRegion="polite">
          {speedLabel(rate)}
        </T>
        <Tap onPress={() => to(rate + STEP)} disabled={rate >= FASTEST} accessibilityRole="button" accessibilityLabel="Faster" scale={0.9} style={[round, { opacity: rate >= FASTEST ? 0.4 : 1 }]}>
          <Icon name="add" size={26} color={C.ink} />
        </Tap>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        {SPEEDS.map((v) => {
          const on = Math.abs(v - rate) < 0.01;
          return (
            <Tap key={v} onPress={() => to(v)} accessibilityRole="button" accessibilityState={{ selected: on }} scale={0.94} style={{ minHeight: 40, minWidth: 58, paddingHorizontal: 12, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : C.band }}>
              <T v="control" color={on ? C.onInk : C.ink}>
                {speedLabel(v)}
              </T>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

/** The moments marked in what's playing: each plays from its moment, and goes with a tap on its cross. */
function Clips({ clips, partTitle, onPlay, onRemove, onAdd }: { clips: Clip[]; partTitle: (c: Clip) => string | undefined; onPlay: (c: Clip) => void; onRemove: (c: Clip) => void; onAdd: () => void }) {
  return (
    <View>
      {clips.length ? null : (
        <T v="body" color={C.mute} style={{ paddingHorizontal: GUTTER, paddingBottom: 12 }}>
          Bookmark a moment to come back to it, as you would a page.
        </T>
      )}
      {clips.map((c) => (
        <View key={c.at} style={styles.row}>
          <Tap onPress={() => onPlay(c)} accessibilityRole="button" accessibilityLabel={`Play from ${clock(c.time)}`} scale={0.99} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
            <Icon name="play-circle-outline" size={24} color={C.ink} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="label">{clock(c.time)}</T>
              {partTitle(c) ? (
                <T v="small" color={C.mute} numberOfLines={1}>
                  {partTitle(c)}
                </T>
              ) : null}
            </View>
          </Tap>
          <Tap onPress={() => onRemove(c)} accessibilityRole="button" accessibilityLabel={`Remove the bookmark at ${clock(c.time)}`} scale={0.9} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={20} color={C.mute} />
          </Tap>
        </View>
      ))}
      <Tap onPress={onAdd} accessibilityRole="button" scale={0.98} style={[styles.row, { borderBottomWidth: 0 }]}>
        <Icon name="bookmark-add" size={22} color={C.ink} />
        <T v="label" style={{ flex: 1 }}>
          Bookmark this moment
        </T>
      </Tap>
    </View>
  );
}

/** Up next: what plays after this, in order. Each plays now with a tap, moves up or down, or comes out. */
function Queue({ queue, onPlay }: { queue: Playable[]; onPlay: (q: Playable) => void }) {
  const small = { width: 40, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const };
  if (!queue.length) {
    return (
      <T v="body" color={C.mute} style={{ paddingHorizontal: GUTTER, paddingBottom: 12 }}>
        Nothing yet. Press and hold an episode for Play next or Play last, and it plays when this one ends.
      </T>
    );
  }
  return (
    <View>
      {queue.map((q, i) => (
        <View key={q.key} style={[styles.row, { gap: 4, paddingRight: 8 }]}>
          <Tap onPress={() => onPlay(q)} accessibilityRole="button" accessibilityLabel={`Play ${q.title} now`} scale={0.99} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
            {q.art ? <Image source={{ uri: sized(q.art, 44) }} style={{ width: 44, height: 44, borderRadius: R.xs, backgroundColor: C.band }} contentFit="cover" cachePolicy="memory-disk" /> : <View style={{ width: 44, height: 44, borderRadius: R.xs, backgroundColor: C.band }} />}
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="control" numberOfLines={2}>
                {q.title}
              </T>
              <T v="small" color={C.mute} numberOfLines={1}>
                {q.by}
              </T>
            </View>
          </Tap>
          <Tap onPress={() => queueMove(q.key, -1)} disabled={i === 0} accessibilityRole="button" accessibilityLabel="Move up" scale={0.9} style={[small, { opacity: i === 0 ? 0.3 : 1 }]}>
            <Icon name="keyboard-arrow-up" size={22} color={C.ink} />
          </Tap>
          <Tap onPress={() => queueMove(q.key, 1)} disabled={i === queue.length - 1} accessibilityRole="button" accessibilityLabel="Move down" scale={0.9} style={[small, { opacity: i === queue.length - 1 ? 0.3 : 1 }]}>
            <Icon name="keyboard-arrow-down" size={22} color={C.ink} />
          </Tap>
          <Tap onPress={() => queueRemove(q.key)} accessibilityRole="button" accessibilityLabel={`Take ${q.title} out of Up next`} scale={0.9} style={small}>
            <Icon name="close" size={20} color={C.mute} />
          </Tap>
        </View>
      ))}
      <Tap onPress={queueClear} accessibilityRole="button" scale={0.98} style={[styles.row, { borderBottomWidth: 0 }]}>
        <Icon name="clear-all" size={22} color={C.ink} />
        <T v="label" style={{ flex: 1 }}>
          Clear Up next
        </T>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: GUTTER, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
});

/** The place in the part: the wave to drag, and the time gone and to go. Its own piece, redrawn with every report of the
 * player while the rest of the page stays as it is. */
function PlaceBar({ color }: { color: string }) {
  const s = usePlayer();
  const [scrub, setScrub] = useState<number | null>(null);
  const dur = s.duration || s.item?.tracks[s.index]?.secs || 0;
  const time = scrub != null ? scrub * dur : s.time;
  return (
        <View style={{ paddingHorizontal: GUTTER, marginTop: 16 }}>
      <Track
        value={dur ? time / dur : 0}
        label="Place in this part"
        step={0.01}
        look={{ rail: 'rgba(246,239,230,0.26)', fill: C.flame, ring: C.cream, thick: 4, knob: 18, wave: true }}
        playing={s.playing && !s.buffering}
        onMove={setScrub}
        onDone={(v) => {
          setScrub(null);
          seekTo(v * dur);
        }}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T v="small" color={color}>
          {clock(time)}
        </T>
        <T v="small" color={color}>
          {`−${clock(dur - time)}`}
        </T>
      </View>
    </View>
  );
}

/** Time left in the whole book at the chosen speed, and how much is heard, as the audiobook apps show it. */
function TimeLeft({ color }: { color: string }) {
  const s = usePlayer();
  const item = s.item;
  if (!item) return null;
  const dur = s.duration || item.tracks[s.index]?.secs || 0;
  const left = (item.tracks.slice(s.index + 1).reduce((a, t) => a + t.secs, 0) + Math.max(0, dur - s.time)) / (s.rate || 1);
  if (left <= 60) return null;
  return (
    <T v="meta" color={color} numberOfLines={1}>
      {`${leftLabel(left)} left${s.rate !== 1 ? ` at ${speedLabel(s.rate)}` : ''} · ${Math.round(fractionOf(s) * 100)}% heard`}
    </T>
  );
}
