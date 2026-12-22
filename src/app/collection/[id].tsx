import { Redirect, useLocalSearchParams } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';

import { book, collection } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { BookTile, Stack } from '@/ui/books';
import { Rise } from '@/ui/motion';
import { Page, T, useSettled } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';

// A collection: its covers stacked on the soft band with its name, then every book in a grid.

export default function CollectionPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = collection(id ?? '');
  const { width } = useWindowDimensions();
  // The hand-picked books at once; those from the libraries once the page has slid in, as looking them up the first
  // time reads a whole library.
  const settled = useSettled();
  if (!c) return <Redirect href="/library" />;
  const books = (settled ? c.books : c.books.filter((id) => !/^(pg|ta|ft|pc)-/.test(id))).map(book).filter(Boolean) as Book[];
  const tile = Math.floor((width - GUTTER * 2 - 18) / 2);
  return (
    <Page barTitle={c.title}>
      <Rise i={0} style={{ marginHorizontal: GUTTER, marginTop: 14, backgroundColor: C.band, borderRadius: R.hero, paddingTop: 26, paddingBottom: 22, alignItems: 'center', gap: 18 }}>
        <Stack ids={c.books} width={92} />
        <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 4, paddingHorizontal: 20 }}>
          <T v="title" accessibilityRole="header" style={{ alignSelf: 'stretch', textAlign: 'center' }}>
            {c.title}
          </T>
          <T v="body" color={C.ink2} style={{ textAlign: 'center' }}>
            {c.line}
          </T>
          <T v="meta" color={C.mute} style={{ textAlign: 'center' }}>
            {`${c.books.length} books`}
          </T>
        </View>
      </Rise>
      <Rise i={1} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 26, paddingHorizontal: GUTTER, marginTop: 24 }}>
        {books.map((b) => (
          <BookTile key={b.id} b={b} width={tile} titled />
        ))}
      </Rise>
    </Page>
  );
}
