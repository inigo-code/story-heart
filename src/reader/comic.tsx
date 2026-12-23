// Reading a comic (reader/comicPages.js and reader/comic.js draw it): how it reads, its pages as a grid of small
// pictures, the page shown while the place bar is dragged, and the next issue at the end of one.

import { Image } from 'expo-image';
import { useState, useSyncExternalStore } from 'react';
import { FlatList, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import type { Book, Series } from '@/lib/catalog';
import type { ComicHow } from '@/lib/positions';
import { BookCover } from '@/ui/books';
import { Tap, tick } from '@/ui/motion';
import { Button, Icon, T, type IconName } from '@/ui/parts';
import { GUTTER, R } from '@/ui/theme';

import { COMIC_LOOK, THEMES, themeIdOf, themeOf, type ComicLook, type ReaderLook, type ReaderTheme } from './look';

/** The page a comic's place names (`epubcfi(/6/2)` is the first), counted from 0. */
export const comicPageOf = (cfi: string) => Math.max(0, Number(/^epubcfi\(\/6\/(\d+)/.exec(cfi)?.[1] ?? 2) / 2 - 1);
export const comicPlaceOf = (page: number) => `epubcfi(/6/${(page + 1) * 2})`;

// ---- Small pictures of the pages, made by the reader's page when they're asked for

type Thumb = { uri: string; ratio: number };
export type Thumbs = { get: (page: number) => Thumb | undefined; got: (page: number, t: Thumb) => void; /** These first, then the rest of the comic's `total` pages, nearest to the first. */ want: (pages: number[], total: number) => void; /** Who makes them: the reader's page, once it's there. */ from: (ask: (pages: number[]) => void) => void; listen: (f: () => void) => () => void };

export function makeThumbs(): Thumbs {
  let ask: (pages: number[]) => void = () => {};
  const kept = new Map<number, Thumb>();
  const listeners = new Set<() => void>();
  return {
    get: (p) => kept.get(p),
    got: (p, t) => {
      kept.set(p, t);
      listeners.forEach((l) => l());
    },
    want: (pages, total) => {
      const from = pages[0] ?? 0;
      const rest = Array.from({ length: total }, (_, i) => i).sort((a, b) => Math.abs(a - from) - Math.abs(b - from));
      const missing = [...new Set([...pages, ...rest])].filter((p) => !kept.has(p));
      if (missing.length) ask(missing);
    },
    from: (f) => {
      ask = f;
    },
    listen: (f) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
  };
}

function PagePicture({ thumbs, page, width, height, theme }: { thumbs: Thumbs; page: number; width: number; height: number; theme: ReaderTheme }) {
  const t = useSyncExternalStore(
    thumbs.listen,
    () => thumbs.get(page),
    () => undefined,
  );
  return (
    <View style={{ width, height, borderRadius: R.xs, overflow: 'hidden', backgroundColor: theme.line }}>
      {t ? <Image source={{ uri: t.uri }} style={{ width, height }} contentFit="cover" contentPosition="top" transition={120} /> : null}
    </View>
  );
}

const COLUMNS = 3;
const SPACE = 12;

/** Every page of the comic, to go to by eye. */
export function PageGrid({ thumbs, total, current, marked, theme, onPick }: { thumbs: Thumbs; total: number; current: number; marked: Set<number>; theme: ReaderTheme; onPick: (page: number) => void }) {
  const { width } = useWindowDimensions();
  const w = Math.floor((width - GUTTER * 2 - SPACE * (COLUMNS - 1)) / COLUMNS);
  const h = Math.round(w * 1.42);
  const row = h + 34;
  // One function for the list's life, as FlatList asks.
  const [seen] = useState(() => ({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const at = viewableItems.map((v) => v.index ?? 0);
    if (at.length) thumbs.want(Array.from({ length: Math.min(total, Math.max(...at) + 1 + COLUMNS * 2) - Math.min(...at) }, (_, i) => Math.min(...at) + i), total);
  });
  return (
    <FlatList
      data={Array.from({ length: total }, (_, i) => i)}
      keyExtractor={String}
      numColumns={COLUMNS}
      style={{ flexShrink: 1 }}
      columnWrapperStyle={{ gap: SPACE, paddingHorizontal: GUTTER }}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 8 }}
      getItemLayout={(_, i) => ({ length: row, offset: row * i, index: i })}
      initialScrollIndex={Math.max(0, Math.floor(current / COLUMNS) - 1)}
      initialNumToRender={6}
      windowSize={5}
      onViewableItemsChanged={seen}
      renderItem={({ item: p }) => {
        const on = p === current;
        return (
          <Tap onPress={() => onPick(p)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`Page ${p + 1}${marked.has(p) ? ', bookmarked' : ''}`} scale={0.96} style={{ width: w, height: row }}>
            <View style={{ borderRadius: R.xs + 3, margin: on ? -3 : 0, borderWidth: on ? 3 : 0, borderColor: theme.fg }}>
              <PagePicture thumbs={thumbs} page={p} width={w} height={h} theme={theme} />
            </View>
            {marked.has(p) ? (
              <View style={{ position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bar }}>
                <Icon name="bookmark" size={16} color={theme.fg} filled />
              </View>
            ) : null}
            <T v={on ? 'metaM' : 'small'} color={on ? theme.fg : theme.mute} style={{ textAlign: 'center', marginTop: on ? 1 : 4 }}>
              {`${p + 1}`}
            </T>
          </Tap>
        );
      }}
    />
  );
}

/** A bookmarked page's small picture, for its row. */
export function MarkPicture({ thumbs, page, theme }: { thumbs: Thumbs; page: number; theme: ReaderTheme }) {
  return <PagePicture thumbs={thumbs} page={page} width={44} height={62} theme={theme} />;
}

/** The page the place bar points at, over the controls while the finger moves. */
export function ScrubPicture({ thumbs, page, theme }: { thumbs: Thumbs; page: number; theme: ReaderTheme }) {
  return (
    <View style={{ alignItems: 'center', gap: 8, padding: 10, paddingBottom: 8, borderRadius: R.card, backgroundColor: theme.bar, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.line }}>
      <PagePicture thumbs={thumbs} page={page} width={150} height={213} theme={theme} />
      <T v="metaM" color={theme.fg}>
        {`Page ${page + 1}`}
      </T>
    </View>
  );
}

// ---- How it reads

const COMIC_WAYS: { how: ComicHow; name: string; line: string; icon: IconName }[] = [
  { how: { dir: 'ltr', strip: false }, name: 'Pages', line: 'Left to right, as most comics read', icon: 'auto-stories' },
  { how: { dir: 'rtl', strip: false }, name: 'Pages, right to left', line: 'As manga reads', icon: 'swap-horiz' },
  { how: { dir: 'ltr', strip: true }, name: 'One long strip', line: 'Scrolled down, as webtoons and manhwa read', icon: 'view-day' },
];

const TONES: { id: ComicLook['tone']; name: string; icon: IconName }[] = [
  { id: 'as', name: 'As printed', icon: 'image' },
  { id: 'clean', name: 'Cleaner', icon: 'auto-awesome' },
  { id: 'soft', name: 'Softer', icon: 'nights-stay' },
  { id: 'grey', name: 'Grey', icon: 'photo-library' },
];

/** How a comic reads and looks, as the comic apps let you choose it, and the page's colour. */
export function ComicSheet({
  how,
  look,
  theme,
  setLook,
  onPick,
  onComic,
  Switch,
}: {
  how: ComicHow;
  look: ReaderLook;
  theme: ReaderTheme;
  setLook: (p: Partial<ReaderLook>) => void;
  onPick: (h: ComicHow) => void;
  onComic: (p: Partial<ComicLook>) => void;
  Switch: (p: { on: boolean; theme: ReaderTheme }) => React.ReactNode;
}) {
  const c = { ...COMIC_LOOK, ...look.comic };
  const edge = StyleSheet.hairlineWidth * 2;
  const switches: { name: string; line: string; on: boolean; set: () => void }[] = [
    ...(how.strip
      ? []
      : [
          { name: 'Panel by panel', line: 'Each picture fills the screen in turn', on: c.panels, set: () => onComic({ panels: !c.panels }) },
          { name: 'Trim the margins', line: 'Blank paper round the page is cut away', on: c.trim, set: () => onComic({ trim: !c.trim }) },
          { name: 'Fill the width', line: 'A tall page is read down, not shrunk to fit', on: c.fit === 'width', set: () => onComic({ fit: c.fit === 'width' ? 'page' : 'width' }) },
        ]),
    ...(Platform.OS === 'android' ? [{ name: 'Volume keys turn pages', line: 'Down goes on, up goes back', on: look.volumeKeys, set: () => setLook({ volumeKeys: !look.volumeKeys }) }] : []),
  ];
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 22, paddingBottom: 8 }}>
      <View style={{ gap: 10 }}>
        <T v="section" color={theme.fg} accessibilityRole="header" style={{ marginBottom: 2 }}>
          How it reads
        </T>
        {COMIC_WAYS.map((w) => {
          const on = w.how.strip === how.strip && (w.how.strip || w.how.dir === how.dir);
          return (
            <Tap
              key={w.name}
              onPress={() => onPick(w.how)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              scale={0.98}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, borderRadius: R.md, borderWidth: on ? 2 : edge, borderColor: on ? theme.fg : theme.line }}>
              <Icon name={w.icon} size={24} color={theme.fg} />
              <View style={{ flex: 1 }}>
                <T v="bodyM" color={theme.fg}>
                  {w.name}
                </T>
                <T v="small" color={theme.mute}>
                  {w.line}
                </T>
              </View>
            </Tap>
          );
        })}
      </View>

      {switches.length ? (
        <View style={{ borderRadius: R.card, borderWidth: edge, borderColor: theme.line }}>
          {switches.map((s, i) => (
            <Tap
              key={s.name}
              onPress={s.set}
              accessibilityRole="switch"
              accessibilityState={{ checked: s.on }}
              accessibilityLabel={s.name}
              scale={0.99}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: i ? edge : 0, borderTopColor: theme.line }}>
              <View style={{ flex: 1 }}>
                <T v="bodyM" color={theme.fg}>
                  {s.name}
                </T>
                <T v="small" color={theme.mute}>
                  {s.line}
                </T>
              </View>
              <Switch on={s.on} theme={theme} />
            </Tap>
          ))}
        </View>
      ) : null}

      <View>
        <T v="metaM" color={theme.mute} style={{ marginBottom: 8 }}>
          Picture
        </T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {TONES.map((t) => {
            const on = c.tone === t.id;
            return (
              <Tap key={t.id} onPress={() => onComic({ tone: t.id })} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${t.name} picture`} scale={0.95} style={{ flex: 1, minHeight: 68, paddingVertical: 8, borderRadius: R.md, alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: on ? 2 : edge, borderColor: on ? theme.fg : theme.line, backgroundColor: on ? theme.bg : 'transparent' }}>
                <Icon name={t.icon} size={20} color={on ? theme.fg : theme.mute} />
                <T v="small" color={on ? theme.fg : theme.mute} style={{ textAlign: 'center' }}>
                  {t.name}
                </T>
              </Tap>
            );
          })}
        </View>
      </View>

      <View>
        <T v="metaM" color={theme.mute} style={{ marginBottom: 8 }}>
          Round the page
        </T>
        <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
          {/* One of Reader+'s, when it's the reader's page, stands with the four. */}
          {[...THEMES, ...[themeOf(themeIdOf(look))].filter((t) => t.plus)].map((t) => {
            const on = t.id === themeIdOf(look);
            return (
              <Tap key={t.id} onPress={() => setLook({ theme: t.id, themeSet: true })} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${t.name} page`} scale={0.94} style={{ alignItems: 'center', gap: 6, flex: 1 }}>
                <View style={{ width: 44, height: 44, borderRadius: R.pill, backgroundColor: t.bg, borderWidth: on ? 3 : edge, borderColor: on ? theme.fg : theme.line }} />
                <T v="small" color={on ? theme.fg : theme.mute}>
                  {t.name}
                </T>
              </Tap>
            );
          })}
        </View>
      </View>

      <T v="small" color={theme.mute}>
        {how.strip ? 'Pinch, or tap twice, to zoom in. Tap the sides to move a screen. Hold a page to share it.' : 'Pinch, or tap twice, to zoom in. Turn pages with a swipe or a tap on the sides. Hold a page to share it or mark it.'}
      </T>
    </ScrollView>
  );
}

// ---- The end of an issue

/** What follows an issue in its series: read on, or say how this one was. */
export function NextIssue({ series, next, theme, onRead, onLog }: { series: Series; next: Book; theme: ReaderTheme; onRead: () => void; onLog?: () => void }) {
  return (
    <View style={{ paddingHorizontal: GUTTER, paddingBottom: 6 }}>
      <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}>
        <BookCover b={next} width={104} />
        <View style={{ flex: 1, gap: 6 }}>
          <T v="metaM" color={theme.mute} numberOfLines={2}>
            {`Next in ${series.name}`}
          </T>
          <T v="section" color={theme.fg} accessibilityRole="header" numberOfLines={3}>
            {next.title}
          </T>
          {next.parts ? (
            <T v="meta" color={theme.mute}>
              {next.parts}
            </T>
          ) : null}
        </View>
      </View>
      <Button
        label="Read the next one"
        style={{ marginTop: 22 }}
        onPress={() => {
          tick();
          onRead();
        }}
      />
      {onLog ? (
        <Tap onPress={onLog} accessibilityRole="button" scale={0.98} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
          <T v="label" color={theme.fg}>
            How was this one?
          </T>
        </Tap>
      ) : null}
    </View>
  );
}
