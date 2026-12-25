// Plain React in this file: it reads the friends' store while drawing, and the React Compiler would keep the first answers.
'use no memo';

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, TextInput, View } from 'react-native';

import { useDiary } from '@/lib/diary';
import { canReport, deleteReply, friendById, keptShelf, refreshFriends, reply, repliesOn, useFriends } from '@/lib/friends';
import type { Reply } from '@/lib/friends';
import { firstOf } from '@/lib/names';
import { useProfile } from '@/lib/profile';
import { userId } from '@/lib/sync';
import { agoAlone } from '@/ui/articles';
import { Avatar } from '@/ui/avatar';
import { RefCover } from '@/ui/refCover';
import { FriendFace } from '@/ui/friends';
import { useLive } from '@/ui/live';
import { Stars } from '@/ui/log';
import { openMenu } from '@/ui/menu';
import { Tap, tick } from '@/ui/motion';
import { Shimmer } from '@/ui/podcast';
import { Button, Empty, Icon, Page, RoundButton, T } from '@/ui/parts';
import { safetyItems } from '@/ui/safety';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { openRef } from '@/ui/together';

// Replies on a book: a short thread between the book's owner and one friend, seen by just the two of them. Opened from a
// friend's review (to write to its owner), from your own book's page (a friend's replies), or from Friends' For you.

export default function Thread() {
  const { owner, entry, friend } = useLocalSearchParams<{ owner: string; entry: string; friend: string }>();
  const router = useRouter();
  const me = useProfile();
  const uid = userId();
  const { get } = useDiary();
  const { feed } = useFriends();
  const other = owner === uid ? friend : owner;
  const f = friendById(other ?? '');
  const [list, setList] = useState<Reply[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  // The book and its review: yours from the diary, a friend's from what was seen of their shelves.
  const mine = owner === uid ? get(entry ?? '') : undefined;
  const theirs = mine ? undefined : (feed.find((x) => x.user === owner && x.entry.id === entry)?.entry ?? keptShelf(owner ?? '')?.find((x) => x.entry.id === entry)?.entry);
  const book = mine?.book ?? theirs?.book;
  const review = mine?.review ?? theirs?.review;
  const rating = mine?.rating ?? theirs?.rating;

  // Theirs appear while the page is open. An answer asked for before something was sent or taken back is left aside.
  const turn = useRef(0);
  const load = async () => {
    if (!owner || !entry) return;
    const at = ++turn.current;
    try {
      const r = await repliesOn(owner, entry);
      if (at !== turn.current) return;
      const now = r.filter((x) => x.friend === (owner === uid ? friend : uid));
      setList((l) => (l && l.length === now.length && l.every((x, i) => x.id === now[i]!.id) ? l : now));
      setFailed(false);
    } catch {
      if (at === turn.current) setFailed(true);
    }
  };
  useLive(load, `${owner}|${entry}|${friend}|${uid}`);

  if (!f || !owner || !entry || !friend) {
    return (
      <Page>
        <Empty art={<Icon name="forum" size={44} color={C.ink2} />} title="Not here any more" line="This thread is no longer there, or you’re no longer friends." actions={<Button label="Back" onPress={() => router.back()} />} />
      </Page>
    );
  }

  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    tick();
    setBusy(true);
    try {
      const r = await reply(owner, entry, friend, body);
      turn.current += 1;
      setList((l) => [...(l ?? []), r]);
      setText('');
      refreshFriends().catch(() => {});
    } catch {
      toast('That didn’t go through. Check your connection and try again.', undefined, 'cloud-off');
    }
    setBusy(false);
  };
  const takeBack = (r: Reply) =>
    openMenu('Your reply', [
      {
        icon: 'delete-outline',
        label: 'Delete it',
        onPress: () => {
          setList((l) => (l ?? []).filter((x) => x.id !== r.id));
          turn.current += 1;
          deleteReply(r.id).catch(() => toast('That didn’t go through. Try again in a moment.', undefined, 'cloud-off'));
        },
      },
    ]);

  const safe = canReport();
  const aboutReply = (r: Reply) => openMenu(`${f.name}’s reply`, safetyItems({ person: f.id, kind: 'reply', ref: r.id }, f.name, { report: 'Report it', title: 'Report this reply' }, { reported: () => ((turn.current += 1), setList((l) => (l ?? []).filter((x) => x.id !== r.id))), blocked: () => router.back() }));
  const aboutThem = () => openMenu(f.name, safetyItems({ person: f.id, kind: 'person' }, f.name, { report: `Report ${firstOf(f.name)}`, title: `Report ${f.name}` }, { blocked: () => router.back() }));

  return (
    <Page title={owner === uid ? `${f.name} on your book` : `With ${f.name}`} onRefresh={load} actions={safe ? <RoundButton name="more-horiz" label="More" onPress={aboutThem} /> : undefined}>
      {book ? (
        <Tap onPress={() => openRef(router, book)} accessibilityRole="button" accessibilityLabel={book.title} scale={0.99} style={{ marginHorizontal: GUTTER, flexDirection: 'row', gap: 14, padding: 12, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
          <RefCover b={book} width={52} />
          <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
            <T v="label" numberOfLines={2}>
              {book.title}
            </T>
            {rating ? <Stars value={rating} size={14} color={C.flame} /> : null}
            {review ? (
              <T v="meta" color={C.ink2} numberOfLines={4}>
                {`“${review}”`}
              </T>
            ) : null}
          </View>
        </Tap>
      ) : null}

      <View style={{ paddingHorizontal: GUTTER, marginTop: 20, gap: 14 }}>
        {list === null ? (
          failed ? (
            <T v="body" color={C.ink2}>
              The replies couldn’t be reached just now. Try again in a moment.
            </T>
          ) : (
            <RepliesSkeleton />
          )
        ) : !list.length ? (
          <T v="body" color={C.ink2}>
            {owner === uid ? `Nothing from ${f.name} yet.` : `Say something to ${f.name} about this book. Only the two of you see it.`}
          </T>
        ) : (
          list.map((r) => {
            const you = r.author === uid;
            return (
              <Tap key={r.id} onLongPress={you ? () => takeBack(r) : safe ? () => aboutReply(r) : undefined} disabled={!you && !safe} scale={0.99} accessibilityLabel={`${you ? 'You' : f.name}: ${r.body}`} style={{ flexDirection: you ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8 }}>
                {you ? <Avatar uri={me.photo} name={me.name || 'You'} size={28} /> : <FriendFace f={f} size={28} />}
                <View style={{ maxWidth: '78%', borderRadius: R.card, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: you ? C.ink : C.band, gap: 2 }}>
                  <T v="body" color={you ? C.onInk : C.ink}>
                    {r.body}
                  </T>
                  <T v="small" color={you ? C.onInk : C.mute} style={{ opacity: you ? 0.7 : 1 }}>
                    {agoAlone(Date.parse(r.at))}
                  </T>
                </View>
              </Tap>
            );
          })
        )}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: GUTTER, marginTop: 22 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          maxLength={500}
          multiline
          placeholder={list?.length ? `Answer ${firstOf(f.name)}` : `Write to ${firstOf(f.name)}`}
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          accessibilityLabel="Your reply"
          style={[{ flex: 1, minHeight: 48, maxHeight: 140, borderRadius: R.sheet, backgroundColor: C.band, paddingHorizontal: 16, paddingVertical: 12, color: C.ink }, inputFont(F.sans, 16, text), Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
        />
        <Tap onPress={send} disabled={!text.trim() || busy} accessibilityRole="button" accessibilityLabel="Send" scale={0.9} style={{ width: 48, height: 48, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: text.trim() ? C.ink : C.band }}>
          {busy ? <ActivityIndicator size="small" color={C.onInk} /> : <Icon name="send" size={20} color={text.trim() ? C.onInk : C.mute} />}
        </Tap>
      </View>
    </Page>
  );
}

/** The replies on the way: one from each side, the shape of the bubbles that take their place. */
function RepliesSkeleton() {
  return (
    <>
      {(['64%', '46%'] as const).map((w, i) => (
        <View key={w} style={{ flexDirection: i ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8 }}>
          <Shimmer width={28} height={28} radius={14} />
          <Shimmer width={w} height={i ? 59 : 81} radius={R.card} />
        </View>
      ))}
    </>
  );
}
