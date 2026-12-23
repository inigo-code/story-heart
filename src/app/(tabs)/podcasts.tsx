// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useFocusEffect, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, LayoutAnimationConfig, LinearTransition, ReduceMotion } from 'react-native-reanimated';

import { episodePlayable, heardOf, inProgress, useEpisodes } from '@/lib/episodes';
import { usePlayerWith, warm } from '@/lib/player';
import { COUNTRIES, GENRES, chart, checkFollowed, following, freshEpisodes, fromFollowed, homeCountry, knownShow, knownStore, languageShows, lookStore, tamilStories, onFollowing, onFresh, refreshPodcasts, showsReady } from '@/lib/podcasts';
import type { Episode, Show } from '@/lib/podcasts';
import { exportShows, importShows } from '@/lib/opmlFile';
import { useSettings } from '@/lib/settings';
import { openMenu } from '@/ui/menu';
import { autoDownload } from '@/lib/autoDownload';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Icon, Later, SectionHead, T, TabPage } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { Progress } from '@/ui/progress';
import { ChartRow, ChartSkeleton, EpisodeRow, EpisodesSkeleton, FolderCard, OnAirHero, Shimmer, ShowTile, foldersOf } from '@/ui/podcast';
import type { Folder } from '@/ui/podcast';
import { BLOCKS, C, GUTTER, R } from '@/ui/theme';
import { toast, working } from '@/ui/toast';

// Podcasts, in two places, as the podcast apps have them (Pocket Casts, Apple Podcasts, Overcast):
// - Your podcasts, first once anything is followed: episodes begun (Continue listening), new episodes from the shows
//   followed, the shows themselves as a grid with how many new episodes each has, and the episodes downloaded.
// - Discover: what's on air where the reader is. The chart for their country (India by default, or wherever the phone
//   says), by genre: its number one as a big card, the next nine as a ranked list, the top 100 a tap away; fresh
//   episodes from the top shows; a shelf for each genre; and Tamil shows. Charts come from Apple Podcasts' public
//   charts, episodes from each show's own feed.

// What each list last answered, kept while the app runs: a list comes back drawn at once when the tab is opened again,
// and the lists themselves come from the phone first (lib/podcasts), so the page never starts blank twice.
const answers = new Map<string, unknown>();
/** Bumped when lists fetched behind the page come in, or the reader pulls to refresh, so every list loads again. */
let round = 0;
const roundListeners = new Set<() => void>();
function nextRound() {
  round++;
  roundListeners.forEach((l) => l());
}
onFresh(nextRound);
const roundStore = {
  sub: (l: () => void) => {
    roundListeners.add(l);
    return () => void roundListeners.delete(l);
  },
  get: () => round,
};

const sameList = (a: unknown, b: unknown) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]));

/** Loads `load()` for `key`: what it last answered at once, then the answer again whenever fresh lists come in. While a
 * new key loads for the first time, null, so placeholders show. */
function useLoad<T>(load: () => Promise<T>, key: string): { data: T | null; failed: boolean } {
  const fresh = useSyncExternalStore(roundStore.sub, roundStore.get, roundStore.get);
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean }>(() => ({ key, data: (answers.get(key) as T | undefined) ?? null, failed: false }));
  useEffect(() => {
    let live = true;
    load()
      .then((data) => {
        answers.set(key, data);
        // The same list again changes nothing on screen.
        if (live) setState((st) => (st.key === key && !st.failed && sameList(st.data, data) ? st : { key, data, failed: false }));
      })
      .catch(() => live && setState((st) => (st.key === key && st.data ? st : { key, data: null, failed: true })));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fresh]);
  if (state.key === key) return state;
  const known = answers.get(key) as T | undefined;
  return { data: known ?? null, failed: false };
}

/** Pull to refresh: every list is asked for again from the network, and the page waits for the main ones. */
async function pullFresh(wait: () => Promise<unknown>[]) {
  refreshPodcasts();
  await Promise.allSettled(wait());
  nextRound();
  // New episodes found: those wanted on the phone come down behind (autoDownload.ts, when it's on).
  void autoDownload();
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

/** Bring shows from another podcast app (its OPML file), and say what came. */
async function bringShows() {
  tick();
  let done = () => {};
  const r = await importShows((n) => (done = working(n === 1 ? 'Adding one show…' : `Adding ${n} shows…`))).finally(() => done());
  if (!r) return;
  if (r.why) return toast(r.why, undefined, 'info');
  const had = r.had ? ` ${r.had} you already follow.` : '';
  toast(r.added ? `${r.added === 1 ? 'One show' : `${r.added} shows`} added to Your podcasts.${had}` : `You already follow all of these.`, undefined, 'podcasts');
}

/** Move shows in or out: import another app's list, or hand this one over. */
function moveShows() {
  tick();
  openMenu('Move your podcasts', [
    { icon: 'download', label: 'Bring shows from another app', onPress: () => void bringShows() },
    {
      icon: 'ios-share',
      label: 'Send your podcasts to another app',
      onPress: () =>
        void exportShows()
          .then((n) => (n ? undefined : toast('Follow a show first.', undefined, 'info')))
          .catch(() => toast('That couldn’t be shared. Try again.', undefined, 'info')),
    },
  ]);
}

/** The shows followed, as their ids; redrawn when one is followed or unfollowed anywhere. */
// Kept current all the time, not only while Your podcasts is on screen: a show followed from Discover is there on return.
let followedNow = following();
onFollowing(() => {
  followedNow = following();
});
const followStore = {
  sub: (l: () => void) => onFollowing(l),
  get: () => followedNow,
};

const DAY = 24 * 3600 * 1000;

/** Your podcasts: what's begun, what's new, the shows, and what's on the phone. */
function Yours({ onDiscover }: { onDiscover: () => void }) {
  const { width } = useWindowDimensions();
  const ids = useSyncExternalStore(followStore.sub, followStore.get, followStore.get);
  // Covers and genres as each feed answers (the folders form as they come).
  useSyncExternalStore(knownStore.sub, knownStore.get, knownStore.get);
  const { autoEpisodes } = useSettings();
  const eps = useLoad<Episode[]>(() => fromFollowed(30, 40), `yours:${ids.join(',')}`);
  // Redrawn when what's playing changes, plays or pauses, or episodes are marked heard, and each time the tab comes
  // back, so Continue listening stays true.
  usePlayerWith((s) => `${s.item?.key ?? ''}|${s.playing}|${s.marks}`);
  const [seen, redraw] = useState(0);
  useFocusEffect(
    useCallback(() => {
      redraw((n) => n + 1);
      // The app may have been open for hours: new episodes are looked for each time the reader comes here.
      void checkFollowed();
    }, []),
  );
  const downloads = Object.keys(useEpisodes().done).length;
  const [more, setMore] = useState(false);
  // "New" is the past week, from when the page opened.
  const [now] = useState(() => Date.now());
  const begun = inProgress().slice(0, 4);
  const shows = ids.map((id) => knownShow(id)).filter((x): x is Show => !!x);
  // Newest first by their latest episode, once the feeds have answered; until then, as followed.
  const latest = new Map<string, number>();
  const fresh = new Map<string, number>();
  for (const e of eps.data ?? []) {
    latest.set(e.showId, Math.max(latest.get(e.showId) ?? 0, e.date));
    if (now - e.date < 7 * DAY && !heardOf(e).done) fresh.set(e.showId, (fresh.get(e.showId) ?? 0) + 1);
  }
  shows.sort((a, b) => (latest.get(b.id) ?? 0) - (latest.get(a.id) ?? 0));
  const tile = Math.floor((width - GUTTER * 2 - 24) / 3);
  const half = Math.floor((width - GUTTER * 2 - 12) / 2);
  // Folders by genre once the shows span more than one (Pocket Casts' folders, made for the reader).
  const folders = foldersOf(shows);
  // Unheard only, as the podcast apps keep it; the ones begun are under Continue listening.
  const { list: listed, touched } = useStill(eps.data);
  const newest = (listed ?? []).filter((e) => !heardOf(e).done && !begun.some((b) => b.id === e.id && b.showId === e.showId));
  // The episodes most likely played next (the ones begun, the three newest) have their files found ahead, past their
  // redirects (a podcast's address often goes through two or three hosts), so Play starts sooner.
  const likely = [...begun, ...newest.slice(0, 3)].filter((e) => e.audio).map((e) => `${e.showId}#${e.id}`).join(',');
  useEffect(() => {
    const t = setTimeout(() => {
      for (const e of [...begun, ...newest.slice(0, 3)]) if (e.audio) warm(episodePlayable(e));
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [likely]);

  const going = begun.length ? (
    <Rise style={{ marginTop: 24, paddingHorizontal: GUTTER }}>
      <T v="section" accessibilityRole="header">
        Continue listening
      </T>
      <View style={{ marginTop: 4 }}>
        {begun.map((e) => (
          <EpisodeRow key={`${e.showId}#${e.id}`} ep={e} />
        ))}
      </View>
    </Rise>
  ) : null;

  if (!ids.length) {
    return (
      <>
        {going}
        <Rise style={{ marginHorizontal: GUTTER, marginTop: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.hero, padding: 22, gap: 10 }}>
          <Icon name="podcasts" size={30} />
          <T v="section">The shows you follow live here</T>
          <T v="body" color={C.ink2}>
            Follow a show and its new episodes wait here.
          </T>
          <Button label="Find shows" icon="explore" onPress={onDiscover} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
        </Rise>
        <Rise style={{ marginTop: 14, paddingHorizontal: GUTTER }}>
          <ActionRow icon="download" label="Bring your podcasts from another app" sub="An OPML file from Pocket Casts, AntennaPod or any podcast app" onPress={() => void bringShows()} />
        </Rise>
      </>
    );
  }

  // Shows just brought from another app: how many have come in, until they all have.
  const ready = showsReady(ids);
  return (
    <>
      {ready < ids.length ? <Progress label="Getting your shows ready" icon="podcasts" done={ready} total={ids.length} style={{ marginTop: 18 }} /> : null}
      {going}

      <Rise style={{ marginTop: 24, paddingHorizontal: GUTTER }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
          <T v="section" accessibilityRole="header" style={{ flex: 1 }}>
            New episodes
          </T>
          <Looking />
        </View>
        <View style={{ marginTop: 4 }} onTouchStart={touched}>
          {listed ? (
            newest.length ? (
              <LayoutAnimationConfig skipEntering>
                {/* A new row fades in once the others have made room for it, never over them. */}
                {newest.slice(0, more ? 40 : 8).map((e) => (
                  <Animated.View key={`${e.showId}#${e.id}`} entering={FadeIn.delay(170).duration(180).reduceMotion(ReduceMotion.System)} layout={LinearTransition.duration(220).reduceMotion(ReduceMotion.System)}>
                    <NewRow ep={e} seen={seen} />
                  </Animated.View>
                ))}
              </LayoutAnimationConfig>
            ) : (
              <T v="meta" color={C.ink2} style={{ marginTop: 6 }}>
                You’re up to date: nothing unheard from the last month.
              </T>
            )
          ) : eps.failed ? (
            <T v="meta" color={C.ink2} style={{ marginTop: 6 }}>
              New episodes show when you’re online. Downloaded ones still play.
            </T>
          ) : (
            <EpisodesSkeleton n={3} />
          )}
        </View>
        {!more && newest.length > 8 ? (
          <Pressable
            onPress={() => {
              tick();
              setMore(true);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.outline, { backgroundColor: pressed ? C.press : C.card }]}>
            <T v="control">{`${newest.length - 8} more`}</T>
          </Pressable>
        ) : null}
      </Rise>

      {/* The shows and folders come once the tab is still or scrolled near: drawn with the rest, the first open of
          Podcasts held the phone up for most of a second. */}
      <Later height={560}>
      <Rise style={{ marginTop: 28 }}>
        <SectionHead title="Your podcasts" sub={folders.length > 1 ? `${ids.length} followed, in ${folders.length} folders by genre` : `${ids.length} followed`} />
        {folders.length > 1 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: GUTTER, paddingTop: 14 }}>
            {folders.map((f) => (
              <FolderTile key={f.name} folder={f} width={half} fresh={f.shows.reduce((n, sh) => n + (fresh.get(sh.id) ?? 0), 0)} />
            ))}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: GUTTER, paddingTop: 14 }}>
            {shows.map((sh) => (
              <ShowTile key={sh.id} show={sh} size={tile} fresh={fresh.get(sh.id)} />
            ))}
          </View>
        )}
      </Rise>

      <Rise style={{ marginTop: 24, paddingHorizontal: GUTTER, gap: 10 }}>
        {/* Downloads, and the switch for new episodes coming down by themselves (autoDownload.ts). */}
        <PlaceRow
          icon={downloads ? 'download-done' : 'download'}
          label={downloads ? 'Downloaded episodes' : 'Downloads'}
          sub={[downloads ? `${downloads} on this phone` : null, autoEpisodes ? 'New ones come by themselves' : 'Have new episodes come by themselves'].filter(Boolean).join(' · ')}
          href="/downloads"
        />
        <ActionRow icon="swap-horiz" label="Move your podcasts" sub="Bring them from another podcast app, or send them to one" onPress={moveShows} />
      </Rise>
      </Later>
    </>
  );
}

/** The list as it stands under the reader's finger: while feeds come in, rows don't move within a moment of a touch on
 * them (Play would land on another episode); what came meanwhile glides in right after. */
const STILL = 1200;
function useStill<X>(data: X): { list: X; touched: () => void } {
  const [list, setList] = useState(data);
  const at = useRef(0);
  useEffect(() => {
    if (list === data) return;
    let t: ReturnType<typeof setTimeout>;
    const go = () => {
      const left = at.current + STILL - Date.now();
      if (list && left > 0) t = setTimeout(go, left);
      else setList(() => data);
    };
    t = setTimeout(go, 0);
    return () => clearTimeout(t);
  }, [data, list]);
  return { list, touched: () => void (at.current = Date.now()) };
}

/** A new episode's row. While feeds come in, the list changes by a row or two: only those are drawn, not all of them
 * (a row watches the player and its own download itself). `seen`: the tab opened again, when its place may have moved. */
const NewRow = memo(function NewRow({ ep }: { ep: Episode; seen: number }) {
  return <EpisodeRow ep={ep} />;
});

/** A folder, drawn again only when its shows, their covers or its count change. */
const FolderTile = memo(
  function FolderTile({ folder, width, fresh }: { folder: Folder; width: number; fresh: number }) {
    const router = useRouter();
    return <FolderCard folder={folder} width={width} fresh={fresh} onPress={() => router.push({ pathname: '/podcast-folder', params: { g: folder.name } })} />;
  },
  (a, b) => a.width === b.width && a.fresh === b.fresh && a.folder.name === b.folder.name && a.folder.shows.length === b.folder.shows.length && a.folder.shows.every((s, i) => s === b.folder.shows[i]),
);

/** "Checking…" beside New episodes while the shows' feeds are looked at, once it has taken longer than a moment. Its own
 * component, so it redraws nothing else. */
function Looking() {
  const looking = useSyncExternalStore(lookStore.sub, lookStore.get, lookStore.get);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLong(looking), looking ? 700 : 0);
    return () => clearTimeout(t);
  }, [looking]);
  return looking && long ? (
    <T v="meta" color={C.mute}>
      Checking…
    </T>
  ) : null;
}

function PlaceRow({ icon, label, sub, href }: { icon: IconName; label: string; sub: string; href: '/downloads' }) {
  const router = useRouter();
  return (
    <Tap onPress={() => router.push(href)} accessibilityRole="button" accessibilityLabel={`${label}, ${sub}`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, padding: 14 }}>
      <Icon name={icon} size={24} />
      <View style={{ flex: 1 }}>
        <T v="label">{label}</T>
        <T v="meta" color={C.ink2}>
          {sub}
        </T>
      </View>
      <Icon name="chevron-right" size={22} color={C.mute} />
    </Tap>
  );
}

function ActionRow({ icon, label, sub, onPress }: { icon: IconName; label: string; sub: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}. ${sub}`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, padding: 14 }}>
      <Icon name={icon} size={24} />
      <View style={{ flex: 1 }}>
        <T v="label">{label}</T>
        <T v="meta" color={C.ink2}>
          {sub}
        </T>
      </View>
      <Icon name="chevron-right" size={22} color={C.mute} />
    </Tap>
  );
}

type Place = 'yours' | 'discover';
/** The place last open, kept while the app runs. */
let lastPlace: Place | null = null;
const PLACES: { id: Place; label: string; icon: IconName }[] = [
  { id: 'yours', label: 'Your podcasts', icon: 'podcasts' },
  { id: 'discover', label: 'Discover', icon: 'explore' },
];

export default function Podcasts() {
  const [place, setPlaceNow] = useState<Place>(() => lastPlace ?? (following().length ? 'yours' : 'discover'));
  const setPlace = (p: Place) => {
    tick();
    lastPlace = p;
    setPlaceNow(p);
  };
  return place === 'yours' ? (
    <TabPage title="Podcasts" headline={['Find your next', 'listen.']} onRefresh={() => pullFresh(() => [fromFollowed(30, 40, undefined, true)])}>
      <Places place={place} onPlace={setPlace} />
      <Yours onDiscover={() => setPlace('discover')} />
    </TabPage>
  ) : (
    <Discover place={place} onPlace={setPlace} />
  );
}

/** A genre's name on its block, where the list's would break inside a word. */
const TILE_LABEL: Record<string, string> = { self: 'Self-\nimprovement' };

/** Each genre's drawing on its block. */
const GENRE_ICON: Record<string, IconName> = {
  all: 'podcasts',
  books: 'auto-stories',
  self: 'self-improvement',
  history: 'history-edu',
  science: 'science',
  crime: 'gavel',
  fiction: 'menu-book',
  business: 'business',
  education: 'school',
  comedy: 'coffee',
  society: 'groups',
  health: 'monitor-heart',
  religion: 'spa',
  tech: 'smartphone',
  news: 'feed',
  kids: 'child-care',
  sports: 'flag',
  arts: 'style',
};

function Places({ place, onPlace }: { place: Place; onPlace: (p: Place) => void }) {
  const router = useRouter();
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: GUTTER, gap: 8 }}>
        {PLACES.map((p) => {
          const on = p.id === place;
          return (
            <Tap key={p.id} onPress={() => !on && onPlace(p.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} scale={0.95} style={[styles.place, on ? styles.placeOn : null]}>
              <Icon name={p.icon} size={18} color={on ? C.onInk : C.ink} filled={on} />
              <T v="control" color={on ? C.onInk : C.ink}>
                {p.label}
              </T>
            </Tap>
          );
        })}
      </View>
      <Pressable
        onPress={() => router.push('/podcast-search')}
        accessibilityRole="search"
        accessibilityLabel="Search podcasts"
        style={({ pressed }) => ({ marginHorizontal: GUTTER, marginTop: 14, minHeight: 50, borderRadius: R.md, backgroundColor: pressed ? C.press : C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 })}>
        <Icon name="search" size={21} color={C.ink2} />
        <T v="body" color={C.mute}>
          Any show, topic or RSS link
        </T>
      </Pressable>
    </>
  );
}

function Discover({ place, onPlace }: { place: Place; onPlace: (p: Place) => void }) {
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
      headline={['Find your next', 'listen.']}
      onRefresh={() => pullFresh(() => [chart(cc, genre.genre, 50)])}
      actions={
        <Pressable
          onPress={() => setPicking(true)}
          accessibilityRole="button"
          accessibilityLabel={`Charts for ${where}. Change country`}
          style={({ pressed }) => ({ minHeight: 40, borderRadius: R.pill, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: pressed ? C.press : C.band })}>
          <Icon name="public" size={18} />
          <T v="control">
            {where}
          </T>
          <Icon name="expand-more" size={18} color={C.ink2} />
        </Pressable>
      }>
      <Places place={place} onPlace={onPlace} />

      {/* Genres as colour blocks (DESIGN.md), each with its drawing; the chosen one ringed in ink. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER - 5.5, gap: 4, paddingTop: 16 }}>
        {GENRES.map((x, n) => {
          const on = x.id === g;
          const k = x.id === 'all' ? { bg: C.ink, fg: C.onInk } : BLOCKS[(n - 1) % BLOCKS.length]!;
          return (
            <Tap
              key={x.id}
              onPress={() => {
                tick();
                setG(x.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={x.label}
              scale={0.95}
              // The chosen block is ringed in ink with a gap of page between, so the ring shows on any block, day or night.
              style={{ borderRadius: R.card + 5, padding: 3, borderWidth: 2.5, borderColor: on ? C.ink : 'transparent' }}>
              <View style={{ width: 128, minHeight: 96, borderRadius: R.card, padding: 12, backgroundColor: k.bg, overflow: 'hidden' }}>
                <T v="section" color={k.fg} numberOfLines={2} style={{ fontSize: 16, lineHeight: 19, paddingRight: 4 }}>
                  {TILE_LABEL[x.id] ?? x.label}
                </T>
                <View style={{ position: 'absolute', right: 8, bottom: 6, transform: [{ rotate: '-6deg' }] }} importantForAccessibility="no-hide-descendants">
                  <Icon name={GENRE_ICON[x.id] ?? 'podcasts'} size={40} color={k.fg} />
                </View>
              </View>
            </Tap>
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
        <View style={{ marginTop: 10 }}>{top.data ? top.data.slice(1, 10).map((s, i) => <ChartRow key={s.id} show={s} rank={i + 2} />) : top.failed ? null : <ChartSkeleton n={4} from={2} />}</View>
        {top.data && top.data.length > 10 ? (
          <Pressable
            onPress={() => router.push({ pathname: '/chart', params: { cc, g } })}
            accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: 8, minHeight: 46, borderRadius: R.pill, borderWidth: 1, borderColor: C.outline, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.press : C.card })}>
            <T v="control">{`See the top ${top.data.length}`}</T>
          </Pressable>
        ) : null}
        {top.failed ? (
          <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, padding: 18, gap: 6 }}>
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
          {tamil ? (
            <>
              <Shelf title="Tamil shows" k={`ta:${cc}`} load={() => languageShows('tamil', 'in')} />
              <Shelf title="Tamil stories" k="ta:stories" load={() => tamilStories(false)} />
              <Shelf title="Tamil stories for children" k="ta:kids" load={() => tamilStories(true)} />
            </>
          ) : null}
          {GENRES.filter((x) => ['books', 'self', 'history', 'science', 'crime', 'fiction', 'comedy', 'business'].includes(x.id)).map((x) => (
            <Shelf key={x.id} title={x.label} k={`shelf:${cc}:${x.id}`} load={() => chart(cc, x.genre, 12)} />
          ))}
        </>
      ) : null}


      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable onPress={() => setPicking(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <Pressable style={{ backgroundColor: C.page, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: 10, paddingBottom: 30 }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 10 }} />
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

const styles = StyleSheet.create({
  place: { minHeight: 40, borderRadius: R.pill, paddingLeft: 12, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: C.outline, backgroundColor: C.card },
  placeOn: { backgroundColor: C.ink, borderColor: C.ink },
  outline: { marginTop: 8, minHeight: 46, borderRadius: R.pill, borderWidth: 1, borderColor: C.outline, alignItems: 'center', justifyContent: 'center' },
});
