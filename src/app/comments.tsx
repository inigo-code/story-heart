// Plain React in this file: it reads the friends' store while drawing (friendById, cheered, commentCount and the like),
// and the React Compiler would keep the first answers, so a cheer or a count would change and the page wouldn't.
'use no memo';

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, TextInput, View } from 'react-native';

import { useDiary } from '@/lib/diary';
import { canReport, comment, commentsOn, deleteComment, friendById, keptShelf, useFriends } from '@/lib/friends';
import type { Comment } from '@/lib/friends';
import { firstOf } from '@/lib/names';
import { useProfile } from '@/lib/profile';
import { userId } from '@/lib/sync';
import { agoAlone } from '@/ui/articles';
import { Avatar } from '@/ui/avatar';
import { FriendFace, Reactions } from '@/ui/friends';
import { useLive } from '@/ui/live';
import { Stars } from '@/ui/log';
import { openMenu } from '@/ui/menu';
import { Tap, tick } from '@/ui/motion';
import { Button, Empty, Icon, Page, RoundButton, T } from '@/ui/parts';
import { Shimmer } from '@/ui/podcast';
import { RefCover } from '@/ui/refCover';
import { safetyItems } from '@/ui/safety';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { openRef } from '@/ui/together';

// Comments on a book on someone's shelves (a friend's, or the reader's own): all of that reader's friends see them, and
// the page says so. A word for its owner alone has its own page (thread.tsx).

const offline = () => toast('That didn’t go through. Check your connection and try again.', undefined, 'cloud-off');

export default function Comments() {
  const { owner = '', entry = '' } = useLocalSearchParams<{ owner: string; entry: string }>();
  const router = useRouter();
  const me = useProfile();
  const uid = userId();
  const { get } = useDiary();
  const { feed } = useFriends();
  const own = owner === uid;
  const f = own ? undefined : friendById(owner);
  const [list, setList] = useState<Comment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const mine = own ? get(entry) : undefined;
  const seen = own ? undefined : (feed.find((x) => x.user === owner && x.entry.id === entry) ?? keptShelf(owner)?.find((x) => x.entry.id === entry));
  const e = mine ?? seen?.entry;

  // Theirs appear while the page is open. An answer asked for before something was sent or taken off is left aside.
  const turn = useRef(0);
  const load = async () => {
    const at = ++turn.current;
    try {
      const r = await commentsOn(owner, entry);
      if (at !== turn.current) return;
      setList((l) => (l && l.length === r.length && l.every((x, i) => x.id === r[i]!.id) ? l : r));
      setFailed(false);
    } catch {
      if (at === turn.current) setFailed(true);
    }
  };
  useLive(load, `${owner}|${entry}`);

  if (!own && !f)
    return (
      <Page title="Comments">
        <Empty art={<Icon name="forum" size={44} color={C.ink2} />} title="Not here any more" line="You’re no longer friends, or this book has left their shelves." actions={<Button label="Back" onPress={() => router.back()} />} />
      </Page>
    );

  const name = f ? firstOf(f.name) : '';
  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    tick();
    setBusy(true);
    try {
      const id = await comment(owner, entry, body);
      turn.current += 1;
      setList((l) => [...(l ?? []), { id, author: uid ?? '', name: me.name || 'You', photoPath: null, body, at: new Date().toISOString() }]);
      setText('');
    } catch {
      offline();
    }
    setBusy(false);
  };
  const safe = canReport();
  // Yours to delete, and yours to take off your own book; anyone else's to report, or its writer to block.
  const more = (c: Comment) =>
    openMenu(c.author === uid ? 'Your comment' : `${c.name}’s comment`, [
      ...(c.author === uid || own
        ? [
            {
              icon: 'delete-outline' as const,
              label: c.author === uid ? 'Delete it' : 'Remove it from your book',
              onPress: () => {
                const was = list;
                setList((l) => (l ?? []).filter((x) => x.id !== c.id));
                turn.current += 1;
                deleteComment(owner, entry, c.id).catch(() => (setList(was), offline()));
              },
            },
          ]
        : []),
      ...(c.author !== uid && safe
        ? safetyItems({ person: c.author, kind: 'comment', ref: c.id }, c.name, { report: 'Report it', title: 'Report this comment' }, { reported: () => ((turn.current += 1), setList((l) => (l ?? []).filter((x) => x.id !== c.id))), blocked: () => ((turn.current += 1), setList((l) => (l ?? []).filter((x) => x.author !== c.author))) })
        : []),
    ]);
  const aboutReview = () => f && openMenu(`${f.name}’s review`, safetyItems({ person: f.id, kind: 'review', ref: entry }, f.name, { report: 'Report it', title: 'Report this review' }, { blocked: () => router.back() }));

  return (
    <Page title="Comments" onRefresh={load} actions={f && e?.review && safe ? <RoundButton name="more-horiz" label={`More, ${f.name}’s review`} onPress={aboutReview} /> : undefined} sub={own ? 'Your friends can read these and answer.' : `Everyone ${name} is friends with can read these.`}>
      {e ? (
        <View style={{ marginHorizontal: GUTTER, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 14, gap: 12 }}>
          <Tap onPress={() => openRef(router, e.book)} accessibilityRole="button" accessibilityLabel={`${e.book.title}, by ${e.book.authors}`} scale={0.99} style={{ flexDirection: 'row', gap: 14 }}>
            <RefCover b={e.book} width={56} />
            <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
              <T v="label" numberOfLines={2}>
                {e.book.title}
              </T>
              <T v="meta" color={C.ink2} numberOfLines={1}>
                {e.book.authors}
              </T>
              {e.shelf === 'read' && e.rating ? <Stars value={e.rating} size={14} color={C.flame} /> : null}
            </View>
          </Tap>
          {e.review ? (
            <T v="body" color={C.ink2} numberOfLines={8}>
              {`“${e.review}”`}
            </T>
          ) : null}
          {seen ? <Reactions owner={owner} entryId={entry} list={seen.reactions} /> : null}
        </View>
      ) : null}

      <View style={{ paddingHorizontal: GUTTER, marginTop: 22, gap: 18 }}>
        {list === null ? (
          failed ? (
            <T v="body" color={C.ink2}>
              The comments couldn’t be reached just now. Try again in a moment.
            </T>
          ) : (
            [0, 1].map((i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                <Shimmer width={36} height={36} radius={18} />
                <View style={{ flex: 1, gap: 8, paddingTop: 4 }}>
                  <Shimmer width="34%" height={12} radius={6} />
                  <Shimmer width={i ? '58%' : '82%'} height={14} radius={6} />
                </View>
              </View>
            ))
          )
        ) : !list.length ? (
          <T v="body" color={C.ink2}>
            {own ? 'Nothing here yet. Say something, and your friends can answer.' : 'Nothing here yet. Be the first to say something.'}
          </T>
        ) : (
          list.map((c) => {
            const you = c.author === uid;
            const known = !you && friendById(c.author);
            const can = you || own || safe;
            return (
              <View key={c.id} style={{ flexDirection: 'row', gap: 12 }}>
                <Tap disabled={!known} onPress={() => router.push({ pathname: '/friend/[id]', params: { id: c.author } })} accessibilityRole="button" accessibilityLabel={c.name} scale={0.95}>
                  {you ? <Avatar uri={me.photo} name={me.name || 'You'} size={36} /> : <FriendFace f={{ name: c.name, photoPath: c.photoPath }} size={36} />}
                </Tap>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <T v="metaM" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {you ? 'You' : c.name}
                    </T>
                    <T v="small" color={C.mute}>
                      {agoAlone(Date.parse(c.at))}
                    </T>
                  </View>
                  <T v="body" selectable>
                    {c.body}
                  </T>
                </View>
                {can ? (
                  <Tap onPress={() => more(c)} accessibilityRole="button" accessibilityLabel={`More, ${you ? 'your' : `${c.name}’s`} comment`} hitSlop={8} scale={0.9} style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="more-horiz" size={20} color={C.mute} />
                  </Tap>
                ) : null}
              </View>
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
          placeholder="Say something"
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          accessibilityLabel="Your comment"
          style={[
            { flex: 1, minHeight: 48, maxHeight: 140, borderRadius: R.sheet, backgroundColor: C.band, paddingHorizontal: 16, paddingVertical: 12, color: C.ink },
            inputFont(F.sans, 16, text),
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          ]}
        />
        <Tap onPress={send} disabled={!text.trim() || busy} accessibilityRole="button" accessibilityLabel="Send" scale={0.9} style={{ width: 48, height: 48, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: text.trim() ? C.ink : C.band }}>
          {busy ? <ActivityIndicator size="small" color={C.onInk} /> : <Icon name="send" size={20} color={text.trim() ? C.onInk : C.mute} />}
        </Tap>
      </View>
      {!own && uid ? (
        <Tap onPress={() => (tick(), router.push({ pathname: '/thread', params: { owner, entry, friend: uid } }))} accessibilityRole="button" scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: GUTTER, paddingVertical: 14, marginTop: 6 }}>
          <Icon name="lock" size={16} color={C.ink2} />
          <T v="metaM" color={C.ink2}>{`Write to ${name} alone`}</T>
        </Tap>
      ) : null}
    </Page>
  );
}
