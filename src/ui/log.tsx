// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { entry, logReading } from '@/lib/diary';

import { RefCover } from './refCover';
import { EASE_OUT, SheetBackdrop, SheetModal, SheetPressable, tick } from './motion';
import { Button, Icon, T } from './parts';
import { C, F, GUTTER, R, inputFont } from './theme';
import { toast } from './toast';

// Logging a reading: the rating, the days it was started and finished, and a few words about it. It opens by itself
// when a book is finished ("You finished it"), and from a book's page to change any of it.

const RM = ReduceMotion.System;
export const STAR = 'M12 2.6c.4 0 .7.2.9.6l2.3 4.7 5.2.8c.8.1 1.1 1.1.5 1.7l-3.8 3.7.9 5.2c.1.8-.7 1.4-1.4 1l-4.6-2.5-4.6 2.5c-.7.4-1.5-.2-1.4-1l.9-5.2-3.8-3.7c-.6-.6-.3-1.6.5-1.7l5.2-.8 2.3-4.7c.2-.4.5-.6.9-.6z';

export const RATING_WORDS = ['', 'Not for me', 'It was all right', 'I liked it', 'I really liked it', 'I loved it'];
export const ratingWord = (r?: number) => (r ? RATING_WORDS[Math.ceil(r)] : '');

/** One star, filled whole, half or not at all; it springs when it fills. */
function Star({ fill, size, i, id, color }: { fill: 0 | 0.5 | 1; size: number; i: number; id: string; color: string }) {
  const pop = useSharedValue(1);
  const was = useRef(fill);
  useEffect(() => {
    // Only when the reader fills it: stars already given stay still when a page shows them.
    const before = was.current;
    was.current = fill;
    if (fill && fill !== before) pop.set(withDelay(i * 30, withSequence(withTiming(1.18, { duration: 100, easing: EASE_OUT, reduceMotion: RM }), withSpring(1, { duration: 320, dampingRatio: 0.6, reduceMotion: RM }))));
  }, [fill, i, pop]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  return (
    <Animated.View style={a}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Defs>
          <ClipPath id={`${id}-${i}`}>
            <Rect x={0} y={0} width={24 * fill} height={24} />
          </ClipPath>
        </Defs>
        <Path d={STAR} fill={C.band} stroke={C.outline} strokeWidth={0.8} />
        {fill ? <Path d={STAR} fill={color} clipPath={`url(#${id}-${i})`} /> : null}
      </Svg>
    </Animated.View>
  );
}

let starIds = 0;

/** Five stars in halves. Tap the left half of a star for a half; tap the same value again to clear. */
export function Stars({ value, onChange, size = 40, color = C.ink }: { value?: number; onChange?: (v: number | undefined) => void; size?: number; color?: string }) {
  const [id] = useState(() => `star${++starIds}`);
  const v = value ?? 0;
  return (
    <View
      accessible={!!onChange}
      accessibilityRole={onChange ? 'adjustable' : 'image'}
      accessibilityLabel={v ? `${v} out of 5 stars. ${ratingWord(v)}` : 'Not rated'}
      accessibilityActions={onChange ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={(e) => onChange?.(Math.max(0.5, Math.min(5, v + (e.nativeEvent.actionName === 'increment' ? 0.5 : -0.5))))}
      style={{ flexDirection: 'row', gap: size * 0.12 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = v >= n ? 1 : v >= n - 0.5 ? 0.5 : 0;
        const star = <Star fill={fill} size={size} i={n} id={id} color={color} />;
        if (!onChange) return <View key={n}>{star}</View>;
        return (
          <Pressable
            key={n}
            hitSlop={4}
            importantForAccessibility="no"
            onPress={(e) => {
              tick();
              const half = e.nativeEvent.locationX < size / 2;
              const next = half ? n - 0.5 : n;
              onChange(next === value ? undefined : next);
            }}>
            {star}
          </Pressable>
        );
      })}
    </View>
  );
}

const DAY = 86400000;
const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
};
export const dayLabel = (t?: number) => {
  if (!t) return 'Not set';
  const today = startOfDay(Date.now());
  const d = startOfDay(t);
  if (d === today) return 'Today';
  if (d === today - DAY) return 'Yesterday';
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d < today - 300 * DAY ? 'numeric' : undefined });
};

/** A day: its name, and when open, a day back and forward, Today and Yesterday. Never after today. */
function DateField({ label, value, onChange, open, onOpen }: { label: string; value?: number; onChange: (t?: number) => void; open: boolean; onOpen: () => void }) {
  const [today] = useState(() => startOfDay(Date.now()));
  const step = (n: number) => {
    tick();
    onChange(Math.min(today, startOfDay((value ?? today) + n * DAY)));
  };
  const chip = (text: string, t: number) => {
    const on = value !== undefined && startOfDay(value) === t;
    return (
      <Pressable
        onPress={() => {
          tick();
          onChange(t);
        }}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: R.pill, justifyContent: 'center', backgroundColor: on ? C.ink : C.band }}>
        <T v="control" color={on ? C.onInk : C.ink}>
          {text}
        </T>
      </Pressable>
    );
  };
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: C.line }}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${label}: ${dayLabel(value)}. Change`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14 }}>
        <T v="bodyM" style={{ flex: 1 }}>
          {label}
        </T>
        <T v="label" color={value ? C.ink : C.mute}>
          {dayLabel(value)}
        </T>
        <Icon name={open ? 'expand-less' : 'expand-more'} size={20} color={C.mute} />
      </Pressable>
      {open ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 14, flexWrap: 'wrap' }}>
          <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="A day earlier" style={{ width: 36, height: 36, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="chevron-left" size={22} />
          </Pressable>
          <Pressable
            onPress={() => step(1)}
            disabled={!value || startOfDay(value) >= today}
            accessibilityRole="button"
            accessibilityLabel="A day later"
            style={{ width: 36, height: 36, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center', opacity: !value || startOfDay(value) >= today ? 0.35 : 1 }}>
            <Icon name="chevron-right" size={22} />
          </Pressable>
          {chip('Today', today)}
          {chip('Yesterday', today - DAY)}
          {chip('A week ago', today - 7 * DAY)}
          {value ? (
            <Pressable onPress={() => onChange(undefined)} accessibilityRole="button" style={{ minHeight: 36, paddingHorizontal: 10, justifyContent: 'center' }}>
              <T v="control" color={C.ink2}>
                Clear
              </T>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// ---- The sheet, opened with `openLog(key)`; `finished` greets the reader for finishing. ----

type Ask = { key: string; finished: boolean } | null;
let asking: Ask = null;
/** Whether a book is being rated now, so a badge won by finishing it waits. */
export const logUp = () => !!asking;
const listeners = new Set<() => void>();
export function openLog(key: string, finished = false) {
  asking = { key, finished };
  listeners.forEach((l) => l());
}
/** What's been typed in a review not saved: a sheet closed by a tap outside or Back keeps it, for Save in the message
 * that follows, or for when the sheet opens again. */
type Draft = { rating?: number; review: string; started?: number; finished?: number };
const drafts = new Map<string, Draft>();
function write(key: string, d: Draft) {
  const e = entry(key);
  drafts.delete(key);
  if (!e) return;
  logReading(e.id, { rating: d.rating, review: d.review, startedAt: d.started, finishedAt: e.shelf === 'read' ? d.finished : e.finishedAt });
  toast(d.rating ? `Saved. ${ratingWord(d.rating)}` : 'Saved', undefined, 'edit-note');
}
function close() {
  const key = asking?.key;
  const left = key ? drafts.get(key) : undefined;
  if (key && left) toast('Your review isn’t saved yet', { label: 'Save', run: () => write(key, left) }, 'edit-note');
  asking = null;
  listeners.forEach((l) => l());
}

function Sheet({ ask }: { ask: NonNullable<Ask> }) {
  const insets = useSafeAreaInsets();
  const e = entry(ask.key);
  const [was] = useState(() => drafts.get(ask.key) ?? { rating: e?.rating, review: e?.review ?? '', started: e?.startedAt, finished: e?.finishedAt });
  const [rating, setRating] = useState(was.rating);
  const [review, setReview] = useState(was.review);
  const [started, setStarted] = useState(was.started);
  const [finished, setFinished] = useState(was.finished);
  const [open, setOpen] = useState<'start' | 'finish' | null>(null);
  const kept = e?.review ?? '';
  useEffect(() => {
    if (asking?.key !== ask.key) return;
    if (review.trim() && review !== kept) drafts.set(ask.key, { rating, review, started, finished });
    else drafts.delete(ask.key);
  }, [ask.key, kept, rating, review, started, finished]);
  if (!e) return null;
  const done = e.shelf === 'read';
  const save = () => {
    tick();
    drafts.delete(ask.key);
    close();
    write(ask.key, { rating, review, started, finished });
  };
  return (
    <SheetPressable style={{ backgroundColor: C.page, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, maxHeight: '92%' }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 10, paddingBottom: insets.bottom + 22, paddingHorizontal: GUTTER }}>
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 18 }} />
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <RefCover b={e.book} width={56} />
          <View style={{ flex: 1 }}>
            <T v="section" accessibilityRole="header">
              {ask.finished ? 'You finished it' : done ? 'Your reading' : 'This reading'}
            </T>
            <T v="meta" color={C.ink2} numberOfLines={2}>
              {e.book.title}
            </T>
          </View>
        </View>

        <View style={{ alignItems: 'center', marginTop: 24, gap: 8 }}>
          <Stars value={rating} onChange={setRating} size={44} />
          <T v="label" color={rating ? C.ink : C.mute}>
            {rating ? ratingWord(rating) : done ? 'How was it?' : 'So far, how is it?'}
          </T>
        </View>

        <TextInput
          value={review}
          onChangeText={setReview}
          placeholder={done ? 'What stayed with you?' : 'A few words so far'}
          placeholderTextColor={C.mute}
          multiline
          selectionColor={C.flame}
          accessibilityLabel="Your review"
          style={[
            { marginTop: 20, minHeight: 110, borderRadius: R.md, backgroundColor: C.band, padding: 16, paddingTop: 14, ...inputFont(F.serif, 18, review, 27), color: C.ink, textAlignVertical: 'top' },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          ]}
        />

        <View style={{ marginTop: 14 }}>
          <DateField label="Started" value={started} onChange={setStarted} open={open === 'start'} onOpen={() => setOpen(open === 'start' ? null : 'start')} />
          {done ? <DateField label="Finished" value={finished} onChange={setFinished} open={open === 'finish'} onOpen={() => setOpen(open === 'finish' ? null : 'finish')} /> : null}
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }}>
          <Button kind="quiet" label="Not now" style={{ flex: 1 }} onPress={close} />
          <Button label="Save" style={{ flex: 1.4 }} onPress={save} />
        </View>
      </ScrollView>
    </SheetPressable>
  );
}

/** Mounted once at the root. */
export function LogSheetHost() {
  const ask = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => asking,
    () => asking,
  );
  return (
    <SheetModal visible={!!ask} onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <SheetBackdrop onPress={close} accessibilityLabel="Close">
          {ask ? <Sheet key={ask.key} ask={ask} /> : null}
        </SheetBackdrop>
      </KeyboardAvoidingView>
    </SheetModal>
  );
}
