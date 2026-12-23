// Plain React in this file: it reads the lists while drawing (listsWith).
'use no memo';

import type { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { BookRef } from '@/lib/diary';
import { extraAccess } from '@/lib/extras';
import { FREE_LISTS, LIST_BOOKS, lists, listsWith, makeList, putOnList, takeOffList, useLists, type BookList } from '@/lib/lists';

import { askName, openMenu } from './menu';
import { Tap, tick } from './motion';
import { Icon, T } from './parts';
import { RefCover } from './refCover';
import { BLOCKS, C, F, GUTTER, R } from './theme';
import { toast } from './toast';

// The reader's own lists: their cards, and putting a book on one from the shelf sheet or a book's menu.

type Router = ReturnType<typeof useRouter>;

export const countOf = (n: number) => (n === 1 ? '1 book' : `${n} books`);

/** Name a new list and make it, with a first book when it's made for one. Past the free three, Premium's page or a
 * plain word: a list that's there is never taken away. */
export function newList(router: Router, first?: BookRef, open = true) {
  const access = extraAccess();
  if (lists().length >= FREE_LISTS && access !== 'open') {
    if (access === 'locked') return router.push('/premium');
    return toast(`There’s room for ${FREE_LISTS} lists for now. Take one away to make another.`, undefined, 'format-list-bulleted');
  }
  askName(
    'A new list',
    '',
    (name) => {
      if (!name) return;
      const l = makeList(name, first);
      if (open) router.push({ pathname: '/list/[id]', params: { id: l.id } });
      else toast(`On ${name}`, { label: 'Open', run: () => router.push({ pathname: '/list/[id]', params: { id: l.id } }) }, 'format-list-bulleted');
    },
    'Rainy evenings',
    { action: 'Make it', sub: 'Give it any name. You can change it later.' },
  );
}

/** Choose a list for a book: a tap puts it on one, or takes it off one it's on. */
export function chooseList(router: Router, b: BookRef) {
  const all = lists();
  const on = new Set(listsWith(b.key).map((l) => l.id));
  if (!all.length) return newList(router, b, false);
  openMenu('Put it on a list', [
    ...all.map((l) => ({
      icon: on.has(l.id) ? ('check' as const) : ('format-list-bulleted' as const),
      label: l.name,
      onPress: () => {
        if (on.has(l.id)) return toast(`Taken off ${l.name}`, { label: 'Undo', run: takeOffList(l.id, b.key) }, 'playlist-remove');
        if (!putOnList(l.id, b)) return toast(`${l.name} is full, with ${LIST_BOOKS} books.`, undefined, 'info');
        toast(`On ${l.name}`, { label: 'Open', run: () => router.push({ pathname: '/list/[id]', params: { id: l.id } }) }, 'format-list-bulleted');
      },
    })),
    { icon: 'add', label: 'A new list', onPress: () => newList(router, b, false) },
  ]);
}

/** The shelf sheet's way to the lists, with the ones the book is on. */
export function ListsLine({ b, onPress }: { b: BookRef; onPress: () => void }) {
  useLists();
  const on = listsWith(b.key);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, marginHorizontal: GUTTER, marginTop: 20, paddingHorizontal: 16, paddingVertical: 10, borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.press : C.card })}>
      <Icon name="format-list-bulleted" size={22} />
      <View style={{ flex: 1 }}>
        <T v="bodyM">{on.length ? 'On your lists' : 'Put it on a list'}</T>
        {on.length ? (
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {on.map((l) => l.name).join(', ')}
          </T>
        ) : null}
      </View>
      <Icon name="chevron-right" size={22} color={C.mute} />
    </Pressable>
  );
}

/** A list as a colour block, like a Little library's: its first covers in a fan, its name and how many books (`n` when
 * only the first few are given). */
export function ListCard({ l, n: count = l.books.length, i, onPress }: { l: Pick<BookList, 'name' | 'books'>; n?: number; i: number; onPress: () => void }) {
  const k = BLOCKS[(i + 3) % BLOCKS.length]!;
  const faces = l.books.slice(0, 3);
  return (
    <Tap
      onPress={() => (tick(), onPress())}
      accessibilityRole="button"
      accessibilityLabel={`${l.name}. ${countOf(count)}`}
      scale={0.98}
      style={{ minHeight: 116, marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: k.bg, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 18, paddingVertical: 12, gap: 14, overflow: 'hidden' }}>
      {faces.length ? (
        <View style={{ width: 54 + 26 * (faces.length - 1), height: 92 }} importantForAccessibility="no-hide-descendants">
          {faces.map((b, n) => (
            <View key={b.key} style={{ position: 'absolute', left: n * 26, top: 4 + n * 3, zIndex: 3 - n, transform: [{ rotate: `${(n - (faces.length - 1) / 2) * 5}deg` }] }}>
              <RefCover b={b} width={54} />
            </View>
          ))}
        </View>
      ) : (
        <View style={{ width: 54, height: 81, borderRadius: R.xs, borderWidth: 2, borderStyle: 'dashed', borderColor: k.fg, opacity: 0.5, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="add" size={24} color={k.fg} />
        </View>
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <T v="section" color={k.fg} numberOfLines={3} style={{ fontSize: 20, lineHeight: 24 }}>
          {l.name}
        </T>
        <T v="small" color={k.fg} style={{ fontFamily: F.sansBold }}>
          {count ? countOf(count) : 'Nothing on it yet'}
        </T>
      </View>
    </Tap>
  );
}
