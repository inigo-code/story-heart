import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, SlideInDown, SlideInUp, SlideOutDown, SlideOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { readBookBytes, readBookParts } from '@/lib/bookFiles';
import { book as findBook, type Book } from '@/lib/catalog';
import { entry, fromCatalog, saveQuote, setProgress, shelve } from '@/lib/diary';
import { download, isDownloaded, removeDownload, useDownloads } from '@/lib/downloads';
import { positionOf, savePosition } from '@/lib/positions';
import { addMinutes } from '@/lib/progress';
import { setSettings, useSettings } from '@/lib/settings';
import type { Place, ReaderHandle, ReaderMessage, TocItem } from '@/reader/bridge';
import { readerFontCSS } from '@/reader/fonts';
import { LEADINGS, SIZES, THEMES, chapterName, pageLook, themeOf, type ReaderLook, type ReaderTheme } from '@/reader/look';
import { ReaderView } from '@/reader/ReaderView';
import { BookCover } from '@/ui/books';
import { openLog } from '@/ui/log';
import { Tap, tick } from '@/ui/motion';
import { Button, Icon, T, type IconName } from '@/ui/parts';
import { C, F, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// The reader (milestone 3): a free book, downloaded to the phone, read in pages or one long scroll. The page is quiet,
// with only the chapter at the top and the place at the foot; a tap in the middle brings the controls, taps at the
// sides turn the page. Reading moves the book to Reading, keeps its place and progress, counts the minutes for the day
// and the streak, and at the end asks how it was, once. A line held down can be kept as a quote.

const MARGIN = 44;
const RM = ReduceMotion.System;
/** Reading counts while the reader turned a page in the last few minutes, and the app is in front. */
const IDLE = 3 * 60_000;
let carrySeconds = 0;

type Phase = 'getting' | 'opening' | 'reading' | 'offline' | 'failed' | 'unavailable';

export default function ReadPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const b = findBook(id ?? '');
  if (!b) return <Redirect href="/" />;
  return <Reader b={b} />;
}

function Reader({ b }: { b: Book }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const look = useSettings().reader;
  const theme = themeOf(look.theme);
  const view = useRef<ReaderHandle>(null);
  const [phase, setPhase] = useState<Phase>(() => (isDownloaded(b.id) ? 'opening' : b.epub ? 'getting' : 'unavailable'));
  const [fileReady, setFileReady] = useState(() => isDownloaded(b.id));
  const [pageReady, setPageReady] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const [toc, setToc] = useState<TocItem[]>([]);
  const [chrome, setChrome] = useState(false);
  const [sheet, setSheet] = useState<null | 'contents' | 'look'>(null);
  const [picked, setPicked] = useState<{ text: string; cfi: string } | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const busy = useDownloads().busy(b.id);
  const ref = fromCatalog(b);
  const active = useRef(0);
  const started = useRef(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace(`/book/${b.id}`));

  // Get the book onto the phone first, if it isn't yet.
  const settle = useCallback((ok: boolean) => {
    if (!ok) return setPhase('offline');
    setFileReady(true);
    setPhase('opening');
  }, []);
  useEffect(() => {
    if (!isDownloaded(b.id) && b.epub) download(b).then(settle);
  }, [b, settle]);
  const retry = () => {
    if (!b.epub) return;
    // A book that came down but wouldn't open is fetched again.
    if (phase === 'failed') {
      removeDownload(b.id);
      started.current = false;
      setFileReady(false);
    }
    setPhase('getting');
    download(b).then(settle);
  };

  // Hand the page its fonts, look and the book, once both are ready.
  useEffect(() => {
    const h = view.current;
    if (!pageReady || !fileReady || !h || started.current) return;
    started.current = true;
    (async () => {
      const css = await readerFontCSS();
      if (Platform.OS === 'web') h.send({ cmd: 'fonts', css });
      else {
        for (let i = 0; i < css.length; i += 512 * 1024) h.part(css.slice(i, i + 512 * 1024));
        h.send({ cmd: 'fonts' });
      }
      h.send({ cmd: 'look', look: pageLook(look, MARGIN) });
      // A book read again ("Read it again" put it back at the start) opens at the beginning, and may ask again at the end.
      const e = entry(ref.key);
      const pos = positionOf(b.id);
      const again = e?.shelf === 'reading' && e.percent === 0 && (pos?.fraction ?? 0) > 0.9;
      if (again) savePosition(b.id, { cfi: '', fraction: 0, askedEnd: false });
      const cfi = again ? '' : pos?.cfi || '';
      const name = `${b.id}.epub`;
      if (Platform.OS === 'web') {
        const bytes = await readBookBytes(b.id);
        if (!bytes) return setPhase('failed');
        h.send({ cmd: 'open', name, bytes, cfi });
      } else {
        await readBookParts(b.id, (p) => h.part(p));
        h.send({ cmd: 'open', name, cfi });
      }
    })().catch(() => setPhase('failed'));
    // The look is sent again whenever it changes (below); this runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageReady, fileReady, b.id]);

  useEffect(() => {
    if (phase === 'reading') view.current?.send({ cmd: 'look', look: pageLook(look, MARGIN) });
  }, [look, phase]);

  // Minutes read: counted in five-second steps while the reader is turning pages, added to the day a minute at a time.
  useEffect(() => {
    const t = setInterval(() => {
      if (phase !== 'reading' || AppState.currentState !== 'active' || Date.now() - active.current > IDLE) return;
      carrySeconds += 5;
      if (carrySeconds >= 60) {
        const m = Math.floor(carrySeconds / 60);
        carrySeconds -= m * 60;
        addMinutes(m);
      }
    }, 5000);
    return () => clearInterval(t);
  }, [phase]);

  const onMessage = (m: ReaderMessage) => {
    switch (m.type) {
      case 'ready':
        return setPageReady(true);
      case 'opened': {
        setToc(m.toc);
        setPhase('reading');
        active.current = Date.now();
        const e = entry(ref.key);
        if (!e || e.shelf === 'want') shelve(ref, 'reading');
        return;
      }
      case 'relocate': {
        const p = { ...m, chapter: chapterName(m.chapter) };
        setPlace(p);
        active.current = Date.now();
        savePosition(b.id, { cfi: p.cfi, fraction: p.fraction, chapter: p.chapter });
        const e = entry(ref.key);
        if (!e || e.shelf !== 'reading') return;
        // The last page, or the last pages of notes and colophon after the story, finish the book.
        const atEnd = p.location ? p.location.next >= p.location.total - 1 || p.fraction >= 0.985 : p.fraction >= 0.985;
        if (!atEnd) return setProgress(ref.key, { percent: Math.min(0.99, p.fraction) });
        if (positionOf(b.id)?.askedEnd) return;
        savePosition(b.id, { askedEnd: true });
        setProgress(ref.key, { percent: 1 });
        setTimeout(() => openLog(ref.key, true), 400);
        return;
      }
      case 'tap':
        tick();
        active.current = Date.now();
        return setChrome((c) => !c);
      case 'selection':
        return setPicked(m.text ? { text: m.text, cfi: m.cfi } : null);
      case 'error':
        if (m.what === 'open') setPhase('failed');
        return;
    }
  };

  const keep = () => {
    if (!picked) return;
    tick();
    saveQuote({ bookKey: ref.key, book: ref, text: picked.text, page: place?.chapter || undefined });
    view.current?.send({ cmd: 'deselect' });
    setPicked(null);
    toast('Kept in Quotes', undefined, 'format-quote');
  };

  const setLook = (patch: Partial<ReaderLook>) => {
    tick();
    setSettings({ reader: { ...look, ...patch } });
  };

  const pct = Math.round((scrub ?? place?.fraction ?? positionOf(b.id)?.fraction ?? 0) * 100);
  const left = place?.left?.section ? Math.max(1, Math.round(place.left.section)) : null;
  const reading = phase === 'reading';

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, marginTop: insets.top, marginBottom: insets.bottom }}>
        <ReaderView ref={view} onMessage={onMessage} background={theme.bg} />
        {reading ? (
          <>
            <View pointerEvents="none" style={[styles.quiet, { top: 0, height: MARGIN }]}>
              <T v="small" color={theme.mute} numberOfLines={1} style={{ fontFamily: F.sansMedium, maxWidth: '70%' }}>
                {place?.chapter || b.title}
              </T>
            </View>
            <View pointerEvents="none" style={[styles.quiet, { bottom: 0, height: MARGIN, justifyContent: 'space-between', flexDirection: 'row', paddingHorizontal: GUTTER + 2 }]}>
              <T v="small" color={theme.mute} style={{ fontFamily: F.sansMedium }}>
                {left ? `${left} min left in chapter` : ''}
              </T>
              <T v="small" color={theme.mute} style={{ fontFamily: F.sansMedium }}>
                {`${pct}%`}
              </T>
            </View>
          </>
        ) : null}
      </View>

      {!reading ? <Waiting b={b} theme={theme} phase={phase} part={busy} onRetry={retry} onClose={close} /> : null}

      {reading && chrome ? (
        <>
          <Animated.View entering={SlideInUp.duration(220).reduceMotion(RM)} exiting={SlideOutUp.duration(180).reduceMotion(RM)} style={[styles.top, { paddingTop: insets.top + 8, backgroundColor: theme.bar, borderBottomColor: theme.line }]}>
            <Round name="close" label="Close the book" theme={theme} onPress={close} />
            <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }}>
              <T v="label" color={theme.fg} numberOfLines={1}>
                {b.roman ?? b.title}
              </T>
              <T v="meta" color={theme.mute} numberOfLines={1}>
                {b.authorRoman ?? b.author}
              </T>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Round name="format-list-bulleted" label="Contents" theme={theme} onPress={() => setSheet('contents')} />
              <Round name="text-fields" label="Type and page" theme={theme} onPress={() => setSheet('look')} />
            </View>
          </Animated.View>
          <Animated.View entering={SlideInDown.duration(220).reduceMotion(RM)} exiting={SlideOutDown.duration(180).reduceMotion(RM)} style={[styles.bottom, { paddingBottom: insets.bottom + 14, backgroundColor: theme.bar, borderTopColor: theme.line }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <T v="metaM" color={theme.fg} numberOfLines={1} style={{ flex: 1 }}>
                {scrub !== null ? 'Let go to jump here' : place?.chapter || ' '}
              </T>
              <T v="numeral" color={theme.fg} style={{ fontSize: 20, marginLeft: 12 }}>
                {`${pct}%`}
              </T>
            </View>
            <Track
              value={place?.fraction ?? 0}
              theme={theme}
              onMove={setScrub}
              onDone={(v) => {
                setScrub(null);
                active.current = Date.now();
                view.current?.send({ cmd: 'fraction', value: v });
              }}
            />
            <T v="meta" color={theme.mute}>
              {place?.left?.total ? `About ${hours(place.left.total)} left in the book` : ' '}
            </T>
          </Animated.View>
        </>
      ) : null}

      {reading && picked ? (
        <Animated.View entering={FadeIn.duration(160).reduceMotion(RM)} exiting={FadeOut.duration(120).reduceMotion(RM)} style={[styles.keep, { bottom: insets.bottom + (chrome ? 150 : 56) }]}>
          <Tap onPress={keep} accessibilityRole="button" accessibilityLabel="Keep this line as a quote" scale={0.96} style={styles.keepButton}>
            <Icon name="format-quote" color={C.white} size={20} filled />
            <T v="label" color={C.white}>
              Keep this line
            </T>
          </Tap>
        </Animated.View>
      ) : null}

      <Modal visible={!!sheet} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setSheet(null)}>
        <Pressable onPress={() => setSheet(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.38)', justifyContent: 'flex-end' }} accessibilityLabel="Close">
          <Pressable style={{ backgroundColor: theme.bar, borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: '82%', paddingBottom: insets.bottom + 16 }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: theme.line, marginTop: 10, marginBottom: 14 }} />
            {sheet === 'contents' ? (
              <Contents
                toc={toc}
                theme={theme}
                current={place?.chapter}
                name={chapterName}
                onPick={(href) => {
                  setSheet(null);
                  setChrome(false);
                  active.current = Date.now();
                  view.current?.send({ cmd: 'go', target: href });
                }}
              />
            ) : sheet === 'look' ? (
              <LookSheet look={look} theme={theme} setLook={setLook} />
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const hours = (min: number) => (min < 60 ? `${Math.max(1, Math.round(min))} min` : `${Math.round((min / 60) * 2) / 2} hours`.replace('.5 hours', '½ hours').replace(/^1 hours/, '1 hour'));

/** While the book comes down or opens: its cover on the page, and a plain line about what's happening. */
function Waiting({ b, theme, phase, part, onRetry, onClose }: { b: Book; theme: ReaderTheme; phase: Phase; part?: number; onRetry: () => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const line =
    phase === 'getting'
      ? part !== undefined && part > 0
        ? `Getting the book · ${Math.round(part * 100)}%`
        : 'Getting the book'
      : phase === 'opening'
        ? 'Opening'
        : phase === 'offline'
          ? 'The book couldn’t come down. Check your connection and try again.'
          : phase === 'failed'
            ? 'This book couldn’t open. Try getting it again.'
            : 'This book comes to the library in a later update.';
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: GUTTER * 2 }]}>
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
        <Round name="close" label="Close" theme={theme} onPress={onClose} />
      </View>
      <BookCover b={b} width={150} />
      <T v="section" color={theme.fg} style={{ marginTop: 28, textAlign: 'center' }} numberOfLines={2}>
        {b.title}
      </T>
      <T v="body" color={theme.mute} style={{ marginTop: 8, textAlign: 'center' }} accessibilityLiveRegion="polite">
        {line}
      </T>
      {phase === 'getting' ? (
        <View style={{ marginTop: 18, width: 160, height: 4, borderRadius: 2, backgroundColor: theme.line, overflow: 'hidden' }}>
          <View style={{ width: `${Math.round((part ?? 0.04) * 100)}%`, height: 4, backgroundColor: theme.fg }} />
        </View>
      ) : null}
      {phase === 'offline' || phase === 'failed' ? <Button label="Try again" style={{ marginTop: 22, paddingHorizontal: 28 }} onPress={onRetry} /> : null}
    </View>
  );
}

function Round({ name, label, theme, onPress }: { name: IconName; label: string; theme: ReaderTheme; onPress: () => void }) {
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      scale={0.92}
      style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.line, backgroundColor: theme.bar }}>
      <Icon name={name} size={22} color={theme.fg} />
    </Tap>
  );
}

/** Where the reader is in the book: drag or tap along it to jump. */
function Track({ value, theme, onMove, onDone }: { value: number; theme: ReaderTheme; onMove: (v: number) => void; onDone: (v: number) => void }) {
  const width = useRef(1);
  const last = useRef(value);
  const [live, setLive] = useState<number | null>(null);
  const v = live ?? value;
  const at = (x: number) => Math.max(0, Math.min(1, x / width.current));
  const move = (x: number) => {
    last.current = at(x);
    setLive(last.current);
    onMove(last.current);
  };
  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => move(e.nativeEvent.locationX)}
      onResponderMove={(e) => move(e.nativeEvent.locationX)}
      onResponderRelease={() => {
        setLive(null);
        onDone(last.current);
      }}
      onResponderTerminate={() => setLive(null)}
      onLayout={(e) => (width.current = e.nativeEvent.layout.width || 1)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Place in the book"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100), text: `${Math.round(value * 100)} percent` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onDone(Math.max(0, Math.min(1, value + (e.nativeEvent.actionName === 'increment' ? 0.02 : -0.02))))}
      style={{ height: 40, justifyContent: 'center', marginVertical: 4 }}>
      <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: theme.line, overflow: 'hidden' }}>
        <View style={{ height: 4, width: `${v * 100}%`, backgroundColor: theme.fg }} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: `${v * 100}%`, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: theme.fg, borderWidth: 3, borderColor: theme.bar }} />
    </View>
  );
}

function Contents({ toc, theme, current, name, onPick }: { toc: TocItem[]; theme: ReaderTheme; current?: string; name: (label: string) => string; onPick: (href: string) => void }) {
  return (
    <>
      <T v="section" color={theme.fg} accessibilityRole="header" style={{ paddingHorizontal: GUTTER, marginBottom: 6 }}>
        Contents
      </T>
      <ScrollView contentContainerStyle={{ paddingBottom: 8 }}>
        {toc.length ? (
          toc.map((t, i) => {
            const label = name(t.label);
            const on = !!current && label === current;
            return (
              <Tap key={`${t.href}${i}`} onPress={() => onPick(t.href)} accessibilityRole="button" accessibilityState={{ selected: on }} scale={0.99} style={{ paddingVertical: 13, paddingLeft: GUTTER + t.depth * 16, paddingRight: GUTTER, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.line }}>
                <T v={on ? 'label' : 'body'} color={theme.fg} style={{ flex: 1, fontSize: t.depth ? 15 : 16 }} numberOfLines={2}>
                  {label}
                </T>
                {on ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.flame }} /> : null}
              </Tap>
            );
          })
        ) : (
          <T v="body" color={theme.mute} style={{ paddingHorizontal: GUTTER, paddingVertical: 12 }}>
            This book has no contents page.
          </T>
        )}
      </ScrollView>
    </>
  );
}

function LookSheet({ look, theme, setLook }: { look: ReaderLook; theme: ReaderTheme; setLook: (p: Partial<ReaderLook>) => void }) {
  const i = SIZES.indexOf(look.size);
  const step = (d: number) => setLook({ size: SIZES[Math.max(0, Math.min(SIZES.length - 1, (i < 0 ? 4 : i) + d))] });
  const seg = (on: boolean) => ({ flex: 1, height: 44, borderRadius: R.md, alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: on ? 2 : StyleSheet.hairlineWidth * 2, borderColor: on ? theme.fg : theme.line });
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 18, paddingBottom: 8 }}>
      <T v="section" color={theme.fg} accessibilityRole="header">
        Type and page
      </T>

      <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
        {THEMES.map((t) => {
          const on = t.id === look.theme;
          return (
            <Tap key={t.id} onPress={() => setLook({ theme: t.id })} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t.name} scale={0.94} style={{ alignItems: 'center', gap: 6, flex: 1 }}>
              <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: t.bg, borderWidth: on ? 3 : StyleSheet.hairlineWidth * 2, borderColor: on ? C.flame : theme.line, alignItems: 'center', justifyContent: 'center' }}>
                <T color={t.fg} style={{ fontFamily: F.serif, fontSize: 20, lineHeight: 24 }}>
                  Aa
                </T>
              </View>
              <T v="small" color={on ? theme.fg : theme.mute}>
                {t.name}
              </T>
            </Tap>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Tap onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="Smaller type" scale={0.95} style={seg(false)}>
          <T color={theme.fg} style={{ fontFamily: F.serif, fontSize: 16 }}>
            A
          </T>
        </Tap>
        <View style={{ width: 70, alignItems: 'center' }} accessibilityLiveRegion="polite">
          <T v="numeral" color={theme.fg} style={{ fontSize: 20 }}>
            {`${Math.round((look.size / 18) * 100)}%`}
          </T>
        </View>
        <Tap onPress={() => step(1)} accessibilityRole="button" accessibilityLabel="Larger type" scale={0.95} style={seg(false)}>
          <T color={theme.fg} style={{ fontFamily: F.serif, fontSize: 24, lineHeight: 28 }}>
            A
          </T>
        </Tap>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['serif', 'sans'] as const).map((f) => (
          <Tap key={f} onPress={() => setLook({ family: f })} accessibilityRole="radio" accessibilityState={{ checked: look.family === f }} scale={0.97} style={seg(look.family === f)}>
            <T color={theme.fg} style={{ fontFamily: f === 'serif' ? F.serif : F.sans, fontSize: 16 }}>
              {f === 'serif' ? 'Serif' : 'Sans'}
            </T>
          </Tap>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {LEADINGS.map((l) => (
          <Tap key={l.id} onPress={() => setLook({ leading: l.id })} accessibilityRole="radio" accessibilityState={{ checked: look.leading === l.id }} accessibilityLabel={`${l.name} lines`} scale={0.97} style={seg(look.leading === l.id)}>
            <T v="bodyM" color={theme.fg}>
              {l.name}
            </T>
          </Tap>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(
          [
            ['paginated', 'Pages', 'auto-stories'],
            ['scrolled', 'Scroll', 'swap-vert'],
          ] as const
        ).map(([f, name, icon]) => (
          <Tap key={f} onPress={() => setLook({ flow: f })} accessibilityRole="radio" accessibilityState={{ checked: look.flow === f }} scale={0.97} style={[seg(look.flow === f), { flexDirection: 'row', gap: 8 }]}>
            <Icon name={icon} size={20} color={theme.fg} />
            <T v="bodyM" color={theme.fg}>
              {name}
            </T>
          </Tap>
        ))}
        <Tap onPress={() => setLook({ justify: !look.justify })} accessibilityRole="switch" accessibilityState={{ checked: look.justify }} accessibilityLabel="Even edges" scale={0.97} style={[seg(look.justify), { flexDirection: 'row', gap: 8 }]}>
          <Icon name="format-align-justify" size={20} color={theme.fg} />
          <T v="bodyM" color={theme.fg}>
            Even
          </T>
        </Tap>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  quiet: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: GUTTER, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  keep: { position: 'absolute', alignSelf: 'center' },
  keepButton: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 20, borderRadius: 23, backgroundColor: C.ink },
});
