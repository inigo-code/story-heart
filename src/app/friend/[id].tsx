import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { SHELVES } from '@/lib/diary';
import type { Shelf } from '@/lib/diary';
import { friendById, friendShelf, keptShelf, removeFriend, streakFor, useFriends, weekMinutes } from '@/lib/friends';
import type { ShelfItem } from '@/lib/friends';
import { ago } from '@/ui/articles';
import { RefCover } from '@/ui/diary';
import { Flame } from '@/ui/flame';
import { FriendFace, Reactions, openFriendBook } from '@/ui/friends';
import { Stars } from '@/ui/log';
import { openMenu } from '@/ui/menu';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Chip, Empty, Icon, Page, RoundButton, Settled, T } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// A friend: their face and line, their streak, books this year and minutes this week, then their shelves (as they share
// them), each book with its rating, review and reactions.

export default function FriendPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  useFriends();
  const f = friendById(id);
  const [items, setItems] = useState<ShelfItem[] | undefined>(() => keptShelf(id));
  const [failed, setFailed] = useState(false);
  const [shelf, setShelf] = useState<Shelf>('reading');
  const [chosen, setChosen] = useState(false);

  useEffect(() => {
    let live = true;
    friendShelf(id)
      .then((r) => live && setItems(r))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id]);

  if (!f) {
    return (
      <Page>
        <Empty art={<Icon name="person-off" size={44} color={C.ink2} />} title="Not a friend any more" line="You’re no longer friends, or they couldn’t be found." actions={<Button label="Back" onPress={() => router.back()} />} />
      </Page>
    );
  }

  const streak = streakFor(f.days, f.daily);
  const counts = Object.fromEntries(SHELVES.map((s) => [s.id, (items ?? []).filter((x) => x.entry.shelf === s.id).length])) as Record<Shelf, number>;
  // The first shelf with books on it, until one is chosen.
  const open: Shelf = chosen ? shelf : counts.reading ? 'reading' : counts.read ? 'read' : counts.want ? 'want' : 'reading';
  const shown = (items ?? [])
    .filter((x) => x.entry.shelf === open)
    .sort((a, b) => (open === 'read' ? (b.entry.finishedAt ?? 0) - (a.entry.finishedAt ?? 0) : b.entry.updatedAt - a.entry.updatedAt));

  const menu = () =>
    openMenu(f.name, [
      {
        icon: 'person-remove',
        label: 'Remove friend',
        onPress: async () => {
          try {
            await removeFriend(f.id);
            toast(`${f.name} is no longer a friend.`, undefined, 'person-remove');
            router.back();
          } catch {
            toast('That didn’t go through. Try again in a moment.', undefined, 'cloud-off');
          }
        },
      },
    ]);

  const stats = [
    f.days ? { n: String(streak), label: 'day streak', flame: true } : null,
    { n: String(f.readYear), label: f.readYear === 1 ? 'book this year' : 'books this year' },
    f.days ? { n: String(weekMinutes(f.days)), label: 'min this week' } : null,
  ].filter((x): x is { n: string; label: string; flame?: boolean } => !!x);

  return (
    <Page actions={<RoundButton name="more-horiz" label="More" onPress={menu} />} onRefresh={() => friendShelf(id).then((r) => (setItems(r), setFailed(false)), () => setFailed(!items))}>
      <Rise i={0} style={{ alignItems: 'center', gap: 8, paddingHorizontal: GUTTER }}>
        <FriendFace f={f} size={104} ring={streak ? C.flame : undefined} />
        <T v="title" style={{ textAlign: 'center', marginTop: 6 }}>
          {f.name}
        </T>
        {f.bio ? (
          <T v="body" color={C.ink2} style={{ textAlign: 'center' }}>
            {f.bio}
          </T>
        ) : null}
      </Rise>

      <Rise i={1} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, marginTop: 18 }}>
        {stats.map((x) => (
          <View key={x.label} style={{ flex: 1, backgroundColor: x.flame && streak ? C.flameSoft : C.band, borderRadius: R.card, paddingVertical: 14, alignItems: 'center', gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              {x.flame ? <Flame size={20} lit={streak > 0} /> : null}
              <T v="numeral">{x.n}</T>
            </View>
            <T v="small" color={C.ink2} style={{ textAlign: 'center' }}>
              {x.label}
            </T>
          </View>
        ))}
      </Rise>

      <Rise i={2} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER, marginTop: 22 }}>
        {SHELVES.map((s) => (
          <Chip key={s.id} label={items ? `${s.short} · ${counts[s.id]}` : s.short} on={open === s.id} onPress={() => (tick(), setShelf(s.id), setChosen(true))} />
        ))}
      </Rise>

      <Settled height={400}>
      <View style={{ paddingHorizontal: GUTTER, marginTop: 16, gap: 14 }}>
        {!items ? (
          failed ? (
            <T v="body" color={C.ink2}>
              {f.name}’s shelves couldn’t be reached just now. Try again in a moment.
            </T>
          ) : (
            <ActivityIndicator color={C.ink2} style={{ marginTop: 20 }} />
          )
        ) : !items.length ? (
          <T v="body" color={C.ink2}>
            {`${f.name} keeps their shelves to themselves.`}
          </T>
        ) : !shown.length ? (
          <T v="body" color={C.ink2}>
            Nothing on this shelf yet.
          </T>
        ) : (
          shown.map(({ entry: e, reactions }) => (
            <View key={e.id} style={{ backgroundColor: C.card, borderRadius: R.card, borderWidth: 1, borderColor: C.line, padding: 14, gap: 12 }}>
              <Tap onPress={() => openFriendBook(router, e)} accessibilityRole="button" accessibilityLabel={`${e.book.title}, by ${e.book.authors}`} scale={0.99} style={{ flexDirection: 'row', gap: 14 }}>
                <RefCover b={e.book} width={62} />
                <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
                  <T v="label" numberOfLines={2}>
                    {e.book.title}
                  </T>
                  <T v="meta" color={C.ink2} numberOfLines={1}>
                    {e.book.authors}
                  </T>
                  {e.shelf === 'read' ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {e.rating ? <Stars value={e.rating} size={14} color={C.flame} /> : null}
                      {e.finishedAt ? (
                        <T v="small" color={C.mute}>
                          {new Date(e.finishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </T>
                      ) : null}
                    </View>
                  ) : e.shelf === 'reading' ? (
                    <View style={{ gap: 4, marginTop: 2 }}>
                      <View style={{ height: 4, borderRadius: 2, backgroundColor: C.band, overflow: 'hidden' }}>
                        <View style={{ width: `${Math.min(100, Math.round(e.percent ?? 0))}%`, height: 4, backgroundColor: C.ink }} />
                      </View>
                      <T v="small" color={C.mute}>
                        {`${Math.round(e.percent ?? 0)}% · ${ago(e.updatedAt)}`}
                      </T>
                    </View>
                  ) : (
                    <T v="small" color={C.mute}>
                      {`Added ${ago(e.updatedAt)}`}
                    </T>
                  )}
                </View>
              </Tap>
              {e.review ? (
                <T v="body" color={C.ink2}>
                  {e.review}
                </T>
              ) : null}
              <Reactions owner={f.id} entryId={e.id} list={reactions} />
            </View>
          ))
        )}
      </View>
      </Settled>
    </Page>
  );
}
