import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { Book, Collection } from '@/lib/catalog';
import { book as findBook } from '@/lib/catalog';

import { Cover } from './cover';
import { Tap } from './motion';
import { Icon, T } from './parts';
import { C, GUTTER, R } from './theme';

// Book pieces shared by the home, the library, search and collections.

export function BookCover({ b, width, flat }: { b: Book; width: number; flat?: boolean }) {
  return <Cover width={width} title={b.title} author={b.author} uri={b.cover} art={b.art} flat={flat} />;
}

/** A cover with its tags under it (FREE, a headphones mark for an audiobook), as Apple Books shows GET and SAMPLE. */
export function BookTile({ b, width = 118, titled }: { b: Book; width?: number; titled?: boolean }) {
  const router = useRouter();
  return (
    <Tap
      onPress={() => router.push(`/book/${b.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${b.title}, ${b.authorRoman ?? b.author}${b.audiobook ? ', with an audiobook' : ''}`}
      style={{ width }}>
      <View>
        <BookCover b={b} width={width} />
        {b.audiobook ? (
          <View style={styles.listen} accessibilityElementsHidden importantForAccessibility="no">
            <Icon name="graphic-eq" size={15} color={C.white} />
          </View>
        ) : null}
      </View>
      {/* Covers stand on a shelf: a plank under each, running into the next across the gap. */}
      <View style={styles.plank} />
      {titled ? (
        <View style={{ marginTop: 6 }}>
          <T v="metaM" numberOfLines={2} style={{ fontSize: 13.5 }}>
            {b.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1} style={{ fontSize: 12.5 }}>
            {b.authorRoman ?? b.author}
          </T>
        </View>
      ) : null}
    </Tap>
  );
}

/** A row of covers that runs off the right edge, so it reads as "more this way". */
export function BookRow({ books, width = 118, titled }: { books: Book[]; width?: number; titled?: boolean }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 6, gap: 16 }}>
      {books.map((b) => (
        <BookTile key={b.id} b={b} width={width} titled={titled} />
      ))}
    </ScrollView>
  );
}

/** Up to three covers overlapped like books stood on a table, the first in front. */
export function Stack({ ids, width = 70 }: { ids: string[]; width?: number }) {
  const books = ids.map(findBook).filter(Boolean).slice(0, 3) as Book[];
  return (
    <View style={{ width: width * (1 + 0.42 * (books.length - 1)), height: width * 1.5 }} importantForAccessibility="no-hide-descendants">
      {books
        .map((b, i) => (
          <View key={b.id} style={{ position: 'absolute', left: i * width * 0.42, top: i * 6, zIndex: 3 - i }}>
            <BookCover b={b} width={width} />
          </View>
        ))
        .reverse()}
    </View>
  );
}

/** A collection as a card with its covers stacked on the right, as Apple Books lays out "More to Explore". */
export function CollectionCard({ c, width = 312 }: { c: Collection; width?: number }) {
  const router = useRouter();
  return (
    <Tap
      onPress={() => router.push(`/collection/${c.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${c.title}. ${c.line}`}
      style={{ width, minHeight: 170, borderRadius: R.card, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, flexDirection: 'row', overflow: 'hidden' }}>
      <View style={{ flex: 1, padding: 18, justifyContent: 'space-between' }}>
        <T v="section" numberOfLines={3} style={{ fontSize: 21, lineHeight: 25 }}>
          {c.title}
        </T>
        <T v="meta" color={C.ink2} numberOfLines={2}>
          {c.line}
        </T>
      </View>
      <View style={{ justifyContent: 'flex-end', paddingRight: 14, paddingTop: 22, marginBottom: -26 }}>
        <Stack ids={c.books} width={56} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  // The audiobook mark stands on the shelf at the cover's foot, clear of the title printed on real covers.
  listen: {
    position: 'absolute',
    right: -6,
    bottom: -12,
    zIndex: 1,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.ink,
    borderWidth: 2,
    borderColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plank: { height: 5, marginLeft: -8, marginRight: -8, marginTop: 1, borderRadius: 2, backgroundColor: '#DCCFBD' },
});
