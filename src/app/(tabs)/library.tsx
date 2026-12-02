import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOOKS, COLLECTIONS } from '@/lib/catalog';
import type { Book, Lang } from '@/lib/catalog';
import { useSettings } from '@/lib/settings';
import { BookCover, BookRow, CollectionCard } from '@/ui/books';
import { BlockPrint } from '@/ui/cover';
import { Rise, Tap, tick } from '@/ui/motion';
import { Icon, SectionHead, T } from '@/ui/parts';
import { GUTTER, K, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// The free library: public-domain and nationalised books and audiobooks, in Tamil and English. Every book shows its
// source and licence, and none is ever behind Premium. A hand-picked shelf for now; the full catalogue comes with
// milestones 3 and 4.

type Filter = 'all' | Lang;
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'en', label: 'English' },
  { id: 'ta', label: 'தமிழ்' },
];
const FEATURED = ['pride-and-prejudice', 'ponniyin-selvan', 'frankenstein', 'sherlock-holmes', 'sivagamiyin-sabatham', 'meditations'];

// The library's shelves, by what a book is; a shelf with nothing in the chosen language stays hidden.
const SHELVES: { title: string; tags: string[] }[] = [
  { title: 'Novels that last', tags: ['Literary fiction', 'Romance'] },
  { title: 'Mystery and adventure', tags: ['Mystery & thriller', 'Adventure'] },
  { title: 'Self-help and philosophy', tags: ['Self-help', 'Philosophy'] },
  { title: 'Science fiction, fantasy and horror', tags: ['Science fiction', 'Fantasy', 'Horror'] },
  { title: 'Tamil books', tags: ['Tamil literature'] },
  { title: 'Poetry', tags: ['Poetry'] },
  { title: 'For young readers', tags: ['Children’s', 'Young adult'] },
];

export default function Library() {
  const insets = useSafeAreaInsets();
  const s = useSettings();
  const [filter, setFilter] = useState<Filter>(s.langs.length === 1 ? s.langs[0] : 'all');
  const shown = BOOKS.filter((b) => filter === 'all' || b.lang === filter);
  const featured = FEATURED.map((id) => shown.find((b) => b.id === id)).filter(Boolean) as Book[];
  const collections = COLLECTIONS.filter((c) => c.books.some((id) => shown.some((b) => b.id === id)));
  const listen = shown.filter((b) => b.audiobook);
  const search = () => toast('Search comes in the next update', undefined, 'search');

  return (
    <View style={{ flex: 1, backgroundColor: K.ground, paddingTop: insets.top }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 36, gap: 16 }} stickyHeaderIndices={[1]}>
        <Rise i={0} style={{ paddingTop: 12, paddingLeft: 4 }}>
          <T v="display" accessibilityRole="header">
            Library
          </T>
          <T v="meta" color={K.ink2} style={{ marginTop: 2 }}>
            Every book here is free to read and keep.
          </T>
        </Rise>

        <View style={{ backgroundColor: K.ground, paddingVertical: 6, gap: 12, marginHorizontal: -GUTTER, paddingHorizontal: GUTTER }}>
          <Pressable
            onPress={search}
            accessibilityRole="search"
            accessibilityLabel="Search free books"
            style={({ pressed }) => ({ height: 50, borderRadius: R.pill, backgroundColor: pressed ? K.indigoSoft : K.card, borderWidth: 1, borderColor: K.hair, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 10 })}>
            <Icon name="search" size={22} color={K.ink2} />
            <T v="body" color={K.mute}>
              Books and authors, in Tamil or English
            </T>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="tablist">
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
                  style={{ height: 36, paddingHorizontal: 18, borderRadius: R.pill, justifyContent: 'center', backgroundColor: on ? K.ink : K.card, borderWidth: 1, borderColor: on ? K.ink : K.hair }}>
                  <T v="label" color={on ? '#FFFFFF' : K.ink2} style={{ fontSize: 14 }}>
                    {f.label}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>

        {featured.length ? (
          <Rise i={1}>
            <Featured books={featured} key={filter} />
          </Rise>
        ) : null}

        <Rise i={2}>
          <SectionHead title="Collections" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -GUTTER }} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 10, gap: 12 }}>
            {collections.map((c) => (
              <CollectionCard key={c.id} c={c} width={276} />
            ))}
          </ScrollView>
        </Rise>

        {listen.length ? (
          <Rise i={3}>
            <SectionHead title="Listen free" />
            <T v="meta" color={K.ink2} style={{ marginTop: 2 }}>
              Read by LibriVox volunteers. Any other book can be read aloud by your phone.
            </T>
            <BookRow books={listen} />
          </Rise>
        ) : null}

        {SHELVES.map((sh, i) => {
          const books = shown.filter((b) => b.tags.some((t) => sh.tags.includes(t)));
          if (!books.length || (filter === 'ta' && sh.title === 'Tamil books')) return null;
          return (
            <Rise key={sh.title} i={4 + i}>
              <SectionHead title={sh.title} />
              <BookRow books={books} />
            </Rise>
          );
        })}

        <T v="meta" color={K.mute} style={{ textAlign: 'center', marginTop: 8, paddingHorizontal: 12 }}>
          From Standard Ebooks, LibriVox, Tamil Wikisource and Project Madurai. Public domain and nationalised books only.
        </T>
      </ScrollView>
    </View>
  );
}

/** Big featured cards that page sideways: the book's endpaper, its cover and a line, as Blinkist leads its library. */
function Featured({ books }: { books: Book[] }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const card = width - GUTTER * 2;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / (card + 12)));
  return (
    <View style={{ gap: 12 }}>
      <ScrollView
        horizontal
        pagingEnabled={false}
        snapToInterval={card + 12}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        style={{ marginHorizontal: -GUTTER }}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}>
        {books.map((b) => (
          <Tap
            key={b.id}
            scale={0.985}
            onPress={() => router.push(`/book/${b.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${b.roman ?? b.title}, ${b.authorRoman ?? b.author}. ${b.about}`}
            style={{ width: card, height: 236, borderRadius: R.panel, overflow: 'hidden', backgroundColor: b.tone.ground }}>
            <View style={{ position: 'absolute', inset: 0, opacity: 0.55 }}>
              <BlockPrint width={card} height={236} tone={b.tone} scale={0.8} />
            </View>
            <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, right: 0, backgroundColor: b.tone.ground, opacity: 0.72 }} />
            <View style={{ flex: 1, flexDirection: 'row', padding: 20, gap: 14 }}>
              <View style={{ flex: 1, justifyContent: 'space-between' }}>
                <View style={{ gap: 6 }}>
                  <T v="cardTitle" color="#FFFFFF" numberOfLines={3} style={{ fontSize: 19, lineHeight: 25 }}>
                    {b.title}
                  </T>
                  <T v="meta" color="rgba(255,255,255,0.82)">{`${b.authorRoman ?? b.author} · ${b.parts}`}</T>
                </View>
                <T v="meta" color="rgba(255,255,255,0.9)" numberOfLines={3}>
                  {b.about}
                </T>
              </View>
              <View style={{ justifyContent: 'center' }}>
                <BookCover b={b} width={96} />
              </View>
            </View>
          </Tap>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }} importantForAccessibility="no-hide-descendants">
        {books.map((b, i) => (
          <View key={b.id} style={{ width: i === page ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? K.indigo : K.ring }} />
        ))}
      </View>
    </View>
  );
}
