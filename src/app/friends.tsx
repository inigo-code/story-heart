import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Share, TextInput, View } from 'react-native';

import { useDiary } from '@/lib/diary';
import { addByCode, cleanCode, friendById, freshen, myCode, refreshFriends, streakFor, useFriends, weekMinutes } from '@/lib/friends';
import { useProfile } from '@/lib/profile';
import { useProgress } from '@/lib/progress';
import { accountsOn, useSync } from '@/lib/sync';
import { ago } from '@/ui/articles';
import { Avatar } from '@/ui/avatar';
import { Flame } from '@/ui/flame';
import { FriendFace } from '@/ui/friends';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Empty, Group, Icon, Page, SectionHead, T } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Friends: your invite code to share, a friend's code to enter, this week's minutes side by side (a friendly board, never
// a contest you can lose), your friends with their streaks and what they're reading, and their reactions to your books.

const spaced = (code: string) => code.replace(/(.{4})(?=.)/g, '$1 ');

export default function Friends() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const sync = useSync();
  const { friends, toMe, at } = useFriends();
  const me = useProfile();
  const { days, streak } = useProgress();
  const diary = useDiary();
  const [code, setCode] = useState<string | null>(null);
  const [typed, setTyped] = useState(() => cleanCode(params.code ?? ''));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [loading, setLoading] = useState(false);
  const [unreached, setUnreached] = useState(false);
  const signedIn = !!sync.email;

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

  const add = async () => {
    const c = cleanCode(typed);
    if (c.length < 8 || busy) return;
    tick();
    setBusy(true);
    setProblem('');
    const r = await addByCode(c);
    setBusy(false);
    if (r === 'added') {
      setTyped('');
      toast('You’re friends now.', undefined, 'group');
    } else
      setProblem(
        r === 'none' ? 'No one has that code. Check it with your friend.' : r === 'own' ? 'That’s your own code. Share it with a friend instead.' : r === 'many' ? 'Too many tries. Wait an hour, then try again.' : 'That didn’t go through. Check your connection and try again.',
      );
  };
  const share = () => {
    if (!code) return;
    tick();
    void Share.share({ message: `Read with me on Story Heart! Add me as a friend with my code: ${spaced(code)}` }).catch(() => {});
  };
  const newCode = async () => {
    tick();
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

  return (
    <Page
      title="Friends"
      onRefresh={reload}
      actions={
        <Tap onPress={reload} accessibilityRole="button" accessibilityLabel="Refresh" scale={0.92} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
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
          Share it with someone you read with. When they enter it, you’re friends: you see each other’s shelves, and nothing more.
        </T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button small kind="light" label="Share code" icon="ios-share" onPress={share} disabled={!code} />
          <Button small kind="glass" label="New code" icon="refresh" onPress={newCode} disabled={!code} />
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
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: C.band, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.max(2, (b.minutes / top) * 100)}%`, height: 8, borderRadius: 4, backgroundColor: b.you ? C.flame : C.ink }} />
                  </View>
                </View>
                <T v="metaM" style={{ minWidth: 54, textAlign: 'right' }}>{`${b.minutes} min`}</T>
              </Tap>
            ))}
          </View>
        </Rise>
      ) : null}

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
                      {now ? `Reading ${now.book.title}` : f.readYear ? `${f.readYear} ${f.readYear === 1 ? 'book' : 'books'} this year` : f.bio || 'Friends since ' + new Date(f.since).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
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

      {toMe.length ? (
        <Rise i={4} style={{ marginTop: 28 }}>
          <SectionHead title="Cheers for your books" />
          <View style={{ paddingHorizontal: GUTTER, marginTop: 12, gap: 12 }}>
            {toMe.slice(0, 12).map((r) => {
              const f = friendById(r.user);
              const title = bookTitle(r.entryId);
              if (!f || !title) return null;
              return (
                <View key={`${r.user}:${r.entryId}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View>
                    <FriendFace f={f} size={36} />
                    <T style={{ position: 'absolute', right: -6, bottom: -4, fontSize: 15, lineHeight: 19 }}>{r.emoji}</T>
                  </View>
                  <T v="meta" style={{ flex: 1 }} numberOfLines={2}>
                    <T v="metaM">{f.name}</T>
                    {` reacted to ${title}`}
                  </T>
                  <T v="small" color={C.mute}>
                    {ago(Date.parse(r.at))}
                  </T>
                </View>
              );
            })}
          </View>
        </Rise>
      ) : null}

      <T v="small" color={C.mute} style={{ paddingHorizontal: GUTTER, marginTop: 28, textAlign: 'center' }}>
        Friends see only what you share. Change it in Your profile.
      </T>
    </Page>
  );
}
