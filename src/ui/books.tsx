import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import type { Book, Collection } from '@/lib/catalog';
import { book as findBook } from '@/lib/catalog';

import { Cover } from './cover';
import { Tap } from './motion';
import { Icon, T } from './parts';
import { GUTTER, K, R } from './theme';

// Book pieces shared by the home, the library and collections.

export function BookCover({ b, width }: { b: Book; width: number }) {
  return <Cover width={width} height={Math.round(width * 1.5)} title={b.title} author={b.author} uri={b.cover} tone={b.tone} />;
}

/** A small chip on a cover's corner: a free audiobook exists. */
function ListenBadge() {
  return (
    <View style={{ position: 'absolute', right: 6, bottom: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: K.card, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="headphones" size={15} color={K.indigo} filled />
    </View>
  );
}

/** A cover with its title and author under it, opening the book's page. */
export function BookTile({ b, width = 112 }: { b: Book; width?: number }) {
  const router = useRouter();
  return (
    <Tap onPress={() => router.push(`/book/${b.id}`)} accessibilityRole="button" accessibilityLabel={`${b.title}, ${b.authorRoman ?? b.author}`} style={{ width, gap: 10 }}>
      <View>
        <BookCover b={b} width={width} />
        {b.audiobook ? <ListenBadge /> : null}
      </View>
      <View style={{ gap: 1 }}>
        <T v="metaM" numberOfLines={2} style={{ fontSize: b.lang === 'ta' ? 12.5 : 13.5 }}>
          {b.title}
        </T>
        <T v="meta" color={K.mute} numberOfLines={1} style={{ fontSize: 12.5 }}>
          {b.authorRoman ?? b.author}
        </T>
      </View>
    </Tap>
  );
}

/** A row of covers that runs off the right edge, so it reads as "more this way". */
export function BookRow({ books, width = 112 }: { books: Book[]; width?: number }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -GUTTER }}
      contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 6, paddingBottom: 14, gap: 16 }}>
      {books.map((b) => (
        <BookTile key={b.id} b={b} width={width} />
      ))}
    </ScrollView>
  );
}

/** Three covers fanned like books on a table, for a collection's card. */
export function Fan({ ids, width = 64 }: { ids: string[]; width?: number }) {
  const books = ids.map(findBook).filter(Boolean).slice(0, 3) as Book[];
  const turns = ['-9deg', '0deg', '9deg'];
  const shift = [-width * 0.55, 0, width * 0.55];
  return (
    <View style={{ width: width * 2.2, height: width * 1.5 + 14, alignItems: 'center', justifyContent: 'flex-end' }} importantForAccessibility="no-hide-descendants">
      {books.map((b, i) => (
        <View
          key={b.id}
          style={{
            position: 'absolute',
            bottom: i === 1 ? 6 : 0,
            transform: [{ translateX: shift[i] ?? 0 }, { rotate: turns[i] ?? '0deg' }],
            zIndex: i === 1 ? 2 : 1,
          }}>
          <BookCover b={b} width={width} />
        </View>
      ))}
    </View>
  );
}

/** A collection as a tinted card with its books fanned on the right, as Headway lays out its collections. */
export function CollectionCard({ c, width = 280 }: { c: Collection; width?: number }) {
  const router = useRouter();
  return (
    <Tap
      onPress={() => router.push(`/collection/${c.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${c.title}. ${c.line}`}
      style={{ width, height: 158, borderRadius: R.panel, backgroundColor: c.tone.soft, padding: 16, flexDirection: 'row', overflow: 'hidden' }}>
      <View style={{ flex: 1, justifyContent: 'space-between', paddingRight: 4 }}>
        <View style={{ gap: 4 }}>
          <T v="cardTitle" numberOfLines={2} style={{ fontSize: 18, lineHeight: 23 }}>
            {c.title}
          </T>
          <T v="meta" color={K.ink2} numberOfLines={2}>
            {c.line}
          </T>
        </View>
        <T v="metaM" color={c.tone.ground}>{`${c.books.length} books`}</T>
      </View>
      <View style={{ justifyContent: 'flex-end', marginRight: -6, marginBottom: -4 }}>
        <Fan ids={c.books} width={52} />
      </View>
    </Tap>
  );
}
