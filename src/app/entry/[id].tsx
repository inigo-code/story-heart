import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { readAgain, recall, remove, setProgress, shelve, useDiary } from '@/lib/diary';
import type { BookRef, Entry } from '@/lib/diary';
import { tintOf } from '@/ui/cover';
import { RefCover, SHELF_ICON, artOf, chooseShelf, shelfName } from '@/ui/diary';
import { Stars, openLog, ratingWord } from '@/ui/log';
import { Rise, Tap, tick } from '@/ui/motion';
import { QuoteCard } from '@/ui/quote';
import { Button, Icon, RoundButton, T } from '@/ui/parts';
import { C, F, GUTTER, R, fontFor } from '@/ui/theme';
import { toast } from '@/ui/toast';

// A book in the diary: its cover on the book's colour, which shelf it's on, and how far along. Progress is kept by
// page when the book has a page count, or by a bar the reader drags. Reaching the end moves it to Read.

const RM = ReduceMotion.System;
const fmt = (t?: number) => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** The progress bar: drag or tap anywhere along it. Reports while moving, and once when let go. */
function Track({ value, onMove, onDone }: { value: number; onMove: (p: number) => void; onDone: (p: number) => void }) {
  const width = useRef(1);
  const fill = useSharedValue(value);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!active) fill.set(withTiming(value, { duration: 500, reduceMotion: RM }));
  }, [value, active, fill]);
  const at = (x: number) => Math.max(0, Math.min(1, x / width.current));
  const last = useRef(value);
  const bar = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  const knob = useAnimatedStyle(() => ({ left: `${fill.get() * 100}%` }));
  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        setActive(true);
        last.current = at(e.nativeEvent.locationX);
        fill.set(last.current);
        onMove(last.current);
      }}
      onResponderMove={(e) => {
        last.current = at(e.nativeEvent.locationX);
        fill.set(last.current);
        onMove(last.current);
      }}
      onResponderRelease={() => {
        setActive(false);
        onDone(last.current);
      }}
      onResponderTerminate={() => setActive(false)}
      onLayout={(e) => (width.current = e.nativeEvent.layout.width || 1)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="How far along"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100), text: `${Math.round(value * 100)} percent` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onDone(Math.max(0, Math.min(1, value + (e.nativeEvent.actionName === 'increment' ? 0.05 : -0.05))))}
      style={{ height: 44, justifyContent: 'center' }}>
      <View pointerEvents="none" style={{ height: 10, borderRadius: 5, backgroundColor: C.band, overflow: 'hidden' }}>
        <Animated.View style={[{ height: 10, borderRadius: 5, backgroundColor: C.ink }, bar]} />
      </View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', marginLeft: -12, width: 24, height: 24, borderRadius: 12, backgroundColor: C.white, borderWidth: 3, borderColor: C.ink }, knob]} />
    </View>
  );
}

function Progress({ e }: { e: Entry }) {
  const pages = e.book.pages;
  const [live, setLive] = useState<number | null>(null);
  const pct = live ?? e.percent;
  const [pageText, setPageText] = useState('');
  const [pagesText, setPagesText] = useState('');
  const shown = pages ? Math.round(pct * pages) : null;
  const pop = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const commit = (p: { page?: number; percent?: number }) => {
    tick();
    const before = e.shelf;
    setProgress(e.id, p);
    pop.set(withSpring(1, { damping: 6, stiffness: 300, velocity: 8, reduceMotion: RM }));
    const done = (p.percent ?? (pages && p.page !== undefined ? p.page / pages : 0)) >= 1;
    if (done && before !== 'read') setTimeout(() => openLog(e.id, true), 350);
  };
  const input = [
    { fontFamily: F.sansSemi, fontSize: 17, color: C.ink, minWidth: 64, height: 44, borderRadius: 12, backgroundColor: C.band, textAlign: 'center' as const, paddingHorizontal: 10 },
    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
  ];
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Animated.View style={[{ flexDirection: 'row', alignItems: 'baseline' }, a]}>
          <T style={{ fontFamily: F.display, fontSize: 56, lineHeight: 62, letterSpacing: -1.5, color: C.ink }}>{Math.round(pct * 100)}</T>
          <T style={{ fontFamily: F.display, fontSize: 26, lineHeight: 30, color: C.ink2 }}>%</T>
        </Animated.View>
        <T v="metaM" color={C.ink2}>
          {shown !== null ? `Page ${shown} of ${pages}` : e.shelf === 'read' ? 'Finished' : 'Drag to where you are'}
        </T>
      </View>
      <Track value={e.percent} onMove={setLive} onDone={(p) => (setLive(null), commit({ percent: p }))} />
      {pages ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <T v="bodyM">I’m on page</T>
          <TextInput
            value={pageText}
            onChangeText={(t) => setPageText(t.replace(/[^0-9]/g, ''))}
            placeholder={String(e.page ?? shown ?? 0)}
            placeholderTextColor={C.mute}
            keyboardType="number-pad"
            returnKeyType="done"
            selectionColor={C.flame}
            onSubmitEditing={() => {
              if (pageText) commit({ page: Number(pageText) });
              setPageText('');
            }}
            accessibilityLabel="Page you’re on"
            style={input}
          />
          <T v="bodyM" color={C.ink2}>{`of ${pages}`}</T>
          {pageText ? (
            <Button
              small
              label="Save"
              style={{ marginLeft: 'auto' }}
              onPress={() => {
                commit({ page: Number(pageText) });
                setPageText('');
              }}
            />
          ) : null}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <T v="meta" color={C.ink2} style={{ flex: 1 }}>
            Know how many pages? Add them to keep count by page.
          </T>
          <TextInput
            value={pagesText}
            onChangeText={(t) => setPagesText(t.replace(/[^0-9]/g, ''))}
            placeholder="Pages"
            placeholderTextColor={C.mute}
            keyboardType="number-pad"
            returnKeyType="done"
            selectionColor={C.flame}
            onSubmitEditing={() => {
              const n = Number(pagesText);
              if (n > 0) shelve({ ...e.book, pages: n }, e.shelf);
              setPagesText('');
            }}
            accessibilityLabel="Number of pages"
            style={input}
          />
        </View>
      )}
    </View>
  );
}

/** The rating and review of this reading, or an invitation to add them. */
function Thoughts({ e }: { e: Entry }) {
  const has = e.rating || e.review;
  if (!has)
    return (
      <Tap
        onPress={() => openLog(e.id)}
        accessibilityRole="button"
        scale={0.98}
        style={{ marginTop: 26, padding: 16, borderRadius: R.card, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Stars value={0} size={20} />
        <T v="label" style={{ flex: 1 }}>
          {e.shelf === 'read' ? 'Rate and review' : 'A few words so far'}
        </T>
        <Icon name="chevron-right" color={C.mute} />
      </Tap>
    );
  return (
    <Tap onPress={() => openLog(e.id)} accessibilityRole="button" accessibilityHint="Change your rating and review" scale={0.99} style={{ marginTop: 30 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="section" accessibilityRole="header">
          Your thoughts
        </T>
        <T v="metaM" color={C.ink2}>
          Edit
        </T>
      </View>
      {e.rating ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <Stars value={e.rating} size={22} />
          <T v="label">{ratingWord(e.rating)}</T>
        </View>
      ) : null}
      {e.review ? (
        <T style={{ fontFamily: fontFor(F.italic, e.review), fontSize: 18, lineHeight: 27, color: C.ink, marginTop: 10 }} numberOfLines={8}>
          {e.review}
        </T>
      ) : null}
    </Tap>
  );
}

/** The quotes kept from this book, and a way to keep another. */
function BookQuotes({ e }: { e: Entry }) {
  const router = useRouter();
  const { quotesOf } = useDiary();
  const list = quotesOf(e.id);
  const add = () => router.push({ pathname: '/quote', params: { book: e.id } });
  return (
    <View style={{ marginTop: 30 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="section" accessibilityRole="header">
          {list.length ? `Quotes · ${list.length}` : 'Quotes'}
        </T>
        <RoundButton name="add" label="Keep a quote from this book" onPress={add} />
      </View>
      {list.length ? (
        <View style={{ gap: 12, marginTop: 12 }}>
          {list.map((q) => (
            <QuoteCard key={q.id} q={q} showBook={false} />
          ))}
        </View>
      ) : (
        <Tap onPress={add} accessibilityRole="button" scale={0.98} style={{ marginTop: 12, padding: 16, borderRadius: R.card, backgroundColor: C.paper, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <T style={{ fontFamily: F.display, fontSize: 40, lineHeight: 40, color: tintOf(artOf(e.book)), marginTop: 6 }} importantForAccessibility="no">
            “
          </T>
          <T v="bodyM" color={C.ink2} style={{ flex: 1 }}>
            A line that stayed with you? Keep it here with its page.
          </T>
        </Tap>
      )}
    </View>
  );
}

export default function EntryPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { get } = useDiary();
  const e = get(id ?? '');
  const b: BookRef | undefined = e?.book ?? recall(id ?? '');
  if (!b) return <Redirect href="/" />;
  const bg = tintOf(artOf(b));
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const dates = e
    ? ([
        ['Added', fmt(e.addedAt)],
        ['Started', fmt(e.startedAt)],
        ['Finished', fmt(e.finishedAt)],
      ].filter((d) => d[1]) as [string, string][])
    : [];

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style="light" />
      <ScrollView style={{ marginTop: insets.top + 56 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Rise i={0} style={{ alignItems: 'center' }}>
          <RefCover b={b} width={150} />
        </Rise>
        <Rise i={1} style={{ alignItems: 'center', paddingHorizontal: GUTTER + 6, paddingTop: 22 }}>
          <T v="title" color={C.white} accessibilityRole="header" style={{ textAlign: 'center' }}>
            {b.title}
          </T>
          <T v="bodyM" color="rgba(255,255,255,0.9)" style={{ fontSize: 16, marginTop: 4, textAlign: 'center' }}>
            {b.authors || 'Unknown author'}
          </T>
          <T v="meta" color="rgba(255,255,255,0.7)" style={{ marginTop: 4 }}>
            {[b.year, b.pages ? `${b.pages} pages` : null].filter(Boolean).join(' · ')}
          </T>
        </Rise>

        <Rise i={2} style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 20, paddingHorizontal: GUTTER }}>
          <Button kind="light" small icon={e ? SHELF_ICON[e.shelf] : 'add'} label={e ? shelfName(e.shelf) : 'Put it on a shelf'} onPress={() => chooseShelf(b)} />
          {b.freeId ? <Button kind="glass" small icon="menu-book" label="Free to read" onPress={() => router.push(`/book/${b.freeId}`)} /> : null}
        </Rise>

        <View style={{ backgroundColor: C.page, marginTop: 26, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 24, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 40, minHeight: 520 }}>
          {e ? (
            <>
              <T v="section" accessibilityRole="header">
                {e.shelf === 'want' ? 'Not started yet' : e.shelf === 'read' ? 'You read it' : 'How far along'}
              </T>
              <View style={{ marginTop: 10 }}>
                <Progress e={e} key={`${e.book.pages ?? 0}`} />
              </View>
              {e.shelf !== 'read' ? (
                <Tap
                  onPress={() => {
                    tick();
                    shelve(e.book, 'read');
                    setTimeout(() => openLog(e.id, true), 250);
                  }}
                  accessibilityRole="button"
                  scale={0.98}
                  style={{ marginTop: 18, height: 52, borderRadius: R.pill, borderWidth: 1, borderColor: C.outline, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <Icon name="task-alt" size={21} />
                  <T v="label">I finished it</T>
                </Tap>
              ) : null}

              {e.shelf !== 'want' ? <Thoughts e={e} /> : null}
              <BookQuotes e={e} />

              <T v="section" accessibilityRole="header" style={{ marginTop: 30 }}>
                Diary
              </T>
              <View style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
                {dates.map(([k, v]) => (
                  <Pressable
                    key={k}
                    disabled={k === 'Added'}
                    onPress={() => openLog(e.id)}
                    accessibilityRole={k === 'Added' ? undefined : 'button'}
                    style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: pressed ? C.press : 'transparent' })}>
                    <T v="meta" color={C.ink2}>
                      {k}
                    </T>
                    <T v="metaM">{v}</T>
                  </Pressable>
                ))}
                {(e.past ?? []).map((r, i) => (
                  <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
                    <T v="meta" color={C.ink2}>
                      {i === 0 ? 'Read before' : 'And before that'}
                    </T>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {r.rating ? <Stars value={r.rating} size={13} /> : null}
                      <T v="metaM">{fmt(r.finishedAt) || 'Finished'}</T>
                    </View>
                  </View>
                ))}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
                  <T v="meta" color={C.ink2}>
                    From
                  </T>
                  <T v="metaM">{{ free: 'Story Heart’s free library', openlibrary: 'Open Library', googlebooks: 'Google Books', hand: 'Added by you' }[b.source]}</T>
                </View>
              </View>
              {e.shelf === 'read' ? (
                <Button
                  kind="quiet"
                  icon="replay"
                  label="Read it again"
                  style={{ marginTop: 14 }}
                  onPress={() => {
                    tick();
                    readAgain(e.id);
                    toast('Back on Reading now. Your first reading is kept.', undefined, 'replay');
                  }}
                />
              ) : null}
            </>
          ) : (
            <>
              <T v="section" accessibilityRole="header">
                Keep it in your diary
              </T>
              <T v="read" color={C.ink2} style={{ marginTop: 6, fontSize: 16.5, lineHeight: 25 }}>
                Put it on a shelf to track it: one you want to read, one you’re reading, or one you’ve read.
              </T>
              <Button label="Put it on a shelf" icon="add" style={{ marginTop: 18 }} onPress={() => chooseShelf(b)} />
            </>
          )}
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 56, backgroundColor: bg }} />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <RoundButton name="close" label="Close" glass onPress={back} />
        {e ? (
          <RoundButton
            name="delete"
            label="Take it off my shelves"
            glass
            onPress={() => {
              tick();
              const undo = remove(e.id);
              toast('Taken off your shelves', { label: 'Undo', run: undo }, 'delete');
              back();
            }}
          />
        ) : null}
      </View>
    </View>
  );
}
