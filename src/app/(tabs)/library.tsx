import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { COLLECTIONS, allBooks } from '@/lib/catalog';
import { useServers } from '@/lib/servers';
import type { Book } from '@/lib/catalog';
import { BookCover, BookRow, CollectionCard } from '@/ui/books';
import { Rise, Tap, tick } from '@/ui/motion';
import { Icon, Later, RoundButton, SectionHead, T, TabPage } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, F, GUTTER, R, fontFor, hasTamil, lift } from '@/ui/theme';

// Library: every place books come from, one chip per source (the free library, this phone, the reader's own servers),
// then the chosen source's books. Only the free library is live before milestone 7: the hand-picked books lead each
// shelf, then the English library from Project Gutenberg, most read first; each shelf opens in full.

type Filter = 'all' | 'en' | 'ta' | string;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'audio', label: 'Audiobooks' },
  { id: 'Literary fiction', label: 'Novels' },
  { id: 'Mystery & thriller', label: 'Mystery' },
  { id: 'Self-help', label: 'Self-help' },
  { id: 'Science fiction', label: 'Sci-fi' },
  { id: 'Children’s', label: 'Children’s' },
  { id: 'Comics & graphic novels', label: 'Comics' },
  { id: 'Poetry', label: 'Poetry' },
  { id: 'en', label: 'English' },
  { id: 'ta', label: 'தமிழ்' },
];

const PAPER = C.paper;
const PAPER2 = C.paper2;

const SHELVES: { title: string; tags: string[] }[] = [
  { title: 'Novels that last', tags: ['Literary fiction', 'Romance'] },
  { title: 'Comics', tags: ['Comics & graphic novels'] },
  { title: 'Mystery and adventure', tags: ['Mystery & thriller', 'Adventure'] },
  { title: 'Self-help and philosophy', tags: ['Self-help', 'Philosophy'] },
  { title: 'Science fiction, fantasy and horror', tags: ['Science fiction', 'Fantasy', 'Horror'] },
  { title: 'Tamil books', tags: ['Tamil literature'] },
  { title: 'Short stories', tags: ['Short stories'] },
  { title: 'Poetry', tags: ['Poetry'] },
  { title: 'History and lives', tags: ['History', 'Biography & memoir'] },
  { title: 'Science and nature', tags: ['Science & nature'] },
  { title: 'For young readers', tags: ['Children’s', 'Young adult'] },
];

/** How many books a shelf shows before "See all". */
const ON_SHELF = 20;

const FEATURED = ['pride-and-prejudice', 'meditations', 'ponniyin-selvan', 'frankenstein', 'sherlock-holmes', 'self-help'];

const SOURCES: { id: string; label: string; icon: IconName; live?: boolean }[] = [
  { id: 'free', label: 'Free library', icon: 'auto-stories', live: true },
  { id: 'mine', label: 'Your books', icon: 'smartphone' },
];

export default function Library() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const shown = allBooks().filter((b) => filter === 'all' || (filter === 'audio' ? !!b.audiobook : b.lang === filter || b.tags.includes(filter)));
  const mostRead = filter === 'all' || filter === 'en' || filter === 'audio' ? shown.filter((b) => b.id.startsWith('pg-')).slice(0, ON_SHELF) : [];
  const seeAll = (tags: string[], title: string) => router.push({ pathname: '/kind/[tag]', params: { tag: tags.join(','), title } });
  const featured = FEATURED.map((id) => shown.find((b) => b.id === id)).filter(Boolean) as Book[];
  // With Audiobooks chosen every shelf is audiobooks, so their own row steps aside.
  const listen = filter === 'audio' ? [] : shown.filter((b) => b.audiobook);
  const collections = COLLECTIONS.filter((c) => c.books.some((id) => shown.some((b) => b.id === id)));
  const servers = useServers();
  const addLibrary = () => router.push('/sources');
  // The shelves by kind are drawn a frame after the top of the page, so the page shows at once.
  const [rest, setRest] = useState(false);
  useEffect(() => {
    const f = requestAnimationFrame(() => setRest(true));
    return () => cancelAnimationFrame(f);
  }, []);

  return (
    <TabPage title="Library" actions={<RoundButton name="add" label="Sources" onPress={addLibrary} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8 }}>
        {SOURCES.map((s) => (
          <Tap
            key={s.id}
            onPress={s.live ? undefined : () => router.push('/mine')}
            accessibilityRole="tab"
            accessibilityState={{ selected: !!s.live }}
            scale={0.95}
            style={[styles.source, s.live ? styles.sourceOn : null]}>
            <View style={[styles.logo, { backgroundColor: s.live ? C.flame : C.band }]}>
              <Icon name={s.icon} size={15} color={s.live ? C.white : C.ink} filled />
            </View>
            <T v="label" color={s.live ? C.onInk : C.ink} style={{ fontSize: 13.5 }}>
              {s.label}
            </T>
          </Tap>
        ))}
        {servers.map((sv) => (
          <Tap key={sv.id} onPress={() => router.push({ pathname: '/server/[id]', params: { id: sv.id } })} accessibilityRole="button" scale={0.95} style={styles.source}>
            <View style={[styles.logo, { backgroundColor: C.band }]}>
              <Icon name={sv.kind === 'abs' ? 'headphones' : 'dns'} size={15} color={C.ink} filled />
            </View>
            <T v="label" style={{ fontSize: 13.5 }} numberOfLines={1}>
              {sv.name}
            </T>
          </Tap>
        ))}
        <Tap onPress={addLibrary} accessibilityRole="button" scale={0.95} style={[styles.source, { borderStyle: 'dashed' }]}>
          <Icon name="add" size={18} color={C.ink2} />
          <T v="label" color={C.ink2} style={{ fontSize: 13.5 }}>
            Sources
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
              style={{ minHeight: 34, paddingHorizontal: 14, borderRadius: R.pill, justifyContent: 'center', backgroundColor: on ? C.ink : C.band }}>
              <T v="label" color={on ? C.onInk : C.ink} style={{ fontSize: 13.5 }}>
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
        <Later height={330}>
          <Rise i={2} style={{ backgroundColor: C.band, marginTop: 26, paddingTop: 20, paddingBottom: 22 }}>
            <SectionHead title="Collections" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 12 }}>
              {collections.map((c) => (
                <CollectionCard key={c.id} c={c} />
              ))}
            </ScrollView>
          </Rise>
        </Later>
      ) : null}

      {listen.length ? (
        <Later height={320}>
          <Rise i={3} style={{ marginTop: 26 }}>
            <SectionHead title="Audiobooks" sub="Free, read by LibriVox volunteers. Your phone can read any other book aloud." onPress={() => seeAll(['audio'], 'Audiobooks')} />
            <BookRow books={listen.slice(0, ON_SHELF)} width={108} titled />
          </Rise>
        </Later>
      ) : null}

      {mostRead.length ? (
        <Later height={300}>
          <Rise i={4} style={{ marginTop: 26 }}>
            <SectionHead title="Most read this month" sub="On Project Gutenberg" onPress={() => seeAll(['*'], 'Most read')} />
            <BookRow books={mostRead} width={108} titled />
          </Rise>
        </Later>
      ) : null}

      {(rest ? SHELVES : []).map((sh, i) => {
        const books = shown.filter((b) => b.tags.some((t) => sh.tags.includes(t)));
        if (!books.length) return null;
        const more = books.length > ON_SHELF;
        return (
          <Later key={sh.title} height={290}>
            <Rise i={5 + i} style={{ marginTop: 26 }}>
              <SectionHead title={sh.title} onPress={more ? () => seeAll(sh.tags, sh.title) : undefined} />
              <BookRow books={books.slice(0, ON_SHELF)} width={108} titled />
            </Rise>
          </Later>
        );
      })}

      <T v="meta" color={C.mute} style={{ textAlign: 'center', marginTop: 30, paddingHorizontal: GUTTER + 10 }}>
        Every book here is public domain or nationalised: free to read and keep. From Standard Ebooks, Project Gutenberg
        and Tamil Wikisource.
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
        style={[{ width: card, minHeight: 250, borderRadius: 14, backgroundColor: PAPER, flexDirection: 'row', overflow: 'hidden', borderTopWidth: 6, borderTopColor: b.art.bg }, lift]}>
        {/* An open book: the cover on the left page, the first line set on the right, a soft gutter between. */}
        <View style={{ width: card * 0.44, alignItems: 'center', justifyContent: 'center', backgroundColor: PAPER2 }}>
          <BookCover b={b} width={Math.min(108, card * 0.32)} />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: card * 0.44 - 14, top: 0, bottom: 0, width: 28 }}>
          <Svg width={28} height={250}>
            <Defs>
              <LinearGradient id={`gutter${i}`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#000" stopOpacity={0} />
                <Stop offset="0.5" stopColor="#000" stopOpacity={0.12} />
                <Stop offset="1" stopColor="#000" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={28} height={250} fill={`url(#gutter${i})`} />
          </Svg>
        </View>
        <View style={{ flex: 1, paddingVertical: 18, paddingLeft: 20, paddingRight: 18 }}>
          <T
            numberOfLines={5}
            style={{ fontFamily: fontFor(F.italic, b.firstLine ?? b.about), fontSize: tamil || (b.firstLine ?? b.about).length > 90 ? 15 : 17, lineHeight: tamil ? 26 : 23, color: C.ink }}>
            {b.firstLine ? `“${b.firstLine}”` : b.about}
          </T>
          <View style={{ flex: 1 }} />
          <T v="label" numberOfLines={2} style={{ fontSize: 14, fontFamily: fontFor(F.sansBold, b.title) }}>
            {b.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {`${b.authorRoman ?? b.author} · ${b.kind}`}
          </T>
        </View>
      </Tap>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  source: {
    minHeight: 40,
    borderRadius: R.pill,
    paddingLeft: 8,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: C.outline,
    backgroundColor: C.card,
  },
  sourceOn: { backgroundColor: C.ink, borderColor: C.ink },
  logo: { width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  search: {
    marginHorizontal: GUTTER,
    marginTop: 16,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: C.band,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
});
