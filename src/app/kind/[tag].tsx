import { useLocalSearchParams, useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { booksIn, classics, comicSeries, inLang, picksFor } from '@/lib/catalog';
import type { Book, Series } from '@/lib/catalog';
import { useSettings } from '@/lib/settings';
import { BookTile, SeriesTile, atCapitals } from '@/ui/books';
import { tick } from '@/ui/motion';
import { Chip, RoundButton, Segmented, T, TitleBar, useMiniRoom, useSettled } from '@/ui/parts';
import { C, GUTTER } from '@/ui/theme';

// One shelf of the free library in full ("See all" from a Library shelf): every book of its kinds, the hand-picked
// ones first, then the English library's most read. Thousands at most, so a list that draws only what is on screen.
// Comics are shown by their series; "series:nemo" is one of them, its issues in order.
// The tag "audio" is every free audiobook, "*" the English library's most read, and "picks" Home's Chosen for you in
// full: the hand-picked books in the reader's languages, what they like first.

const COLUMNS = 3;
/** Rows drawn while the page slides in: about a screenful under its title. */
const FIRST_ROWS = 3;
/** A to Z the way a reader expects (case and accents aside), made once: comparing with `localeCompare` made a
 * collator for every pair, and sorting thousands of titles took the phone a second. */
const byTitle = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const GAP = 12;

// A shelf's name when it's opened by a link without one.
const NAMES: Record<string, string> = { audio: 'Audiobooks', picks: 'Chosen for you', comics: 'Comics' };

export default function KindPage() {
  const { tag, title } = useLocalSearchParams<{ tag: string; title?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mini = useMiniRoom();
  const { width } = useWindowDimensions();
  const tags = useMemo(() => (tag ?? '').split(','), [tag]);
  const audio = tags.includes('audio');
  const pictures = tags.includes('Picture books');
  const { langs, interests } = useSettings();
  // Comics stand by their series, each opening on its own issues ("series:nemo").
  const series = useMemo(() => (tags.includes('Comics & graphic novels') ? comicSeries(langs) : null), [tags, langs]);
  const one = useMemo(() => (tag?.startsWith('series:') ? comicSeries(['en', 'ta']).find((s) => s.id === tag.slice(7)) : undefined), [tag]);
  const shelf = useMemo(() => (one ? one.issues : tags.includes('picks') ? picksFor(langs, interests) : tags.includes('ta') ? inLang(booksIn(langs), 'ta') : tags.includes('*') ? classics().filter((b) => langs.includes(b.lang)) : booksIn(langs).filter((b) => (audio ? !!b.audiobook : b.tags.some((t) => tags.includes(t))))), [one, tags, audio, langs, interests]);
  // Narrowing a shelf, as the audiobook apps have it: by kind of book, language, and in order of most read, A to Z, or
  // (audiobooks) shortest first.
  const [genre, setGenre] = useState<string | null>(null);
  const [lang, setLang] = useState<'all' | 'en' | 'ta'>(tags.includes('Picture books') ? 'en' : 'all');
  const [order, setOrder] = useState<'popular' | 'az' | 'short'>('popular');
  const genres = useMemo(() => {
    const n = new Map<string, number>();
    for (const b of shelf) for (const t of b.tags) if (!tags.includes(t)) n.set(t, (n.get(t) ?? 0) + 1);
    return [...n].filter(([, c]) => c >= 3 && c < shelf.length).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
  }, [shelf, tags]);
  const both = useMemo(() => langs.includes('ta') && (shelf.some((b) => b.other) || shelf.some((b) => b.lang === 'ta')) && shelf.some((b) => b.lang !== 'ta'), [shelf, langs]);
  // The choices light at once; the shelf follows a moment later, so a tap never waits for thousands of books.
  const want = useDeferredValue({ genre, lang, order });
  const books = useMemo(() => {
    const list = (want.lang === 'all' ? shelf : inLang(shelf, want.lang)).filter((b) => !want.genre || b.tags.includes(want.genre));
    if (want.order === 'az') return [...list].sort((a, b) => byTitle.compare(a.title, b.title));
    if (want.order === 'popular' && pictures) return [...list].sort((a, b) => (a.level ?? 9) - (b.level ?? 9));
    if (want.order === 'short') return [...list].sort((a, b) => (a.librivox?.[1] ?? 9e9) - (b.librivox?.[1] ?? 9e9));
    return list;
  }, [shelf, want, pictures]);
  // While the page slides in only its first rows are drawn; the rest come once it has stopped.
  const settled = useSettled();
  const data: (Book | Series)[] = series ?? (settled ? books : books.slice(0, FIRST_ROWS * COLUMNS));
  const ORDERS: { id: typeof order; label: string }[] = [
    // The picture books stand by how much there is to read.
    { id: 'popular', label: pictures ? 'Easiest first' : 'Most read' },
    { id: 'az', label: 'A to Z' },
    ...(audio ? [{ id: 'short' as const, label: 'Shortest' }] : []),
  ];
  const tile = Math.floor((width - GUTTER * 2 - GAP * (COLUMNS - 1)) / COLUMNS);

  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const back = () => (router.canGoBack() ? router.back() : router.replace('/library'));
  const name = (title ? atCapitals(title) : one && atCapitals(one.name)) ?? tags.map((t) => NAMES[t] ?? t.charAt(0).toUpperCase() + t.slice(1)).join(', ');

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <Animated.FlatList
        onScroll={onScroll}
        scrollEventThrottle={16}
        data={data}
        keyExtractor={(b) => b.id}
        numColumns={COLUMNS}
        // Counted in rows of three. A screenful and a row to open with (it was 18 rows, 54 covers, before the first
        // frame), then two rows at a time, quickly, as the shelf nears them; rows far off screen are let go by Android,
        // so a fling over a thousand covers stays light.
        initialNumToRender={FIRST_ROWS}
        maxToRenderPerBatch={2}
        updateCellsBatchingPeriod={30}
        windowSize={9}
        removeClippedSubviews
        columnWrapperStyle={{ gap: GAP, paddingHorizontal: GUTTER }}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 + mini, rowGap: 22 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 4 }}>
            <View style={{ paddingHorizontal: 16, alignItems: 'flex-start' }}>
              <RoundButton name="arrow-back" label="Back" onPress={back} />
            </View>
            <T v="display" accessibilityRole="header" style={{ paddingHorizontal: GUTTER, marginTop: 14 }}>
              {name}
            </T>
            {one ? (
              <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 6 }}>
                {one.line}
              </T>
            ) : null}
            {genres.length && !series && !one ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingTop: 14 }}>
                <Chip label="All" on={!genre} onPress={() => (tick(), setGenre(null))} />
                {genres.map((g) => (
                  <Chip key={g} label={g} on={genre === g} onPress={() => (tick(), setGenre(genre === g ? null : g))} />
                ))}
              </ScrollView>
            ) : null}
            {/* Sort and language as real buttons (they were plain words, easy to miss), in a band each. */}
            {series || one ? null : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: GUTTER, marginTop: 14 }}>
              <Segmented label="Order" options={ORDERS} value={order} onChange={setOrder} />
              {both ? (
                <Segmented
                  label="Language"
                  options={[
                    // Every picture book is in both, so All would be the English ones again.
                    ...(pictures ? [] : [{ id: 'all' as const, label: 'All' }]),
                    { id: 'en', label: 'English' },
                    { id: 'ta', label: 'தமிழ்' },
                  ]}
                  value={lang}
                  onChange={setLang}
                />
              ) : null}
            </View>
            )}
            <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 10 }}>
              {series ? `${books.length.toLocaleString('en-IN')} free comics in ${series.length} series` : one ? `${books.length.toLocaleString('en-IN')} free ${books.length === 1 ? 'comic' : 'comics'}, in order` : books.length ? `${books.length.toLocaleString('en-IN')} free ${audio ? (books.length === 1 ? 'audiobook' : 'audiobooks') : books.length === 1 ? 'book' : 'books'}` : (shelf.length ? 'Nothing here with these choices.' : 'No books on this shelf yet.')}
            </T>
          </View>
        }
        renderItem={({ item }) => ('issues' in item ? <SeriesTile s={item} width={tile} /> : <BookTile b={item} width={tile} titled />)}
      />
      {/* The status bar's strip stays solid over the scrolling shelf (DESIGN.md). */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.page }} />
      {/* Its name and Back stay at hand however far down the shelf goes. */}
      <TitleBar y={y} title={name} onBack={back} />
      {/* Solid under the phone's own buttons, so nothing scrolls beneath them (DESIGN.md: solid bars). */}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page }} />
    </View>
  );
}
