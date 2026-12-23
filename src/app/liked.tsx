import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { recall, remember, type BookRef } from '@/lib/diary';
import { useLikes, type Like } from '@/lib/likes';
import { useProfile } from '@/lib/profile';
import { useSync } from '@/lib/sync';
import { LikedRow, likedRows } from '@/ui/likes';
import { countOf } from '@/ui/lists';
import { openMenu } from '@/ui/menu';
import { tick } from '@/ui/motion';
import { Button, Empty, Icon, Page, RoundButton } from '@/ui/parts';
import { C, R } from '@/ui/theme';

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

export default function Liked() {
  const router = useRouter();
  const all = useLikes();
  const [order, setOrder] = useState<Order>(lastOrder);
  const list = order === 'newest' ? all : [...all].sort((a, b) => (order === 'author' ? byAuthor(a).localeCompare(byAuthor(b)) : 0) || byTitle(a).localeCompare(byTitle(b)));
  // Who sees them, said where they are: the reader alone, unless they switched it on in What friends see.
  const { sharing } = useProfile();
  const seen = !!useSync().email && sharing.likes;

  // A book that's free here opens where it's read; any other, its page in the diary.
  const open = (book: BookRef) => {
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
  return (
    <Page
      title="Liked books"
      sub={all.length ? `${countOf(all.length)} · ${seen ? 'Your friends see them' : 'Only you see them'}` : undefined}
      list={{ data: likedRows(list.map((l) => l.book)), keyOf: (r) => r[0]!.key, row: (r, n) => <LikedRow books={r} n={n} onOpen={open} /> }}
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
