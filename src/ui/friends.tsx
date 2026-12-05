import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { book as findBook } from '@/lib/catalog';
import { REACTIONS, bookFriends, freshen, refreshFriends, friendById, keptPhoto, photoUrl, picked, react, streakFor, useFriends } from '@/lib/friends';
import type { Friend, FriendEntry, Reaction } from '@/lib/friends';
import { useSync } from '@/lib/sync';

import { ago } from './articles';
import { Avatar } from './avatar';
import { RefCover } from './diary';
import { Flame } from './flame';
import { Stars } from './log';
import { Rise, Tap, tick } from './motion';
import { Icon, SectionHead, T, useRefresh } from './parts';
import { C, GUTTER, R, lift } from './theme';
import { toast } from './toast';

// Friends on screen: their faces, what they've been reading (Home's "Friends lately"), reactions, and who among them has
// a book (a book's page).

/** A friend's photo link: the kept one at once, else asked for. */
export function useFriendPhoto(path: string | null) {
  const [uri, setUri] = useState(() => keptPhoto(path));
  useEffect(() => {
    let live = true;
    if (path && !keptPhoto(path)) photoUrl(path).then((u) => live && setUri(u));
    return () => {
      live = false;
    };
  }, [path]);
  return path ? (uri ?? keptPhoto(path)) : null;
}

export function FriendFace({ f, size = 40, ring }: { f: Pick<Friend, 'name' | 'photoPath'>; size?: number; ring?: string }) {
  const uri = useFriendPhoto(f.photoPath);
  return <Avatar uri={uri} name={f.name} size={size} ring={ring} />;
}

/** What a friend did with a book, in a few words. */
export function didLine(e: FriendEntry): string {
  if (e.shelf === 'read') return 'finished';
  if (e.shelf === 'reading') return e.percent ? `is reading · ${Math.round(e.percent)}%` : 'started';
  return 'wants to read';
}

/** Where a friend's book leads: the free book's page when there is one, else nowhere new. */
export function openFriendBook(router: ReturnType<typeof useRouter>, e: FriendEntry) {
  if (e.book.freeId && findBook(e.book.freeId)) router.push({ pathname: '/book/[id]', params: { id: e.book.freeId } });
}

/** The emoji on a friend's book, and a button to add yours. */
export function Reactions({ owner, entryId, list, onLight = true }: { owner: string; entryId: string; list: Reaction[]; onLight?: boolean }) {
  const [shown, setShown] = useState(list);
  const [picking, setPicking] = useState(false);
  const [was, setWas] = useState(list);
  // A fresh list from the server replaces what's shown.
  if (was !== list) {
    setWas(list);
    setShown(list);
  }
  const pick = (emoji: string) => {
    tick();
    setPicking(false);
    const before = shown;
    setShown(picked(before, emoji).list);
    react(owner, entryId, before, emoji).catch(() => {
      setShown(before);
      toast('That didn’t go through. Try again in a moment.', undefined, 'cloud-off');
    });
  };
  const ground = onLight ? C.band : C.card;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
      {picking
        ? REACTIONS.map((e) => <PickEmoji key={e} emoji={e} on={shown.some((r) => r.mine && r.emoji === e)} onPress={() => pick(e)} />)
        : shown.map((r) => (
            <Tap
              key={r.emoji}
              onPress={() => pick(r.emoji)}
              accessibilityRole="button"
              accessibilityLabel={`${r.emoji} ${r.count}${r.mine ? ', yours' : ''}`}
              scale={0.9}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 30, paddingHorizontal: 9, borderRadius: R.pill, backgroundColor: r.mine ? C.flameSoft : ground, borderWidth: r.mine ? 1 : 0, borderColor: C.flame }}>
              <T style={{ fontSize: 14, lineHeight: 18 }}>{r.emoji}</T>
              <T v="small" color={C.ink2}>
                {r.count}
              </T>
            </Tap>
          ))}
      <Tap
        onPress={() => (tick(), setPicking((p) => !p))}
        accessibilityRole="button"
        accessibilityLabel={picking ? 'Close reactions' : 'React'}
        scale={0.9}
        style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: ground }}>
        <Icon name={picking ? 'close' : 'add-reaction'} size={17} color={C.ink2} />
      </Tap>
    </View>
  );
}

function PickEmoji({ emoji, on, onPress }: { emoji: string; on: boolean; onPress: () => void }) {
  const s = useSharedValue(0.4);
  useEffect(() => {
    s.set(withSpring(1, { damping: 11, stiffness: 260, reduceMotion: ReduceMotion.System }));
  }, [s]);
  const pop = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.get() * pop.get() }], opacity: Math.min(1, s.get() * 1.4) }));
  return (
    <Animated.View style={a}>
      <Tap
        onPress={() => {
          pop.set(withSequence(withTiming(1.35, { duration: 110 }), withSpring(1, { damping: 9, reduceMotion: ReduceMotion.System })));
          setTimeout(onPress, 120);
        }}
        accessibilityRole="button"
        accessibilityLabel={`React ${emoji}`}
        scale={0.85}
        style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.flameSoft : C.band }}>
        <T style={{ fontSize: 19, lineHeight: 24 }}>{emoji}</T>
      </Tap>
    </Animated.View>
  );
}

/** One thing a friend did, as a card for Home's row. */
function FeedCard({ user, e, reactions, width }: { user: string; e: FriendEntry; reactions: Reaction[]; width: number }) {
  const router = useRouter();
  const f = friendById(user);
  if (!f) return null;
  return (
    <View style={[{ width, borderRadius: R.card, backgroundColor: C.card, padding: 14, gap: 12 }, lift]}>
      <Tap onPress={() => router.push({ pathname: '/friend/[id]', params: { id: user } })} accessibilityRole="button" accessibilityLabel={`${f.name}'s shelves`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <FriendFace f={f} size={34} />
        <View style={{ flex: 1 }}>
          <T v="metaM" numberOfLines={1}>
            {f.name}
          </T>
          <T v="small" color={C.mute} numberOfLines={1}>
            {`${didLine(e)} · ${ago(e.finishedAt && e.shelf === 'read' ? e.finishedAt : e.updatedAt)}`}
          </T>
        </View>
      </Tap>
      <Tap onPress={() => openFriendBook(router, e)} accessibilityRole="button" accessibilityLabel={`${e.book.title}, by ${e.book.authors}`} scale={0.98} style={{ flexDirection: 'row', gap: 12 }}>
        <RefCover b={e.book} width={58} />
        <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
          <T v="label" numberOfLines={2}>
            {e.book.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {e.book.authors}
          </T>
          {e.shelf === 'read' && e.rating ? <Stars value={e.rating} size={14} color={C.flame} /> : null}
          {e.shelf === 'reading' && e.percent ? (
            <View style={{ height: 4, borderRadius: 2, backgroundColor: C.band, overflow: 'hidden', marginTop: 4 }}>
              <View style={{ width: `${Math.min(100, Math.round(e.percent))}%`, height: 4, backgroundColor: C.ink }} />
            </View>
          ) : null}
        </View>
      </Tap>
      {e.review ? (
        <T v="meta" color={C.ink2} numberOfLines={3}>
          {`“${e.review}”`}
        </T>
      ) : null}
      <Reactions owner={user} entryId={e.id} list={reactions} />
    </View>
  );
}

/** Home's "Friends lately": what friends have been reading, newest first, and their streaks. Nothing without friends. */
export function FriendsLately({ i = 0 }: { i?: number }) {
  const router = useRouter();
  const sync = useSync();
  const { friends, feed } = useFriends();
  const signedIn = !!sync.email;
  useEffect(() => {
    if (signedIn) freshen();
  }, [signedIn]);
  // Pull Home down: what friends have been up to, asked for again.
  useRefresh(signedIn ? () => refreshFriends().catch(() => {}) : undefined);
  if (!signedIn || !friends.length) return null;
  const items = feed.filter((x) => friendById(x.user)).slice(0, 12);
  return (
    <Rise i={i} style={{ marginTop: 26 }}>
      <SectionHead title="Friends lately" onPress={() => router.push('/friends')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 12, gap: 12 }}>
        {friends.map((f) => {
          const streak = streakFor(f.days, f.daily);
          return (
            <Tap key={f.id} onPress={() => router.push({ pathname: '/friend/[id]', params: { id: f.id } })} accessibilityRole="button" accessibilityLabel={`${f.name}${streak ? `, ${streak} day streak` : ''}`} scale={0.94} style={{ width: 64, alignItems: 'center', gap: 6 }}>
              <View>
                <FriendFace f={f} size={58} ring={streak ? C.flame : undefined} />
                {streak ? (
                  <View style={{ position: 'absolute', bottom: -6, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 1, backgroundColor: C.card, borderRadius: R.pill, paddingHorizontal: 5, paddingVertical: 1, borderWidth: 1, borderColor: C.line }}>
                    <Flame size={11} />
                    <T v="small" style={{ fontSize: 10.5, lineHeight: 13 }} allowFontScaling={false}>
                      {streak}
                    </T>
                  </View>
                ) : null}
              </View>
              <T v="small" color={C.ink2} numberOfLines={1} style={{ marginTop: 2 }}>
                {f.name.split(' ')[0]}
              </T>
            </Tap>
          );
        })}
      </ScrollView>
      {items.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={300 + 12} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 10, gap: 12 }}>
          {items.map((x) => (
            <FeedCard key={`${x.user}:${x.entry.id}`} user={x.user} e={x.entry} reactions={x.reactions} width={300} />
          ))}
        </ScrollView>
      ) : null}
    </Rise>
  );
}

/** Friends who have this book, on its page: their faces and what they did with it. */
export function BookFriends({ bookKey, flush }: { bookKey: string; flush?: boolean }) {
  const router = useRouter();
  const { friends } = useFriends();
  const [got, setGot] = useState<{ user: string; entry: FriendEntry }[]>([]);
  const has = friends.length > 0;
  useEffect(() => {
    let live = true;
    if (has) bookFriends(bookKey).then((r) => live && setGot(r));
    return () => {
      live = false;
    };
  }, [bookKey, has]);
  const shown = got.filter((g) => friendById(g.user));
  if (!shown.length) return null;
  const first = friendById(shown[0]!.user)!;
  const line =
    shown.length === 1
      ? `${first.name} ${didLine(shown[0]!.entry)}${shown[0]!.entry.rating && shown[0]!.entry.shelf === 'read' ? ` it · ${shown[0]!.entry.rating}★` : shown[0]!.entry.shelf === 'want' ? ' it' : ''}`
      : `${first.name} and ${shown.length - 1} more ${shown.length === 2 ? 'friend' : 'friends'} have it`;
  return (
    <Tap
      onPress={() => router.push(shown.length === 1 ? { pathname: '/friend/[id]', params: { id: first.id } } : '/friends')}
      accessibilityRole="button"
      accessibilityLabel={line}
      scale={0.98}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: flush ? 0 : GUTTER, marginBottom: 20, padding: 10, paddingRight: 14, borderRadius: R.card, backgroundColor: C.band }}>
      <View style={{ flexDirection: 'row' }}>
        {shown.slice(0, 3).map((g, i) => {
          const f = friendById(g.user)!;
          return (
            <View key={g.user} style={{ marginLeft: i ? -10 : 0, borderRadius: 18, borderWidth: 2, borderColor: C.band }}>
              <FriendFace f={f} size={30} />
            </View>
          );
        })}
      </View>
      <T v="metaM" numberOfLines={2} style={{ flex: 1 }}>
        {line}
      </T>
      <Icon name="chevron-right" size={20} color={C.mute} />
    </Tap>
  );
}
