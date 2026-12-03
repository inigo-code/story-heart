import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { INTEREST_GROUPS, allBooks } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { findBooks } from '@/lib/booksearch';
import { fromCatalog, remember } from '@/lib/diary';
import type { BookRef } from '@/lib/diary';
import { BookCover } from '@/ui/books';
import { RefCover, ShelfButton } from '@/ui/diary';
import { Rise, Tap, TapCard } from '@/ui/motion';
import { Button, Icon, RoundButton, T } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';

// Search: one field for everything. The free library answers at once (title, author, its Tamil or Latin spelling, or
// kind of book); then any book in print, from Open Library and Google Books, to put on a shelf; and, for a book no one
// lists, Add by hand. Before typing, the kinds of book to browse.

function matches(b: Book, q: string) {
  const hay = [b.title, b.roman, b.author, b.authorRoman, b.translator, b.kind, ...b.tags].filter(Boolean).join(' ').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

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

const SHOWN = 30;

const KIND_ICON: Record<string, string> = {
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
  'Self-help': 'self-improvement',
  Philosophy: 'lightbulb',
  'Spirituality & religion': 'spa',
  'Biography & memoir': 'person',
  'Tamil literature': 'translate',
};

export default function Search() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const every = useMemo(() => (q.trim() ? allBooks().filter((b) => matches(b, q)) : []), [q]);
  // The free library can match hundreds (a kind of book); the first ones show, then the rest on a tap.
  const found = all ? every : every.slice(0, SHOWN);
  const any = useFound(q);
  const freeTitles = new Set(found.map((b) => b.title.toLowerCase()));
  const others = any.books.filter((b) => !freeTitles.has(b.title.toLowerCase()));
  const kinds = INTEREST_GROUPS.flatMap((g) => g.items).filter((k) => allBooks().some((b) => b.tags.includes(k)));

  return (
    <View style={{ flex: 1, backgroundColor: C.page, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
        <View style={{ flex: 1, minHeight: 50, borderRadius: R.pill, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <Icon name="search" size={21} color={C.ink2} />
          <TextInput
            autoFocus
            value={q}
            onChangeText={(t) => {
              setQ(t);
              setAll(false);
            }}
            placeholder="Any book, author or ISBN"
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
                  style={{ minHeight: 44, paddingLeft: 12, paddingRight: 16, borderRadius: 12, borderWidth: 1, borderColor: C.outline, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name={(KIND_ICON[k] ?? 'book') as never} size={20} />
                  <T v="label" style={{ fontSize: 14 }}>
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
                <T v="metaM" color={C.ink2} style={{ paddingHorizontal: GUTTER, paddingBottom: 4 }}>
                  {`Free to read here · ${every.length.toLocaleString()}`}
                </T>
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
                        {`${b.authorRoman ?? b.author} · ${b.kind}${b.audiobook ? ' · Audiobook' : ''}`}
                      </T>
                    </View>
                    <ShelfButton b={fromCatalog(b)} />
                  </TapCard>
                ))}
                {!all && every.length > found.length ? (
                  <Button label={`Show all ${every.length.toLocaleString()}`} kind="outline" small style={{ alignSelf: 'flex-start', marginLeft: GUTTER, marginTop: 6 }} onPress={() => setAll(true)} />
                ) : null}
              </>
            ) : null}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: GUTTER, paddingTop: found.length ? 18 : 0, paddingBottom: 4 }}>
              <T v="metaM" color={C.ink2}>
                {any.loading ? 'Looking in every library' : others.length ? `For your diary · ${others.length}` : ''}
              </T>
              {any.loading ? <ActivityIndicator size="small" color={C.mute} /> : null}
            </View>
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
            {!any.loading && !found.length && !others.length ? (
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
                onPress={() => router.push({ pathname: '/add', params: { q: q.trim() } })}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: GUTTER, marginTop: 18, padding: 16, borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.press : C.white })}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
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
    </View>
  );
}
