import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOOKS, INTEREST_GROUPS } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { BookCover } from '@/ui/books';
import { Rise, Tap } from '@/ui/motion';
import { Icon, RoundButton, T } from '@/ui/parts';
import { C, F, GUTTER, R } from '@/ui/theme';

// Search: one field for the free library now (title, author, its Tamil or Latin spelling, or kind of book), and the
// diary's book search (Open Library) from milestone 1. Before typing, the kinds of book to browse.

function matches(b: Book, q: string) {
  const hay = [b.title, b.roman, b.author, b.authorRoman, b.kind, ...b.tags].filter(Boolean).join(' ').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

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
  const found = useMemo(() => (q.trim() ? BOOKS.filter((b) => matches(b, q)) : []), [q]);
  const kinds = INTEREST_GROUPS.flatMap((g) => g.items).filter((k) => BOOKS.some((b) => b.tags.includes(k)));

  return (
    <View style={{ flex: 1, backgroundColor: C.page, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
        <View style={{ flex: 1, height: 50, borderRadius: R.pill, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <Icon name="search" size={21} color={C.ink2} />
          <TextInput
            autoFocus
            value={q}
            onChangeText={setQ}
            placeholder="Title, author or kind of book"
            placeholderTextColor={C.mute}
            returnKeyType="search"
            selectionColor={C.flame}
            style={[{ flex: 1, fontFamily: F.sans, fontSize: 16, color: C.ink, paddingVertical: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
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
                  style={{ height: 44, paddingLeft: 12, paddingRight: 16, borderRadius: 12, borderWidth: 1, borderColor: C.outline, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name={(KIND_ICON[k] ?? 'book') as never} size={20} />
                  <T v="label" style={{ fontSize: 14 }}>
                    {k}
                  </T>
                </Tap>
              ))}
            </View>
          </Rise>
        ) : found.length ? (
          <View style={{ paddingTop: 12 }}>
            <T v="metaM" color={C.ink2} style={{ paddingHorizontal: GUTTER, paddingBottom: 4 }}>
              {`${found.length} free ${found.length === 1 ? 'book' : 'books'}`}
            </T>
            {found.map((b) => (
              <Pressable
                key={b.id}
                onPress={() => router.push(`/book/${b.id}`)}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 10, backgroundColor: pressed ? C.press : 'transparent' })}>
                <BookCover b={b} width={52} flat />
                <View style={{ flex: 1 }}>
                  <T v="label" numberOfLines={2}>
                    {b.title}
                  </T>
                  <T v="meta" color={C.ink2} numberOfLines={1}>
                    {`${b.authorRoman ?? b.author} · ${b.kind}${b.audiobook ? ' · Audiobook' : ''}`}
                  </T>
                </View>
                <Icon name="chevron-right" color={C.mute} />
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={{ alignItems: 'center', paddingTop: 60, paddingHorizontal: GUTTER + 20, gap: 8 }}>
            <Icon name="search-off" size={36} color={C.mute} />
            <T v="label">Nothing free by that name yet</T>
            <T v="meta" color={C.ink2} style={{ textAlign: 'center' }}>
              Soon you’ll be able to add any book to your diary from here, free or not.
            </T>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
