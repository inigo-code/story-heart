// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, FlatList, Modal, PixelRatio, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bookUri } from '@/lib/bookFiles';
import type { Book } from '@/lib/catalog';
import { entry, fromCatalog, setProgress, shelve } from '@/lib/diary';
import { keepCoverFile, noteOpened } from '@/lib/mybooks';
import { pdfPages, pdfProblem } from '@/lib/pdf';
import { positionOf, savePosition } from '@/lib/positions';
import { isPlaying } from '@/lib/player';
import { addMinutes } from '@/lib/progress';
import { useSettings } from '@/lib/settings';
import { reportPlace } from '@/lib/serverSync';
import { useVolumeKeys } from '@/lib/volumeKeys';
import { themeIdOf, themeOf } from '@/reader/look';
import { openLog } from '@/ui/log';
import { RoundButton, T } from '@/ui/parts';
import { LayerStatus, PageStatus } from '@/ui/statusBar';
import { GUTTER } from '@/ui/theme';

// A PDF in the reader: its pages one under another, each drawn by the phone (src/lib/pdf.ts) as it comes into view.
// A tap shows the bar; a double tap opens the page large, to move around in. The place, progress, minutes and the end
// of the book work as they do for every other book.

const IDLE = 3 * 60_000;
const GAP = 10;
let carrySeconds = 0;

export function PdfReader({ b }: { b: Book }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const look = useSettings().reader;
  const theme = themeOf(themeIdOf(look));
  const uri = useMemo(() => bookUri(b.id), [b.id]);
  const ref = useMemo(() => fromCatalog(b), [b]);
  const [doc, setDoc] = useState<{ pages: number; heights: number[] } | null>(null);
  const [problem, setProblem] = useState(pdfPages ? '' : 'PDFs open in the app on your phone.');
  const [drawn, setDrawn] = useState<Record<number, string>>({});
  const [current, setCurrent] = useState(0);
  const [chrome, setChrome] = useState(true);
  const [zoomed, setZoomed] = useState<{ page: number; uri?: string } | null>(null);
  const list = useRef<FlatList<number>>(null);
  /** When the reader last moved the pages (set as the PDF opens). */
  const active = useRef(0);
  const lastPage = useRef<number | null>(null);
  const asked = useRef(new Set<number>());
  const pixels = Math.min(2048, Math.round(width * PixelRatio.get()));

  useEffect(() => {
    const native = pdfPages;
    if (!native) return;
    let live = true;
    native
      .open(uri)
      .then((d) => {
        if (!live) return;
        setDoc(d);
        active.current = Date.now();
        const e = entry(ref.key);
        if (!e || e.shelf === 'want') shelve(ref, 'reading');
        // Its first page becomes the book's cover in Your books and the diary.
        if (!b.cover)
          native
            .render(uri, 0, 360)
            .then((u) => noteOpened(b.id, { cover: keepCoverFile(b.id, u) }))
            .catch(() => {});
        else noteOpened(b.id, {});
      })
      .catch((e) => live && setProblem(pdfProblem(e)));
    return () => {
      live = false;
      native.close();
    };
  }, [uri, b.id, b.cover, ref]);

  // Where each page starts, for opening at the reader's place and for scrolling to a page.
  const offsets = useMemo(() => {
    const out: number[] = [];
    let y = insets.top + 64;
    for (const h of doc?.heights ?? []) {
      out.push(y);
      y += Math.round(width * h) + GAP;
    }
    return out;
  }, [doc, width, insets.top]);
  const start = useMemo(() => {
    const saved = positionOf(b.id)?.cfi;
    const n = saved?.startsWith('page:') ? Number(saved.slice(5)) : 0;
    return doc ? Math.min(Math.max(0, n || 0), doc.pages - 1) : 0;
  }, [doc, b.id]);

  const draw = useCallback(
    (page: number) => {
      if (!pdfPages || asked.current.has(page)) return;
      asked.current.add(page);
      pdfPages
        .render(uri, page, pixels)
        .then((u) => setDrawn((d) => ({ ...d, [page]: u })))
        .catch(() => asked.current.delete(page));
    },
    [uri, pixels],
  );

  const onPage = useCallback(
    (page: number) => {
      if (!doc) return;
      const from = lastPage.current;
      lastPage.current = page;
      setCurrent(page);
      active.current = Date.now();
      const fraction = (page + 1) / doc.pages;
      savePosition(b.id, { cfi: `page:${page}`, fraction, chapter: `Page ${page + 1}` });
      if (b.mine) reportPlace(b.id, page);
      const e = entry(ref.key);
      if (!e || e.shelf !== 'reading') return;
      // The last page, come to by turning or scrolling there; dragging the place bar to the end isn't reading to it.
      const leapt = from !== null && page - from > 5;
      if (page < doc.pages - 1 || leapt) return setProgress(ref.key, { percent: Math.min(0.99, fraction) });
      if (positionOf(b.id)?.askedEnd) return;
      savePosition(b.id, { askedEnd: true });
      setProgress(ref.key, { percent: 1 });
      setTimeout(() => openLog(ref.key, true), 400);
    },
    [doc, b.id, b.mine, ref],
  );

  const drawRef = useRef<(page: number) => void>(() => {});
  const onPageRef = useRef<(page: number) => void>(() => {});
  // The pages in view (FlatList wants the same function throughout): draw them and the ones either side.
  const [seen] = useState(() => ({ viewableItems }: { viewableItems: { item: number }[] }) => {
    const pages = viewableItems.map((v) => v.item);
    if (!pages.length) return;
    for (const p of pages) for (const q of [p - 1, p, p + 1, p + 2]) if (q >= 0) drawRef.current(q);
    onPageRef.current(pages[0]!);
  });
  useEffect(() => {
    drawRef.current = (q: number) => {
      if (doc && q < doc.pages) draw(q);
    };
    onPageRef.current = onPage;
  }, [draw, onPage, doc]);

  // Minutes read, as in the reader: five-second steps while the pages move, added a minute at a time.
  useEffect(() => {
    const t = setInterval(() => {
      if (!doc || AppState.currentState !== 'active' || Date.now() - active.current > IDLE || isPlaying()) return;
      carrySeconds += 5;
      if (carrySeconds >= 60) {
        const m = Math.floor(carrySeconds / 60);
        carrySeconds -= m * 60;
        addMinutes(m);
      }
    }, 5000);
    return () => clearInterval(t);
  }, [doc]);

  const goTo = (page: number) => {
    if (!doc) return;
    const p = Math.min(Math.max(0, page), doc.pages - 1);
    list.current?.scrollToOffset({ offset: offsets[p]! - insets.top - 8, animated: true });
  };
  useVolumeKeys(!!doc && !zoomed && look.volumeKeys, (key) => goTo(current + (key === 'next' ? 1 : -1)));

  // A tap shows or hides the bar; two quick taps open the page large.
  const lastTap = useRef<{ at: number; page: number } | null>(null);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tap = (page: number) => {
    active.current = Date.now();
    const now = Date.now();
    if (lastTap.current && now - lastTap.current.at < 300 && lastTap.current.page === page) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      lastTap.current = null;
      setZoomed({ page });
      pdfPages
        ?.render(uri, page, Math.min(4096, pixels * 2))
        .then((u) => setZoomed((z) => (z?.page === page ? { page, uri: u } : z)))
        .catch(() => {});
      return;
    }
    lastTap.current = { at: now, page };
    tapTimer.current = setTimeout(() => setChrome((c) => !c), 300);
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const tone = { bg: theme.bar, fg: theme.fg, line: theme.line };

  if (problem || !doc) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: GUTTER * 2 }}>
        <PageStatus look={theme.dark ? 'light' : 'dark'} />
        <View style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
          <RoundButton name="close" label="Close" tone={tone} onPress={close} />
        </View>
        <T v="section" color={theme.fg} numberOfLines={2} style={{ textAlign: 'center', alignSelf: 'stretch' }}>
          {b.title}
        </T>
        <T v="body" color={theme.mute} style={{ marginTop: 8, textAlign: 'center', alignSelf: 'stretch' }} accessibilityLiveRegion="polite">
          {problem || 'Opening'}
        </T>
      </View>
    );
  }

  const zoomHeight = zoomed ? Math.round(width * 2 * (doc.heights[zoomed.page] ?? 1.414)) : 0;
  return (
    <View style={{ flex: 1, backgroundColor: theme.dark ? theme.bg : '#E9E7E3' }}>
      <PageStatus look={theme.dark ? 'light' : 'dark'} />
      <FlatList
        ref={list}
        data={Array.from({ length: doc.pages }, (_, i) => i)}
        keyExtractor={(i) => String(i)}
        initialNumToRender={3}
        windowSize={5}
        maxToRenderPerBatch={3}
        contentContainerStyle={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom + 40 }}
        getItemLayout={(_, i) => ({ length: Math.round(width * (doc.heights[i] ?? 1.414)) + GAP, offset: (offsets[i] ?? 0) - insets.top - 64, index: i })}
        initialScrollIndex={start}
        onViewableItemsChanged={seen}
        viewabilityConfig={{ itemVisiblePercentThreshold: 30 }}
        onScrollBeginDrag={() => (active.current = Date.now())}
        renderItem={({ item: i }) => (
          <Pressable onPress={() => tap(i)} accessibilityRole="image" accessibilityLabel={`Page ${i + 1} of ${doc.pages}`} style={{ marginBottom: GAP }}>
            <View style={{ width, height: Math.round(width * (doc.heights[i] ?? 1.414)), backgroundColor: '#FFFFFF' }}>
              {drawn[i] ? <Image source={{ uri: drawn[i] }} style={{ width: '100%', height: '100%' }} contentFit="fill" transition={120} /> : null}
            </View>
          </Pressable>
        )}
      />
      {/* The status bar's strip stays solid; the bar comes and goes with a tap. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: theme.bar }} />
      {chrome ? (
        <View style={{ position: 'absolute', top: insets.top, left: 0, right: 0, height: 56, backgroundColor: theme.bar, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12, borderBottomWidth: 1, borderBottomColor: theme.line }}>
          <RoundButton name="close" label="Close the book" tone={tone} onPress={close} />
          <T v="label" color={theme.fg} numberOfLines={1} style={{ flex: 1 }}>
            {b.title}
          </T>
          <T v="meta" color={theme.mute} accessibilityLiveRegion="polite">{`${(current + 1).toLocaleString('en-IN')} of ${doc.pages.toLocaleString('en-IN')}`}</T>
        </View>
      ) : null}

      <Modal visible={!!zoomed} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setZoomed(null)}>
        <View style={{ flex: 1, backgroundColor: '#111' }}>
          <LayerStatus look="light" />
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom + 24 }}>
            <ScrollView horizontal contentContainerStyle={{ paddingHorizontal: 0 }}>
              <Pressable onPress={() => setZoomed(null)} accessibilityRole="button" accessibilityLabel="Back to the pages">
                <View style={{ width: width * 2, height: zoomHeight, backgroundColor: '#FFFFFF' }}>
                  {zoomed?.uri ? (
                    <Image source={{ uri: zoomed.uri }} style={{ width: '100%', height: '100%' }} contentFit="fill" />
                  ) : zoomed && drawn[zoomed.page] ? (
                    <Image source={{ uri: drawn[zoomed.page] }} style={{ width: '100%', height: '100%' }} contentFit="fill" />
                  ) : null}
                </View>
              </Pressable>
            </ScrollView>
          </ScrollView>
          <View style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
            <RoundButton name="close" label="Back to the pages" tone={{ bg: '#222', fg: '#FFF', line: '#333' }} onPress={() => setZoomed(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}
