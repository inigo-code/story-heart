import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { book as findBook } from '@/lib/catalog';
import { REACTIONS, repliesOn, unseen, togetherOn, answerTogether, askTogether, endTogether, friendsNow, percentOfFriend, recommend, bookFriends, freshen, refreshFriends, friendById, keptPhoto, photoUrl, picked, react, streakFor, useFriends } from '@/lib/friends';
import type { Friend, FriendEntry, FriendQuote, Reaction, Reply, Together } from '@/lib/friends';
import { entry as diaryEntry, shelve } from '@/lib/diary';
import type { BookRef } from '@/lib/diary';
import { useSync, userId } from '@/lib/sync';

import { ago } from './articles';
import { Avatar } from './avatar';
import { RefCover } from './diary';
import { Flame } from './flame';
import { Stars } from './log';
import { Rise, Tap, tick } from './motion';
import { askName, openMenu } from './menu';
import { Button, Icon, SectionHead, T, useRefresh, useSettled } from './parts';
import { tintOf } from './cover';
import { artOf } from './refCover';
import { C, F, GUTTER, R, fontFor, hasTamil, lift } from './theme';
import { RecCard } from './together';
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
  if (e.shelf === 'reading') return percentOfFriend(e) ? `is reading · ${percentOfFriend(e)}%` : 'started';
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
        style={{ width: 30, height: 30, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: ground }}>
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
        style={{ width: 36, height: 36, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.flameSoft : C.band }}>
        <T style={{ fontSize: 20, lineHeight: 24 }}>{emoji}</T>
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
          {e.shelf === 'reading' && percentOfFriend(e) ? (
            <View style={{ height: 4, borderRadius: R.pill, backgroundColor: C.band, overflow: 'hidden', marginTop: 4 }}>
              <View style={{ width: `${percentOfFriend(e)}%`, height: 4, backgroundColor: C.ink }} />
            </View>
          ) : null}
        </View>
      </Tap>
      {e.review ? (
        <T justify v="meta" color={C.ink2} numberOfLines={3}>
          {`“${e.review}”`}
        </T>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ flex: 1 }}>
          <Reactions owner={user} entryId={e.id} list={reactions} />
        </View>
        {e.review ? <ReplyButton owner={user} entryId={e.id} /> : null}
      </View>
    </View>
  );
}

/** Write to a friend about their review: the thread only the two of you see. */
export function ReplyButton({ owner, entryId, onLight = true }: { owner: string; entryId: string; onLight?: boolean }) {
  const router = useRouter();
  const me = userId();
  if (!me) return null;
  return (
    <Tap
      onPress={() => (tick(), router.push({ pathname: '/thread', params: { owner, entry: entryId, friend: me } }))}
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

/** A line a friend kept and shared, as a slip on Home's row. */
function FriendQuoteCard({ user, q, width }: { user: string; q: FriendQuote; width: number }) {
  const router = useRouter();
  const f = friendById(user);
  if (!f) return null;
  const tint = tintOf(artOf(q.book));
  return (
    <Tap onPress={() => router.push({ pathname: '/friend/[id]', params: { id: user, show: 'quotes' } })} accessibilityRole="button" accessibilityLabel={`${f.name} kept a line from ${q.book.title}: ${q.text}`} scale={0.98} style={[{ width, borderRadius: R.card, backgroundColor: C.paper, overflow: 'hidden', padding: 14, paddingLeft: 18, gap: 10 }, lift]}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: tint }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <FriendFace f={f} size={30} />
        <T v="small" color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
          {`${f.name.split(' ')[0]} kept a line · ${ago(q.createdAt)}`}
        </T>
      </View>
      <T style={{ fontFamily: fontFor(F.serif, q.text), fontSize: 18, lineHeight: hasTamil(q.text) ? 31 : 26, color: C.ink }} numberOfLines={7}>
        {`“${q.text}”`}
      </T>
      <T v="meta" color={C.ink2} numberOfLines={1}>
        {q.book.title}
      </T>
    </Tap>
  );
}

/** Home's "Friends lately": what friends have been reading, newest first, and their streaks. Nothing without friends. */
export function FriendsLately({ i = 0 }: { i?: number }) {
  const router = useRouter();
  const sync = useSync();
  const s = useFriends();
  const { friends, feed } = s;
  const signedIn = !!sync.email;
  useEffect(() => {
    if (signedIn) freshen();
  }, [signedIn]);
  // Pull Home down: what friends have been up to, asked for again.
  useRefresh(signedIn ? () => refreshFriends().catch(() => {}) : undefined);
  if (!signedIn || !friends.length) return null;
  // Books sent to you come first; then what friends read and the lines they shared, the latest first.
  const recs = s.extra.recs.filter((r) => friendById(r.from)).slice(0, 3);
  const items = [
    ...feed.filter((x) => friendById(x.user)).map((x) => ({ at: x.entry.updatedAt, read: x })),
    ...s.extra.quotes.filter((x) => friendById(x.user)).map((x) => ({ at: x.quote.createdAt, said: x })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 14 - recs.length);
  const fresh = unseen(s);
  return (
    <Rise i={i} style={{ marginTop: 26 }}>
      <SectionHead title="Friends lately" sub={fresh ? `${fresh} new for you` : undefined} onPress={() => router.push('/friends')} />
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
                    <T v="small" style={{ lineHeight: 13 }} allowFontScaling={false}>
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
      {items.length || recs.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={300 + 12} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 10, gap: 12 }}>
          {recs.map((r) => (
            <RecCard key={r.id} r={r} width={300} />
          ))}
          {items.map((x) =>
            'read' in x && x.read ? (
              <FeedCard key={`${x.read.user}:${x.read.entry.id}`} user={x.read.user} e={x.read.entry} reactions={x.read.reactions} width={300} />
            ) : 'said' in x && x.said ? (
              <FriendQuoteCard key={`q:${x.said.user}:${x.said.quote.id}`} user={x.said.user} q={x.said.quote} width={300} />
            ) : null,
          )}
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

const first = (name: string) => name.split(' ')[0] || name;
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
  pickFriend(`Send ${book.title} to`, (f) =>
    askName(
      `For ${first(f.name)}`,
      '',
      (note) => recommend(f.id, book, note).then(() => toast(`Sent to ${first(f.name)}.`, undefined, 'send'), failed),
      'Why they’d like it',
      { max: 300, lines: true, action: 'Send', icon: 'send', sub: 'A line is optional. They see it with the book.' },
    ),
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

/** The two lines for the book's More menu, when there are friends. */
export function friendItems(book: BookRef) {
  if (!friendsNow().length) return [];
  return [
    { icon: 'send' as const, label: 'Send to a friend', onPress: () => sendToFriend(book) },
    { icon: 'group-add' as const, label: 'Read it with a friend', onPress: () => readTogether(book, togetherOn(book.key).map((t) => t.partner)) },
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
      <Button small kind="outline" icon="group-add" label="Read together" style={{ flex: 1 }} onPress={() => (tick(), readTogether(book, togetherOn(book.key).map((t) => t.partner)))} />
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
