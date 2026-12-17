// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { COUNTRIES, GENRES, chart, homeCountry, refreshPodcasts } from '@/lib/podcasts';
import type { Show } from '@/lib/podcasts';
import { Button, Page, T } from '@/ui/parts';
import { ChartRow, ChartSkeleton } from '@/ui/podcast';
import { C, GUTTER } from '@/ui/theme';

// A whole chart: the top 100 shows in a country, overall or in one genre, ranked, each with Follow.

export default function Chart() {
  const { cc = homeCountry(), g = 'all' } = useLocalSearchParams<{ cc?: string; g?: string }>();
  const genre = GENRES.find((x) => x.id === g) ?? GENRES[0]!;
  const where = COUNTRIES.find((c) => c.cc === cc)?.name ?? 'India';
  const [shows, setShows] = useState<Show[] | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    chart(cc, genre.genre, 100)
      .then(setShows)
      .catch(() => setShows([]));
  }, [cc, genre.genre, tries]);
  // Pull down: the chart asked for again, past what's kept on the phone.
  const refresh = () => {
    refreshPodcasts();
    return chart(cc, genre.genre, 100).then(setShows, () => {});
  };
  return (
    <Page
      title={g === 'all' ? `Top in ${where}` : genre.label}
      onRefresh={refresh}
      list={{
        data: shows ?? [],
        keyOf: (s) => s.id,
        row: (s, i) => (
          <View style={{ paddingHorizontal: GUTTER }}>
            <ChartRow show={s} rank={i + 1} />
          </View>
        ),
      }}>
      <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: -2, marginBottom: 12 }}>
        {g === 'all' ? 'The 100 shows people are listening to most this week' : `On air in ${where} this week`}
      </T>
      {!shows ? (
        <View style={{ paddingHorizontal: GUTTER }}>
          <ChartSkeleton n={8} />
        </View>
      ) : !shows.length ? (
        <View style={{ paddingHorizontal: GUTTER, marginTop: 20, alignItems: 'flex-start', gap: 14 }}>
          <T v="body" color={C.ink2}>
            No connection. Check your internet and try again.
          </T>
          <Button kind="outline" label="Try again" icon="refresh" onPress={() => (setShows(null), setTries((n) => n + 1))} />
        </View>
      ) : null}
    </Page>
  );
}
