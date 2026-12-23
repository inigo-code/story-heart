import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useLikes } from '@/lib/likes';
import { FREE_LISTS, useLists } from '@/lib/lists';
import { ListCard, newList } from '@/ui/lists';
import { Rise } from '@/ui/motion';
import { Button, Empty, Icon, Page, RoundButton, T } from '@/ui/parts';
import { PremiumMark } from '@/ui/premium';
import { useExtraAccess } from '@/lib/extras';
import { C, GUTTER, R } from '@/ui/theme';

// Your lists: the reader's own, each a colour block, the newest first, under their liked books.

/** The liked books' colour: the block before the first list's. */
const LIKED_BLOCK = -1;

export default function Lists() {
  const router = useRouter();
  const all = useLists();
  const likes = useLikes();
  const access = useExtraAccess();
  return (
    <Page title="Your lists" sub={all.length ? undefined : 'Books that belong together, in your own order'} actions={all.length ? <RoundButton name="add" label="Make a list" onPress={() => newList(router)} /> : undefined}>
      {/* The books with a heart, a list that makes itself: always the first, and not one of the three. */}
      {likes.length ? (
        <Rise i={0} style={{ marginTop: 6, marginBottom: 10 }}>
          <ListCard l={{ name: 'Liked books', books: likes.slice(0, 3).map((x) => x.book) }} n={likes.length} i={LIKED_BLOCK} onPress={() => router.push('/liked')} />
        </Rise>
      ) : null}
      {all.length ? (
        <Rise i={likes.length ? 1 : 0} style={{ gap: 10, marginTop: likes.length ? 0 : 6 }}>
          {all.map((l, i) => (
            <ListCard key={l.id} l={l} i={all.length - 1 - i} onPress={() => router.push({ pathname: '/list/[id]', params: { id: l.id } })} />
          ))}
        </Rise>
      ) : (
        <Empty
          style={{ marginTop: 40 }}
          art={
            <View style={{ width: 72, height: 72, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="format-list-bulleted" size={32} color={C.ink2} />
            </View>
          }
          title="No lists yet"
          line="Rainy evenings, books for a friend, the ones to read before the film. A book can be on any list, whichever shelf it’s on."
          actions={<Button label="Make a list" icon="add" onPress={() => newList(router)} />}
        />
      )}
      {access === 'locked' && all.length >= FREE_LISTS ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: GUTTER, marginTop: 20 }}>
          <T v="meta" color={C.ink2} style={{ flex: 1 }}>
            {`${FREE_LISTS} lists are free, and yours to keep. Premium has room for as many as you like.`}
          </T>
          <PremiumMark />
        </View>
      ) : null}
    </Page>
  );
}
