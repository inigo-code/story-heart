import { Redirect, useLocalSearchParams } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';

import { book, collection } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { BookTile, Stack } from '@/ui/books';
import { Rise } from '@/ui/motion';
import { Page, T } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';

// A collection: its covers stacked on the soft band with its name, then every book in a grid.

export default function CollectionPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = collection(id ?? '');
  const { width } = useWindowDimensions();
  if (!c) return <Redirect href="/library" />;
  const books = c.books.map(book).filter(Boolean) as Book[];
  const tile = Math.floor((width - GUTTER * 2 - 18) / 2);
  return (
    <Page>
      <Rise i={0} style={{ marginHorizontal: GUTTER, marginTop: 14, backgroundColor: C.band, borderRadius: R.hero, paddingTop: 26, paddingBottom: 22, alignItems: 'center', gap: 18 }}>
        <Stack ids={c.books} width={92} />
        <View style={{ alignItems: 'center', gap: 4, paddingHorizontal: 20 }}>
          <T v="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {c.title}
          </T>
          <T v="body" color={C.ink2} style={{ textAlign: 'center' }}>
            {c.line}
          </T>
          <T v="meta" color={C.mute} style={{ textAlign: 'center' }}>
            {`${books.length} books`}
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
