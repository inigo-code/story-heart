import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { book as findBook, booksIn, collectionsIn, inLang, librariesWith, libraryCounts, todaysLibraries } from '@/lib/catalog';
import { refreshCounts } from '@/lib/serverCount';
import { useSettings } from '@/lib/settings';
import { audioPlayable, bookOf, isComic, rescanAudio, useMyBooks, type MyAudio } from '@/lib/mybooks';
import { play } from '@/lib/player';
import { hostOf, nameOf, ownServer, removeServer, renameServer, useServers } from '@/lib/servers';
import type { Book } from '@/lib/catalog';
import { BookCover, BookRow, BookTile, CollectionCard } from '@/ui/books';
import { Cover, artFor, toneOf } from '@/ui/cover';
import { askName, openMenu } from '@/ui/menu';
import { Rise, Tap, tick } from '@/ui/motion';
import { SummaryShelf } from '@/ui/summary';
import { Icon, Later, RoundButton, SectionHead, T, TabPage } from '@/ui/parts';
import { C, F, GUTTER, PLANK, R, fontFor, hasTamil, lift } from '@/ui/theme';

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
  { id: 'Picture books', label: 'Picture books' },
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
  { title: 'Picture books', tags: ['Picture books'] },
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

/** Your books: the books and audiobooks the reader added from this phone (files, folders, their servers), newest
 * first, before the free library, as a reader's own shelf comes first in every reading app. */
function YourShelf() {
  const router = useRouter();
  const st = useMyBooks();
  // A chosen folder's audiobooks are looked for again each time Library opens.
  useEffect(() => {
    const t = setTimeout(rescanAudio, 400);
    return () => clearTimeout(t);
  }, []);
  const items = [
    ...Object.values(st.books).map((m) => ({ at: m.at, book: bookOf(m) })),
    ...Object.values(st.audio).map((a) => ({ at: a.at, audio: a })),
  ].sort((x, y) => y.at - x.at);
  if (!items.length) return null;
  // What they are, by their files: "4 ebooks · 2 audiobooks · 1 comic".
  const mine = Object.values(st.books);
  const n = (k: number, one: string) => (k ? `${k} ${one}${k === 1 ? '' : 's'}` : '');
  const kinds = [n(mine.filter((m) => !isComic(m)).length, 'ebook'), n(Object.keys(st.audio).length, 'audiobook'), n(mine.filter(isComic).length, 'comic')].filter(Boolean).join(' · ');
  const listen = (a: MyAudio) => {
    tick();
    play(audioPlayable(a));
    router.push('/player');
  };
  return (
    <Rise i={0} style={{ marginTop: 22 }}>
      <SectionHead title="Your books" sub={kinds} onPress={() => router.push('/mine')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 14 }}>
        {items.slice(0, 20).map((it) =>
          'book' in it && it.book ? (
            <BookTile key={it.book.id} b={it.book} width={108} titled />
          ) : 'audio' in it && it.audio ? (
            <Tap key={it.audio.id} onPress={() => listen(it.audio!)} accessibilityRole="button" accessibilityLabel={`${it.audio.title}, your audiobook. Play`} style={{ width: 108 }}>
              <Cover width={108} title={it.audio.title} author={it.audio.author} uri={it.audio.cover} art={artFor(it.audio.title)} />
              {/* The same plank as the books beside it, one shelf all along. */}
              <View style={{ ...PLANK, marginLeft: -8, marginRight: -8 }} />
              <View style={{ marginTop: 6 }}>
                <T v="metaM" numberOfLines={2}>
                  {it.audio.title}
                </T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Icon name="headphones" size={13} color={C.ink2} />
                  <T v="meta" color={C.ink2} numberOfLines={1} style={{ flexShrink: 1 }}>
                    {it.audio.tracks.length > 1 ? `${it.audio.tracks.length} parts` : 'Audiobook'}
                  </T>
                </View>
              </View>
            </Tap>
          ) : null,
        )}
      </ScrollView>
    </Rise>
  );
}

/** Net Library: the reader's own servers and catalogues (OPDS: Calibre, Kavita, Komga; Audiobookshelf), each a card
 * that opens it, and one to add another. */
function NetLibrary() {
  const router = useRouter();
  const servers = useServers();
  const add = () => router.push('/sources');
  // Each library's book count, asked behind the page once a day.
  useEffect(() => {
    if (!servers.length) return;
    const t = setTimeout(refreshCounts, 1500);
    return () => clearTimeout(t);
  }, [servers.length]);
  return (
    <Rise i={1} style={{ marginTop: 26 }}>
      <SectionHead title="Net Library" sub={servers.some(ownServer) ? 'Your own servers and catalogues' : 'Free catalogues, and your Calibre, Kavita, Komga or Audiobookshelf'} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 12 }}>
        {servers.map((sv) => (
          <Tap
            key={sv.id}
            onPress={() => router.push({ pathname: '/server/[id]', params: { id: sv.id } })}
            onLongPress={() => {
              tick();
              openMenu(nameOf(sv), [
                { icon: 'edit', label: 'Rename', onPress: () => askName('Name this library', sv.label ?? nameOf(sv), (n) => renameServer(sv.id, n), hostOf(sv.url)) },
                { icon: 'delete-outline', label: 'Take this library off', onPress: () => removeServer(sv.id) },
              ]);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${nameOf(sv)}, ${sv.count ? `${sv.count} ${sv.kind === 'abs' ? 'titles' : 'books'}` : sv.kind === 'abs' ? 'audiobooks and podcasts' : ownServer(sv) ? 'books and comics' : 'free ebooks'}`}
            scale={0.97}
            style={styles.net}>
            <View style={styles.netIcon}>
              <Icon name={sv.kind === 'abs' ? 'headphones' : 'dns'} size={22} filled />
            </View>
            <View style={{ gap: 2 }}>
              <T v="label" numberOfLines={2}>
                {nameOf(sv)}
              </T>
              <T v="meta" color={C.ink2} numberOfLines={1}>
                {sv.count ? `${sv.count.toLocaleString('en-IN')} ${sv.kind === 'abs' ? (sv.count === 1 ? 'title' : 'titles') : sv.count === 1 ? 'book' : 'books'}` : sv.kind === 'abs' ? 'Audiobooks, podcasts' : ownServer(sv) ? 'Books, comics' : 'Free ebooks'}
              </T>
            </View>
          </Tap>
        ))}
        <Tap onPress={add} accessibilityRole="button" accessibilityLabel="Add to your Net Library" scale={0.97} style={[styles.net, { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.outline, borderStyle: 'dashed', width: servers.length ? 132 : 220 }]}>
          <View style={[styles.netIcon, { backgroundColor: C.band }]}>
            <Icon name="add" size={22} />
          </View>
          <View style={{ gap: 2 }}>
            <T v="label">{servers.length ? 'Add more' : 'Add a library'}</T>
            <T v="meta" color={C.ink2} numberOfLines={2}>
              {servers.length ? 'A server or catalogue' : 'A server of your own, or a free catalogue'}
            </T>
          </View>
        </Tap>
      </ScrollView>
    </Rise>
  );
}

export default function Library() {
  const router = useRouter();
  const [picked, setFilter] = useState<Filter>('all');
  // Tamil books can be turned off in You (for readers who don't read Tamil): then the library is English only, with
  // no Tamil card, shelf or language chips (and a language chip chosen before goes back to All).
  const { langs } = useSettings();
  const tamil = langs.includes('ta');
  const filters = tamil ? FILTERS : FILTERS.filter((f) => f.id !== 'en' && f.id !== 'ta');
  const filter = filters.some((f) => f.id === picked) ? picked : 'all';
  const every = booksIn(langs);
  const shown = filter === 'all' ? every : filter === 'en' || filter === 'ta' ? inLang(every, filter) : every.filter((b) => (filter === 'audio' ? !!b.audiobook : b.tags.includes(filter)));
  const mostRead = filter === 'all' || filter === 'en' || filter === 'audio' ? shown.filter((b) => b.id.startsWith('pg-')).slice(0, ON_SHELF) : [];
  const seeAll = (tags: string[], title: string) => router.push({ pathname: '/kind/[tag]', params: { tag: tags.join(','), title } });
  const counts = libraryCounts();
  const total = counts.total - (tamil ? 0 : counts.tamilOnly);
  const parts = [
    { n: counts.gutenberg.n, label: 'English classics', ids: counts.gutenberg.ids, tags: ['*'] },
    { n: counts.audio.n, label: 'Audiobooks', ids: counts.audio.ids, tags: ['audio'] },
    ...(tamil ? [{ n: counts.tamil.n, label: 'Tamil books', ids: counts.tamil.ids, tags: ['ta'] }] : []),
    { n: counts.comics.n, label: 'Comics', ids: counts.comics.ids, tags: ['Comics & graphic novels'] },
  ];
  const half = (useWindowDimensions().width - GUTTER * 2 - 10) / 2;
  const featured = FEATURED.map((id) => shown.find((b) => b.id === id)).filter(Boolean) as Book[];
  // With Audiobooks chosen every shelf is audiobooks, so their own row steps aside.
  const listen = filter === 'audio' ? [] : shown.filter((b) => b.audiobook);
  // Six Little libraries a day, or those that hold most of the kind chosen; the page of all of them is behind the head.
  const collections = filter === 'all' ? todaysLibraries(langs, 0) : librariesWith(shown, langs);
  const addMenu = () => {
    tick();
    openMenu('Add books', [
      { icon: 'smartphone', label: 'From this phone or Google Drive', onPress: () => router.push('/mine') },
      { icon: 'dns', label: 'To your Net Library: a server or catalogue', onPress: () => router.push('/sources') },
    ]);
  };
  // The page washed in the colour of the book being read, as Home is.
  // The shelves by kind are drawn a frame after the top of the page, so the page shows at once.
  const [rest, setRest] = useState(false);
  useEffect(() => {
    const f = requestAnimationFrame(() => setRest(true));
    return () => cancelAnimationFrame(f);
  }, []);

  return (
    <TabPage title="Library" headline={['Free to', 'read.']} actions={<RoundButton name="add" label="Add books" onPress={addMenu} />}>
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

      <YourShelf />
      <NetLibrary />

      <SectionHead title="Free library" sub={`${total.toLocaleString('en-IN')} books, free to read, listen to and keep`} style={{ marginTop: 26 }} />
      {/* What's in it, by where it comes from: four cards, each with three of its covers standing at its foot, and each
          opens in full. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, paddingHorizontal: GUTTER, marginTop: 14 }}>
        {/* Three cards (Tamil books off) stand in one row. */}
        {parts.map((p) => (
          <PartCard key={p.label} n={p.n} label={p.label} ids={p.ids} width={parts.length === 3 ? Math.floor((half * 2 - 10) / 3) - 1 : half} onPress={() => seeAll(p.tags, p.label)} />
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingTop: 14 }}>
        {filters.map((f) => {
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
              <T v="control" color={on ? C.onInk : C.ink}>
                {f.label}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      {collections.length ? (
        <Rise i={1} style={{ marginTop: 22, gap: 10 }} key={`c-${filter}`}>
          <SectionHead title="Little libraries" sub={filter === 'all' ? `${collectionsIn(langs).length} hand-picked shelves, a new six each day` : 'Hand-picked shelves with this in them'} onPress={() => router.push('/little-libraries')} style={{ marginBottom: 4 }} />
          {collections.map((c, n) => (
            <CollectionCard key={c.id} c={c} i={n} />
          ))}
        </Rise>
      ) : null}

      {featured.length ? (
        <Rise i={1} style={{ marginTop: 26 }} key={`f-${filter}`}>
          <Featured books={featured} />
        </Rise>
      ) : null}


      {listen.length ? (
        <Later height={320}>
          <Rise i={3} style={{ marginTop: 26 }}>
            <SectionHead title="Audiobooks" sub={`${listen.length.toLocaleString('en-IN')}, free, read by volunteers`} onPress={() => seeAll(['audio'], 'Audiobooks')} />
            <BookRow books={listen.slice(0, ON_SHELF)} width={108} titled />
          </Rise>
        </Later>
      ) : null}

      <Later height={300}>
        <SummaryShelf i={4} />
      </Later>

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
        // The picture books' page also has them in Tamil.
        const more = books.length > ON_SHELF || sh.tags.includes('Picture books');
        return (
          <Later key={sh.title} height={290}>
            <Rise i={5 + i} style={{ marginTop: 26 }}>
              <SectionHead title={sh.title} sub={`${books.length.toLocaleString('en-IN')} ${books.length === 1 ? 'book' : 'books'}`} onPress={more ? () => seeAll(sh.tags, sh.title) : undefined} />
              <BookRow books={books.slice(0, ON_SHELF)} width={108} titled />
            </Rise>
          </Later>
        );
      })}

    </TabPage>
  );
}

/** A part of the free library: how many, what it is, and three of its covers standing at the card's foot, tipped
 * like books leant on one another. */
function PartCard({ n, label, ids, width, onPress }: { n: number; label: string; ids: string[]; width: number; onPress: () => void }) {
  const books = ids.map(findBook).filter(Boolean) as Book[];
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${n} books`} scale={0.97} style={[styles.part, { width }]}>
      <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.display, fontSize: 27, lineHeight: 32, color: C.ink }}>
        {n.toLocaleString('en-IN')}
      </T>
      <T v="control" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {label}
      </T>
      <View pointerEvents="none" style={styles.partCovers} importantForAccessibility="no-hide-descendants">
        {books.map((b, i) => (
          <View key={b.id} style={{ marginLeft: i ? -16 : 0, zIndex: i === 1 ? 2 : 1, transform: [{ translateY: i === 1 ? -8 : 0 }, { rotate: `${[-7, 0, 7][i]}deg` }] }}>
            <BookCover b={b} width={40} flat />
          </View>
        ))}
      </View>
    </Tap>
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
          <View key={b.id} style={{ width: i === page ? 18 : 6, height: 6, borderRadius: R.pill, backgroundColor: i === page ? C.ink : C.line }} />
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
        style={[{ width: card, minHeight: 250, borderRadius: R.md, backgroundColor: PAPER, flexDirection: 'row', overflow: 'hidden', borderTopWidth: 6, borderTopColor: toneOf(b.art, b.cover).bg }, lift]}>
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
            style={{ fontFamily: fontFor(F.italic, b.firstLine ?? b.about), fontSize: tamil || (b.firstLine ?? b.about).length > 90 ? 15 : 18, lineHeight: tamil ? 26 : 24, color: C.ink }}>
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
  part: { height: 128, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingTop: 12, overflow: 'hidden' },
  partCovers: { position: 'absolute', right: 10, bottom: -18, flexDirection: 'row', alignItems: 'flex-end' },
  net: { width: 150, minHeight: 112, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 14, gap: 12, justifyContent: 'space-between' },
  netIcon: { width: 40, height: 40, borderRadius: R.sm, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' },
  search: {
    marginHorizontal: GUTTER,
    marginTop: 16,
    minHeight: 50,
    borderRadius: R.md,
    backgroundColor: C.band,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
});
