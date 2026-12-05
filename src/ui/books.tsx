import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Book, Collection } from '@/lib/catalog';
import { book as findBook } from '@/lib/catalog';

import { Cover } from './cover';
import { ICON_FONT, glyph } from './icons';
import { Tap } from './motion';
import { Icon, T } from './parts';
import { C, GUTTER, R } from './theme';

// Book pieces shared by the home, the library, search and collections.

export function BookCover({ b, width, flat }: { b: Book; width: number; flat?: boolean }) {
  return <Cover width={width} title={b.title} author={b.author} uri={b.cover} art={b.art} flat={flat} />;
}

/** A cover standing on its shelf plank. An audiobook shows headphones before the author's name; nothing is drawn over
 * the cover itself, since real covers print their title anywhere. */
// A long shelf mounts hundreds of these as it's flung, so each is as few views as it can be: no animation hooks of its
// own (the press shows at once, as a grid of covers does), the title and author as two texts with nothing around them,
// and the headphones a letter inside the author's line.
export function BookTile({ b, width = 118, titled }: { b: Book; width?: number; titled?: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(`/book/${b.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${b.title}, ${b.authorRoman ?? b.author}${b.audiobook ? ', with an audiobook' : ''}`}
      style={({ pressed }) => [{ width }, pressed ? styles.pressed : null]}>
      <BookCover b={b} width={width} />
      {/* Covers stand on a shelf: a plank under each, running into the next across the gap. */}
      <View style={styles.plank} />
      {titled ? (
        <T v="metaM" numberOfLines={2} style={styles.title}>
          {b.title}
        </T>
      ) : null}
      {titled ? (
        <T v="meta" color={C.ink2} numberOfLines={1} style={styles.by}>
          {b.audiobook ? <Text style={styles.glyph}>{glyph('headphones')}</Text> : null}
          {b.audiobook ? ' ' : null}
          {b.authorRoman ?? b.author}
        </T>
      ) : null}
    </Pressable>
  );
}

/** How many covers a row draws at first: a little more than a phone's width. */
const FIRST = 5;

/**
 * A shelf of covers that runs off the right edge and scrolls sideways. It draws the first few at once and the rest when
 * the reader first swipes it (a few a frame), so a page of many shelves opens quickly: a list that measured and filled
 * itself behind each row held the phone up after every shelf appeared.
 */
export function BookRow({ books, width = 118, titled }: { books: Book[]; width?: number; titled?: boolean }) {
  const [count, setCount] = useState(Math.min(FIRST, books.length));
  const filling = useRef(false);
  const more = () => {
    if (filling.current || count >= books.length) return;
    filling.current = true;
    let n = count;
    const step = () => {
      n = Math.min(books.length, n + 4);
      setCount(n);
      if (n < books.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      onScrollBeginDrag={more}
      // A screen reader's scroll doesn't drag.
      onScroll={more}
      scrollEventThrottle={250}
      contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 6, gap: ROW_GAP }}>
      {books.slice(0, count).map((b) => (
        <BookTile key={b.id} b={b} width={width} titled={titled} />
      ))}
    </ScrollView>
  );
}

const ROW_GAP = 16;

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
  const books = c.books.map(findBook).filter(Boolean) as Book[];
  const heard = books.filter((b) => b.audiobook).length;
  return (
    <Tap
      onPress={() => router.push(`/collection/${c.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${c.title}. ${c.line}. ${books.length} books${heard ? `, ${heard} to listen to` : ''}`}
      style={{ width, minHeight: 170, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, flexDirection: 'row', overflow: 'hidden' }}>
      <View style={{ flex: 1, padding: 18, justifyContent: 'space-between' }}>
        <T v="section" numberOfLines={3} style={{ fontSize: 21, lineHeight: 25 }}>
          {c.title}
        </T>
        <View style={{ gap: 10 }}>
          <T v="meta" color={C.ink2} numberOfLines={2}>
            {c.line}
          </T>
          {/* How much is in it, as Apple Books counts a collection. */}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <View style={styles.count}>
              <Icon name="auto-stories" size={13} color={C.ink2} />
              <T v="small" color={C.ink2}>{`${books.length} books`}</T>
            </View>
            {heard ? (
              <View style={styles.count}>
                <Icon name="headphones" size={13} color={C.ink2} />
                <T v="small" color={C.ink2}>{`${heard}`}</T>
              </View>
            ) : null}
          </View>
        </View>
      </View>
      <View style={{ justifyContent: 'flex-end', paddingRight: 14, paddingTop: 22, marginBottom: -26 }}>
        <Stack ids={c.books} width={56} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  plank: { height: 5, marginLeft: -8, marginRight: -8, marginTop: 1, borderRadius: 2, backgroundColor: C.plank },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.85 },
  title: { fontSize: 13.5, marginTop: 6 },
  by: { fontSize: 12.5 },
  glyph: { fontFamily: ICON_FONT, fontSize: 13, color: C.ink2 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 24, paddingHorizontal: 8, borderRadius: R.pill, backgroundColor: C.band },
});
