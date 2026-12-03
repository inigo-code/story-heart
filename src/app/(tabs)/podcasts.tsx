import { useRouter } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { COUNTRIES, GENRES, chart, following, freshEpisodes, fromFollowed, homeCountry, knownShow, languageShows, onFollowing } from '@/lib/podcasts';
import type { Episode, Show } from '@/lib/podcasts';
import { useSettings } from '@/lib/settings';
import { Rise, tick } from '@/ui/motion';
import { Icon, SectionHead, T, TabPage } from '@/ui/parts';
import { ChartRow, EpisodeRow, OnAirHero, Shimmer, ShowTile } from '@/ui/podcast';
import { C, GUTTER, R } from '@/ui/theme';

// Podcasts: what's on air where the reader is. The chart for their country (India by default, or wherever the phone
// says), by genre: its number one as a big card, the next nine as a ranked list, the top 100 a tap away; fresh
// episodes from the top shows; a shelf for each genre; and Tamil shows. Charts come from Apple Podcasts' public charts,
// episodes from each show's own feed.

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

function Shelf({ title, load, k }: { title: string; load: () => Promise<Show[]>; k: string }) {
  const { data } = useLoad(load, k);
  if (data && !data.length) return null;
  return (
    <Rise style={{ marginTop: 28 }}>
      <SectionHead title={title} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 14 }}>
        {data
          ? data.slice(0, 12).map((s) => <ShowTile key={s.id} show={s} size={128} />)
          : Array.from({ length: 3 }, (_, i) => <Shimmer key={i} width={128} height={128} />)}
      </ScrollView>
    </Rise>
  );
}

function RowsSkeleton({ n = 4 }: { n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12, paddingVertical: 8, alignItems: 'center' }}>
          <Shimmer width={30} height={18} radius={6} />
          <Shimmer width={56} height={56} />
          <View style={{ flex: 1, gap: 8 }}>
            <Shimmer width="75%" height={13} radius={6} />
            <Shimmer width="45%" height={11} radius={6} />
          </View>
        </View>
      ))}
    </>
  );
}

/** The shows followed, as their ids; redrawn when one is followed or unfollowed anywhere. */
let followedNow = following();
const followStore = {
  sub: (l: () => void) =>
    onFollowing(() => {
      followedNow = following();
      l();
    }),
  get: () => followedNow,
};

/** The reader's own shows: their artwork in a row, and the newest episodes from them. */
function Yours() {
  const ids = useSyncExternalStore(followStore.sub, followStore.get, followStore.get);
  const eps = useLoad<Episode[]>(() => fromFollowed(30, 6), `yours:${ids.join(',')}`);
  if (!ids.length) return null;
  const shows = ids.map((id) => knownShow(id)).filter((x): x is Show => !!x);
  return (
    <Rise style={{ marginTop: 24 }}>
      <View style={{ paddingHorizontal: GUTTER }}>
        <T v="section" accessibilityRole="header">
          Your shows
        </T>
      </View>
      {shows.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 12, gap: 12 }}>
          {shows.map((sh) => (
            <ShowTile key={sh.id} show={sh} size={96} />
          ))}
        </ScrollView>
      ) : null}
      {eps.data?.length ? (
        <View style={{ paddingHorizontal: GUTTER, marginTop: 14 }}>
          <T v="label" color={C.ink2}>
            New from your shows
          </T>
          <View style={{ marginTop: 4 }}>
            {eps.data.map((e) => (
              <EpisodeRow key={`${e.showId}#${e.id}`} ep={e} />
            ))}
          </View>
        </View>
      ) : null}
    </Rise>
  );
}

export default function Podcasts() {
  const router = useRouter();
  const settings = useSettings();
  const [cc, setCc] = useState(homeCountry);
  const [picking, setPicking] = useState(false);
  const [g, setG] = useState('all');
  const genre = GENRES.find((x) => x.id === g)!;
  const where = COUNTRIES.find((c) => c.cc === cc)?.name ?? 'India';
  const top = useLoad(() => chart(cc, genre.genre, 50), `top:${cc}:${g}`);
  const eps = useLoad<Episode[]>(() => (top.data ? freshEpisodes(top.data, 6) : Promise.resolve([])), `eps:${cc}:${g}:${top.data ? 'y' : 'n'}`);
  const tamil = cc === 'in' || settings.interests.includes('Tamil literature');

  return (
    <TabPage
      title="Podcasts"
      actions={
        <Pressable
          onPress={() => setPicking(true)}
          accessibilityRole="button"
          accessibilityLabel={`Charts for ${where}. Change country`}
          style={({ pressed }) => ({ minHeight: 40, borderRadius: 20, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: pressed ? C.press : C.band })}>
          <Icon name="public" size={18} />
          <T v="label" style={{ fontSize: 14 }}>
            {where}
          </T>
          <Icon name="expand-more" size={18} color={C.ink2} />
        </Pressable>
      }>
      <Pressable
        onPress={() => router.push('/podcast-search')}
        accessibilityRole="search"
        accessibilityLabel="Search podcasts"
        style={({ pressed }) => ({ marginHorizontal: GUTTER, minHeight: 50, borderRadius: 14, backgroundColor: pressed ? C.press : C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 })}>
        <Icon name="search" size={21} color={C.ink2} />
        <T v="body" color={C.mute}>
          Any show or topic
        </T>
      </Pressable>

      <Yours />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingTop: 20 }}>
        {GENRES.map((x) => {
          const on = x.id === g;
          return (
            <Pressable
              key={x.id}
              onPress={() => {
                tick();
                setG(x.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={{ minHeight: 34, paddingHorizontal: 14, borderRadius: R.pill, justifyContent: 'center', backgroundColor: on ? C.ink : C.band }}>
              <T v="label" color={on ? C.white : C.ink} style={{ fontSize: 13.5 }}>
                {x.label}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      <Rise style={{ marginTop: 24, paddingHorizontal: GUTTER }} key={`top-${cc}-${g}`}>
        <T v="section" accessibilityRole="header">
          {g === 'all' ? `On air in ${where}` : `${genre.label}, on air in ${where}`}
        </T>
        <T v="meta" color={C.ink2} style={{ marginTop: 2 }}>
          What people are listening to this week
        </T>
        <View style={{ marginTop: 14 }}>{top.data?.[0] ? <OnAirHero show={top.data[0]} where={where} /> : top.failed ? null : <Shimmer width="100%" height={160} radius={22} />}</View>
        <View style={{ marginTop: 10 }}>{top.data ? top.data.slice(1, 10).map((s, i) => <ChartRow key={s.id} show={s} rank={i + 2} />) : top.failed ? null : <RowsSkeleton />}</View>
        {top.data && top.data.length > 10 ? (
          <Pressable
            onPress={() => router.push({ pathname: '/chart', params: { cc, g } })}
            accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: 8, minHeight: 46, borderRadius: R.pill, borderWidth: 1, borderColor: C.outline, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.press : C.white })}>
            <T v="label" style={{ fontSize: 14 }}>{`See the top ${top.data.length}`}</T>
          </Pressable>
        ) : null}
        {top.failed ? (
          <View style={{ backgroundColor: C.band, borderRadius: R.card, padding: 18, gap: 6 }}>
            <T v="label">No connection</T>
            <T v="meta" color={C.ink2}>
              Check your internet and try again. Downloaded episodes still play.
            </T>
          </View>
        ) : null}
      </Rise>

      {eps.data?.length ? (
        <Rise style={{ marginTop: 28, paddingHorizontal: GUTTER }}>
          <T v="section" accessibilityRole="header">
            Fresh episodes
          </T>
          <T v="meta" color={C.ink2} style={{ marginTop: 2 }}>
            The newest from the shows on air
          </T>
          <View style={{ marginTop: 8 }}>
            {eps.data.map((e) => (
              <EpisodeRow key={e.id} ep={e} />
            ))}
          </View>
        </Rise>
      ) : null}

      {g === 'all' ? (
        <>
          {tamil ? <Shelf title="Tamil shows" k={`ta:${cc}`} load={() => languageShows('tamil', 'in')} /> : null}
          {GENRES.filter((x) => ['books', 'self', 'history', 'science', 'crime', 'fiction', 'comedy', 'business'].includes(x.id)).map((x) => (
            <Shelf key={x.id} title={x.label} k={`shelf:${cc}:${x.id}`} load={() => chart(cc, x.genre, 12)} />
          ))}
        </>
      ) : null}

      <T v="meta" color={C.mute} style={{ textAlign: 'center', marginTop: 28, paddingHorizontal: GUTTER + 10 }}>
        Charts from Apple Podcasts. Episodes come from each show’s own feed.
      </T>

      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable onPress={() => setPicking(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <Pressable style={{ backgroundColor: C.page, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingBottom: 30 }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 10 }} />
            <T v="section" style={{ paddingHorizontal: GUTTER, marginBottom: 6 }}>
              Charts for
            </T>
            <ScrollView style={{ maxHeight: 420 }}>
              {COUNTRIES.map((c) => (
                <Pressable
                  key={c.cc}
                  onPress={() => {
                    tick();
                    setCc(c.cc);
                    setPicking(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: c.cc === cc }}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingHorizontal: GUTTER, minHeight: 52, backgroundColor: pressed ? C.press : 'transparent' })}>
                  <T v="bodyM" style={{ flex: 1 }}>
                    {c.name}
                  </T>
                  {c.cc === cc ? <Icon name="check" color={C.flame} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </TabPage>
  );
}
