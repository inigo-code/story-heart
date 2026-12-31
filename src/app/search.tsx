import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { INTEREST_GROUPS, booksIn } from '@/lib/catalog';
import { canScan } from '@/lib/canScan';
import { searchBooks } from '@/lib/freeSearch';
import { useSettings } from '@/lib/settings';
import type { Book } from '@/lib/catalog';
import { findBooks } from '@/lib/booksearch';
import { fromCatalog, remember } from '@/lib/diary';
import type { BookRef } from '@/lib/diary';
import { searchLibraries, type LibraryFound } from '@/lib/librarySearch';
import { slowSearch } from '@/lib/opds';
import { nameOf, useServers } from '@/lib/servers';
import { BookCover } from '@/ui/books';
import { RefCover, ShelfButton } from '@/ui/diary';
import { Rise, Tap, TapCard } from '@/ui/motion';
import { Button, Icon, RoundButton, T } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';

// Search: one field for everything. The free library answers at once (title, author, its Tamil or Latin spelling, or
// kind of book); then the reader's own libraries (their catalogues and Audiobookshelf servers); then any book in
// print, from Open Library and Google Books, to put on a shelf; and, for a book no one lists, Add by hand. Before
// typing, a paper book's barcode to scan and the kinds of book to browse.

/** Any book matching `q`, asked for once the reader pauses typing. */
function useFound(q: string) {
  const term = q.trim();
  const [state, setState] = useState<{ term: string; books: BookRef[]; failed: boolean } | null>(null);
  useEffect(() => {
    if (term.length < 2) return;
    let live = true;
    const h = setTimeout(() => {
      findBooks(term)
        .then((books) => live && setState({ term, books, failed: false }))
        .catch(() => live && setState({ term, books: [], failed: true }));
    }, 450);
    return () => {
      live = false;
      clearTimeout(h);
    };
  }, [term]);
  if (term.length < 2) return { loading: false, books: [], failed: false };
  return state?.term === term ? { loading: false, books: state.books, failed: state.failed } : { loading: true, books: [] as BookRef[], failed: false };
}

/** What the reader's own libraries hold for `q`, asked for once they pause typing (none asked when they have none). */
function useInLibraries(q: string) {
  const servers = useServers();
  const term = q.trim();
  const [state, setState] = useState<{ term: string; found: LibraryFound[] } | null>(null);
  useEffect(() => {
    if (term.length < 2 || !servers.length) return;
    let live = true;
    const h = setTimeout(() => {
      searchLibraries(servers, term).then((found) => live && setState({ term, found }));
    }, 500);
    return () => {
      live = false;
      clearTimeout(h);
    };
  }, [term, servers]);
  if (term.length < 2 || !servers.length) return { loading: false, found: [] as LibraryFound[] };
  return state?.term === term ? { loading: false, found: state.found } : { loading: servers.some((s) => !slowSearch(s)), found: [] as LibraryFound[] };
}

/** How many of a library's books show here before its own page. */
const FROM_LIBRARY = 3;

const SHOWN = 30;

const KIND_ICON: Record<string, string> = {
  Audiobooks: 'headphones',
  'Literary fiction': 'auto-stories',
  'Mystery & thriller': 'search',
  Romance: 'favorite',
  'Science fiction': 'rocket-launch',
  Fantasy: 'castle',
  Horror: 'dark-mode',
  'Historical fiction': 'history-edu',
  Adventure: 'sailing',
  Classics: 'menu-book',
  'Short stories': 'short-text',
  Poetry: 'edit-note',
  'Children’s': 'child-care',
  'Young adult': 'backpack',
  'Comics & graphic novels': 'collections-bookmark',
  'Self-help': 'self-improvement',
  'Business & money': 'trending-up',
  History: 'account-balance',
  'Science & nature': 'eco',
  Psychology: 'psychology',
  'Health & wellness': 'monitor-heart',
  'True crime': 'fingerprint',
  Travel: 'flight',
  'Politics & society': 'gavel',
  Philosophy: 'lightbulb',
  'Spirituality & religion': 'spa',
  'Biography & memoir': 'person',
  'Tamil literature': 'translate',
};

/** A list's head in the results: what it holds, and in a line what it is for, so finding a book to read and finding
 * one to track never look alike. */
function Head({ title, sub, top = 0 }: { title: string; sub: string; top?: number }) {
  return (
    <View style={{ paddingHorizontal: GUTTER, paddingTop: top, paddingBottom: 6 }}>
      <T v="label" accessibilityRole="header">
        {title}
      </T>
      <T v="meta" color={C.ink2}>
        {sub}
      </T>
    </View>
  );
}

/** How a free book comes, at a glance: to read (or a comic to look at), and to listen to when it has a recording. */
export function Formats({ b }: { b: Book }) {
  const comic = !!b.pages || b.kind === 'Comic';
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
      <Pill icon={comic ? 'auto-stories' : 'menu-book'} label={comic ? 'Comic' : 'Read'} />
      {b.audiobook ? <Pill icon="headphones" label="Listen" /> : null}
    </View>
  );
}

function Pill({ icon, label }: { icon: 'menu-book' | 'auto-stories' | 'headphones'; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 24, paddingLeft: 7, paddingRight: 9, borderRadius: R.pill, backgroundColor: C.band }}>
      <Icon name={icon} size={14} color={C.ink2} />
      <T v="meta" color={C.ink2}>
        {label}
      </T>
    </View>
  );
}

/** Whether two books of one title are by one writer (Coelho's The Alchemist isn't Ben Jonson's). A name's first letters are
 * enough, as spellings differ (Dostoyevsky, Dostoevsky); a name missing or in other letters can't tell them apart. */
function sameWriter(a: string, b: string) {
  const starts = (names: string) => (names.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z]{3,}/g) ?? []).map((w) => w.slice(0, 4));
  const [x, y] = [starts(a), starts(b)];
  return !x.length || !y.length || x.some((w) => y.includes(w));
}

export default function Search() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // Opened with a search already in it (a book page's author: everything by them).
  const asked = useLocalSearchParams<{ q?: string }>().q;
  const [q, setQ] = useState(asked ?? '');
  const [all, setAll] = useState(false);
  // In the reader's languages: with Tamil books off, the free library is searched in English only.
  const { langs } = useSettings();
  // The letters show at once; the list follows a moment behind while they're typed quickly.
  const settled = useDeferredValue(q);
  const every = useMemo(() => (settled.trim() ? searchBooks(langs, settled) : []), [settled, langs]);
  // The free library can match hundreds (a kind of book); the first ones show, then the rest on a tap.
  const found = all ? every : every.slice(0, SHOWN);
  const any = useFound(q);
  const mine = useInLibraries(q);
  const openLibrary = (f: LibraryFound) =>
    router.push({ pathname: '/server/[id]', params: f.server.kind === 'opds' ? { id: f.server.id, href: f.href, title: `“${q.trim()}”` } : { id: f.server.id, q: q.trim() } });
  const others = any.books.filter((b) => !found.some((f) => f.title.toLowerCase() === b.title.toLowerCase() && sameWriter(f.author, b.authors)));
  const kinds = ['Audiobooks', ...INTEREST_GROUPS.flatMap((g) => g.items).filter((k) => booksIn(langs).some((b) => b.tags.includes(k)))];

  return (
    <View style={{ flex: 1, backgroundColor: C.page, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
        <View style={{ flex: 1, minHeight: 50, borderRadius: R.pill, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <Icon name="search" size={21} color={C.ink2} />
          <TextInput
            autoFocus={!asked}
            value={q}
            onChangeText={(t) => {
              setQ(t);
              setAll(false);
            }}
            placeholder="Books, authors, ISBN"
            placeholderTextColor={C.mute}
            returnKeyType="search"
            selectionColor={C.flame}
            style={[{ flex: 1, ...inputFont(F.sans, 16, q), color: C.ink, paddingVertical: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            accessibilityLabel="Search"
          />
          {q ? (
            <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Clear" hitSlop={10}>
              <Icon name="cancel" size={20} color={C.mute} filled />
            </Pressable>
          ) : null}
        </View>
        <RoundButton name="close" label="Close" onPress={() => router.back()} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        {!q.trim() ? (
          <Rise i={0} style={{ paddingHorizontal: GUTTER, paddingTop: 24 }}>
            {canScan ? (
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  router.push('/scan');
                }}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 28, padding: 16, borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.press : C.card })}>
                <View style={{ width: 44, height: 44, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="barcode-scan" size={22} />
                </View>
                <View style={{ flex: 1 }}>
                  <T v="label">Scan a paper book</T>
                  <T v="meta" color={C.ink2}>
                    With the barcode on its back
                  </T>
                </View>
                <Icon name="chevron-right" color={C.mute} />
              </Pressable>
            ) : null}
            <T v="section" accessibilityRole="header">
              Browse by kind
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
              {kinds.map((k) => (
                <Tap
                  key={k}
                  onPress={() => setQ(k)}
                  accessibilityRole="button"
                  scale={0.95}
                  style={{ minHeight: 44, paddingLeft: 12, paddingRight: 16, borderRadius: R.md, borderWidth: 1, borderColor: C.outline, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name={(KIND_ICON[k] ?? 'book') as never} size={20} />
                  <T v="control">
                    {k}
                  </T>
                </Tap>
              ))}
            </View>
          </Rise>
        ) : (
          <View style={{ paddingTop: 12 }}>
            {found.length ? (
              <>
                <Head title={`Free in Story Heart · ${every.length.toLocaleString()}`} sub="Read or listen now, free to keep" />
                {found.map((b) => (
                  <TapCard
                    key={b.id}
                    onPress={() => router.push(`/book/${b.id}`)}
                    accessibilityLabel={`${b.title}, ${b.authorRoman ?? b.author}`}
                    scale={0.99}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 10 }}>
                    <View pointerEvents="none">
                      <BookCover b={b} width={52} flat />
                    </View>
                    <View pointerEvents="none" style={{ flex: 1 }}>
                      <T v="label" numberOfLines={2}>
                        {b.title}
                      </T>
                      <T v="meta" color={C.ink2} numberOfLines={1}>
                        {`${b.authorRoman ?? b.author} · ${b.kind}`}
                      </T>
                      <Formats b={b} />
                    </View>
                    <ShelfButton b={fromCatalog(b)} />
                  </TapCard>
                ))}
                {!all && every.length > found.length ? (
                  <Button label={`Show all ${every.length.toLocaleString()}`} kind="outline" small style={{ alignSelf: 'flex-start', marginLeft: GUTTER, marginTop: 6 }} onPress={() => setAll(true)} />
                ) : null}
              </>
            ) : null}

            {mine.loading || mine.found.length ? (
              <View style={{ paddingTop: found.length ? 18 : 0 }}>
                {mine.loading ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: GUTTER, paddingBottom: 4 }}>
                    <T v="metaM" color={C.ink2}>
                      Looking in your libraries
                    </T>
                    <ActivityIndicator size="small" color={C.mute} />
                  </View>
                ) : (
                  <Head title="In your libraries" sub="From your Net Library" />
                )}
                {mine.found.map((f) => (
                  <View key={f.server.id}>
                    <Tap onPress={() => openLibrary(f)} accessibilityRole="button" accessibilityLabel={f.later ? `Search ${nameOf(f.server)}` : `${nameOf(f.server)}: ${f.hits.length} found. See them all`} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: GUTTER }}>
                      <Icon name={f.server.kind === 'abs' ? 'headphones' : 'dns'} size={18} color={C.ink2} filled />
                      <T v="label" numberOfLines={1} style={{ flex: 1 }}>
                        {f.later ? `Search ${nameOf(f.server)}` : nameOf(f.server)}
                      </T>
                      <T v="meta" color={C.ink2}>
                        {f.hits.length > FROM_LIBRARY ? `See all ${f.hits.length}` : ''}
                      </T>
                      <Icon name="chevron-right" size={20} color={C.mute} />
                    </Tap>
                    {f.hits.slice(0, FROM_LIBRARY).map((h) => (
                      <Tap key={h.id} onPress={() => openLibrary(f)} accessibilityRole="button" accessibilityLabel={`${h.title}${h.author ? `, ${h.author}` : ''}, in ${nameOf(f.server)}`} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 8 }}>
                        {h.cover ? (
                          <Image source={{ uri: h.cover }} style={{ width: 52, height: h.audio ? 52 : 78, borderRadius: R.sm, backgroundColor: C.band }} contentFit="cover" />
                        ) : (
                          <View style={{ width: 52, height: h.audio ? 52 : 78, borderRadius: R.sm, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
                            <Icon name={h.shelf ? 'folder' : h.audio ? 'headphones' : 'menu-book'} size={22} color={C.ink2} />
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <T v="label" numberOfLines={2}>
                            {h.title}
                          </T>
                          {h.author ? (
                            <T v="meta" color={C.ink2} numberOfLines={1}>
                              {h.audio ? `Audiobook · ${h.author}` : h.author}
                            </T>
                          ) : null}
                        </View>
                      </Tap>
                    ))}
                  </View>
                ))}
              </View>
            ) : null}

            {any.loading ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: GUTTER, paddingTop: found.length || mine.found.length ? 22 : 0, paddingBottom: 4 }}>
                <T v="metaM" color={C.ink2}>
                  Looking for other books
                </T>
                <ActivityIndicator size="small" color={C.mute} />
              </View>
            ) : others.length ? (
              <Head title="Other books, to track" sub="Not free to read here. Tap + to add one to your diary and keep track of your reading." top={found.length || mine.found.length ? 22 : 0} />
            ) : null}
            {others.map((b) => (
              <TapCard
                key={b.key}
                onPress={() => {
                  remember(b);
                  router.push({ pathname: '/entry/[id]', params: { id: b.key } });
                }}
                accessibilityLabel={`${b.title}, ${b.authors}`}
                scale={0.99}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 10 }}>
                <View pointerEvents="none">
                  <RefCover b={b} width={52} flat />
                </View>
                <View pointerEvents="none" style={{ flex: 1 }}>
                  <T v="label" numberOfLines={2}>
                    {b.title}
                  </T>
                  <T v="meta" color={C.ink2} numberOfLines={1}>
                    {[b.authors, b.year].filter(Boolean).join(' · ')}
                  </T>
                </View>
                <ShelfButton b={b} />
              </TapCard>
            ))}
            {!any.loading && !mine.loading && !found.length && !others.length && !mine.found.some((f) => !f.later) ? (
              <View style={{ alignItems: 'center', paddingTop: 50, paddingHorizontal: GUTTER + 20, gap: 8 }}>
                <Icon name={any.failed ? 'wifi-off' : 'search-off'} size={36} color={C.mute} />
                <T v="label">{any.failed ? 'No connection' : 'No book by that name'}</T>
                <T v="meta" color={C.ink2} style={{ textAlign: 'center' }}>
                  {any.failed ? 'Free books still show here. Check your internet to find any other book.' : 'Try fewer words, the author’s name or the ISBN.'}
                </T>
              </View>
            ) : null}

            {!any.loading ? (
              <Pressable
                onPress={() => router.push({ pathname: '/podcast-search', params: { q: q.trim() } })}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: GUTTER, marginTop: 18, padding: 16, borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.press : C.card })}>
                <View style={{ width: 44, height: 44, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="podcasts" size={21} />
                </View>
                <View style={{ flex: 1 }}>
                  <T v="label" numberOfLines={1}>{`“${q.trim()}” in podcasts`}</T>
                  <T v="meta" color={C.ink2}>
                    Shows and episodes to follow and play
                  </T>
                </View>
                <Icon name="chevron-right" color={C.mute} />
              </Pressable>
            ) : null}

            {!any.loading ? (
              <Pressable
                onPress={() => router.push({ pathname: '/add', params: { q: q.trim() } })}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: GUTTER, marginTop: 18, padding: 16, borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.press : C.card })}>
                <View style={{ width: 44, height: 44, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="edit" size={21} />
                </View>
                <View style={{ flex: 1 }}>
                  <T v="label">Add it by hand</T>
                  <T v="meta" color={C.ink2}>
                    For a book no library lists
                  </T>
                </View>
                <Icon name="chevron-right" color={C.mute} />
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>
      {/* Solid under the phone's own buttons, so nothing scrolls beneath them (DESIGN.md: solid bars). */}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page }} />
    </View>
  );
}
