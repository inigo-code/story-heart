import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

import { BOOKS, COLLECTIONS } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { BookCover, BookRow, CollectionCard } from '@/ui/books';
import { tintOf } from '@/ui/cover';
import { Rise, Tap, tick } from '@/ui/motion';
import { Icon, RoundButton, SectionHead, T, TabPage } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, F, GUTTER, R, fontFor, hasTamil, lift } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Library: every place books come from, one chip per source (the free library, this phone, the reader's own servers),
// then the chosen source's books. Only the free library is live before milestone 7.

type Filter = 'all' | 'en' | 'ta' | string;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'Literary fiction', label: 'Novels' },
  { id: 'Mystery & thriller', label: 'Mystery' },
  { id: 'Self-help', label: 'Self-help' },
  { id: 'Science fiction', label: 'Sci-fi' },
  { id: 'Children’s', label: 'Children’s' },
  { id: 'Poetry', label: 'Poetry' },
  { id: 'en', label: 'English' },
  { id: 'ta', label: 'தமிழ்' },
];

const SHELVES: { title: string; tags: string[] }[] = [
  { title: 'Novels that last', tags: ['Literary fiction', 'Romance'] },
  { title: 'Mystery and adventure', tags: ['Mystery & thriller', 'Adventure'] },
  { title: 'Self-help and philosophy', tags: ['Self-help', 'Philosophy'] },
  { title: 'Science fiction, fantasy and horror', tags: ['Science fiction', 'Fantasy', 'Horror'] },
  { title: 'Tamil books', tags: ['Tamil literature'] },
  { title: 'Poetry', tags: ['Poetry'] },
  { title: 'For young readers', tags: ['Children’s', 'Young adult'] },
];

const FEATURED = ['pride-and-prejudice', 'meditations', 'ponniyin-selvan', 'frankenstein', 'sherlock-holmes', 'self-help'];

const SOURCES: { id: string; label: string; icon: IconName; live?: boolean }[] = [
  { id: 'free', label: 'Free library', icon: 'auto-stories', live: true },
  { id: 'phone', label: 'On this phone', icon: 'smartphone' },
];

export default function Library() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const shown = BOOKS.filter((b) => filter === 'all' || b.lang === filter || b.tags.includes(filter));
  const featured = FEATURED.map((id) => shown.find((b) => b.id === id)).filter(Boolean) as Book[];
  const listen = shown.filter((b) => b.audiobook);
  const collections = COLLECTIONS.filter((c) => c.books.some((id) => shown.some((b) => b.id === id)));
  const later = () => toast('Your own libraries come in a later update', undefined, 'dns');

  return (
    <TabPage title="Library" actions={<RoundButton name="add" label="Add a library" onPress={later} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8 }}>
        {SOURCES.map((s) => (
          <Tap
            key={s.id}
            onPress={s.live ? undefined : later}
            accessibilityRole="tab"
            accessibilityState={{ selected: !!s.live }}
            scale={0.95}
            style={[styles.source, s.live ? styles.sourceOn : null]}>
            <View style={[styles.logo, { backgroundColor: s.live ? C.flame : C.band }]}>
              <Icon name={s.icon} size={15} color={s.live ? C.white : C.ink} filled />
            </View>
            <T v="label" color={s.live ? C.white : C.ink} style={{ fontSize: 13.5 }}>
              {s.label}
            </T>
          </Tap>
        ))}
        <Tap onPress={later} accessibilityRole="button" scale={0.95} style={[styles.source, { borderStyle: 'dashed' }]}>
          <Icon name="add" size={18} color={C.ink2} />
          <T v="label" color={C.ink2} style={{ fontSize: 13.5 }}>
            Kavita, Audiobookshelf…
          </T>
        </Tap>
      </ScrollView>

      <Pressable
        onPress={() => router.push('/search')}
        accessibilityRole="search"
        accessibilityLabel="Search the library"
        style={({ pressed }) => [styles.search, pressed ? { backgroundColor: C.press } : null]}>
        <Icon name="search" size={21} color={C.ink2} />
        <T v="body" color={C.mute}>
          Title, author or kind of book
        </T>
      </Pressable>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingTop: 14 }}>
        {FILTERS.map((f) => {
          const on = f.id === filter;
          return (
            <Pressable
              key={f.id}
              onPress={() => {
                tick();
                setFilter(f.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={{ height: 34, paddingHorizontal: 14, borderRadius: R.pill, justifyContent: 'center', backgroundColor: on ? C.ink : C.band }}>
              <T v="label" color={on ? C.white : C.ink} style={{ fontSize: 13.5 }}>
                {f.label}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      {featured.length ? (
        <Rise i={1} style={{ marginTop: 22 }} key={`f-${filter}`}>
          <Featured books={featured} />
        </Rise>
      ) : null}

      {collections.length ? (
        <Rise i={2} style={{ backgroundColor: C.band, marginTop: 26, paddingTop: 20, paddingBottom: 22 }}>
          <SectionHead title="Collections" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 12 }}>
            {collections.map((c) => (
              <CollectionCard key={c.id} c={c} />
            ))}
          </ScrollView>
        </Rise>
      ) : null}

      {listen.length ? (
        <Rise i={3} style={{ marginTop: 26 }}>
          <SectionHead title="Listen free" sub="Read by LibriVox volunteers. Your phone can read any other book aloud." />
          <BookRow books={listen} width={108} titled />
        </Rise>
      ) : null}

      {SHELVES.map((sh, i) => {
        const books = shown.filter((b) => b.tags.some((t) => sh.tags.includes(t)));
        if (!books.length) return null;
        return (
          <Rise key={sh.title} i={4 + i} style={{ marginTop: 26 }}>
            <SectionHead title={sh.title} />
            <BookRow books={books} width={108} titled />
          </Rise>
        );
      })}

      <T v="meta" color={C.mute} style={{ textAlign: 'center', marginTop: 30, paddingHorizontal: GUTTER + 10 }}>
        Every book here is public domain or nationalised: free to read and keep. From Standard Ebooks, Project Gutenberg,
        LibriVox, Tamil Wikisource and Project Madurai.
      </T>
    </TabPage>
  );
}

/** Featured books as wide cards in their own colour that page sideways; the cards beside the centre one sit back. */
function Featured({ books }: { books: Book[] }) {
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const card = width - GUTTER * 2;
  const step = card + 12;
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });
  return (
    <View style={{ gap: 14 }}>
      <Animated.ScrollView
        horizontal
        snapToInterval={step}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / step))}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}>
        {books.map((b, i) => (
          <FeaturedCard key={b.id} b={b} i={i} x={x} step={step} card={card} />
        ))}
      </Animated.ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }} importantForAccessibility="no-hide-descendants">
        {books.map((b, i) => (
          <View key={b.id} style={{ width: i === page ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? C.ink : C.line }} />
        ))}
      </View>
    </View>
  );
}

function FeaturedCard({ b, i, x, step, card }: { b: Book; i: number; x: SharedValue<number>; step: number; card: number }) {
  const router = useRouter();
  const tamil = hasTamil(b.title);
  const a = useAnimatedStyle(() => {
    const d = Math.abs(x.get() / step - i);
    return { transform: [{ scale: interpolate(d, [0, 1], [1, 0.92], 'clamp') }], opacity: interpolate(d, [0, 1], [1, 0.75], 'clamp') };
  });
  return (
    <Animated.View style={a}>
      <Tap
        scale={0.985}
        onPress={() => router.push(`/book/${b.id}`)}
        accessibilityRole="button"
        accessibilityLabel={`${b.roman ?? b.title}, ${b.authorRoman ?? b.author}. ${b.about}`}
        style={[{ width: card, height: 250, borderRadius: R.hero, backgroundColor: tintOf(b.art), flexDirection: 'row', overflow: 'hidden' }, lift]}>
        <View style={{ flex: 1, padding: 20, paddingRight: 10 }}>
          <T color={C.white} numberOfLines={3} style={{ fontFamily: fontFor(F.cover, b.title), fontSize: tamil ? 20 : 25, lineHeight: tamil ? 30 : 26, letterSpacing: tamil ? 0 : -0.5 }}>
            {b.title}
          </T>
          <T v="meta" color="rgba(255,255,255,0.8)" style={{ marginTop: 6 }}>
            {`${b.authorRoman ?? b.author} · ${b.kind}`}
          </T>
          <View style={{ flex: 1 }} />
          <T v="meta" color="rgba(255,255,255,0.88)" numberOfLines={3}>
            {b.about}
          </T>
        </View>
        <View style={{ justifyContent: 'center', paddingRight: 20 }}>
          <BookCover b={b} width={104} />
        </View>
      </Tap>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  source: {
    height: 40,
    borderRadius: R.pill,
    paddingLeft: 8,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: C.outline,
    backgroundColor: C.white,
  },
  sourceOn: { backgroundColor: C.ink, borderColor: C.ink },
  logo: { width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  search: {
    marginHorizontal: GUTTER,
    marginTop: 16,
    height: 50,
    borderRadius: 14,
    backgroundColor: C.band,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
});
