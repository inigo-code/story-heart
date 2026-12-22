// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useRouter } from 'expo-router';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { book as findBook, canRead } from '@/lib/catalog';
import { SHELVES, entry, percentOf, putBack, remove, shelve, useDiary } from '@/lib/diary';
import type { BookRef, Entry, Shelf } from '@/lib/diary';

import { openLog } from './log';
import { RefCover, artOf, refTint } from './refCover';
import { EASE_OUT, SheetBackdrop, SheetModal, SheetPressable, Tap, tick } from './motion';
import { Icon, T } from './parts';
import type { IconName } from './parts';
import { C, GUTTER, PLANK, R, lift } from './theme';
import { toast } from './toast';

// The diary's pieces: a book's cover whatever its source, the shelf sheet (Story Heart's own: three books stood side
// by side, and the one you pick slides onto its shelf), the Continue card and a shelf's tile.

export { RefCover, artOf, refTint };

const RM = ReduceMotion.System;

export const SHELF_ICON: Record<Shelf, IconName> = { want: 'bookmark', reading: 'auto-stories', read: 'task-alt' };
export const shelfName = (s: Shelf) => SHELVES.find((x) => x.id === s)!.label;

// Listened further than read, it says heard (design review FINDING-022: Home said "62% read" of a book only listened to,
// while its page's Continue gave the place in the text, 4%).
export const progressLine = (e: Entry) =>
  e.shelf === 'read' ? 'Finished' : e.percent > 0 && e.heard !== undefined && e.heard >= e.percent - 0.005 ? `${percentOf(e.percent)}% heard` : e.page && e.book.pages ? `Page ${e.page.toLocaleString('en-IN')} of ${e.book.pages.toLocaleString('en-IN')}` : e.percent > 0 ? `${percentOf(e.percent)}% read` : 'Not started';

// ---- The shelf sheet, opened from anywhere with `chooseShelf(book)`. ----

let asking: BookRef | null = null;
const listeners = new Set<() => void>();
export function chooseShelf(b: BookRef) {
  asking = b;
  listeners.forEach((l) => l());
}
function close() {
  asking = null;
  listeners.forEach((l) => l());
}

/** One shelf choice: a standing book whose spine carries the shelf's mark. The chosen one lifts and fills. */
function ShelfBook({ s, on, onPress, i }: { s: (typeof SHELVES)[number]; on: boolean; onPress: () => void; i: number }) {
  const t = useSharedValue(0);
  const pick = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    t.set(withDelay(40 + i * 45, withSpring(1, { duration: 360, dampingRatio: 0.85, reduceMotion: RM })));
  }, [i, t]);
  useEffect(() => {
    pick.set(withSpring(on ? 1 : 0, { duration: 260, dampingRatio: 0.8, reduceMotion: RM }));
  }, [on, pick]);
  const a = useAnimatedStyle(() => ({ opacity: t.get(), transform: [{ translateY: (1 - t.get()) * 40 - pick.get() * 10 }, { rotate: `${(1 - t.get()) * (i - 1) * 8}deg` }] }));
  const heights = [148, 164, 140];
  return (
    <Animated.View style={[{ flex: 1 }, a]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        accessibilityLabel={s.label}
        style={({ pressed }) => ({
          height: heights[i],
          borderRadius: R.sm,
          borderTopRightRadius: R.md,
          borderBottomRightRadius: R.md,
          backgroundColor: on ? C.ink : pressed ? C.press : C.band,
          paddingHorizontal: 14,
          paddingTop: 28,
          paddingBottom: 24,
          justifyContent: 'space-between',
          overflow: 'hidden',
        })}>
        {/* The spine's bands, like a cloth binding. */}
        {[8, 14].map((y) => (
          <View key={`t${y}`} style={[styles.band, { top: y, backgroundColor: on ? 'rgba(255,255,255,0.22)' : C.line }]} />
        ))}
        {[8, 14].map((y) => (
          <View key={`b${y}`} style={[styles.band, { bottom: y, backgroundColor: on ? 'rgba(255,255,255,0.22)' : C.line }]} />
        ))}
        <Icon name={SHELF_ICON[s.id]} size={26} color={on ? C.flame : C.ink} filled={on} />
        <T v="label" color={on ? C.onInk : C.ink} style={{ fontSize: 15, lineHeight: 19 }}>
          {s.label}
        </T>
      </Pressable>
    </Animated.View>
  );
}

function Sheet({ b }: { b: BookRef }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { get } = useDiary();
  const e = get(b.key);
  const pick = (s: Shelf) => {
    tick();
    const was = e?.shelf;
    // Already there: the sheet just closes.
    if (was === s) return void setTimeout(close, 160);
    const before = e;
    shelve(b, s);
    setTimeout(close, 260);
    if (s === 'read') setTimeout(() => openLog(b.key, true), 520);
    // A book moved by a slip goes back with its place, dates and stars as they were.
    if (before) toast(`Moved to ${shelfName(s)}`, { label: 'Undo', run: () => putBack(before) }, SHELF_ICON[s]);
    else toast(`On ${shelfName(s)}`, { label: 'Open', run: () => router.push({ pathname: '/entry/[id]', params: { id: b.key } }) }, SHELF_ICON[s]);
  };
  return (
    <SheetPressable style={{ backgroundColor: C.page, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: 10, paddingBottom: insets.bottom + 22 }}>
      <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 16 }} />
      <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: GUTTER, alignItems: 'center' }}>
        <RefCover b={b} width={46} />
        <View style={{ flex: 1 }}>
          <T v="label" numberOfLines={2}>
            {b.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {[b.authors, b.year].filter(Boolean).join(' · ')}
          </T>
        </View>
      </View>
      <T v="section" style={{ paddingHorizontal: GUTTER, marginTop: 20 }} accessibilityRole="header">
        {e ? 'Move it to' : 'Put it on a shelf'}
      </T>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, marginTop: 14, alignItems: 'flex-end' }}>
        {SHELVES.map((s, i) => (
          <ShelfBook key={s.id} s={s} i={i} on={e?.shelf === s.id} onPress={() => pick(s.id)} />
        ))}
      </View>
      <View style={{ ...PLANK, marginHorizontal: GUTTER - 8 }} />
      {e ? (
        <Pressable
          onPress={() => {
            tick();
            const undo = remove(e.id);
            close();
            toast('Taken off your shelves', { label: 'Undo', run: undo }, 'delete-outline' as IconName);
          }}
          accessibilityRole="button"
          style={({ pressed }) => ({ marginTop: 18, marginHorizontal: GUTTER, minHeight: 48, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.press : 'transparent' })}>
          <T v="label" color={C.ink2}>
            Take it off my shelves
          </T>
        </Pressable>
      ) : null}
    </SheetPressable>
  );
}

/** Mounted once at the root. */
export function ShelfSheetHost() {
  const b = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => asking,
    () => asking,
  );
  return (
    <SheetModal visible={!!b} onRequestClose={close}>
      <SheetBackdrop onPress={close} accessibilityLabel="Close">
        {b ? <Sheet b={b} /> : null}
      </SheetBackdrop>
    </SheetModal>
  );
}

/** A round add button for a result row: a plus, or the shelf's mark once the book is on one. */
export function ShelfButton({ b, onLight = true }: { b: BookRef; onLight?: boolean }) {
  const { get } = useDiary();
  const e = get(b.key);
  const pop = useSharedValue(1);
  const shelf = e?.shelf;
  const was = useRef(shelf);
  useEffect(() => {
    // A little pop when the book lands on (or leaves) a shelf: not when the page first draws it.
    if (was.current === shelf) return;
    was.current = shelf;
    pop.set(withSequence(withTiming(0.9, { duration: 90, easing: EASE_OUT, reduceMotion: RM }), withSpring(1, { duration: 320, dampingRatio: 0.65, reduceMotion: RM })));
  }, [shelf, pop]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  return (
    <Tap
      onPress={() => chooseShelf(b)}
      accessibilityRole="button"
      accessibilityLabel={e ? `On ${shelfName(e.shelf)}. Change shelf` : `Add ${b.title} to a shelf`}
      scale={0.9}
      hitSlop={6}>
      <Animated.View
        style={[
          { width: 40, height: 40, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: e ? C.ink : onLight ? C.band : 'rgba(255,255,255,0.18)' },
          a,
        ]}>
        <Icon name={e ? SHELF_ICON[e.shelf] : 'add'} size={21} color={e ? C.flame : onLight ? C.ink : C.white} filled={!!e} />
      </Animated.View>
    </Tap>
  );
}

// ---- Home's Continue card and a shelf's tile. ----

/** A book being read: its cover over a card in its colour, with how far along and a bar that fills on arrival. */
/** Open a book being read where the reader left it: a free book with a copy to read goes straight into the reader;
 * any other opens its diary page to update. */
export function openContinue(router: { push: (to: never) => void }, e: Entry) {
  const free = e.book.freeId ? findBook(e.book.freeId) : undefined;
  if (free && canRead(free)) router.push({ pathname: '/read/[id]', params: { id: e.book.freeId! } } as never);
  else router.push({ pathname: '/entry/[id]', params: { id: e.id } } as never);
}

export function ContinueCard({ e, width }: { e: Entry; width: number }) {
  const router = useRouter();
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withDelay(120, withTiming(e.percent, { duration: 600, easing: EASE_OUT, reduceMotion: RM })));
  }, [e.percent, fill]);
  const bar = useAnimatedStyle(() => ({ width: `${Math.max(0.03, fill.get()) * 100}%` }));
  // A free book with a copy to read opens straight into the reader; any other book opens its diary page to update.
  const free = e.book.freeId ? findBook(e.book.freeId) : undefined;
  const readable = !!free && canRead(free);
  const open = () => (readable ? router.push({ pathname: '/read/[id]', params: { id: e.book.freeId! } }) : router.push({ pathname: '/entry/[id]', params: { id: e.id } }));
  // The hero of Home (DESIGN.md): the cover big on the stage, the way through in orange.
  return (
    <Tap onPress={open} accessibilityRole="button" accessibilityLabel={`${e.book.title}. ${progressLine(e)}`} scale={0.98} style={[{ width, borderRadius: R.hero, backgroundColor: C.stage, padding: 16, flexDirection: 'row', gap: 16, overflow: 'hidden' }, lift]}>
      <RefCover b={e.book} width={100} />
      <View style={{ flex: 1, justifyContent: 'space-between', gap: 12 }}>
        <View>
          <T v="section" color={C.cream} numberOfLines={3} style={{ fontSize: 20, lineHeight: 25 }}>
            {e.book.title}
          </T>
          <T v="meta" color={C.cream2} numberOfLines={1} style={{ marginTop: 3 }}>
            {e.book.authors}
          </T>
        </View>
        <View style={{ gap: 7 }}>
          <T v="meta" color={C.cream2} numberOfLines={1}>
            {progressLine(e)}
          </T>
          <View style={{ height: 5, borderRadius: R.pill, backgroundColor: 'rgba(246,239,230,0.16)', overflow: 'hidden' }}>
            <Animated.View style={[{ height: 5, borderRadius: R.pill, backgroundColor: C.flame }, bar]} />
          </View>
          <View style={{ height: 40, borderRadius: R.pill, backgroundColor: C.flame, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 5 }}>
            <Icon name={readable ? 'menu-book' : 'edit-note'} size={18} color={C.onFlame} filled />
            <T v="control" color={C.onFlame} numberOfLines={1}>
              {readable ? 'Continue' : 'Update'}
            </T>
          </View>
        </View>
      </View>
    </Tap>
  );
}

/** A tracked book on a shelf page: cover on a plank, title, and how far along. */
export function EntryTile({ e, width }: { e: Entry; width: number }) {
  const router = useRouter();
  return (
    <Tap
      onPress={() => router.push({ pathname: '/entry/[id]', params: { id: e.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${e.book.title}, ${e.book.authors}. ${progressLine(e)}`}
      style={{ width }}>
      <RefCover b={e.book} width={width} />
      <View style={{ ...PLANK, marginLeft: -8, marginRight: -8 }} />
      <T v="metaM" numberOfLines={2} style={{ marginTop: 6 }}>
        {e.book.title}
      </T>
      <T v="meta" color={C.ink2} numberOfLines={1}>
        {e.book.authors}
      </T>
      {/* How far along, under the book: nothing is drawn over a cover, whose title may stand anywhere. */}
      {e.shelf === 'reading' && e.percent > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 5 }}>
          <View style={{ flex: 1, height: 4, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(3, percentOf(e.percent))}%`, height: 4, borderRadius: R.pill, backgroundColor: C.flame }} />
          </View>
          <T v="small" color={C.ink2}>{`${percentOf(e.percent)}%`}</T>
        </View>
      ) : null}
    </Tap>
  );
}

/** Whether a book is in the diary, read without subscribing (for one-off checks). */
export const onShelf = (key: string) => entry(key)?.shelf;

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, height: 2 },
});
