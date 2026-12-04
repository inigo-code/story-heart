import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { allBooks } from '@/lib/catalog';
import { BookTile } from '@/ui/books';
import { RoundButton, T, useMiniRoom } from '@/ui/parts';
import { C, GUTTER } from '@/ui/theme';

// One shelf of the free library in full ("See all" from a Library shelf): every book of its kinds, the hand-picked
// ones first, then the English library's most read. Thousands at most, so a list that draws only what is on screen.
// The tag "audio" is every free audiobook, and "*" the English library's most read.

const COLUMNS = 3;
const GAP = 12;

export default function KindPage() {
  const { tag, title } = useLocalSearchParams<{ tag: string; title?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mini = useMiniRoom();
  const { width } = useWindowDimensions();
  const tags = useMemo(() => (tag ?? '').split(','), [tag]);
  const audio = tags.includes('audio');
  const books = useMemo(() => allBooks().filter((b) => (audio ? !!b.audiobook : tags.includes('*') ? b.lang === 'en' && b.id.startsWith('pg-') : b.tags.some((t) => tags.includes(t)))), [tags, audio]);
  const tile = Math.floor((width - GUTTER * 2 - GAP * (COLUMNS - 1)) / COLUMNS);

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <FlatList
        data={books}
        keyExtractor={(b) => b.id}
        numColumns={COLUMNS}
        initialNumToRender={18}
        windowSize={7}
        columnWrapperStyle={{ gap: GAP, paddingHorizontal: GUTTER }}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 + mini, rowGap: 22 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 4 }}>
            <View style={{ paddingHorizontal: 16, alignItems: 'flex-start' }}>
              <RoundButton name="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/library'))} />
            </View>
            <T v="display" accessibilityRole="header" style={{ paddingHorizontal: GUTTER, marginTop: 14 }}>
              {title ?? tags.join(', ')}
            </T>
            <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 4 }}>
              {books.length ? `${books.length.toLocaleString('en-IN')} free ${audio ? (books.length === 1 ? 'audiobook' : 'audiobooks') : books.length === 1 ? 'book' : 'books'}` : 'No books on this shelf yet.'}
            </T>
          </View>
        }
        renderItem={({ item }) => <BookTile b={item} width={tile} titled />}
      />
      {/* The status bar's strip stays solid over the scrolling shelf (DESIGN.md). */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.page }} />
    </View>
  );
}
