import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { SHELVES, useDiary } from '@/lib/diary';
import type { Shelf } from '@/lib/diary';
import { EntryTile, SHELF_ICON } from '@/ui/diary';
import { Rise, tick } from '@/ui/motion';
import { Button, Empty, Icon, Page, RoundButton, T } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';

// Your shelves: the three shelves as tabs, each a grid of covers standing on planks, newest first.

const EMPTY: Record<Shelf, { title: string; line: string }> = {
  want: { title: 'Nothing waiting yet', line: 'Books you mean to read go here. Add one from search or any book’s page.' },
  reading: { title: 'Not reading anything', line: 'Put the book you’re reading here to keep your place and your streak.' },
  read: { title: 'No finished books yet', line: 'Every book you finish lands here, with the day you closed it.' },
};

export default function ShelfPage() {
  const params = useLocalSearchParams<{ s?: Shelf }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { on } = useDiary();
  const [s, setS] = useState<Shelf>(params.s && SHELVES.some((x) => x.id === params.s) ? params.s : 'reading');
  const list = on(s);
  const cols = 3;
  const gap = 18;
  const tile = Math.floor((Math.min(width, 520) - GUTTER * 2 - gap * (cols - 1)) / cols);

  return (
    <Page title="Your shelves" actions={<RoundButton name="add" label="Add a book" onPress={() => router.push('/search')} />}>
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
              style={{ flex: 1, minHeight: 40, borderRadius: R.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: sel ? C.card : 'transparent' }}>
              <T v="label" color={sel ? C.ink : C.ink2} style={{ fontSize: 13.5 }} numberOfLines={1}>
                {x.short}
              </T>
              {n ? (
                <T v="small" color={sel ? C.flame : C.mute}>
                  {n}
                </T>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {list.length ? (
        <View key={s} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: 26, paddingHorizontal: GUTTER, paddingTop: 24 }}>
          {list.map((e, i) => (
            <Rise key={e.id} i={Math.min(i, 8)}>
              <EntryTile e={e} width={tile} />
            </Rise>
          ))}
        </View>
      ) : (
        <Empty
          key={s}
          style={{ marginTop: 40 }}
          art={
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={SHELF_ICON[s]} size={32} color={C.ink2} />
            </View>
          }
          title={EMPTY[s].title}
          line={EMPTY[s].line}
          actions={<Button label="Find a book" icon="search" onPress={() => router.push('/search')} />}
        />
      )}
    </Page>
  );
}
