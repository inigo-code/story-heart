// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Share, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { episodeKey, playEpisode, useEpisodes } from '@/lib/episodes';
import { markHeard, placeOf, putPlaces } from '@/lib/player';
import { ClosedShow, following, knownShow, metShow, onFresh, peek, refreshPodcasts, setFollowing, show as loadShow, sized } from '@/lib/podcasts';
import type { Episode, Show } from '@/lib/podcasts';
import { artFor, tintOf } from '@/ui/cover';
import { openMenu, type MenuItem } from '@/ui/menu';
import { Rise, tick } from '@/ui/motion';
import { Button, RoundButton, T, useMiniRoom, usePull } from '@/ui/parts';
import { Artwork, Backdrop, EpisodeRow, EpisodesSkeleton, Shimmer } from '@/ui/podcast';
import { PageStatus } from '@/ui/statusBar';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// A show's page, as Apple Podcasts lays one out: the page in the show's colour, its artwork, Follow and Play latest,
// what it is about, then its episodes on the white sheet, each to play or download. With no connection, the episodes
// downloaded from it.

const sameShow = (a: { show: Show; episodes: Episode[] }, b: { show: Show; episodes: Episode[] }) =>
  a.episodes.length === b.episodes.length &&
  a.episodes[0]?.id === b.episodes[0]?.id &&
  a.show.title === b.show.title &&
  a.show.image === b.show.image &&
  a.show.description === b.show.description;

export default function ShowPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const big = useWindowDimensions().fontScale >= 1.25;
  const mini = useMiniRoom();
  // What the phone holds for the show comes at once; the feed is read again behind it when it is old.
  const [data, setData] = useState<{ show: Show; episodes: Episode[] } | null | undefined>(() => peek(`show:${id}`));
  const [closed, setClosed] = useState(false);
  const [followed, setFollowed] = useState(() => following().includes(id ?? ''));
  const load = () =>
    loadShow(id ?? '')
      .then((got) =>
        // The phone's copy read again is the same show: drawing it again would redo every row for nothing.
        setData((d) => (d && got && sameShow(d, got) ? d : got)),
      )
      .catch((e) => {
        setClosed(e instanceof ClosedShow);
        // A failed refresh keeps what is shown.
        setData((d) => d ?? null);
      });
  useEffect(() => {
    // Shown from the phone already: checked again once the page has slid in, not during it.
    const t = setTimeout(() => void load(), data ? 500 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  // New episodes found while the page is open (its feed is read again behind it) come in as they do, not next time.
  useEffect(
    () =>
      onFresh(() => {
        const now = peek<{ show: Show; episodes: Episode[] }>(`show:${id}`);
        if (now) setData((d) => (d && sameShow(d, now) ? d : now));
      }),
    [id],
  );
  const pull = usePull(() => {
    refreshPodcasts();
    return load();
  });
  // With no connection, the episodes downloaded from this show still play.
  const downloaded = Object.values(useEpisodes().done)
    .filter((d) => d.ep.showId === id)
    .map((d) => d.ep)
    .sort((a, b) => b.date - a.date);
  const offline = data === null && !closed && downloaded.length > 0;
  // While the feed loads, the show as the chart or search named it, so its artwork and name are there at once.
  // Its name and cover stay when the feed doesn't answer (a show followed is known by them).
  const s = data?.show ?? knownShow(id ?? '') ?? metShow(id ?? '');
  const failed = data === null && !closed && !offline;
  const episodes = data?.episodes ?? (offline ? downloaded : undefined);
  const latest = episodes?.[0];
  const playLatest = () => {
    if (!latest) return;
    tick();
    playEpisode(latest);
    router.push('/player');
  };
  const bg = tintOf(artFor(s?.title ?? id ?? ''));
  // The artwork as its page shows it (the same picture, so it comes from the phone's cache), blurred behind.
  const art = s?.image ? sized(s.image, 200) : undefined;
  const follow = () => {
    tick();
    const ids = following();
    const next = followed ? ids.filter((x) => x !== id) : [...ids, id!];
    setFollowing(next);
    setFollowed(!followed);
    toast(followed ? 'Unfollowed' : 'Following. Its new episodes wait in Podcasts, Your podcasts.', undefined, 'podcasts');
  };
  // As the podcast apps do: said, with a way back. Given the list it marks (not read from the page), so a menu opened
  // before the episodes came still marks the right ones.
  const mark = (list: Episode[], heard: boolean) => {
    const keys = list.map(episodeKey);
    // Undo puts back each episode's own place, half-heard ones included.
    const before = Object.fromEntries(keys.map((k) => [k, placeOf(k)]));
    markHeard(keys, heard);
    toast(heard ? `${keys.length} episodes marked heard` : `${keys.length} episodes marked new`, { label: 'Undo', run: () => putPlaces(before) }, heard ? 'done-all' : 'remove-done');
  };
  const moreMenu = () => {
    tick();
    if (!s) return;
    const items: MenuItem[] = [
      { icon: followed ? ('remove-circle-outline' as const) : ('add-circle-outline' as const), label: followed ? 'Unfollow' : 'Follow', onPress: follow },
      { icon: 'ios-share' as const, label: 'Share this show', onPress: () => void Share.share({ message: `${s.title}, from ${s.author}. I listen to it in Story Heart.` }).catch(() => {}) },
    ];
    const list = episodes;
    if (list?.length) {
      items.push(
        { icon: 'done-all' as const, label: 'Mark every episode heard', onPress: () => mark(list, true) },
        { icon: 'remove-done' as const, label: 'Mark every episode new', onPress: () => mark(list, false) },
      );
    }
    openMenu(s.title, items);
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <Backdrop uri={art} bg={bg} />
      <PageStatus look="light" />
      {/* The page slides in with its first few episodes; the rest are drawn as they near the screen, however long the
          feed (some run to thousands). */}
      <FlatList
        style={{ marginTop: insets.top + 56 }}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={pull}
        data={failed ? [] : (episodes ?? [])}
        keyExtractor={(e) => e.id}
        initialNumToRender={6}
        windowSize={9}
        renderItem={({ item }) => (
          <View style={{ backgroundColor: C.page, paddingHorizontal: GUTTER }}>
            <EpisodeRow ep={item} image={s?.image} onShow />
          </View>
        )}
        // The sheet goes on to the foot of the screen under a short list.
        ListFooterComponent={<View style={{ flex: 1, backgroundColor: C.page, minHeight: insets.bottom + 40 + mini }} />}
        ListFooterComponentStyle={{ flexGrow: 1 }}
        ListHeaderComponent={
          <>
            <Rise i={0} style={{ alignItems: 'center', paddingTop: 6 }}>
              {s ? <Artwork show={s} size={200} /> : <Shimmer width={200} height={200} />}
            </Rise>
            <Rise i={1} style={{ alignItems: 'center', paddingHorizontal: GUTTER + 6, paddingTop: 20 }}>
              <T v="title" color={C.white} style={{ alignSelf: 'stretch', textAlign: 'center' }}>
                {closed ? 'Not open to everyone' : (s?.title ?? (data === null ? 'No connection' : ' '))}
              </T>
              {closed ? (
                <T v="body" color="rgba(255,255,255,0.8)" style={{ marginTop: 6, textAlign: 'center' }}>
                  This show plays only on its own app, so Story Heart can’t bring it here.
                </T>
              ) : null}
              <T v="bodyM" color="rgba(255,255,255,0.8)" style={{ marginTop: 4 }}>
                {s?.author ?? ''}
              </T>
              {s?.categories.length ? (
                <T v="meta" color="rgba(255,255,255,0.65)" style={{ marginTop: 4 }}>
                  {s.categories.slice(0, 2).join(' · ')}
                </T>
              ) : null}
            </Rise>
            {/* Side by side, and one under the other when the phone's text is too big for two names in a row. */}
            <Rise i={2} style={{ flexDirection: big ? 'column' : 'row', gap: 10, paddingHorizontal: 18, marginTop: 20 }}>
              <Button kind="glass" label={followed ? 'Following' : 'Follow'} icon={followed ? 'check' : 'add'} style={big ? null : { flex: 1 }} onPress={follow} disabled={!s} />
              <Button kind="light" label={offline ? 'Play' : 'Play latest'} icon="play-arrow" style={big ? null : { flex: 1.3 }} onPress={playLatest} disabled={!latest} />
            </Rise>
            {s?.description ? (
              <T justify v="body" color="rgba(255,255,255,0.82)" numberOfLines={4} style={{ paddingHorizontal: GUTTER, marginTop: 18 }}>
                {s.description}
              </T>
            ) : null}
            <View style={{ backgroundColor: C.page, marginTop: 24, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: 22, paddingHorizontal: GUTTER, paddingBottom: 8 }}>
              <T v="section" accessibilityRole="header">
                {offline ? 'Downloaded episodes' : 'Episodes'}
              </T>
              {offline ? (
                <T v="meta" color={C.ink2} style={{ marginTop: 2 }}>
                  No connection. These are on your phone.
                </T>
              ) : null}
              {failed ? (
                <View style={{ marginTop: 10, gap: 12, alignItems: 'flex-start' }}>
                  <T v="body" color={C.ink2}>
                    Its episodes didn’t come. Check your connection, or try again.
                  </T>
                  <Button kind="outline" small label="Try again" icon="refresh" onPress={() => {
                    refreshPodcasts();
                    setData(undefined);
                    void load();
                  }} />
                </View>
              ) : null}
              {failed || episodes ? null : (
                <View style={{ marginTop: 8 }}>
                  <EpisodesSkeleton n={4} />
                </View>
              )}
            </View>
          </>
        }
      />
      <Backdrop uri={art} bg={bg} height={insets.top + 56} />
      {/* Solid under the phone's own buttons, so nothing scrolls beneath them (DESIGN.md: solid bars). */}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page }} />
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <RoundButton name="close" label="Close" glass onPress={() => (router.canGoBack() ? router.back() : router.replace('/podcasts'))} />
        <RoundButton name="more-horiz" label="More" glass onPress={moreMenu} />
      </View>
    </View>
  );
}
