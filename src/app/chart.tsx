import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { COUNTRIES, GENRES, chart, homeCountry } from '@/lib/podcasts';
import type { Show } from '@/lib/podcasts';
import { Page, T } from '@/ui/parts';
import { ChartRow, Shimmer } from '@/ui/podcast';
import { C, GUTTER } from '@/ui/theme';

// A whole chart: the top 100 shows in a country, overall or in one genre, ranked, each with Follow.

export default function Chart() {
  const { cc = homeCountry(), g = 'all' } = useLocalSearchParams<{ cc?: string; g?: string }>();
  const genre = GENRES.find((x) => x.id === g) ?? GENRES[0]!;
  const where = COUNTRIES.find((c) => c.cc === cc)?.name ?? 'India';
  const [shows, setShows] = useState<Show[] | null>(null);
  useEffect(() => {
    chart(cc, genre.genre, 100)
      .then(setShows)
      .catch(() => setShows([]));
  }, [cc, genre.genre]);
  return (
    <Page title={g === 'all' ? `Top in ${where}` : genre.label}>
      <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: -2 }}>
        {g === 'all' ? 'The 100 shows people are listening to most this week' : `On air in ${where} this week`}
      </T>
      <View style={{ paddingHorizontal: GUTTER, marginTop: 12 }}>
        {shows
          ? shows.length
            ? shows.map((s, i) => <ChartRow key={s.id} show={s} rank={i + 1} />)
            : (
                <T v="body" color={C.ink2} style={{ marginTop: 20 }}>
                  No connection. Check your internet and try again.
                </T>
              )
          : Array.from({ length: 8 }, (_, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12, paddingVertical: 8, alignItems: 'center' }}>
                <Shimmer width={56} height={56} />
                <View style={{ flex: 1, gap: 8 }}>
                  <Shimmer width="70%" height={13} radius={6} />
                  <Shimmer width="40%" height={11} radius={6} />
                </View>
              </View>
            ))}
      </View>
      <T v="meta" color={C.mute} style={{ textAlign: 'center', marginTop: 24 }}>
        Charts from Apple Podcasts
      </T>
    </Page>
  );
}
