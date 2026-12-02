import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { CATEGORIES, LISTS, PODCASTS_DEMO, PODCASTS_LIVE, topEpisodes, topShows } from '@/lib/podcasts';
import type { Episode, ListKind, Show } from '@/lib/podcasts';
import { Rise, tick } from '@/ui/motion';
import { Icon, RoundButton, SectionHead, T, TabPage } from '@/ui/parts';
import { EpisodeRow, Shimmer, ShowTile } from '@/ui/podcast';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Podcasts, after Apple Podcasts and Spotify: a search, category pills, numbered top shows, numbered top episodes, and
// curated lists, all built in from the Podcast Index. Followed shows and their new episodes join the top once the
// player arrives (milestone 6). Stream or download, any RSS link, and Audiobookshelf's podcasts come with it.

/** Loads `load()` for `key`; while a new key loads, the old answer is hidden (null), so placeholders show. */
function useLoad<T>(load: () => Promise<T>, key: string): { data: T | null; failed: boolean } {
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean }>({ key: '', data: null, failed: false });
  useEffect(() => {
    let live = true;
    load()
      .then((data) => live && setState({ key, data, failed: false }))
      .catch(() => live && setState({ key, data: null, failed: true }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state.key === key ? state : { data: null, failed: false };
}

function ShowRow({ shows, size = 150, ranked }: { shows: Show[] | null; size?: number; ranked?: boolean }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 14 }}>
      {shows
        ? shows.map((s, i) => <ShowTile key={s.id} show={s} rank={ranked ? i + 1 : undefined} size={size} />)
        : Array.from({ length: 3 }, (_, i) => (
            <View key={i} style={{ gap: 8 }}>
              <Shimmer width={size} height={size} />
              <Shimmer width={size * 0.7} height={12} radius={6} />
            </View>
          ))}
    </ScrollView>
  );
}

function CuratedList({ list }: { list: ListKind }) {
  const { data } = useLoad(() => topShows({ cat: list.cat, lang: list.lang, max: 12 }), list.id);
  if (data && !data.length) return null;
  return (
    <Rise style={{ marginTop: 28 }}>
      <SectionHead title={list.title} sub={list.sub} />
      <ShowRow shows={data} size={128} />
    </Rise>
  );
}

export default function Podcasts() {
  const [cat, setCat] = useState('all');
  const c = CATEGORIES.find((x) => x.id === cat)!;
  const top = useLoad(() => topShows({ cat: c.cat, lang: c.lang, max: 15 }), `top:${cat}`);
  const eps = useLoad(() => topEpisodes({ cat: c.cat, lang: c.lang }), `eps:${cat}`);
  const later = () => toast('Following by link comes with the player, in a later update', undefined, 'podcasts');

  if (!PODCASTS_LIVE && !PODCASTS_DEMO) {
    return (
      <TabPage title="Podcasts">
        <View style={{ marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: '#1B2B5E', padding: 22 }}>
          <T v="title" color={C.white}>
            Podcasts are on their way
          </T>
          <T v="body" color="rgba(255,255,255,0.8)" style={{ marginTop: 8 }}>
            Top shows, lists for readers, any RSS link and your Audiobookshelf, in the same player as audiobooks.
          </T>
        </View>
      </TabPage>
    );
  }

  return (
    <TabPage title="Podcasts" actions={<RoundButton name="add-link" label="Add a show by its RSS link" onPress={later} />}>
      <Pressable
        onPress={later}
        accessibilityRole="search"
        accessibilityLabel="Search podcasts"
        style={({ pressed }) => ({ marginHorizontal: GUTTER, height: 50, borderRadius: 14, backgroundColor: pressed ? C.press : C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 })}>
        <Icon name="search" size={21} color={C.ink2} />
        <T v="body" color={C.mute}>
          Shows, topics, or an RSS link
        </T>
      </Pressable>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingTop: 14 }}>
        {CATEGORIES.map((x) => {
          const on = x.id === cat;
          return (
            <Pressable
              key={x.id}
              onPress={() => {
                tick();
                setCat(x.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={{ height: 34, paddingHorizontal: 14, borderRadius: R.pill, justifyContent: 'center', backgroundColor: on ? C.ink : C.band }}>
              <T v="label" color={on ? C.white : C.ink} style={{ fontSize: 13.5 }}>
                {x.label}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      <Rise style={{ marginTop: 24 }} key={`top-${cat}`}>
        <SectionHead title="Top shows" sub={cat === 'all' ? 'What people are listening to this week' : undefined} />
        <ShowRow shows={top.data} ranked />
      </Rise>

      {eps.data?.length || !eps.data ? (
        <Rise style={{ marginTop: 28, paddingHorizontal: GUTTER }} key={`eps-${cat}`}>
          <T v="section" accessibilityRole="header">
            Top episodes
          </T>
          <View style={{ marginTop: 8 }}>
            {eps.data
              ? eps.data.slice(0, 5).map((e: Episode, i: number) => <EpisodeRow key={e.id} ep={e} rank={i + 1} image={top.data?.find((s) => s.id === e.showId)?.image} />)
              : Array.from({ length: 3 }, (_, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: 14, paddingVertical: 10 }}>
                    <Shimmer width={58} height={58} />
                    <View style={{ flex: 1, gap: 8, justifyContent: 'center' }}>
                      <Shimmer width="80%" height={13} radius={6} />
                      <Shimmer width="50%" height={11} radius={6} />
                    </View>
                  </View>
                ))}
          </View>
        </Rise>
      ) : null}

      {cat === 'all' ? LISTS.map((l) => <CuratedList key={l.id} list={l} />) : null}

      {top.failed ? (
        <T v="meta" color={C.ink2} style={{ textAlign: 'center', marginTop: 24, paddingHorizontal: GUTTER + 10 }}>
          No connection. Check your internet and try again; downloaded episodes still play.
        </T>
      ) : null}
      {PODCASTS_DEMO ? (
        <T v="meta" color={C.mute} style={{ textAlign: 'center', marginTop: 26, paddingHorizontal: GUTTER + 10 }}>
          Demonstration shows with made-up names, until the podcast service is set up.
        </T>
      ) : null}
    </TabPage>
  );
}
