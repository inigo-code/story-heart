import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, TextInput, View, useWindowDimensions } from 'react-native';

import { SHELVES, useDiary } from '@/lib/diary';
import type { Entry, Shelf } from '@/lib/diary';
import { fold, lastName } from '@/lib/importBooks';
import { EntryTile, SHELF_ICON } from '@/ui/diary';
import { openMenu } from '@/ui/menu';
import { Rise, tick } from '@/ui/motion';
import { Button, Empty, Icon, Page, RoundButton, T } from '@/ui/parts';
import { C, DARK, F, GUTTER, R, inputFont } from '@/ui/theme';

// Your shelves: the three shelves as tabs, each a grid of covers standing on planks, newest first or in the order the
// reader chose. The rows are drawn as they scroll near, so a shelf of a thousand books opens at once.

type Order = 'newest' | 'title' | 'author' | 'rating';
const ORDERS: { id: Order; label: string; icon: 'schedule' | 'menu-book' | 'person' | 'auto-awesome' }[] = [
  { id: 'newest', label: 'Newest first', icon: 'schedule' },
  { id: 'title', label: 'By title', icon: 'menu-book' },
  { id: 'author', label: 'By author', icon: 'person' },
  { id: 'rating', label: 'Best rated first', icon: 'auto-awesome' },
];
/** Titles sort without their first article, as library shelves do. */
const byTitle = (e: Entry) => e.book.title.replace(/^(the|an|a)\s+/i, '');
const SORT: Record<Order, (a: Entry, b: Entry) => number> = {
  newest: () => 0,
  title: (a, b) => byTitle(a).localeCompare(byTitle(b)),
  author: (a, b) => lastName(a.book.authors).localeCompare(lastName(b.book.authors)) || byTitle(a).localeCompare(byTitle(b)),
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
};
/** The order chosen, kept while the app is open. */
let lastOrder: Order = 'newest';
/** From this many books on, a shelf has a box to find one in. */
const MANY = 15;

const EMPTY: Record<Shelf, { title: string; line: string }> = {
  want: { title: 'Nothing waiting yet', line: 'Books you mean to read go here. Add one from search or any book’s page.' },
  reading: { title: 'Not reading anything', line: 'Put the book you’re reading here to keep your place and your streak.' },
  read: { title: 'No finished books yet', line: 'Every book you finish lands here, with the day you closed it.' },
};

export default function ShelfPage() {
  const params = useLocalSearchParams<{ s?: Shelf }>();
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  // With large text the three names need the whole switch: the counts step aside (a screen reader still says them).
  const big = fontScale >= 1.3;
  const { on } = useDiary();
  const [s, setS] = useState<Shelf>(params.s && SHELVES.some((x) => x.id === params.s) ? params.s : 'reading');
  const [order, setOrder] = useState<Order>(lastOrder);
  const [q, setQ] = useState('');
  const whole = on(s);
  const words = whole.length >= MANY ? fold(q) : '';
  const list = whole.filter((e) => !words || fold(`${e.book.title} ${e.book.authors}`).includes(words)).sort(SORT[order]);
  const chooseOrder = () => {
    tick();
    openMenu(
      'Sort by',
      ORDERS.map((o) => ({
        icon: o.id === order ? ('check' as const) : o.icon,
        label: o.label,
        onPress: () => {
          lastOrder = o.id;
          setOrder(o.id);
        },
      })),
    );
  };
  const cols = 3;
  const gap = 18;
  const tile = Math.floor((Math.min(width, 520) - GUTTER * 2 - gap * (cols - 1)) / cols);

  const rows: Entry[][] = [];
  for (let i = 0; i < list.length; i += cols) rows.push(list.slice(i, i + cols));
  const row = (r: Entry[], n: number) => (
    <Rise i={Math.min(n * cols, 8)} style={{ flexDirection: 'row', columnGap: gap, paddingHorizontal: GUTTER, paddingTop: n ? 26 : 24 }}>
      {r.map((e) => (
        <EntryTile key={e.id} e={e} width={tile} />
      ))}
    </Rise>
  );

  return (
    <Page
      title="Your shelves"
      list={{ data: rows, keyOf: (r) => `${s}${r[0]!.id}`, row }}
      toTop
      actions={
        <>
          {whole.length > 1 ? <RoundButton name="swap-vert" label="Sort this shelf" onPress={chooseOrder} /> : null}
          <RoundButton name="add" label="Add a book" onPress={() => router.push('/search')} />
        </>
      }>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', marginHorizontal: GUTTER, marginTop: 6, padding: 4, borderRadius: R.pill, backgroundColor: C.band }}>
        {SHELVES.map((x) => {
          const sel = x.id === s;
          const n = on(x.id).length;
          return (
            <Pressable
              key={x.id}
              onPress={() => {
                tick();
                setS(x.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={`${x.label}, ${n}`}
              style={{ flex: 1, minHeight: 40, borderRadius: R.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: sel ? (DARK ? C.outline : C.card) : 'transparent' }}>
              <T v="control" color={sel ? C.ink : C.ink2} numberOfLines={1}>
                {x.short}
              </T>
              {n && !big ? (
                <T v="small" color={sel ? C.flame : C.mute}>
                  {n}
                </T>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {whole.length >= MANY ? (
        <View style={{ marginHorizontal: GUTTER, marginTop: 14, minHeight: 50, borderRadius: R.md, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <Icon name="search" size={21} color={C.ink2} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Find on this shelf"
            placeholderTextColor={C.mute}
            autoCorrect={false}
            returnKeyType="search"
            selectionColor={C.flame}
            accessibilityLabel="Find on this shelf"
            style={[{ flex: 1, ...inputFont(F.sans, 16, q), color: C.ink, paddingVertical: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={14} accessibilityRole="button" accessibilityLabel="Clear">
              <Icon name="close" size={20} color={C.ink2} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {list.length ? null : whole.length ? (
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 28 }}>
          Nothing on this shelf by that name.
        </T>
      ) : (
        <Empty
          key={s}
          style={{ marginTop: 40 }}
          art={
            <View style={{ width: 72, height: 72, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={SHELF_ICON[s]} size={32} color={C.ink2} />
            </View>
          }
          title={EMPTY[s].title}
          line={EMPTY[s].line}
          actions={
            <View style={{ gap: 10, alignSelf: 'stretch' }}>
              <Button label="Find a book" icon="search" onPress={() => router.push('/search')} />
              <Button kind="outline" label="Bring books from Goodreads" icon="library-add" onPress={() => router.push('/import')} />
            </View>
          }
        />
      )}
    </Page>
  );
}
