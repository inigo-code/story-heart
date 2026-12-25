// Plain React in this file: it reads the friends' store while drawing (friendById, cheered, commentCount and the like),
// and the React Compiler would keep the first answers, so a cheer or a count would change and the page wouldn't.
'use no memo';

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { book as findBook } from '@/lib/catalog';
import { REACTIONS, cheer, cheered, commentCount, dismissRec, repliesOn, unseen, togetherOn, answerTogether, askTogether, endTogether, friendsNow, percentOfFriend, recommend, bookFriends, freshen, refreshFriends, friendById, keptPhoto, photoUrl, picked, react, streakFor, useFriends } from '@/lib/friends';
import type { Friend, FriendEntry, FriendProfile, FriendQuote, Reaction, Rec, Reply, Together } from '@/lib/friends';
import { entry as diaryEntry, shelve, useDiary } from '@/lib/diary';
import type { BookRef } from '@/lib/diary';
import { badgeId, badgeOf, type Family } from '@/lib/growth';
import { firstOf } from '@/lib/names';
import { accountsOn, useSync, userId } from '@/lib/sync';

import { ago } from './articles';
import { Avatar } from './avatar';
import { Badge, openBadge } from './badge3d';
import { RefCover } from './diary';
import { Stars } from './log';
import { Rise, SHEET_OUT, SheetBackdrop, SheetModal, SheetPressable, Tap, tick } from './motion';
import { askName, openMenu } from './menu';
import { Button, Icon, RoundButton, SectionHead, T, useRefresh, useSettled } from './parts';
import { C, F, GUTTER, R, fontFor, hasTamil } from './theme';
import { openRef } from './together';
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

export function FriendFace({ f, size = 40, ring, solid }: { f: Pick<Friend, 'name' | 'photoPath'>; size?: number; ring?: string; solid?: boolean }) {
  const uri = useFriendPhoto(f.photoPath);
  return <Avatar uri={uri} name={f.name} size={size} ring={ring} solid={solid} />;
}

/** What a friend did with a book, in a few words. */
export function didLine(e: FriendEntry): string {
  if (e.shelf === 'read') return 'finished';
  if (e.shelf === 'reading') return percentOfFriend(e) ? `is reading · ${percentOfFriend(e)}%` : 'started';
  return 'wants to read';
}

/** Where a friend's book leads: the free book's page when there is one, else the diary's page for it, where it can be shelved. */
export function openFriendBook(router: ReturnType<typeof useRouter>, e: FriendEntry) {
  if (e.book.freeId && findBook(e.book.freeId)) router.push({ pathname: '/book/[id]', params: { id: e.book.freeId } });
  else openRef(router, e.book);
}

/** The emoji on a friend's book, and a button to add yours. */
export function Reactions({ owner, entryId, list, onLight = true }: { owner: string; entryId: string; list: Reaction[]; onLight?: boolean }) {
  const [shown, setShown] = useState(list);
  const [picking, setPicking] = useState(false);
  // The five and the X stay on one line beside Comment: as tall as the rest of the row, and closer on a narrow phone.
  // Where big text leaves too little for that, they take two lines at their full size.
  const [room, setRoom] = useState(0);
  const wraps = room > 0 && room < 30 + 5 * (26 + 2);
  const gap = room && !wraps ? Math.max(2, Math.min(6, (room - 6 * 30) / 5)) : 6;
  const size = room && !wraps ? Math.min(30, Math.floor((room - 30 - 5 * gap) / 5)) : 30;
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
    <View onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: picking && !wraps ? 'nowrap' : 'wrap', alignItems: 'center', gap: picking ? gap : 6 }}>
      {picking
        ? REACTIONS.map((e) => <PickEmoji key={e} emoji={e} size={size} on={shown.some((r) => r.mine && r.emoji === e)} onPress={() => pick(e)} />)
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
        style={{ width: 30, height: 30, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: ground }}>
        <Icon name={picking ? 'close' : 'add-reaction'} size={17} color={C.ink2} />
      </Tap>
    </View>
  );
}

function PickEmoji({ emoji, size, on, onPress }: { emoji: string; size: number; on: boolean; onPress: () => void }) {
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
        hitSlop={{ top: 8, bottom: 8 }}
        scale={0.85}
        style={{ width: size, height: 30, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.flameSoft : C.band }}>
        <T allowFontScaling={false} style={{ fontSize: 18, lineHeight: 23 }}>
          {emoji}
        </T>
      </Tap>
    </Animated.View>
  );
}

/** The comments on a book, with how many there are: the page all of its reader's friends share. Before the server has
 * them, the private reply to a review stands in. */
export function CommentButton({ owner, entryId, review, onLight = true, go = (to) => to() }: { owner: string; entryId: string; review?: boolean; onLight?: boolean; go?: (to: () => void) => void }) {
  const router = useRouter();
  const { more } = useFriends();
  if (!more) return review ? <ReplyButton owner={owner} entryId={entryId} onLight={onLight} go={go} /> : null;
  const n = commentCount(owner, entryId);
  return (
    <Tap
      onPress={() => (tick(), go(() => router.push({ pathname: '/comments', params: { owner, entry: entryId } })))}
      accessibilityRole="button"
      accessibilityLabel={n ? `Comments, ${n}` : 'Comment'}
      scale={0.92}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: onLight ? C.band : C.card }}>
      <Icon name="chat-bubble-outline" size={15} color={C.ink2} />
      <T v="small" color={C.ink2}>
        {n ? String(n) : 'Comment'}
      </T>
    </Tap>
  );
}

/** One tap for a friend: their badge, their favourites, or a hello. Said once, it stays said. */
export function CheerButton({ id, about, label = 'Cheer', done = 'Cheered', emoji = '👏', style }: { id: string; about: string; label?: string; done?: string; emoji?: string; style?: StyleProp<ViewStyle> }) {
  useFriends();
  const on = cheered(id, about);
  const f = friendById(id);
  const pop = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  if (!f) return null;
  const go = () => {
    tick();
    pop.set(withSequence(withTiming(1.5, { duration: 130 }), withSpring(1, { damping: 8, stiffness: 220, reduceMotion: ReduceMotion.System })));
    cheer(id, about).catch(failed);
  };
  return (
    <Tap
      onPress={go}
      disabled={on}
      accessibilityRole="button"
      accessibilityLabel={on ? done : label}
      accessibilityState={{ disabled: on }}
      scale={0.95}
      style={[{ minHeight: 40, borderRadius: R.pill, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: on ? C.band : C.flameSoft }, style]}>
      <Animated.View style={a}>
        <T style={{ fontSize: 16, lineHeight: 21 }}>{emoji}</T>
      </Animated.View>
      <T v="label" color={on ? C.ink2 : C.ink} style={{ fontSize: 14 }}>
        {on ? done : label}
      </T>
    </Tap>
  );
}

/** Write to a friend about their review: the thread only the two of you see. */
export function ReplyButton({ owner, entryId, onLight = true, go = (to) => to() }: { owner: string; entryId: string; onLight?: boolean; /** How to leave for the thread: a sheet closes first. */ go?: (to: () => void) => void }) {
  const router = useRouter();
  const me = userId();
  if (!me) return null;
  return (
    <Tap
      onPress={() => (tick(), go(() => router.push({ pathname: '/thread', params: { owner, entry: entryId, friend: me } })))}
      accessibilityRole="button"
      accessibilityLabel="Reply"
      scale={0.92}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: onLight ? C.band : C.card }}>
      <Icon name="chat-bubble-outline" size={15} color={C.ink2} />
      <T v="small" color={C.ink2}>
        Reply
      </T>
    </Tap>
  );
}

/** Friends, at the top of Home: the way to the Friends page, with how many things friends did for you since you were last there. */
export function FriendsButton() {
  const router = useRouter();
  useSync();
  const n = unseen(useFriends());
  if (!accountsOn) return null;
  return (
    <View>
      <RoundButton name="group" label={n ? `Friends, ${n} new for you` : 'Friends'} onPress={() => router.push('/friends')} />
      {n ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: -5, right: -5, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: R.pill, borderWidth: 2, borderColor: C.page, backgroundColor: C.flame, alignItems: 'center', justifyContent: 'center' }}>
          <T v="small" color={C.onFlame} allowFontScaling={false} style={{ fontSize: 11.5, lineHeight: 15 }}>
            {n > 9 ? '9+' : n}
          </T>
        </View>
      ) : null}
    </View>
  );
}

/** One thing a friend did with a book: read it, kept a line from it, or sent it to you. */
type Lately = { key: string; user: string; book: BookRef; at: number; entry?: FriendEntry; reactions?: Reaction[]; line?: FriendQuote; rec?: Rec };
/** A badge a friend won, among them. */
type Won = { key: string; user: string; at: number; badge: { family: Family; n: number; name: string } };

const firstName = (f: Friend) => firstOf(f.name);

/** What they did, in the two or three words that fit under a cover. */
function shortDid(x: Lately): string {
  if (x.rec) return 'Sent to you';
  if (x.line) return 'Kept a line';
  const e = x.entry!;
  if (e.shelf === 'read') return 'Finished';
  if (e.shelf === 'reading') return percentOfFriend(e) ? `${percentOfFriend(e)}% read` : 'Started';
  return 'Wants to read';
}

function longDid(x: Lately): string {
  if (x.rec) return 'thinks you’d like it';
  if (x.line) return 'kept a line';
  return didLine(x.entry!);
}

const FACE = 30;

/** A book in Home's "Friends lately": its cover with the friend's face on it, then what they did or their stars. */
function LatelyTile({ x, onPress }: { x: Lately; onPress: () => void }) {
  const f = friendById(x.user);
  if (!f) return null;
  const rating = x.entry?.shelf === 'read' ? x.entry.rating : undefined;
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={`${f.name} ${longDid(x)}: ${x.book.title}${rating ? `, ${rating} out of 5 stars` : ''}`} scale={0.96} style={{ width: TILE }}>
      <View style={{ marginBottom: 12 }}>
        <RefCover b={x.book} width={TILE} />
        <View style={{ position: 'absolute', right: -5, bottom: -7, borderRadius: R.pill, borderWidth: 2, borderColor: C.page }}>
          <FriendFace f={f} size={FACE} solid />
        </View>
      </View>
      <T v="metaM" numberOfLines={1}>
        {x.book.title}
      </T>
      <T v="meta" color={C.ink2} numberOfLines={1}>
        {firstName(f)}
      </T>
      {rating ? (
        <View style={{ marginTop: 4 }}>
          <Stars value={rating} size={12} color={C.flame} />
        </View>
      ) : (
        <T v="meta" color={C.mute} numberOfLines={2}>
          {shortDid(x)}
        </T>
      )}
    </Tap>
  );
}

const TILE = 104;
const LATELY = 14 * 86_400_000;

/** Friends' badges won in the last two weeks, the newest first; at most two a friend, so a first sync isn't a parade. */
export function friendsWins(profiles: Record<string, FriendProfile> | undefined, max = 8): Won[] {
  const out: Won[] = [];
  for (const [user, p] of Object.entries(profiles ?? {})) {
    if (!friendById(user)) continue;
    const mine = Object.entries(p.badges?.won ?? {})
      .filter(([, at]) => at > Date.now() - LATELY && at <= Date.now() + 86_400_000)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2);
    for (const [id, at] of mine) {
      const badge = badgeOf(id);
      if (badge) out.push({ key: `b:${user}:${id}`, user, at, badge });
    }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, max);
}

/** A friend's new badge on the Friends page, with a cheer to give. */
export function WinRow({ w }: { w: Won }) {
  const f = friendById(w.user);
  if (!f) return null;
  const { family, n, name } = w.badge;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Tap onPress={() => (tick(), openBadge({ family, n, name, whose: firstName(f), friend: f.id }))} accessibilityRole="button" accessibilityLabel={`${f.name} won ${name}`} scale={0.98} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Badge family={family} n={n} earned size={60} />
        <View style={{ flex: 1, gap: 1 }}>
          <T v="label" numberOfLines={1}>
            {name}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {`${firstName(f)} · ${ago(w.at)}`}
          </T>
        </View>
      </Tap>
      <CheerButton id={f.id} about={`badge:${badgeId(family, n)}`} />
    </View>
  );
}

/** A badge in "Friends lately": the badge with the friend's face on it. */
function WonTile({ x }: { x: Won }) {
  const f = friendById(x.user);
  if (!f) return null;
  const { family, n, name } = x.badge;
  return (
    <Tap onPress={() => (tick(), openBadge({ family, n, name, whose: firstName(f), friend: f.id }))} accessibilityRole="button" accessibilityLabel={`${f.name} won ${name}`} scale={0.96} style={{ width: TILE }}>
      {/* As tall as a cover, so every name in the row stands on one line. */}
      <View style={{ marginBottom: 12, height: TILE * 1.5, justifyContent: 'flex-end' }}>
        <Badge family={family} n={n} earned size={TILE} />
        <View style={{ position: 'absolute', right: -5, bottom: -7, borderRadius: R.pill, borderWidth: 2, borderColor: C.page }}>
          <FriendFace f={f} size={FACE} solid />
        </View>
      </View>
      <T v="metaM" numberOfLines={1}>
        {name}
      </T>
      <T v="meta" color={C.ink2} numberOfLines={1}>
        {firstName(f)}
      </T>
      <T v="meta" color={C.mute} numberOfLines={1}>
        Won a badge
      </T>
    </Tap>
  );
}

/** Home's "Friends lately" (Watch Heart's row): books sent to you, then what friends read and the lines they kept, newest
 * first. A tap opens what they said of it. Nothing without friends; friends with nothing to show yet stand as faces. */
export function FriendsLately({ i = 0 }: { i?: number }) {
  const router = useRouter();
  const sync = useSync();
  const s = useFriends();
  const { friends, feed } = s;
  const signedIn = !!sync.email;
  const [open, setOpen] = useState<Lately | null>(null);
  useEffect(() => {
    if (signedIn) freshen();
  }, [signedIn]);
  // Pull Home down: what friends have been up to, asked for again.
  useRefresh(signedIn ? () => refreshFriends().catch(() => {}) : undefined);
  if (!friends.length) return null;
  const items = [
    ...s.extra.recs.slice(0, 3).map((r): Lately => ({ key: `r:${r.id}`, user: r.from, book: r.book, at: Infinity, rec: r })),
    ...feed.map((x): Lately => ({ key: `${x.user}:${x.entry.id}`, user: x.user, book: x.entry.book, at: x.entry.updatedAt, entry: x.entry, reactions: x.reactions })),
    ...s.extra.quotes.map((x): Lately => ({ key: `q:${x.user}:${x.quote.id}`, user: x.user, book: x.quote.book, at: x.quote.createdAt, line: x.quote })),
  ]
    .filter((x) => friends.some((f) => f.id === x.user))
    .sort((a, b) => (a.at === b.at ? 0 : b.at - a.at))
    .slice(0, 20);
  const row: (Lately | Won)[] = [...items, ...friendsWins(s.more?.profiles, 5)].sort((a, b) => (a.at === b.at ? 0 : b.at - a.at)).slice(0, 20);
  return (
    <Rise i={i} style={{ marginBottom: 26 }}>
      <SectionHead title="Friends lately" onPress={() => router.push('/friends')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 16 }}>
        {row.length
          ? row.map((x) => ('badge' in x ? <WonTile key={x.key} x={x} /> : <LatelyTile key={x.key} x={x} onPress={() => (tick(), setOpen(x))} />))
          : friends.map((f) => {
              const streak = streakFor(f.days, f.daily);
              return (
                <Tap key={f.id} onPress={() => router.push({ pathname: '/friend/[id]', params: { id: f.id } })} accessibilityRole="button" accessibilityLabel={`${f.name}${streak ? `, ${streak} day streak` : ''}`} scale={0.94} style={{ width: 64, alignItems: 'center', gap: 6 }}>
                  <FriendFace f={f} size={58} ring={streak ? C.flame : undefined} />
                  <T v="small" color={C.ink2} numberOfLines={1}>
                    {firstName(f)}
                  </T>
                </Tap>
              );
            })}
      </ScrollView>
      {open ? <LatelySheet key={open.key} x={open} onClosed={() => setOpen(null)} /> : null}
    </Rise>
  );
}

/** What a friend did with a book, in full: their stars and review, the line they kept or the note they sent, with your
 * reaction, a reply, and the way to the book. */
function LatelySheet({ x, onClosed }: { x: Lately; onClosed: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const diary = useDiary();
  const [leaving, setLeaving] = useState(false);
  const close = (then?: () => void) => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => {
      onClosed();
      then?.();
    }, SHEET_OUT);
  };
  const f = friendById(x.user);
  if (!f) return null;
  const e = x.entry;
  const mine = diary.all.some((d) => d.book.key === x.book.key);
  const said = x.line?.text ?? e?.review ?? x.rec?.note;
  const when = x.rec ? Date.parse(x.rec.at) : e?.shelf === 'read' && e.finishedAt ? e.finishedAt : x.at;
  const toFriend = () => close(() => router.push({ pathname: '/friend/[id]', params: x.line ? { id: x.user, show: 'quotes' } : { id: x.user } }));
  const toBook = () => close(() => (x.book.freeId && findBook(x.book.freeId) ? router.push({ pathname: '/book/[id]', params: { id: x.book.freeId } }) : openRef(router, x.book)));
  const want = () => {
    tick();
    if (!mine) shelve(x.book, 'want');
    if (x.rec) dismissRec(x.rec.id);
    close(() => toast(x.rec ? `On Want to read. ${firstName(f)} will be glad.` : 'On Want to read', undefined, 'bookmark-add'));
  };
  return (
    <SheetModal visible onRequestClose={() => close()}>
      <SheetBackdrop onPress={() => close()} accessibilityLabel="Close" leaving={leaving} pointerEvents={leaving ? 'none' : 'auto'}>
        <SheetPressable leaving={leaving} style={{ maxHeight: height * 0.88, backgroundColor: C.page, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: 10, paddingBottom: insets.bottom + 14 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 14 }} />
          <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 18 }}>
            <Tap onPress={toFriend} accessibilityRole="button" accessibilityLabel={`${f.name} ${longDid(x)}. Opens their shelves`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <FriendFace f={f} size={44} />
              <View style={{ flex: 1, gap: 1 }}>
                <T v="label" numberOfLines={1}>
                  {f.name}
                </T>
                <T v="meta" color={C.ink2}>
                  {`${longDid(x)} · ${ago(when)}`}
                </T>
              </View>
              <Icon name="chevron-right" size={22} color={C.mute} />
            </Tap>
            <Tap onPress={toBook} accessibilityRole="button" accessibilityLabel={`${x.book.title}, by ${x.book.authors}`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <RefCover b={x.book} width={92} />
              <View style={{ flex: 1, gap: 5 }}>
                <T v="section" numberOfLines={4} style={{ letterSpacing: 0 }}>
                  {x.book.title}
                </T>
                <T v="meta" color={C.ink2} numberOfLines={2}>
                  {x.book.authors}
                </T>
                {e?.shelf === 'read' && e.rating ? (
                  <View style={{ marginTop: 3 }}>
                    <Stars value={e.rating} size={18} color={C.flame} />
                  </View>
                ) : null}
                {e?.shelf === 'reading' && percentOfFriend(e) ? (
                  <View style={{ height: 5, borderRadius: R.pill, backgroundColor: C.band, overflow: 'hidden', marginTop: 5 }}>
                    <View style={{ width: `${percentOfFriend(e)}%`, height: 5, borderRadius: R.pill, backgroundColor: C.ink }} />
                  </View>
                ) : null}
              </View>
            </Tap>
            {said ? (
              <T style={{ fontFamily: fontFor(F.serif, said), fontSize: 18, lineHeight: hasTamil(said) ? 31 : 27, color: C.ink }}>{`“${said}”`}</T>
            ) : null}
            {e ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Reactions owner={x.user} entryId={e.id} list={x.reactions ?? []} />
                </View>
                <CommentButton owner={x.user} entryId={e.id} review={!!e.review} go={(to) => close(to)} />
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {x.rec ? (
                <>
                  <Button label="Want to read" icon="bookmark-add" onPress={want} style={{ flex: 1.4 }} />
                  <Button kind="outline" label="Not for me" onPress={() => (tick(), dismissRec(x.rec!.id), close())} style={{ flex: 1 }} />
                </>
              ) : mine ? (
                <Button label="See the book" onPress={toBook} style={{ flex: 1 }} />
              ) : (
                <>
                  <Button label="Want to read" icon="bookmark-add" onPress={want} style={{ flex: 1.4 }} />
                  <Button kind="outline" label="See the book" onPress={toBook} style={{ flex: 1 }} />
                </>
              )}
            </View>
          </ScrollView>
        </SheetPressable>
      </SheetBackdrop>
    </SheetModal>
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
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: flush ? 0 : GUTTER, marginBottom: 20, padding: 10, paddingRight: 14, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
      <View style={{ flexDirection: 'row' }}>
        {shown.slice(0, 3).map((g, i) => {
          const f = friendById(g.user)!;
          return (
            <View key={g.user} style={{ marginLeft: i ? -10 : 0, borderRadius: R.pill, borderWidth: 2, borderColor: C.card }}>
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

// ---------- A book with friends: send it, read it together ----------

const first = firstOf;
const failed = () => toast('That didn’t go through. Check your connection and try again.', undefined, 'cloud-off');

/** Choose one of your friends in a sheet. */
function pickFriend(title: string, done: (f: Friend) => void, skip: string[] = []) {
  const list = friendsNow().filter((f) => !skip.includes(f.id));
  if (!list.length) return toast('Add a friend first, in You, then Friends.', undefined, 'group');
  openMenu(
    title,
    list.slice(0, 12).map((f) => ({ icon: 'person-outline' as const, label: f.name, onPress: () => done(f) })),
  );
}

/** Send a friend this book, with a line if you like. */
export function sendToFriend(book: BookRef) {
  pickFriend(`Send ${book.title} to`, (f) => sendTo(f, book));
}

/** This book to this friend, once the line is written. */
export function sendTo(f: Friend, book: BookRef, then?: () => void) {
  askName(
    `For ${first(f.name)}`,
    '',
    (note) =>
      recommend(f.id, book, note).then(() => {
        toast(`Sent to ${first(f.name)}.`, undefined, 'send');
        then?.();
      }, failed),
    'Why they’d like it',
    { max: 300, lines: true, action: 'Send', icon: 'send', sub: `${book.title}. A line is optional; they see it with the book.` },
  );
}

/** Ask a friend to read this book with you: it goes on your Reading shelf if it isn't on one. */
export function readTogether(book: BookRef, skip: string[] = []) {
  pickFriend(
    `Read ${book.title} with`,
    (f) =>
      askTogether(f.id, book).then(() => {
        if (!diaryEntry(book.key)) shelve(book, 'reading');
        toast(`Asked ${first(f.name)}. Once they say yes, you’ll each see how far the other is.`, undefined, 'group');
      }, failed),
    skip,
  );
}

/** Whether there's a friend left to ask to read this book with you. Not while a friend's own ask waits on the page: its
 * answer says Read together too. */
function canAskTogether(book: BookRef) {
  const on = togetherOn(book.key);
  return !on.some((t) => t.status === 'asked' && !t.askedByMe) && friendsNow().some((f) => !on.some((t) => t.partner === f.id));
}

/** The two lines for the book's More menu, when there are friends. */
export function friendItems(book: BookRef) {
  if (!friendsNow().length) return [];
  return [
    { icon: 'send' as const, label: 'Send to a friend', onPress: () => sendToFriend(book) },
    ...(canAskTogether(book) ? [{ icon: 'group-add' as const, label: 'Read it with a friend', onPress: () => readTogether(book, togetherOn(book.key).map((t) => t.partner)) }] : []),
  ];
}

/** On a book's page: reading it with a friend (how far each of you is), or an ask waiting for an answer. */
export function TogetherCard({ book, mine }: { book: BookRef; mine: number }) {
  const s = useFriends();
  const pairs = s.extra.together.filter((t) => t.book.key === book.key && friendById(t.partner));
  if (!pairs.length) return null;
  return (
    <View style={{ gap: 12, marginBottom: 20 }}>
      {pairs.map((t) => (
        <TogetherRow key={t.id} t={t} book={book} mine={mine} />
      ))}
    </View>
  );
}

function TogetherRow({ t, book, mine }: { t: Together; book: BookRef; mine: number }) {
  const f = friendById(t.partner)!;
  const theirs = percentOfFriend(t.theirs);
  const stop = () =>
    openMenu(`Reading with ${f.name}`, [
      { icon: 'close', label: t.status === 'on' ? 'Stop reading together' : 'Take back the ask', onPress: () => endTogether(t.id).catch(failed) },
    ]);
  if (t.status === 'asked' && !t.askedByMe)
    return (
      <View style={{ borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <FriendFace f={f} size={34} />
          <T v="metaM" style={{ flex: 1 }}>{`${f.name} asks you to read this together`}</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button small label="Read together" icon="check" onPress={() => (tick(), diaryEntry(book.key) ? null : shelve(book, 'reading'), answerTogether(t.id, true).catch(failed))} />
          <Button small kind="outline" label="Not now" onPress={() => (tick(), answerTogether(t.id, false).catch(failed))} />
        </View>
      </View>
    );
  return (
    <Tap onPress={stop} accessibilityRole="button" accessibilityLabel={t.status === 'on' ? `Reading with ${f.name}: you ${mine}%, ${f.name} ${theirs}%` : `Asked ${f.name} to read it with you`} scale={0.99} style={{ borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 14, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <FriendFace f={f} size={34} />
        <T v="metaM" style={{ flex: 1 }}>
          {t.status === 'on' ? `Reading with ${f.name}` : `Waiting for ${first(f.name)} to say yes`}
        </T>
        <Icon name="more-horiz" size={20} color={C.mute} />
      </View>
      {t.status === 'on' ? (
        <View style={{ gap: 8 }}>
          {[
            ['You', mine, C.flame],
            [first(f.name), theirs, C.ink],
          ].map(([who, p, color]) => (
            <View key={who as string} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T v="small" color={C.ink2} numberOfLines={1} style={{ width: 64 }}>
                {who as string}
              </T>
              <View style={{ flex: 1, height: 6, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden' }}>
                <View style={{ width: `${Math.max(2, p as number)}%`, height: 6, borderRadius: R.pill, backgroundColor: color as string }} />
              </View>
              <T v="small" style={{ width: 38, textAlign: 'right' }}>{`${p as number}%`}</T>
            </View>
          ))}
        </View>
      ) : null}
    </Tap>
  );
}

/** On a book in the diary: send it to a friend, or read it with one. Nothing without friends. */
export function FriendButtons({ book }: { book: BookRef }) {
  const { friends } = useFriends();
  if (!friends.length) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 22 }}>
      <Button small kind="outline" icon="send" label="Send to a friend" style={{ flex: 1 }} onPress={() => (tick(), sendToFriend(book))} />
      {canAskTogether(book) ? <Button small kind="outline" icon="group-add" label="Read together" style={{ flex: 1 }} onPress={() => (tick(), readTogether(book, togetherOn(book.key).map((t) => t.partner)))} /> : null}
    </View>
  );
}

/** On your own book's page, under your review: what friends replied, one row a friend, newest first. */
export function ReviewReplies({ entryId }: { entryId: string }) {
  const router = useRouter();
  const { friends } = useFriends();
  const settled = useSettled();
  const me = userId();
  const [list, setList] = useState<Reply[]>([]);
  const ask = settled && !!me && friends.length > 0;
  useEffect(() => {
    let live = true;
    if (ask && me) repliesOn(me, entryId).then((r) => live && setList(r), () => {});
    return () => {
      live = false;
    };
  }, [ask, me, entryId]);
  // The latest of each friend's thread.
  const threads = new Map<string, { last: Reply; n: number }>();
  for (const r of list) threads.set(r.friend, { last: r, n: (threads.get(r.friend)?.n ?? 0) + 1 });
  const rows = [...threads.entries()].filter(([id]) => friendById(id)).sort((a, b) => Date.parse(b[1].last.at) - Date.parse(a[1].last.at));
  if (!rows.length) return null;
  return (
    <View style={{ marginTop: 14, gap: 10 }}>
      {rows.map(([id, { last, n }]) => {
        const f = friendById(id)!;
        return (
          <Tap key={id} onPress={() => router.push({ pathname: '/thread', params: { owner: me!, entry: entryId, friend: id } })} accessibilityRole="button" accessibilityLabel={`${f.name}: ${last.body}`} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
            <FriendFace f={f} size={32} />
            <View style={{ flex: 1, gap: 1 }}>
              <T v="metaM" numberOfLines={1}>
                {n > 1 ? `${f.name} · ${n} replies` : f.name}
              </T>
              <T v="meta" color={C.ink2} numberOfLines={2}>
                {`${last.author === me ? 'You: ' : ''}${last.body}`}
              </T>
            </View>
            <Icon name="chevron-right" size={20} color={C.mute} />
          </Tap>
        );
      })}
    </View>
  );
}

/** On your own book's page: what friends say under it, when they have, or the way to say something first. */
export function BookComments({ entryId }: { entryId: string }) {
  const router = useRouter();
  const s = useFriends();
  const me = userId();
  if (!me || !s.more || !s.friends.length) return null;
  const n = commentCount(me, entryId);
  const last = s.more.comments.find((c) => c.owner === me && c.entry === entryId);
  // Nothing said yet: no row, so a page without comments stays as it was.
  if (!n) return null;
  return (
    <Tap
      onPress={() => (tick(), router.push({ pathname: '/comments', params: { owner: me, entry: entryId } }))}
      accessibilityRole="button"
      accessibilityLabel={`Comments, ${n}`}
      scale={0.99}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 12, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
      {last ? <FriendFace f={{ name: last.name, photoPath: friendById(last.author)?.photoPath ?? null }} size={32} /> : <Icon name="forum" size={22} color={C.ink2} />}
      <View style={{ flex: 1, gap: 1 }}>
        <T v="metaM">{n === 1 ? '1 comment' : `${n} comments`}</T>
        {last ? (
          <T v="meta" color={C.ink2} numberOfLines={2}>
            {`${firstOf(last.name)}: ${last.body}`}
          </T>
        ) : null}
      </View>
      <Icon name="chevron-right" size={20} color={C.mute} />
    </Tap>
  );
}
