// Plain React in this file: it reads the app's stores while drawing (heardOf and the like), and the React Compiler
// would keep their first answers.
'use no memo';

import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { heardOf } from '@/lib/episodes';
import { following, fromFollowed, knownShow, type Episode, type Show } from '@/lib/podcasts';
import { Rise } from '@/ui/motion';
import { Page, T } from '@/ui/parts';
import { EpisodeRow, ShowTile, foldersOf } from '@/ui/podcast';
import { C, GUTTER } from '@/ui/theme';

// One folder of Your podcasts (Podcasts, Your podcasts): the shows of one genre, each with how many new episodes it
// has, then those shows' newest unheard episodes.

const WEEK = 7 * 24 * 3600 * 1000;

export default function PodcastFolder() {
  const { g } = useLocalSearchParams<{ g: string }>();
  const { width } = useWindowDimensions();
  const shows = following()
    .map((id) => knownShow(id))
    .filter((x): x is Show => !!x);
  const folder = foldersOf(shows).find((f) => f.name === g);
  const ids = new Set(folder?.shows.map((s) => s.id) ?? []);
  const [eps, setEps] = useState<Episode[] | null>(null);
  useEffect(() => {
    let live = true;
    fromFollowed(30, 200)
      .then((all) => live && setEps(all))
      .catch(() => live && setEps([]));
    return () => {
      live = false;
    };
  }, []);
  const [now] = useState(() => Date.now());
  const mine = (eps ?? []).filter((e) => ids.has(e.showId) && !heardOf(e).done);
  const fresh = new Map<string, number>();
  for (const e of mine) if (now - e.date < WEEK) fresh.set(e.showId, (fresh.get(e.showId) ?? 0) + 1);
  const tile = Math.floor((width - GUTTER * 2 - 24) / 3);
  const list = folder?.shows ?? [];

  return (
    <Page title={g ?? 'Podcasts'} sub={`${list.length} ${list.length === 1 ? 'show' : 'shows'}`}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: GUTTER, paddingTop: 8 }}>
        {list.map((sh) => (
          <ShowTile key={sh.id} show={sh} size={tile} fresh={fresh.get(sh.id)} />
        ))}
      </View>
      {mine.length ? (
        <Rise style={{ marginTop: 28, paddingHorizontal: GUTTER }}>
          <T v="section" accessibilityRole="header">
            New episodes
          </T>
          <View style={{ marginTop: 4 }}>
            {mine.slice(0, 20).map((e) => (
              <EpisodeRow key={`${e.showId}#${e.id}`} ep={e} />
            ))}
          </View>
        </Rise>
      ) : eps ? (
        <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 24 }}>
          You’re up to date with these shows.
        </T>
      ) : null}
    </Page>
  );
}
