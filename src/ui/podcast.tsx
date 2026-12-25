// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg from 'react-native-svg';

import { downloadEpisode, episodeKey, episodePlayable, heardOf, playEpisode, queueEpisode, removeEpisode, useEpisodes } from '@/lib/episodes';
import { placeOf, queueRemove, toggle, usePlayerWith, warm } from '@/lib/player';
import { following, setFollowing, sized, type Episode, type Show } from '@/lib/podcasts';

import { Shapes, artFor, tintOf } from './cover';
import { Flame } from './flame';
import { useWhileSeen } from './live';
import { openMenu } from './menu';
import { Tap, TapCard, tick } from './motion';
import { Icon, T } from './parts';
import { C, F, R, fontFor, hasTamil, lift } from './theme';
import { toast } from './toast';

// Podcast pieces, after Apple Podcasts and Spotify: square artwork, numbered top shows, numbered top episodes, and
// shimmering placeholders while a list loads.

/** A show's square artwork, or a designed square in the same paperback style when it has none or it can't load. */
export function Artwork({ show, size }: { show: Pick<Show, 'title' | 'image'>; size: number }) {
  const [failed, setFailed] = useState(false);
  const art = artFor(show.title);
  const radius = Math.max(6, size * 0.08);
  if (show.image && !failed) {
    return (
      <Image
        source={{ uri: sized(show.image, size) }}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: C.band,
        }}
        contentFit="cover"
        cachePolicy="memory-disk"
        recyclingKey={show.image}
        transition={120}
        onError={() => setFailed(true)}
        accessibilityIgnoresInvertColors
      />
    );
  }
  // The shape fills the square; the title sits on a band of the shape's colour at the foot, clear of it.
  const tamil = hasTamil(show.title);
  const band = size * 0.36;
  const longest = Math.max(...show.title.split(/\s+/).map((w) => w.length));
  const fs = Math.min(size * 0.115, (size * 0.84) / (longest * (tamil ? 0.88 : 0.6)), (band * 0.8) / (2 * (tamil ? 1.32 : 1.05)));
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: art.bg,
        overflow: 'hidden',
      }}
      accessibilityIgnoresInvertColors>
      <Svg width={size} height={size - band * 0.5} viewBox="0 110 200 190" preserveAspectRatio="xMidYMid slice">
        <Shapes {...art} />
      </Svg>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: band,
          backgroundColor: art.fg,
          paddingHorizontal: size * 0.08,
          justifyContent: 'center',
        }}>
        <Text
          allowFontScaling={false}
          numberOfLines={2}
          style={{
            fontFamily: fontFor(F.cover, show.title),
            fontSize: fs,
            lineHeight: fs * (tamil ? 1.32 : 1.05),
            letterSpacing: tamil ? 0 : -0.02 * fs,
            color: art.bg,
          }}>
          {show.title}
        </Text>
      </View>
    </View>
  );
}

/** A soft block that shimmers while a list loads; a step stronger `onCard`, whose ground is nearer its colour. */
export function Shimmer({ width, height, radius = 12, onCard }: { width: number | `${number}%`; height: number; radius?: number; onCard?: boolean }) {
  const t = useSharedValue(0);
  const start = useCallback(() => {
    t.set(
      withRepeat(
        withTiming(1, {
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          reduceMotion: ReduceMotion.System,
        }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(t);
  }, [t]);
  useWhileSeen(start);
  const a = useAnimatedStyle(() => ({ opacity: 0.55 + t.get() * 0.45 }));
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: onCard ? C.outline : C.line }, a]} />;
}

/** Episodes on their way, the shape of the rows that take their place (EpisodeRow). */
export function EpisodesSkeleton({ n }: { n: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 }}>
          <Shimmer width={58} height={58} radius={6} />
          <View style={{ flex: 1, gap: 9 }}>
            <Shimmer width={i % 2 ? '70%' : '92%'} height={13} radius={6} />
            <Shimmer width="56%" height={11} radius={6} />
          </View>
          <Shimmer width={38} height={38} radius={19} />
        </View>
      ))}
    </>
  );
}

/** A chart on its way, the shape of its rows (ChartRow), each with its place already there. */
export function ChartSkeleton({ n, from = 1 }: { n: number; from?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
          <T style={{ fontFamily: F.title, fontSize: 20, lineHeight: 24, width: 30, textAlign: 'right', color: from + i <= 3 ? C.flame : C.ink2 }}>{from + i}</T>
          <Shimmer width={56} height={56} radius={6} />
          <View style={{ flex: 1, gap: 9 }}>
            <Shimmer width={i % 2 ? '60%' : '78%'} height={13} radius={6} />
            <Shimmer width="42%" height={11} radius={6} />
          </View>
        </View>
      ))}
    </>
  );
}

/** A top show: its artwork with the rank under it, as Apple Podcasts numbers its charts. */
export function ShowTile({ show, rank, size = 150, fresh }: { show: Show; rank?: number; size?: number; fresh?: number }) {
  const router = useRouter();
  return (
    <Tap
      onPress={() => router.push(`/show/${show.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${rank ? `Number ${rank}, ` : ''}${show.title}, ${show.author}${fresh ? `, ${fresh} new` : ''}`}
      style={{ width: size }}>
      <Artwork show={show} size={size} />
      {fresh ? (
        <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 24, height: 24, borderRadius: R.pill, paddingHorizontal: 7, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <T v="small" color={C.onInk} allowFontScaling={false}>
            {fresh > 9 ? '9+' : String(fresh)}
          </T>
        </View>
      ) : null}
      {rank ? (
        <T v="label" style={{ marginTop: 8, fontSize: 15 }}>
          {rank}
        </T>
      ) : null}
      <T v="metaM" numberOfLines={1} style={{ marginTop: rank ? 0 : 8 }}>
        {show.title}
      </T>
      <T v="meta" color={C.ink2} numberOfLines={1}>
        {show.author}
      </T>
    </Tap>
  );
}

function ago(at: number) {
  const h = Math.round((Date.now() - at) / 3600000);
  if (h < 24) return `${Math.max(1, h)}h ago`;
  const d = Math.round(h / 24);
  return d < 7
    ? `${d}d ago`
    : new Date(at).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        // Another year's says so: last year's "23 Dec" read as tomorrow's.
        year: new Date(at).getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
      });
}

/** A top episode: number, artwork, title, show, when and how long, and play. */
/** An episode: its artwork, title, show, when and how long (or how much is left, or that it was heard); a button to
 * download it (or remove it from the phone) and one to play it. A tap on the row opens its show, unless it's on the
 * show's own page, where it opens what the episode is about. */
export function EpisodeRow({ ep, rank, image, onShow }: { ep: Episode; rank?: number; image?: string; onShow?: boolean }) {
  const router = useRouter();
  // 0: not this one; 1: this one, paused; 2: this one, playing. A number, so the row re-renders only when it changes.
  // With the phone's text large, how new and how long take a second line rather than being cut.
  const roomy = useWindowDimensions().fontScale >= 1.5;
  const mine = usePlayerWith((s) => (s.item?.key === episodeKey(ep) ? (s.playing ? 2 : 1) : 0));
  // Marked heard or not from a menu: redrawn with its new state.
  usePlayerWith((s) => s.marks);
  const downloads = useEpisodes();
  const key = episodeKey(ep);
  const here = !!downloads.done[key];
  const getting = downloads.busy(key);
  const current = mine > 0;
  const heard = heardOf(ep);
  const place = placeOf(key);
  // How far into a begun episode, for the bar under its line.
  const part = !heard.done && place && place.time > 30 && ep.minutes ? Math.min(1, place.time / (ep.minutes * 60)) : 0;
  const [open, setOpen] = useState(false);
  // Its place in Up next (0 when it isn't there), as the podcast apps mark it.
  const queued = usePlayerWith((s) => s.queue.findIndex((q) => q.key === key) + 1);
  // The show's name comes last: a long one is what may be cut short, never how new the episode is or how long.
  const when = [queued ? (queued === 1 ? 'Up next' : `Up next, ${queued}`) : null, ago(ep.date), current ? null : heard.done ? 'Heard' : heard.left ? `${heard.left} min left` : `${ep.minutes} min`, onShow ? null : ep.show].filter(Boolean).join(' · ');
  // Found ahead the moment a finger lands on Play or the notes open, so the first sound comes sooner.
  const ready = () => {
    if (ep.audio && !current) warm(episodePlayable(ep));
  };
  const playIt = () => {
    tick();
    if (current) return toggle();
    if (!ep.audio) return toast('This one can’t be played', undefined, 'headphones');
    playEpisode(ep);
    router.push('/player');
  };
  const down = () => {
    tick();
    if (getting !== undefined) return;
    if (here) {
      removeEpisode(key);
      return toast('Removed from the phone', undefined, 'download-done');
    }
    downloadEpisode(ep).then((ok) => toast(ok ? 'Downloaded. It plays with no connection.' : 'It couldn’t download. Check the connection and try again.', undefined, ok ? 'download-done' : 'cloud-off'));
  };
  const queue = (where: 'next' | 'last') => {
    tick();
    if (!ep.audio) return toast('This one can’t be played', undefined, 'headphones');
    const r = queueEpisode(ep, where);
    toast(r === 'playing' ? 'Playing it now' : where === 'next' ? 'It plays next' : 'Added to the end of Up next', undefined, 'queue-music');
  };
  // A long press: what else to do with it.
  const more = () => {
    tick();
    openMenu(ep.title, [
      ...(current ? [] : [{ icon: 'playlist-play' as const, label: 'Play next', onPress: () => queue('next') }, { icon: 'playlist-add' as const, label: 'Play last', onPress: () => queue('last') }]),
      ...(queued ? [{ icon: 'playlist-remove' as const, label: 'Take out of Up next', onPress: () => queueRemove(key) }] : []),
      ...(onShow ? [] : [{ icon: 'podcasts' as const, label: 'Go to the show', onPress: () => router.push(`/show/${ep.showId}`) }]),
    ]);
  };
  // 48 to touch, the disc 38 to see; the row reaches 5 past the gutter so the disc still ends on it.
  const button = { width: 48, height: 48, alignItems: 'center' as const, justifyContent: 'center' as const };
  const disc = { width: 38, height: 38, borderRadius: R.pill, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View>
      <TapCard
        onPress={() => {
          if (!onShow) return router.push(`/show/${ep.showId}`);
          if (!open) ready();
          setOpen((o) => !o);
        }}
        onLongPress={more}
        accessibilityHint="Press and hold for Play next and Play last"
        accessibilityLabel={`${ep.title}, from ${ep.show}, ${ep.minutes} minutes${heard.done ? ', heard' : ''}`}
        scale={0.99}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 10, marginRight: -5 }}>
        <View pointerEvents="none" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, marginRight: 5 }}>
          <Artwork show={{ title: ep.show, image: ep.image ?? image }} size={58} />
          {rank ? (
            <T v="label" color={C.ink2} style={{ width: 16, textAlign: 'center' }}>
              {rank}
            </T>
          ) : null}
          <View style={{ flex: 1 }}>
            <T v="label" numberOfLines={2} color={heard.done ? C.ink2 : C.ink}>
              {ep.title}
            </T>
            <T v="meta" color={C.ink2} numberOfLines={roomy ? 2 : 1}>
              {current ? [mine === 2 ? 'Playing' : 'Paused', heard.left ? `${heard.left} min left` : null].filter(Boolean).join(' · ') : when}
            </T>
            {part > 0 ? (
              <View style={{ height: 3, borderRadius: R.pill, backgroundColor: C.line, marginTop: 6, width: '70%', overflow: 'hidden' }}>
                <View style={{ height: 3, width: `${Math.round(part * 100)}%`, backgroundColor: C.ink }} />
              </View>
            ) : null}
          </View>
        </View>
        {ep.audio && Platform.OS !== 'web' ? (
          <Tap onPress={down} accessibilityRole="button" accessibilityLabel={here ? 'Downloaded. Remove it from the phone' : getting !== undefined ? `Downloading, ${Math.round(getting * 100)} per cent` : 'Download'} scale={0.9} style={button}>
            {getting !== undefined ? (
              <T v="small" color={C.ink2}>{`${Math.round(getting * 100)}%`}</T>
            ) : (
              <Icon name={here ? 'download-done' : 'download'} size={22} color={here ? C.ink : C.ink2} />
            )}
          </Tap>
        ) : null}
        <Tap onPress={playIt} onPressIn={ready} accessibilityRole="button" accessibilityLabel={mine === 2 ? 'Pause' : 'Play'} scale={0.9} style={button}>
          <View style={[disc, { backgroundColor: current ? C.flame : C.band }]}>
            <Icon name={mine === 2 ? 'pause' : 'play-arrow'} size={22} color={current ? C.onFlame : C.ink} filled />
          </View>
        </Tap>
      </TapCard>
      {open ? (
        <View style={{ paddingLeft: 72, paddingBottom: 12, gap: 10 }}>
          {ep.about ? (
            <T justify v="body" color={C.ink2} style={{ fontSize: 15, lineHeight: 22 }}>
              {ep.about}
            </T>
          ) : null}
          {current || !ep.audio ? null : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Tap onPress={() => queue('next')} accessibilityRole="button" scale={0.95} style={styles.chip}>
                <Icon name="playlist-play" size={18} color={C.ink} />
                <T v="control">
                  Play next
                </T>
              </Tap>
              <Tap onPress={() => queue('last')} accessibilityRole="button" scale={0.95} style={styles.chip}>
                <Icon name="playlist-add" size={18} color={C.ink} />
                <T v="control">
                  Play last
                </T>
              </Tap>
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

/** Follow, as a plus that turns into a tick with a little spring; kept on the phone. */
export function FollowToggle({ id, light }: { id: string; light?: boolean }) {
  const [on, setOn] = useState(() => following().includes(id));
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Tap
      onPress={() => {
        tick();
        const ids = following();
        setFollowing(on ? ids.filter((x) => x !== id) : [...ids, id]);
        setOn(!on);
        s.set(withSequence(withTiming(0.88, { duration: 80, reduceMotion: ReduceMotion.System }), withSpring(1, { duration: 320, dampingRatio: 0.6, reduceMotion: ReduceMotion.System })));
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? 'Following' : 'Follow'}
      scale={0.9}
      style={{ width: 40, height: 40, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (light ? C.white : C.ink) : C.flame }}>
      <Animated.View style={a}>
        <Icon name={on ? 'check' : 'add'} size={22} color={on ? (light ? '#111111' : C.onInk) : C.onFlame} />
      </Animated.View>
    </Tap>
  );
}

/** One place in a chart: the rank in the serif, artwork, name, publisher and Follow. */
export function ChartRow({ show, rank }: { show: Show; rank: number }) {
  const router = useRouter();
  return (
    <TapCard onPress={() => router.push(`/show/${show.id}`)} accessibilityLabel={`Number ${rank}, ${show.title}, ${show.author}`} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
      <View pointerEvents="none" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <T style={{ fontFamily: F.title, fontSize: 20, lineHeight: 24, width: 30, textAlign: 'right', color: rank <= 3 ? C.flame : C.ink2 }}>{rank}</T>
        <Artwork show={show} size={56} />
        <View style={{ flex: 1 }}>
          <T v="label" numberOfLines={1}>
            {show.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {show.author}
          </T>
        </View>
      </View>
      <FollowToggle id={show.id} />
    </TapCard>
  );
}

/** The chart's number one as a big card in its own colour: artwork, name, publisher, and Follow. */
export function OnAirHero({ show, where }: { show: Show; where: string }) {
  const router = useRouter();
  const bg = tintOf(artFor(show.title));
  return (
    <TapCard
      onPress={() => router.push(`/show/${show.id}`)}
      accessibilityLabel={`Number one in ${where}: ${show.title}, ${show.author}`}
      style={[{ borderRadius: R.hero, backgroundColor: bg, padding: 16, flexDirection: 'row', gap: 16, overflow: 'hidden' }, lift]}>
      <View pointerEvents="none">
        <Artwork show={show} size={128} />
      </View>
      <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'space-between', gap: 12 }}>
        <View pointerEvents="none" style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Flame size={18} />
            <T v="small" color="rgba(255,255,255,0.85)">{`No. 1 in ${where}`}</T>
          </View>
          <T v="title" color={C.white} numberOfLines={3} style={{ fontSize: 23, lineHeight: 27 }}>
            {show.title}
          </T>
          <T v="meta" color="rgba(255,255,255,0.75)" numberOfLines={1}>
            {show.author}
          </T>
        </View>
        <View pointerEvents="box-none" style={{ alignSelf: 'flex-start' }}>
          <FollowToggle id={show.id} light />
        </View>
      </View>
    </TapCard>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: C.band },
});

// ---------- Your podcasts in folders, by genre ----------

export type Folder = { name: string; shows: Show[] };

/** The shows followed, in folders by their genre (Apple's first category for each), the fullest first. A genre with one
 * show joins "More" once there are many folders, so the page isn't a wall of folders of one. */
// Apple's podcast genres, each under its top one. A show's genre comes from where it was met: Apple's chart gives the
// top genre, its lookup often a sub-genre first ("Documentary"), and a show's own feed its own spelling ("Society &amp;
// culture"), so the same show moved between folders. Its folder is its first genre's top one, spelled one way.
const TOP: Record<string, string[]> = {
  Arts: ['Books', 'Design', 'Fashion & Beauty', 'Food', 'Performing Arts', 'Visual Arts'],
  Business: ['Careers', 'Entrepreneurship', 'Investing', 'Management', 'Marketing', 'Non-Profit'],
  Comedy: ['Comedy Interviews', 'Improv', 'Stand-Up'],
  Education: ['Courses', 'How To', 'Language Learning', 'Self-Improvement'],
  Fiction: ['Comedy Fiction', 'Drama', 'Science Fiction'],
  'Health & Fitness': ['Alternative Health', 'Fitness', 'Medicine', 'Mental Health', 'Nutrition', 'Sexuality'],
  History: [],
  'Kids & Family': ['Education for Kids', 'Parenting', 'Pets & Animals', 'Stories for Kids'],
  Leisure: ['Animation & Manga', 'Automotive', 'Aviation', 'Crafts', 'Games', 'Hobbies', 'Home & Garden', 'Video Games'],
  Music: ['Music Commentary', 'Music History', 'Music Interviews'],
  News: ['Business News', 'Daily News', 'Entertainment News', 'News Commentary', 'Politics', 'Sports News', 'Tech News'],
  'Religion & Spirituality': ['Buddhism', 'Christianity', 'Hinduism', 'Islam', 'Judaism', 'Religion', 'Spirituality'],
  Science: ['Astronomy', 'Chemistry', 'Earth Sciences', 'Life Sciences', 'Mathematics', 'Natural Sciences', 'Nature', 'Physics', 'Social Sciences'],
  'Society & Culture': ['Documentary', 'Personal Journals', 'Philosophy', 'Places & Travel', 'Relationships'],
  Sports: ['Baseball', 'Basketball', 'Cricket', 'Fantasy Sports', 'Football', 'Golf', 'Hockey', 'Rugby', 'Running', 'Soccer', 'Swimming', 'Tennis', 'Volleyball', 'Wilderness', 'Wrestling'],
  Technology: [],
  'True Crime': [],
  'TV & Film': ['After Shows', 'Film History', 'Film Interviews', 'Film Reviews', 'TV Reviews'],
};
const plainGenre = (g: string) =>
  g
    .replace(/&amp;/g, '&')
    .replace(/\band\b/gi, '&')
    .replace(/[^a-z&]+/gi, '')
    .toLowerCase();
const GENRE = new Map<string, string>();
for (const [top, subs] of Object.entries(TOP)) for (const g of [top, ...subs]) GENRE.set(plainGenre(g), top);

/** A show's folder: the top genre of the first of its genres Apple knows, or More. */
export function genreOf(s: Show): string {
  for (const c of s.categories) {
    const top = GENRE.get(plainGenre(c));
    if (top) return top;
  }
  return 'More';
}

export function foldersOf(shows: Show[]): Folder[] {
  const by = new Map<string, Show[]>();
  for (const s of shows) {
    const g = genreOf(s);
    by.set(g, [...(by.get(g) ?? []), s]);
  }
  let all = [...by.entries()].map(([name, list]) => ({ name, shows: list }));
  if (all.length > 5) {
    const lone = all.filter((f) => f.shows.length === 1 && f.name !== 'More');
    if (lone.length > 1) {
      const more = all.find((f) => f.name === 'More')?.shows ?? [];
      all = [...all.filter((f) => f.shows.length > 1 && f.name !== 'More'), { name: 'More', shows: [...more, ...lone.flatMap((f) => f.shows)] }];
    }
  }
  return all.sort((a, b) => (a.name === 'More' ? 1 : b.name === 'More' ? -1 : b.shows.length - a.shows.length || a.name.localeCompare(b.name)));
}

/** A folder: up to four of its shows' artwork in a square, as a phone's home screen folds apps, its genre and how many
 * shows (and new episodes) it holds. */
export function FolderCard({ folder, width, fresh, onPress }: { folder: Folder; width: number; fresh: number; onPress: () => void }) {
  const inner = width - 20;
  const cell = (inner - 6) / 2;
  const four = folder.shows.slice(0, 4);
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${folder.name}, ${folder.shows.length} ${folder.shows.length === 1 ? 'show' : 'shows'}${fresh ? `, ${fresh} new episodes` : ''}`}
      scale={0.97}
      style={{ width, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 10 }}>
      <View style={{ width: inner, height: inner, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {four.length === 1 ? (
          <Artwork show={four[0]!} size={inner} />
        ) : four.length < 4 ? (
          // Two or three shows: their artwork stacked like records leant one on another, the newest in front.
          (() => {
            const s = Math.round(inner * (four.length === 2 ? 0.74 : 0.64));
            const step = (inner - s) / (four.length - 1);
            return four
              .map((sh, k) => (
                <View key={sh.id} style={{ position: 'absolute', left: step * k, top: inner - s - step * k, padding: 3, borderRadius: Math.max(6, s * 0.08) + 3, backgroundColor: C.band }}>
                  <Artwork show={sh} size={s - 6} />
                </View>
              ))
              .reverse();
          })()
        ) : (
          [0, 1, 2, 3].map((i) =>
            four[i] ? (
              <Artwork key={four[i]!.id} show={four[i]!} size={cell} />
            ) : (
              <View key={i} style={{ width: cell, height: cell, borderRadius: Math.max(6, cell * 0.08), backgroundColor: C.line }} />
            ),
          )
        )}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T v="label" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {folder.name}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {`${folder.shows.length} ${folder.shows.length === 1 ? 'show' : 'shows'}`}
          </T>
        </View>
        {fresh ? (
          <View style={{ minWidth: 26, height: 26, borderRadius: R.pill, paddingHorizontal: 8, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <T v="small" color={C.onInk} allowFontScaling={false}>
              {fresh > 99 ? '99+' : String(fresh)}
            </T>
          </View>
        ) : null}
      </View>
    </Tap>
  );
}

/** Behind a show's page or an episode in the player, as Apple Podcasts and Spotify have it: the artwork, blurred to
 * colour and light, under a soft shade so white type reads on any picture. `edge` and `height` cut it to a strip
 * (the bar under the status bar, or under the phone's buttons) that lines up with the whole. The show's colour stands
 * in until the picture comes, and for a show without one. */
// The blur is made on a small copy of the artwork and scaled up to fill the page: the same soft colour, but blurring a
// picture the size of the screen (radius 45, once for the page and again for its bar, each its own size) held a show's
// page up as it opened. The page and its bar draw the same small picture, so it's blurred once.
const BLUR_W = 60;

export function Backdrop({ uri, bg, edge = 'top', height }: { uri?: string; bg: string; edge?: 'top' | 'bottom'; height?: number }) {
  const { width, height: screen } = useWindowDimensions();
  const k = (width + 120) / BLUR_W;
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, overflow: 'hidden', backgroundColor: bg }, height == null ? { top: 0, bottom: 0 } : { [edge]: 0, height }]}>
      {uri ? (
        <>
          <Image
            source={{ uri }}
            blurRadius={6}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={200}
            style={{ position: 'absolute', left: -60, [edge]: -60, width: BLUR_W, height: (screen + 200) / k, transform: [{ scale: k }], transformOrigin: edge === 'top' ? 'left top' : 'left bottom' }}
          />
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.34)' }} />
        </>
      ) : null}
    </View>
  );
}
