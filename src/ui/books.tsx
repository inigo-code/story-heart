import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import type { Book, Collection, CoverBook, Series } from '@/lib/catalog';
import { book as findBook, facesOf, heardIn } from '@/lib/catalog';

import { Cover } from './cover';
import { InlineIcon } from './icons';
import { Tap } from './motion';
import { T } from './parts';
import { BLOCKS, C, F, GUTTER, PLANK, R } from './theme';

// Book pieces shared by the home, the library, search and collections.

export function BookCover({ b, width, flat }: { b: CoverBook; width: number; flat?: boolean }) {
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
          {atCapitals(b.title)}
        </T>
      ) : null}
      {titled ? (
        <T v="meta" color={C.ink2} numberOfLines={1}>
          {b.audiobook ? <InlineIcon name="headphones" size={13} color={C.ink2} /> : null}
          {b.audiobook ? ' ' : null}
          {b.authorRoman ?? b.author}
        </T>
      ) : null}
    </Pressable>
  );
}

/** A name of joined words may turn at its capitals (MiniFantasy|Theater), not in the middle of one. */
export const atCapitals = (name: string) => name.replace(/([a-z]{3})(?=[A-Z][a-z]{3})/g, '$1\u200b');

/** A comic's series on the shelf: its first issue's cover, with the next two behind it, and how many there are. Opens
 * all of its issues. */
export function SeriesTile({ s, width = 118 }: { s: Series; width?: number }) {
  const router = useRouter();
  const n = s.issues.length;
  // The covers behind show a sliver each, so the front one is that much narrower and all three fill the tile.
  const step = Math.round(width * 0.05);
  const w = width - step * 2;
  return (
    <Pressable
      onPress={() => (n === 1 ? router.push(`/book/${s.issues[0]!.id}`) : router.push({ pathname: '/kind/[tag]', params: { tag: `series:${s.id}`, title: s.name } }))}
      accessibilityRole="button"
      accessibilityLabel={`${s.name}, ${n} ${n === 1 ? 'comic' : 'comics'}`}
      style={({ pressed }) => [{ width }, pressed ? styles.pressed : null]}>
      <View style={{ height: width * 1.5, justifyContent: 'flex-end' }}>
        {s.issues
          .slice(0, 3)
          .map((b, i) => (
            <View key={b.id} style={{ position: 'absolute', left: i * step, bottom: 0 }}>
              <BookCover b={b} width={w - i * 3} flat={i > 0} />
            </View>
          ))
          .reverse()}
      </View>
      <View style={styles.plank} />
      <T v="metaM" numberOfLines={2} style={styles.title}>
        {atCapitals(s.name)}
      </T>
      <T v="meta" color={C.ink2} numberOfLines={1}>
        {`${n} ${n === 1 ? 'comic' : 'comics'}`}
      </T>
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

/** A collection as a colour block (DESIGN.md): a fan of its covers, its name in the serif and how many books. `i`
 * picks its colour, so neighbours differ; `width` sets it in a row, and without one it fills the page's width. */
export function CollectionCard({ c, i = 0, width }: { c: Collection; i?: number; width?: number }) {
  const router = useRouter();
  // Only the three covers shown, without loading the libraries the books come from (facesOf).
  const books = facesOf(c);
  const total = c.books.length;
  const heard = heardIn(c);
  const k = BLOCKS[i % BLOCKS.length]!;
  const count = heard === total ? `${total} books to read or hear` : heard ? `${total} books, ${heard} to listen to` : `${total} books`;
  // Under the finger the covers fan out, as a hand spreads a few books to show them; let go and they gather again.
  const fan = useSharedValue(0);
  return (
    <Tap
      onPress={() => router.push(`/collection/${c.id}`)}
      onPressIn={() => fan.set(withSpring(1, { duration: 380, dampingRatio: 0.6, reduceMotion: ReduceMotion.System }))}
      onPressOut={() => fan.set(withSpring(0, { duration: 420, dampingRatio: 0.7, reduceMotion: ReduceMotion.System }))}
      accessibilityRole="button"
      accessibilityLabel={`${c.title}. ${c.line}. ${count}`}
      scale={0.98}
      style={[{ minHeight: 116, borderRadius: R.hero, backgroundColor: k.bg, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 18, paddingVertical: 12, gap: 14, overflow: 'hidden' }, width ? { width } : { marginHorizontal: GUTTER }]}>
      <View style={{ width: 54 + 26 * (Math.min(3, books.length) - 1), height: 92 }} importantForAccessibility="no-hide-descendants">
        {books.map((b, n) => (
          <FanCover key={b.id} b={b} n={n} fan={fan} />
        ))}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="section" color={k.fg} numberOfLines={3} style={{ fontSize: 20, lineHeight: 24 }}>
          {c.title}
        </T>
        <T v="meta" color={k.fg} numberOfLines={3} style={{ opacity: 0.75 }}>
          {c.line}
        </T>
        <T v="small" color={k.fg} numberOfLines={2} style={{ fontFamily: F.sansBold, marginTop: 4 }}>
          {count}
        </T>
      </View>
    </Tap>
  );
}

/** One of a colour card's covers, at its place in the fan: `fan` 0 gathered, 1 spread. */
function FanCover({ b, n, fan }: { b: CoverBook; n: number; fan: SharedValue<number> }) {
  const side = n - 1;
  const a = useAnimatedStyle(() => {
    const f = fan.get();
    return { transform: [{ translateX: f * side * 12 }, { translateY: -f * (side === 0 ? 8 : 3) }, { rotate: `${side * (5 + f * 9)}deg` }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: n * 26, top: 4 + n * 3, zIndex: 3 - n }, a]}>
      <BookCover b={b} width={54} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  plank: { ...PLANK, marginLeft: -8, marginRight: -8 },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.85 },
  title: { marginTop: 6 },
});
