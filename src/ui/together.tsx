// Plain React in this file: it reads the friends' store while drawing (friendById, cheered, commentCount and the like),
// and the React Compiler would keep the first answers, so a cheer or a count would change and the page wouldn't.
'use no memo';

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { recall, remember, shelve, entry as diaryEntry, useDiary } from '@/lib/diary';
import type { BookRef } from '@/lib/diary';
import { answerAsk, answerCircle, askFriend, canReport, dismissRec, friendById, friendsNow, inviteToCircle, leaveCircle, percentOfFriend, setCircleGoal, useFriends, weekSoFar } from '@/lib/friends';
import type { Ask, Circle, News, Person, Rec, Together } from '@/lib/friends';
import { cheerFor } from '@/lib/growth';
import { firstOf } from '@/lib/names';
import { useProfile } from '@/lib/profile';
import { useProgress } from '@/lib/progress';
import { userId } from '@/lib/sync';

import { ago, agoAlone } from './articles';
import { Avatar } from './avatar';
import { RefCover } from './refCover';
import { FriendFace } from './friends';
import { openMenu } from './menu';
import { Tap, tick } from './motion';
import { Button, Icon, SectionHead, T } from './parts';
import { safetyItems } from './safety';
import { C, GUTTER, R, lift } from './theme';
import { toast } from './toast';

// Friends' page, the parts that are about doing things together: books friends sent you, books you're reading with one,
// goals a few friends share for the week, and what friends did for you lately.

const first = firstOf;
const failed = () => toast('That didn’t go through. Check your connection and try again.', undefined, 'cloud-off');

/** Open a book on the diary's page (where it can be shelved), whether or not it's on a shelf yet. */
export function openRef(router: ReturnType<typeof useRouter>, b: BookRef) {
  if (!recall(b.key)) remember(b);
  router.push({ pathname: '/entry/[id]', params: { id: b.key } });
}

// ---------- Books sent to you ----------

export function RecCard({ r, width = 280 }: { r: Rec; width?: number }) {
  const router = useRouter();
  const f = friendById(r.from);
  if (!f) return null;
  const want = () => {
    tick();
    if (!diaryEntry(r.book.key)) shelve(r.book, 'want');
    dismissRec(r.id);
    toast(`On Want to read. ${first(f.name)} will be glad.`, undefined, 'bookmark-add');
  };
  return (
    <View style={[{ width, borderRadius: R.card, backgroundColor: C.card, padding: 14, gap: 12 }, lift]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <FriendFace f={f} size={30} />
        <T v="small" color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
          {`${first(f.name)} thinks you’d like it · ${ago(Date.parse(r.at))}`}
        </T>
      </View>
      <Tap onPress={() => openRef(router, r.book)} accessibilityRole="button" accessibilityLabel={`${r.book.title}, by ${r.book.authors}`} scale={0.98} style={{ flexDirection: 'row', gap: 12 }}>
        <RefCover b={r.book} width={58} />
        <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
          <T v="label" numberOfLines={2}>
            {r.book.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {r.book.authors}
          </T>
        </View>
      </Tap>
      {r.note ? (
        <T v="meta" color={C.ink2} numberOfLines={4}>
          {`“${r.note}”`}
        </T>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button small label="Want to read" onPress={want} style={{ flex: 1 }} />
        <Button small kind="outline" label="Not for me" onPress={() => (tick(), dismissRec(r.id))} />
      </View>
    </View>
  );
}

export function RecsRow({ recs }: { recs: Rec[] }) {
  const shown = recs.filter((r) => friendById(r.from));
  if (!shown.length) return null;
  return (
    <View style={{ marginTop: 28 }}>
      <SectionHead title="Sent to you" sub="Books your friends think you’d like" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={280 + 12} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 10, gap: 12 }}>
        {shown.map((r) => (
          <RecCard key={r.id} r={r} />
        ))}
      </ScrollView>
    </View>
  );
}

// ---------- Reading together ----------

export function TogetherList({ list }: { list: Together[] }) {
  const router = useRouter();
  const { get } = useDiary();
  const on = list.filter((t) => t.status === 'on' && friendById(t.partner));
  if (!on.length) return null;
  return (
    <View style={{ marginTop: 28 }}>
      <SectionHead title="Reading together" />
      <View style={{ paddingHorizontal: GUTTER, marginTop: 12, gap: 12 }}>
        {on.map((t) => {
          const f = friendById(t.partner)!;
          const mine = Math.round((get(t.book.key)?.percent ?? 0) * 100);
          const theirs = percentOfFriend(t.theirs);
          return (
            <Tap key={t.id} onPress={() => openRef(router, t.book)} accessibilityRole="button" accessibilityLabel={`${t.book.title} with ${f.name}: you ${mine}%, ${f.name} ${theirs}%`} scale={0.99} style={{ flexDirection: 'row', gap: 14, padding: 12, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
              <RefCover b={t.book} width={52} />
              <View style={{ flex: 1, gap: 7, justifyContent: 'center' }}>
                <T v="label" numberOfLines={1}>
                  {t.book.title}
                </T>
                <Bar who="You" p={mine} color={C.flame} />
                <Bar who={first(f.name)} p={theirs} color={C.ink} />
              </View>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

function Bar({ who, p, color }: { who: string; p: number; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <T v="small" color={C.ink2} numberOfLines={1} style={{ width: 52 }}>
        {who}
      </T>
      <View style={{ flex: 1, height: 5, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(2, p)}%`, height: 5, borderRadius: R.pill, backgroundColor: color }} />
      </View>
      <T v="small" style={{ width: 36, textAlign: 'right' }}>{`${p}%`}</T>
    </View>
  );
}

// ---------- Goals together ----------

export const GOAL_CHOICES = [300, 600, 1200, 1800, 3000];
export const goalLabel = (m: number) => (m % 60 === 0 || m >= 600 ? `${Math.round(m / 60)} hours a week` : `${m} minutes a week`);

/** A goal together: this week's minutes of everyone in it, against the minutes they set. */
export function CircleCard({ c }: { c: Circle }) {
  const me = useProfile();
  const { days } = useProgress();
  const uid = userId();
  const members = c.members.filter((m) => m.status === 'in');
  const minutes = (m: Circle['members'][number]) => (m.id === uid ? weekSoFar(days) : weekSoFar(m.days));
  const total = members.reduce((n, m) => n + minutes(m), 0);
  const p = Math.min(1, total / Math.max(1, c.weekly));
  const asker = c.asker ? friendById(c.asker) : undefined;

  const menu = () =>
    openMenu(c.name, [
      {
        icon: 'flag',
        label: 'Change the goal',
        onPress: () =>
          openMenu(
            'Hours a week, all together',
            GOAL_CHOICES.map((m) => ({ icon: m === c.weekly ? ('check' as const) : ('schedule' as const), label: goalLabel(m), onPress: () => setCircleGoal(c.id, m).catch(failed) })),
          ),
      },
      ...(c.members.length < 8
        ? [
            {
              icon: 'person-add-alt' as const,
              label: 'Ask a friend in',
              onPress: () => {
                const out = friendsNow().filter((f) => !c.members.some((m) => m.id === f.id));
                if (!out.length) return toast('All your friends are in it, or asked.', undefined, 'group');
                openMenu(
                  'Ask into the goal',
                  out.slice(0, 12).map((f) => ({ icon: 'person-outline' as const, label: f.name, onPress: () => inviteToCircle(c.id, f.id).then(() => toast(`Asked ${first(f.name)}.`, undefined, 'group'), failed) })),
                );
              },
            },
          ]
        : []),
      { icon: 'logout', label: 'Leave this goal', onPress: () => leaveCircle(c.id).then(() => toast(`You left ${c.name}.`, undefined, 'logout'), failed) },
    ]);

  // Who else is in it: the one who asks is already named.
  const others = members.filter((m) => m.id !== c.asker);
  if (c.status === 'asked')
    return (
      <View style={{ borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 16, gap: 12 }}>
        <T v="label">{c.name}</T>
        <T v="meta" color={C.ink2}>
          {`${asker ? first(asker.name) : 'A friend'} asks you into a goal together: ${goalLabel(c.weekly)}${others.length ? `, with ${others.map((m) => first(m.face.name || 'a friend')).join(', ')}` : ''}. Its members see your minutes in it.`}
        </T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button small label="Join" icon="check" onPress={() => (tick(), answerCircle(c.id, true).catch(failed))} />
          <Button small kind="outline" label="Not now" onPress={() => (tick(), answerCircle(c.id, false).catch(failed))} />
        </View>
      </View>
    );

  return (
    <Tap onPress={menu} accessibilityRole="button" accessibilityLabel={`${c.name}: ${total} of ${c.weekly} minutes this week`} scale={0.99} style={{ borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T v="label" numberOfLines={1} style={{ flex: 1 }}>
          {c.name}
        </T>
        <Icon name="more-horiz" size={20} color={C.mute} />
      </View>
      <View style={{ gap: 6 }}>
        <View style={{ height: 10, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden' }}>
          <View style={{ width: `${Math.max(2, p * 100)}%`, height: 10, borderRadius: R.pill, backgroundColor: C.flame }} />
        </View>
        <T v="meta" color={C.ink2}>
          {p >= 1 ? `Done for the week: ${total} minutes together.` : `${total} of ${c.weekly} minutes this week, together`}
        </T>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {members.map((m) => (
          <View key={m.id} style={{ alignItems: 'center', gap: 4, width: 56 }}>
            {m.id === uid ? <Avatar uri={me.photo} name={me.name || 'You'} size={36} /> : <FriendFace f={friendById(m.id) ?? { name: m.face.name, photoPath: friendById(m.id) ? m.face.photoPath : null }} size={36} />}
            <T v="small" color={C.ink2} numberOfLines={1}>
              {m.id === uid ? 'You' : first(m.face.name || 'Friend')}
            </T>
            <T v="small" color={C.mute}>{`${minutes(m)} min`}</T>
          </View>
        ))}
      </View>
      {c.members.some((m) => m.status === 'asked') ? (
        <T v="small" color={C.mute}>
          {`Asked: ${c.members
            .filter((m) => m.status === 'asked')
            .map((m) => first(m.face.name || 'a friend'))
            .join(', ')}`}
        </T>
      ) : null}
    </Tap>
  );
}

/** The goals you're in, and the way to start one. One you're only asked into waits for its answer higher up (friends.tsx). */
export function Circles({ list: all }: { list: Circle[] }) {
  const list = all.filter((c) => c.status === 'in');
  const router = useRouter();
  // A goal you're still in shows without friends too, so it can be left; a new one needs somebody to ask.
  const { friends } = useFriends();
  return (
    <View style={{ marginTop: 28 }}>
      <SectionHead title="Goals together" sub="A few friends, one number of minutes a week" />
      <View style={{ paddingHorizontal: GUTTER, marginTop: 12, gap: 12 }}>
        {list.map((c) => (
          <CircleCard key={c.id} c={c} />
        ))}
        {friends.length ? <Button kind="outline" icon="flag" label={list.length ? 'Start another goal' : 'Start a goal together'} onPress={() => (tick(), router.push('/goal-together'))} /> : null}
      </View>
    </View>
  );
}

// ---------- Asks to be friends, and people you may know ----------

const inCommon = (n: number) => (n === 1 ? 'One friend in common' : `${n} friends in common`);

/** Someone asks to be friends: yes or no. */
export function AskCard({ a }: { a: Ask }) {
  const [busy, setBusy] = useState(false);
  const answer = (yes: boolean) => {
    tick();
    setBusy(true);
    answerAsk(a.id, yes)
      .then(() => (yes ? toast(`You and ${first(a.name)} are friends now.`, undefined, 'group') : undefined), failed)
      .finally(() => setBusy(false));
  };
  return (
    <View style={{ borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 14, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={a.name} size={44} />
        <View style={{ flex: 1, gap: 1 }}>
          <T v="label" numberOfLines={2}>{`${a.name} asks to be friends`}</T>
          <T v="meta" color={C.ink2}>
            {inCommon(a.common)}
          </T>
        </View>
        {canReport() ? (
          <Tap onPress={() => openMenu(a.name, safetyItems({ person: a.id, kind: 'person' }, a.name, { report: `Report ${first(a.name)}`, title: `Report ${a.name}` }))} accessibilityRole="button" accessibilityLabel={`More, ${a.name}`} hitSlop={8} scale={0.9} style={{ alignSelf: 'flex-start', width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="more-horiz" size={20} color={C.mute} />
          </Tap>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button small label="Yes" icon="check" onPress={() => answer(true)} busy={busy} style={{ flex: 1 }} />
        <Button small kind="outline" label="Not now" onPress={() => answer(false)} disabled={busy} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

/** Friends of friends who said they can be found: ask one, and you're friends once they say yes. */
export function People({ list }: { list: Person[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  if (!list.length) return null;
  const ask = (p: Person) => {
    tick();
    setBusy(p.id);
    askFriend(p.id)
      .then((r) => toast(r === 'friends' ? `You and ${first(p.name)} are friends now.` : `Asked ${first(p.name)}. You’ll be friends once they say yes.`, undefined, 'person-add-alt'), failed)
      .finally(() => setBusy(null));
  };
  return (
    <View style={{ marginTop: 28 }}>
      <SectionHead title="People you may know" sub="Friends of your friends" />
      <View style={{ paddingHorizontal: GUTTER, marginTop: 12, gap: 14 }}>
        {list.map((p) => (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar name={p.name} size={44} />
            <View style={{ flex: 1, gap: 1 }}>
              <T v="label" numberOfLines={1}>
                {p.name}
              </T>
              <T v="meta" color={C.ink2}>
                {inCommon(p.common)}
              </T>
            </View>
            <Button small kind="outline" label={p.asked ? 'Asked' : 'Ask'} disabled={p.asked} busy={busy === p.id} onPress={() => ask(p)} />
          </View>
        ))}
      </View>
    </View>
  );
}

// ---------- For you ----------

/** One thing a friend did for you. */
export function NewsRow({ n, fresh, title }: { n: News; fresh: boolean; title: (entryId: string) => string | undefined }) {
  const router = useRouter();
  // Who comments may be a friend's friend, and who asks isn't a friend yet: their name comes with it.
  const f = friendById(n.user) ?? (n.kind === 'comment' ? { name: n.comment.name, photoPath: null } : n.kind === 'ask' ? { name: n.ask.name, photoPath: null } : undefined);
  if (!f) return null;
  let line: string;
  let open: (() => void) | undefined;
  let badge: string | undefined;
  switch (n.kind) {
    case 'react': {
      const t = title(n.entryId);
      if (!t) return null;
      line = ` reacted to ${t}`;
      badge = n.emoji;
      open = () => router.push({ pathname: '/entry/[id]', params: { id: n.entryId } });
      break;
    }
    case 'reply': {
      const mineBook = n.reply.owner === userId();
      const t = mineBook ? title(n.reply.entry) : undefined;
      line = mineBook ? ` wrote to you about ${t ?? 'your book'}: “${n.reply.body}”` : ` answered you: “${n.reply.body}”`;
      open = () => router.push({ pathname: '/thread', params: { owner: n.reply.owner, entry: n.reply.entry, friend: n.reply.friend } });
      break;
    }
    case 'rec':
      line = ` sent you ${n.rec.book.title}`;
      open = () => openRef(router, n.rec.book);
      break;
    case 'together':
      line = ` asks you to read ${n.together.book.title} together`;
      open = () => openRef(router, n.together.book);
      break;
    case 'circle':
      line = ` asks you into ${n.circle.name}, a goal together`;
      break;
    case 'comment': {
      const { owner, entry, body, title: t } = n.comment;
      line = ` commented on ${t ?? 'a book'}: “${body}”`;
      open = () => router.push({ pathname: '/comments', params: { owner, entry } });
      break;
    }
    case 'cheer':
      line = n.about === 'hello' ? ' says hello' : ` cheered ${cheerFor(n.about)}`;
      badge = n.about === 'hello' ? '👋' : '👏';
      open = () => (n.about.startsWith('badge:') ? router.push('/badges') : router.push({ pathname: '/friend/[id]', params: { id: n.user } }));
      break;
    case 'joined':
      line = ' is your friend now';
      open = () => router.push({ pathname: '/friend/[id]', params: { id: n.user } });
      break;
    case 'ask':
      return null;
  }
  return (
    <Tap onPress={open} disabled={!open} accessibilityRole="button" scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View>
        <FriendFace f={f} size={36} />
        {badge ? <T allowFontScaling={false} style={{ position: 'absolute', right: -6, bottom: -4, fontSize: 15, lineHeight: 19 }}>{badge}</T> : null}
      </View>
      <T v="meta" style={{ flex: 1 }} numberOfLines={2}>
        <T v="metaM">{f.name}</T>
        {line}
      </T>
      {fresh ? <View style={{ width: 8, height: 8, borderRadius: R.pill, backgroundColor: C.flame }} accessibilityLabel="New" /> : null}
      <T v="small" color={C.mute}>
        {agoAlone(n.at)}
      </T>
    </Tap>
  );
}
