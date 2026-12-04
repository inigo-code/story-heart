import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { SUMMARIES } from '@/lib/summaries';
import { tick } from '@/ui/motion';
import { Chip, Page } from '@/ui/parts';
import { SummaryTile, summaryFreeCopy } from '@/ui/summary';
import { GUTTER } from '@/ui/theme';

// Every summary on the shelf (Summaries' arrow, in Library and on Home): books of ideas, or novels' stories.

type Show = 'all' | 'ideas' | 'plot';

export default function Summaries() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [show, setShow] = useState<Show>('all');
  const list = SUMMARIES.filter((s) => show === 'all' || s.kind === show);
  const tile = Math.floor((width - GUTTER * 2 - 24) / 3);
  return (
    <Page title="Summaries" sub="Popular books in a few minutes each, from Wikipedia">
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: GUTTER, marginBottom: 16 }}>
        {(
          [
            ['all', 'All'],
            ['ideas', 'Key ideas'],
            ['plot', 'Stories'],
          ] as const
        ).map(([id, label]) => (
          <Chip key={id} label={label} on={show === id} onPress={() => setShow(id)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 20, paddingHorizontal: GUTTER }}>
        {list.map((s) => (
          <SummaryTile
            key={s.title}
            s={s}
            width={tile}
            onPress={() => {
              tick();
              const free = summaryFreeCopy(s);
              router.push({ pathname: '/summary', params: { title: s.title, author: s.author, lang: 'en', ...(free ? { free } : {}) } });
            }}
          />
        ))}
      </View>
    </Page>
  );
}
