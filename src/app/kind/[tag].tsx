import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { allBooks, picksFor } from '@/lib/catalog';
import { useSettings } from '@/lib/settings';
import { BookTile } from '@/ui/books';
import { tick } from '@/ui/motion';
import { Chip, RoundButton, T, useMiniRoom } from '@/ui/parts';
import { C, GUTTER } from '@/ui/theme';

// One shelf of the free library in full ("See all" from a Library shelf): every book of its kinds, the hand-picked
// ones first, then the English library's most read. Thousands at most, so a list that draws only what is on screen.
// The tag "audio" is every free audiobook, "*" the English library's most read, and "picks" Home's Chosen for you in
// full: the hand-picked books in the reader's languages, what they like first.

const COLUMNS = 3;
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
  const { langs, interests } = useSettings();
  const shelf = useMemo(() => (tags.includes('picks') ? picksFor(langs, interests) : allBooks().filter((b) => (audio ? !!b.audiobook : tags.includes('*') ? b.lang === 'en' && b.id.startsWith('pg-') : tags.includes('ta') ? b.lang === 'ta' : b.tags.some((t) => tags.includes(t))))), [tags, audio, langs, interests]);
  // Narrowing a shelf, as the audiobook apps have it: by kind of book, language, and in order of most read, A to Z, or
  // (audiobooks) shortest first.
  const [genre, setGenre] = useState<string | null>(null);
  const [lang, setLang] = useState<'all' | 'en' | 'ta'>('all');
  const [order, setOrder] = useState<'popular' | 'az' | 'short'>('popular');
  const genres = useMemo(() => {
    const n = new Map<string, number>();
    for (const b of shelf) for (const t of b.tags) if (!tags.includes(t)) n.set(t, (n.get(t) ?? 0) + 1);
    return [...n].filter(([, c]) => c >= 3 && c < shelf.length).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
  }, [shelf, tags]);
  const both = useMemo(() => shelf.some((b) => b.lang === 'ta') && shelf.some((b) => b.lang !== 'ta'), [shelf]);
  const books = useMemo(() => {
    const list = shelf.filter((b) => (!genre || b.tags.includes(genre)) && (lang === 'all' || (lang === 'ta' ? b.lang === 'ta' : b.lang !== 'ta')));
    if (order === 'az') return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (order === 'short') return [...list].sort((a, b) => (a.librivox?.[1] ?? 9e9) - (b.librivox?.[1] ?? 9e9));
    return list;
  }, [shelf, genre, lang, order]);
  const pick = <V,>(set: (v: V) => void, v: V) => {
    tick();
    set(v);
  };
  const ORDERS: { id: typeof order; label: string }[] = [
    { id: 'popular', label: 'Most read' },
    { id: 'az', label: 'A to Z' },
    ...(audio ? [{ id: 'short' as const, label: 'Shortest' }] : []),
  ];
  const tile = Math.floor((width - GUTTER * 2 - GAP * (COLUMNS - 1)) / COLUMNS);

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <FlatList
        data={books}
        keyExtractor={(b) => b.id}
        numColumns={COLUMNS}
        // Counted in rows of three. A screenful and a row to open with (it was 18 rows, 54 covers, before the first
        // frame), then two rows at a time, quickly, as the shelf nears them; rows far off screen are let go by Android,
        // so a fling over a thousand covers stays light.
        initialNumToRender={5}
        maxToRenderPerBatch={2}
        updateCellsBatchingPeriod={30}
        windowSize={9}
        removeClippedSubviews
        columnWrapperStyle={{ gap: GAP, paddingHorizontal: GUTTER }}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 + mini, rowGap: 22 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 4 }}>
            <View style={{ paddingHorizontal: 16, alignItems: 'flex-start' }}>
              <RoundButton name="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/library'))} />
            </View>
            <T v="display" accessibilityRole="header" style={{ paddingHorizontal: GUTTER, marginTop: 14 }}>
              {title ?? tags.map((t) => NAMES[t] ?? t.charAt(0).toUpperCase() + t.slice(1)).join(', ')}
            </T>
            {genres.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingTop: 14 }}>
                <Chip label="All" on={!genre} onPress={() => pick(setGenre, null)} />
                {genres.map((g) => (
                  <Chip key={g} label={g} on={genre === g} onPress={() => pick(setGenre, genre === g ? null : g)} />
                ))}
              </ScrollView>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8, paddingHorizontal: GUTTER, marginTop: 14 }}>
              {ORDERS.map((o) => (
                <T key={o.id} v="metaM" color={order === o.id ? C.ink : C.mute} onPress={() => pick(setOrder, o.id)} accessibilityRole="radio" accessibilityState={{ checked: order === o.id }} suppressHighlighting>
                  {o.label}
                </T>
              ))}
              {both ? <View style={{ width: 1, height: 14, backgroundColor: C.line }} /> : null}
              {both
                ? (['all', 'en', 'ta'] as const).map((l) => (
                    <T key={l} v="metaM" color={lang === l ? C.ink : C.mute} onPress={() => pick(setLang, l)} accessibilityRole="radio" accessibilityState={{ checked: lang === l }} suppressHighlighting>
                      {l === 'all' ? 'All languages' : l === 'en' ? 'English' : 'தமிழ்'}
                    </T>
                  ))
                : null}
            </View>
            <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 10 }}>
              {books.length ? `${books.length.toLocaleString('en-IN')} free ${audio ? (books.length === 1 ? 'audiobook' : 'audiobooks') : books.length === 1 ? 'book' : 'books'}` : (shelf.length ? 'Nothing here with these choices.' : 'No books on this shelf yet.')}
            </T>
          </View>
        }
        renderItem={({ item }) => <BookTile b={item} width={tile} titled />}
      />
      {/* The status bar's strip stays solid over the scrolling shelf (DESIGN.md). */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.page }} />
      {/* Solid under the phone's own buttons, so nothing scrolls beneath them (DESIGN.md: solid bars). */}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page }} />
    </View>
  );
}
