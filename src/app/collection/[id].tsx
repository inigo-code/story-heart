import { Redirect, useLocalSearchParams } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';

import { book, collection } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { BookTile, Fan } from '@/ui/books';
import { Rise } from '@/ui/motion';
import { Page, T } from '@/ui/parts';
import { GUTTER, K, R } from '@/ui/theme';

// A collection: its tinted band with the books fanned, then every book in a grid.

export default function CollectionPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = collection(id ?? '');
  const { width } = useWindowDimensions();
  if (!c) return <Redirect href="/library" />;
  const books = c.books.map(book).filter(Boolean) as Book[];
  const tile = Math.floor((width - GUTTER * 2 - 20) / 2);
  return (
    <Page title="">
      <Rise i={0} style={{ backgroundColor: c.tone.soft, borderRadius: R.panel, padding: 20, alignItems: 'center', gap: 14 }}>
        <Fan ids={c.books} width={78} />
        <View style={{ alignItems: 'center', gap: 4 }}>
          <T v="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {c.title}
          </T>
          <T v="body" color={K.ink2} style={{ textAlign: 'center' }}>
            {c.line}
          </T>
        </View>
      </Rise>
      <Rise i={1} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 22, marginTop: 8 }}>
        {books.map((b) => (
          <BookTile key={b.id} b={b} width={tile} />
        ))}
      </Rise>
    </Page>
  );
}
