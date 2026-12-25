// Plain React in this file: it reads the friends' store while drawing (friendById, cheered, commentCount and the like),
// and the React Compiler would keep the first answers, so a cheer or a count would change and the page wouldn't.
'use no memo';

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Share, TextInput, View } from 'react-native';

import { useDiary } from '@/lib/diary';
import { addByCode, cleanCode, friendById, freshen, inviteLink, keepCode, lastSeen, listeningOf, markSeen, newsOf, takeCode, myCode, refreshFriends, sharesOf, streakFor, useFriends, weekMinutes } from '@/lib/friends';
import { setProfile, useProfile } from '@/lib/profile';
import { useProgress } from '@/lib/progress';
import { accountsOn, touchedNow, useSync } from '@/lib/sync';
import { Avatar } from '@/ui/avatar';
import { Flame } from '@/ui/flame';
import { FriendFace, WinRow, friendsWins } from '@/ui/friends';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Empty, Group, Icon, Later, Page, SectionHead, SwitchRow, T } from '@/ui/parts';
import { syncFriendNotes } from '@/lib/friendNotes';
import { canPush, pushed } from '@/lib/push';
import { allowReminders, openPhoneSettings } from '@/lib/reminder';
import { setSettings, useSettings } from '@/lib/settings';
import { AskCard, CircleCard, Circles, NewsRow, People, RecsRow, TogetherList } from '@/ui/together';
import { askName, openMenu } from '@/ui/menu';
import { openBlocked } from '@/ui/safety';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Friends: your invite code to share, a friend's code to enter, this week's minutes side by side (a friendly board, never
// a contest you can lose), your friends with their streaks and what they're reading, and their reactions to your books.

const spaced = (code: string) => code.replace(/(.{4})(?=.)/g, '$1 ');

export default function Friends() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const sync = useSync();
  const state = useFriends();
  const { friends, at, extra, more } = state;
  // What's new is marked once, as the page opens; until it closes, what was new keeps its dot.
  const [seenBefore] = useState(lastSeen);
  useEffect(() => {
    markSeen();
  }, []);
  const me = useProfile();
  const { days, streak } = useProgress();
  const diary = useDiary();
  const [code, setCode] = useState<string | null>(null);
  const [typed, setTyped] = useState(() => cleanCode(params.code ?? '') || takeCode());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [loading, setLoading] = useState(false);
  const [unreached, setUnreached] = useState(false);
  const signedIn = !!sync.email;
  const notes = useSettings().friendNotes;
  const [atOnce, setAtOnce] = useState(pushed);
  // An invite link can arrive while this page is open, or before the reader has signed in (kept until they have).
  const [lastCode, setLastCode] = useState(params.code);
  if (params.code !== lastCode) {
    setLastCode(params.code);
    if (params.code) setTyped(cleanCode(params.code).slice(0, 8));
  }
  useEffect(() => {
    if (params.code && !signedIn) keepCode(params.code);
  }, [params.code, signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    myCode()
      .then((c) => live && setCode(c))
      .catch(() => live && setUnreached(true));
    freshen(60_000);
    return () => {
      live = false;
    };
  }, [signedIn]);

  if (!accountsOn || !signedIn) {
    return (
      <Page title="Friends">
        <Empty
          art={<Icon name="group" size={44} color={C.ink2} />}
          title="Read along with friends"
          line="Add the people you read with: see what they’re reading, cheer their books and keep your streaks going together. Friends need an account, so your diary can be shared with just them."
          actions={accountsOn ? <Button label="Sign in" icon="login" onPress={() => router.push('/account')} /> : null}
        />
      </Page>
    );
  }

  const turnNotes = async (on: boolean) => {
    tick();
    if (on) {
      const ok = await allowReminders();
      if (ok === 'blocked') return toast('Notifications are off for Story Heart in your phone’s settings.', { label: 'Settings', run: openPhoneSettings }, 'notifications-off');
      if (ok !== 'yes') return;
    }
    setSettings({ friendNotes: on });
    void syncFriendNotes(on, setAtOnce);
  };
  // Friends know each other by name: without one yet, it's asked for as the first of them is made, never insisted on.
  const named = (then: () => void) =>
    me.name
      ? then()
      : askName(
          'What should friends call you?',
          '',
          (name) => {
            if (name) {
              setProfile({ name });
              touchedNow();
            }
            then();
          },
          'Your name',
          { action: 'Go on', icon: 'arrow-forward', sub: 'They see it on your shelves and by what you say. Change it any time in You.' },
        );
  const add = () => {
    if (cleanCode(typed).length < 8 || busy) return;
    tick();
    named(() => void addThem());
  };
  const addThem = async () => {
    const c = cleanCode(typed);
    setBusy(true);
    setProblem('');
    const r = await addByCode(c);
    setBusy(false);
    if (r === 'added') {
      setTyped('');
      toast('You’re friends now.', undefined, 'group');
    } else
      setProblem(
        r === 'none' ? 'No one has that code. Check it with your friend.' : r === 'own' ? 'That’s your own code. Share it with a friend instead.' : r === 'blocked' ? 'You’ve blocked the person with that code. Unblock them at the foot of this page first.' : r === 'many' ? 'Too many tries. Wait an hour, then try again.' : 'That didn’t go through. Check your connection and try again.',
      );
  };
  const share = () => {
    if (!code) return;
    tick();
    named(() => sendCode(code));
  };
  const sendCode = (code: string) => {
    void Share.share({ message: `Read with me on Story Heart. Add me as a friend: ${inviteLink(code)}\nOr enter my code in Friends: ${spaced(code)}` }).catch(() => {});
  };
  const askNewCode = () => {
    tick();
    openMenu(
      'Change your code?',
      [
        { icon: 'refresh', label: 'Get a new code', onPress: () => void newCode() },
        { icon: 'close', label: 'Keep this one', onPress: () => {} },
      ],
      'The old one stops working, in links you’ve already sent too. Your friends stay your friends.',
    );
  };
  const newCode = async () => {
    try {
      setCode(await myCode(true));
      toast('A new code. The old one no longer works.', undefined, 'refresh');
    } catch {
      toast('That didn’t go through. Try again in a moment.', undefined, 'cloud-off');
    }
  };
  const reload = async () => {
    setLoading(true);
    const ok = await refreshFriends().then(
      () => true,
      () => false,
    );
    if (ok && !code) await myCode().then(setCode, () => {});
    setUnreached(!ok);
    if (!ok) toast('Couldn’t reach your friends just now.', undefined, 'cloud-off');
    setLoading(false);
  };

  // This week's minutes, you among your friends (only those who share them).
  const board = [
    { id: 'me', name: me.name || 'You', photo: me.photo, minutes: weekMinutes(days), streak, you: true },
    ...friends.filter((f) => f.days).map((f) => ({ id: f.id, name: f.name, photo: null as string | null, minutes: weekMinutes(f.days), streak: streakFor(f.days, f.daily), you: false })),
  ].sort((a, b) => b.minutes - a.minutes);
  const top = Math.max(1, ...board.map((b) => b.minutes));
  const bookTitle = (id: string) => diary.all.find((e) => e.id === id)?.book.title;
  // Asks to read or aim together are answered where they're shown (the book's page, Goals together), so here only the rest.
  const news = newsOf(state).filter((n) => n.kind !== 'circle' && n.kind !== 'ask');
  const asked = extra.circles.filter((c) => c.status === 'asked');
  const wins = friendsWins(more?.profiles, 6);
  const shares = sharesOf(more);
  const on = shares.filter((s) => me.sharing[s.id]).length;
  const seen = on === shares.length ? 'Everything here is on' : on ? `${on} of ${shares.length} are on` : 'Only your name, photo and line about you';

  return (
    <Page
      title="Friends"
      onRefresh={reload}
      actions={
        <Tap onPress={reload} accessibilityRole="button" accessibilityLabel="Refresh" scale={0.92} style={{ width: 40, height: 40, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
          {loading ? <ActivityIndicator size="small" color={C.ink2} /> : <Icon name="refresh" size={21} />}
        </Tap>
      }>
      <Rise i={0} style={{ marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: C.deep, padding: 20, gap: 14 }}>
        <T v="metaM" color="rgba(255,255,255,0.7)">
          Your friend code
        </T>
        {code ? (
          <T style={{ fontFamily: F.sansDisplay, fontSize: 32, lineHeight: 38, letterSpacing: 3, color: C.white }} selectable>
            {spaced(code)}
          </T>
        ) : unreached ? (
          <T v="body" color="rgba(255,255,255,0.85)">
            Your code couldn’t be fetched just now. Check your connection, then tap Refresh.
          </T>
        ) : (
          <View style={{ height: 38, justifyContent: 'center', alignItems: 'flex-start' }}>
            <ActivityIndicator color={C.white} />
          </View>
        )}
        <T v="meta" color="rgba(255,255,255,0.7)">
          Share it with someone you read with. When they enter it, you’re friends, and each of you sees what the other shares.
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Button small kind="light" label="Share code" icon="ios-share" onPress={share} disabled={!code} />
          <Button small kind="glass" label="New code" icon="refresh" onPress={askNewCode} disabled={!code} />
        </View>
      </Rise>

      <Rise i={1} style={{ paddingHorizontal: GUTTER, marginTop: 22, gap: 10 }}>
        <T v="label">Add a friend</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TextInput
            value={spaced(typed)}
            onChangeText={(v) => (setTyped(cleanCode(v).slice(0, 8)), setProblem(''))}
            placeholder="Their code"
            placeholderTextColor={C.mute}
            selectionColor={C.flame}
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel="Your friend's code"
            onSubmitEditing={add}
            style={[{ flex: 1, minWidth: 0, minHeight: 52, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, color: C.ink, letterSpacing: 2 }, inputFont(F.sansSemi, 18, typed), Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
          />
          <Button label={busy ? 'Adding…' : 'Add'} onPress={add} disabled={cleanCode(typed).length < 8} busy={busy} style={{ minWidth: 92 }} />
        </View>
        {problem ? <T v="meta">{problem}</T> : null}
      </Rise>

      {more?.asks.length || asked.length ? (
        <Rise i={2} style={{ paddingHorizontal: GUTTER, marginTop: 24, gap: 12 }}>
          {more?.asks.map((a) => (
            <AskCard key={a.id} a={a} />
          ))}
          {asked.map((c) => (
            <CircleCard key={c.id} c={c} />
          ))}
        </Rise>
      ) : null}

      {news.length ? (
        <Rise i={2} style={{ marginTop: 28 }}>
          <SectionHead title="For you" />
          <View style={{ paddingHorizontal: GUTTER, marginTop: 12, gap: 14 }}>
            {news.slice(0, 12).map((n, k) => (
              <NewsRow key={`${n.kind}:${n.user}:${n.at}:${k}`} n={n} fresh={n.at > seenBefore} title={bookTitle} />
            ))}
          </View>
        </Rise>
      ) : null}

      <RecsRow recs={extra.recs} />

      {wins.length ? (
        <Rise i={2} style={{ marginTop: 28 }}>
          <SectionHead title="Cheer them on" sub="Badges your friends have just won" />
          <View style={{ paddingHorizontal: GUTTER, marginTop: 10, gap: 6 }}>
            {wins.map((w) => (
              <WinRow key={w.key} w={w} />
            ))}
          </View>
        </Rise>
      ) : null}

      {board.length > 1 ? (
        <Rise i={2} style={{ marginTop: 28 }}>
          <SectionHead title="This week" sub="Minutes read and listened, the last seven days" />
          <View style={{ paddingHorizontal: GUTTER, marginTop: 14, gap: 12 }}>
            {board.map((b, n) => (
              <Tap key={b.id} onPress={() => (b.you ? router.push('/streak') : router.push({ pathname: '/friend/[id]', params: { id: b.id } }))} accessibilityRole="button" accessibilityLabel={`${b.name}, ${b.minutes} minutes this week`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <T v="metaM" color={C.mute} style={{ width: 16, textAlign: 'center' }}>
                  {n + 1}
                </T>
                {b.you ? <Avatar uri={b.photo} name={b.name} size={36} /> : <FriendFace f={friendById(b.id) ?? { name: b.name, photoPath: null }} size={36} />}
                <View style={{ flex: 1, gap: 5 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <T v="metaM" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {b.you ? `${b.name} (you)` : b.name}
                    </T>
                    {b.streak ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Flame size={13} />
                        <T v="small" color={C.ink2}>
                          {b.streak}
                        </T>
                      </View>
                    ) : null}
                  </View>
                  <View style={{ height: 8, borderRadius: R.pill, backgroundColor: C.band, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.max(2, (b.minutes / top) * 100)}%`, height: 8, borderRadius: R.pill, backgroundColor: b.you ? C.flame : C.ink }} />
                  </View>
                </View>
                <T v="metaM" style={{ minWidth: 54, textAlign: 'right' }}>{`${b.minutes} min`}</T>
              </Tap>
            ))}
          </View>
        </Rise>
      ) : null}

      <Later height={friends.length ? 420 : 200}>
        <TogetherList list={extra.together} />
        {friends.length || extra.circles.some((c) => c.status === 'in') ? <Circles list={extra.circles} /> : null}
      </Later>

      <Rise i={3} style={{ marginTop: 28 }}>
        <SectionHead title={friends.length ? `Your friends · ${friends.length}` : 'Your friends'} />
        {friends.length ? (
          <Group style={{ marginTop: 12 }}>
            {friends.map((f, i) => {
              const st = streakFor(f.days, f.daily);
              const now = f.reading[0];
              return (
                <Tap key={f.id} onPress={() => router.push({ pathname: '/friend/[id]', params: { id: f.id } })} accessibilityRole="button" accessibilityLabel={f.name} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <FriendFace f={f} size={46} ring={st ? C.flame : undefined} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="label" numberOfLines={1}>
                      {f.name}
                    </T>
                    <T v="meta" color={C.ink2} numberOfLines={1}>
                      {now ? `Reading ${now.book.title}` : listeningOf(f.id) ? `Listening to ${listeningOf(f.id)!.show}` : f.readYear ? `${f.readYear} ${f.readYear === 1 ? 'book' : 'books'} this year` : f.bio || 'Friends since ' + new Date(f.since).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
                    </T>
                  </View>
                  {st ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                      <Flame size={16} />
                      <T v="label">{st}</T>
                    </View>
                  ) : null}
                  <Icon name="chevron-right" size={20} color={C.mute} />
                </Tap>
              );
            })}
          </Group>
        ) : (
          <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 8 }}>
            {at ? 'No friends yet. Share your code, or enter a friend’s.' : unreached ? 'Your friends couldn’t be reached just now. Tap Refresh to try again.' : 'Looking for your friends…'}
          </T>
        )}
      </Rise>

      {more ? <People list={more.people} /> : null}

      <Rise i={5} style={{ marginTop: 28 }}>
        <Group>
          <Tap onPress={() => (tick(), router.push('/friends-see'))} accessibilityRole="button" accessibilityLabel={`What friends see. ${seen}`} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodyM">What friends see</T>
              <T v="meta" color={C.ink2}>
                {seen}
              </T>
            </View>
            <Icon name="chevron-right" size={20} color={C.mute} />
          </Tap>
          <SwitchRow value={notes} onChange={turnNotes} label="Notes from friends" style={{ gap: 14, paddingHorizontal: 16, paddingVertical: 14 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodyM">Notes from friends</T>
              <T v="meta" color={C.ink2}>
                {notes && atOnce
                  ? 'The moment a friend comments, replies, reacts, cheers, sends you a book or asks you to read with them.'
                  : !notes && canPush()
                    ? 'When a friend comments, replies, reacts, cheers, sends you a book or asks you to read with them.'
                    : 'At most one a day, when a friend sends you a book, replies, reacts or asks you to read with them. It may come a few hours later.'}
              </T>
            </View>
          </SwitchRow>
          {more?.blocks?.length ? (
            <Tap onPress={() => (tick(), openBlocked(more.blocks ?? []))} accessibilityRole="button" scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 16, borderTopWidth: 1, borderTopColor: C.line }}>
              <T v="bodyM" style={{ flex: 1 }}>
                Blocked people
              </T>
              <T v="meta" color={C.ink2}>
                {more.blocks.length}
              </T>
              <Icon name="chevron-right" size={20} color={C.mute} />
            </Tap>
          ) : null}
        </Group>
      </Rise>
    </Page>
  );
}
