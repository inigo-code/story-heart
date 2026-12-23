import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { recall, remember } from '@/lib/diary';
import { useLikes, type Like } from '@/lib/likes';
import { countOf } from '@/ui/lists';
import { openMenu } from '@/ui/menu';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Empty, Icon, Page, RoundButton, T } from '@/ui/parts';
import { RefCover } from '@/ui/refCover';
import { C, GUTTER, PLANK, R } from '@/ui/theme';

// Liked books: every book with a heart, standing on planks as on Your shelves, the latest first.

type Order = 'newest' | 'title' | 'author';
const ORDERS: { id: Order; label: string; icon: 'schedule' | 'menu-book' | 'person' }[] = [
  { id: 'newest', label: 'Newest first', icon: 'schedule' },
  { id: 'title', label: 'By title', icon: 'menu-book' },
  { id: 'author', label: 'By author', icon: 'person' },
];
const byTitle = (l: Like) => l.book.title.replace(/^(the|an|a)\s+/i, '');
const byAuthor = (l: Like) => l.book.authors.split(/[,(]/)[0]!.trim().split(/\s+/).at(-1) ?? '';
/** The order chosen, kept while the app is open. */
let lastOrder: Order = 'newest';
const COLS = 3;
const GAP = 18;

export default function Liked() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const all = useLikes();
  const [order, setOrder] = useState<Order>(lastOrder);
  const list = order === 'newest' ? all : [...all].sort((a, b) => (order === 'author' ? byAuthor(a).localeCompare(byAuthor(b)) : 0) || byTitle(a).localeCompare(byTitle(b)));
  const tile = Math.floor((Math.min(width, 520) - GUTTER * 2 - GAP * (COLS - 1)) / COLS);
  const rows: Like[][] = [];
  for (let i = 0; i < list.length; i += COLS) rows.push(list.slice(i, i + COLS));

  // A book that's free here opens where it's read; any other, its page in the diary.
  const open = ({ book }: Like) => {
    if (book.freeId) return router.push({ pathname: '/book/[id]', params: { id: book.freeId } });
    if (!recall(book.key)) remember(book);
    router.push({ pathname: '/entry/[id]', params: { id: book.key } });
  };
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
  const row = (r: Like[], n: number) => (
    <Rise i={Math.min(n * COLS, 8)} style={{ flexDirection: 'row', columnGap: GAP, paddingHorizontal: GUTTER, paddingTop: n ? 26 : 18 }}>
      {r.map((l) => (
        <Tap key={l.book.key} onPress={() => open(l)} accessibilityRole="button" accessibilityLabel={`${l.book.title}, ${l.book.authors}`} style={{ width: tile }}>
          <RefCover b={l.book} width={tile} />
          <View style={{ ...PLANK, marginLeft: -8, marginRight: -8 }} />
          <T v="metaM" numberOfLines={2} style={{ marginTop: 6 }}>
            {l.book.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {l.book.authors}
          </T>
        </Tap>
      ))}
    </Rise>
  );

  return (
    <Page
      title="Liked books"
      sub={all.length ? countOf(all.length) : undefined}
      list={{ data: rows, keyOf: (r) => r[0]!.book.key, row }}
      toTop
      actions={all.length > 1 ? <RoundButton name="swap-vert" label="Sort your liked books" onPress={chooseOrder} /> : undefined}>
      {all.length ? null : (
        <Empty
          style={{ marginTop: 40 }}
          art={
            <View style={{ width: 72, height: 72, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="favorite-border" size={32} color={C.ink2} />
            </View>
          }
          title="No liked books yet"
          line="Tap the heart at the top of any book’s page, whether you’ve read it or not, and it waits for you here."
          actions={<Button label="Look through the library" icon="menu-book" onPress={() => router.push('/library')} />}
        />
      )}
    </Page>
  );
}
