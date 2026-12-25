// Plain React in this file: it reads the friends' store while drawing (friendById, cheered, commentCount and the like),
// and the React Compiler would keep the first answers, so a cheer or a count would change and the page wouldn't.
'use no memo';

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { SHELVES, useDiary } from '@/lib/diary';
import type { BookRef, Shelf } from '@/lib/diary';
import { canReport, friendById, friendLikes, friendQuotes, keptLikes, keptQuotes, listeningOf, percentOfFriend, profileOf, friendShelf, keptShelf, removeFriend, streakFor, useFriends, weekMinutes } from '@/lib/friends';
import type { Friend, FriendQuote, ShelfItem } from '@/lib/friends';
import { badgeOf, titleFor } from '@/lib/growth';
import { firstOf } from '@/lib/names';
import { ago } from '@/ui/articles';
import { RefCover } from '@/ui/diary';
import { Flame } from '@/ui/flame';
import { BadgeCase } from '@/ui/badges';
import { Favourites } from '@/ui/favs';
import { LikedRow, likedRows } from '@/ui/likes';
import { CheerButton, CommentButton, FriendFace, Reactions, openFriendBook } from '@/ui/friends';
import { quotePlace } from '@/ui/quote';
import { refTint } from '@/ui/refCover';
import { useLive } from '@/ui/live';
import { Stars } from '@/ui/log';
import { openMenu } from '@/ui/menu';
import { Rise, Tap, tick } from '@/ui/motion';
import { Shimmer } from '@/ui/podcast';
import { Button, Chip, Empty, Icon, Page, RoundButton, SectionHead, Settled, T } from '@/ui/parts';
import { FriendBadge } from '@/ui/premium';
import { safetyItems } from '@/ui/safety';
import { openRef } from '@/ui/together';
import { C, F, GUTTER, R, fontFor, hasTamil } from '@/ui/theme';
import { toast } from '@/ui/toast';

// A friend: their face and line, what you can do for them, their streak, books this year and minutes this week, their
// favourites and badges, the books you've both read, then their shelves (as they share them), each book with its rating,
// review, reactions and comments, and beside them their shared quotes and liked books.

/** How many liked books are drawn at first, and by each Show more: ten rows. */
const LIKED_AT_ONCE = 30;

export default function FriendPage() {
  const { id, show } = useLocalSearchParams<{ id: string; show?: string }>();
  const router = useRouter();
  const { more } = useFriends();
  const f = friendById(id);
  const [items, setItems] = useState<ShelfItem[] | undefined>(() => keptShelf(id));
  const [failed, setFailed] = useState(false);
  const [shelf, setShelf] = useState<Shelf | 'quotes' | 'liked'>(show === 'quotes' ? 'quotes' : 'reading');
  const [chosen, setChosen] = useState(show === 'quotes');
  // Their shared quotes, asked for when that shelf is first opened.
  const [quotes, setQuotes] = useState<FriendQuote[] | undefined>(() => keptQuotes(id));
  // Their liked books, when they share them. Nothing is said of them otherwise.
  const [likes, setLikes] = useState<BookRef[]>(() => keptLikes(id) ?? []);
  const [room, setRoom] = useState(LIKED_AT_ONCE);
  const wantQuotes = chosen && shelf === 'quotes';
  useEffect(() => {
    let live = true;
    if (wantQuotes)
      friendQuotes(id).then(
        (q) => live && setQuotes(q),
        () => live && setQuotes((q) => q ?? []),
      );
    return () => {
      live = false;
    };
  }, [id, wantQuotes]);

  // Asked again on coming back to the page: what they've since hidden goes, and what they've read comes.
  useLive(
    () => {
      friendShelf(id).then(
        (r) => (setItems(r), setFailed(false)),
        () => setFailed(true),
      );
      friendLikes(id).then(setLikes, () => {});
    },
    id,
    60_000,
  );

  if (!f) {
    return (
      <Page>
        <Empty art={<Icon name="person-off" size={44} color={C.ink2} />} title="Not a friend any more" line="You’re no longer friends, or they couldn’t be found." actions={<Button label="Back" onPress={() => router.back()} />} />
      </Page>
    );
  }

  const streak = streakFor(f.days, f.daily);
  const listening = listeningOf(f.id);
  const counts = Object.fromEntries(SHELVES.map((s) => [s.id, (items ?? []).filter((x) => x.entry.shelf === s.id).length])) as Record<Shelf, number>;
  // The first shelf with books on it, until one is chosen.
  const open: Shelf | 'quotes' | 'liked' = chosen && (shelf !== 'liked' || likes.length) ? shelf : counts.reading ? 'reading' : counts.read ? 'read' : counts.want ? 'want' : items && likes.length ? 'liked' : 'reading';
  const shown = (items ?? [])
    .filter((x) => x.entry.shelf === open)
    .sort((a, b) => (open === 'read' ? (b.entry.finishedAt ?? 0) - (a.entry.finishedAt ?? 0) : b.entry.updatedAt - a.entry.updatedAt));

  const p = profileOf(f.id);
  const short = firstOf(f.name);
  // Their badges, the ones they wear first, then the latest.
  const won = Object.entries(p.badges?.won ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([b]) => b);
  const worn = (p.badges?.worn ?? []).filter((b) => won.includes(b));
  const front = [...worn, ...won.filter((b) => !worn.includes(b))].map(badgeOf).filter((b) => !!b).slice(0, 3);
  const title = titleFor(won.length);
  const since = new Date(f.since);
  const about = [Number.isNaN(since.getTime()) ? null : `Friends since ${since.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`, p.common ? `${p.common} ${p.common === 1 ? 'friend' : 'friends'} in common` : null].filter(Boolean).join(' · ');

  const menu = () =>
    openMenu(f.name, [
      {
        icon: 'person-remove',
        label: 'Remove friend',
        onPress: () =>
          openMenu(
            `Remove ${f.name}?`,
            [
              {
                icon: 'person-remove',
                label: `Remove ${short}`,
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
              { icon: 'close', label: 'Not now', onPress: () => {} },
            ],
            `Neither of you will see the other’s shelves, and what you’re reading together ends. ${short} isn’t told. To be friends again, one of you adds the other.`,
          ),
      },
      ...(canReport() ? safetyItems({ person: f.id, kind: 'person' }, f.name, { report: `Report ${short}`, title: `Report ${f.name}` }, { blocked: () => router.back() }) : []),
    ]);

  const stats = [
    f.days ? { n: String(streak), label: 'day streak', flame: true } : null,
    // None may only mean they keep their shelves to themselves, so nothing is said of it.
    f.readYear ? { n: String(f.readYear), label: f.readYear === 1 ? 'book this year' : 'books this year' } : null,
    f.days ? { n: String(weekMinutes(f.days)), label: 'min this week' } : null,
  ].filter((x): x is { n: string; label: string; flame?: boolean } => !!x);

  return (
    <Page barTitle={f.name} actions={<RoundButton name="more-horiz" label="More" onPress={menu} />} onRefresh={() => (friendLikes(id).then(setLikes, () => {}), friendShelf(id)).then((r) => (setItems(r), setFailed(false)), () => setFailed(!items))}>
      <Rise i={0} style={{ alignItems: 'center', gap: 8, paddingHorizontal: GUTTER }}>
        <FriendFace f={f} size={104} ring={streak ? C.flame : undefined} />
        {/* The full width, centred: fitted to its words, Android can drop the last of them. */}
        <T v="title" style={{ alignSelf: 'stretch', textAlign: 'center', marginTop: 6 }}>
          {f.name}
        </T>
        <FriendBadge id={f.id} style={{ alignSelf: 'center' }} />
        {title ? (
          <T style={{ fontFamily: F.italic, fontSize: 20, lineHeight: 26, letterSpacing: 0, color: C.flame, alignSelf: 'stretch', textAlign: 'center', marginTop: -4 }}>{title}</T>
        ) : null}
        {f.bio ? (
          <T v="body" color={C.ink2} style={{ textAlign: 'center' }}>
            {f.bio}
          </T>
        ) : null}
        {listening ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
            <Icon name="headphones" size={16} color={C.ink2} />
            <T v="meta" color={C.ink2} numberOfLines={1} style={{ flexShrink: 1 }}>
              {`Listening to ${listening.title} · ${listening.show}`}
            </T>
          </View>
        ) : null}
        {about ? (
          <T v="small" color={C.mute} style={{ textAlign: 'center' }}>
            {about}
          </T>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 8 }}>
          {more ? <CheerButton id={f.id} about="hello" label="Say hello" done="Hello said" emoji="👋" /> : null}
          <Button small kind="outline" icon="send" label="Send a book" onPress={() => (tick(), router.push({ pathname: '/favourite', params: { kind: 'send', to: f.id } }))} />
        </View>
      </Rise>

      <Rise i={1} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, marginTop: stats.length ? 20 : 0 }}>
        {stats.map((x) => (
          <View key={x.label} style={{ flex: 1, backgroundColor: x.flame && streak ? C.flameSoft : C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, paddingVertical: 14, alignItems: 'center', gap: 2 }}>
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

      {p.favs ? (
        <Rise i={2}>
          <Favourites f={p.favs} of={short} style={{ marginTop: 28 }} />
        </Rise>
      ) : null}

      {front.length ? (
        <Rise i={2} style={{ marginTop: 28 }}>
          <BadgeCase badges={front} count={won.length} whose={short} friend={more ? f.id : undefined} onAll={won.length > 3 ? () => router.push({ pathname: '/badges', params: { of: f.id } }) : undefined} />
        </Rise>
      ) : null}

      <BothRead items={items} f={f} short={short} />

      <Rise i={2} style={{ marginTop: 28 }}>
        <SectionHead title="Their shelves" />
      </Rise>
      <Rise i={2} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER, marginTop: 12 }}>
        {SHELVES.map((s) => (
          <Chip key={s.id} label={items?.length ? `${s.short} · ${counts[s.id]}` : s.short} on={open === s.id} onPress={() => (tick(), setShelf(s.id), setChosen(true))} />
        ))}
        <Chip label={quotes ? `Quotes · ${quotes.length}` : 'Quotes'} on={open === 'quotes'} onPress={() => (tick(), setShelf('quotes'), setChosen(true))} />
        {likes.length ? <Chip label={`Liked · ${likes.length}`} on={open === 'liked'} onPress={() => (tick(), setShelf('liked'), setChosen(true))} /> : null}
      </Rise>

      <Settled height={400}>
      {open === 'liked' ? (
        <View key="liked">
          {likedRows(likes.slice(0, room)).map((r, n) => (
            <LikedRow key={r[0]!.key} books={r} n={n} onOpen={(b) => openRef(router, b)} />
          ))}
          {likes.length > room ? <Button kind="outline" label="Show more" onPress={() => (tick(), setRoom(room + LIKED_AT_ONCE))} style={{ marginHorizontal: GUTTER, marginTop: 26 }} /> : null}
        </View>
      ) : (
      <View style={{ paddingHorizontal: GUTTER, marginTop: 16, gap: 14 }}>
        {open === 'quotes' ? (
          !quotes ? (
            <QuotesSkeleton />
          ) : !quotes.length ? (
            <T v="body" color={C.ink2}>
              {`${f.name} hasn’t shared any quotes yet.`}
            </T>
          ) : (
            quotes.map((q) => <SharedQuote key={q.id} q={q} />)
          )
        ) : !items ? (
          failed ? (
            <T v="body" color={C.ink2}>
              {f.name}’s shelves couldn’t be reached just now. Try again in a moment.
            </T>
          ) : (
            <ShelfSkeleton />
          )
        ) : !items.length ? (
          <T v="body" color={C.ink2}>
            {`Nothing to see on ${short}’s shelves yet.`}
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
                      <View style={{ height: 4, borderRadius: R.pill, backgroundColor: C.band, overflow: 'hidden' }}>
                        <View style={{ width: `${percentOfFriend(e)}%`, height: 4, backgroundColor: C.ink }} />
                      </View>
                      <T v="small" color={C.mute}>
                        {`${percentOfFriend(e)}% · ${ago(e.updatedAt)}`}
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
                <T justify v="body" color={C.ink2}>
                  {e.review}
                </T>
              ) : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ flex: 1 }}>
                  <Reactions owner={f.id} entryId={e.id} list={reactions} />
                </View>
                <CommentButton owner={f.id} entryId={e.id} review={!!e.review} />
              </View>
            </View>
          ))
        )}
      </View>
      )}
      </Settled>
    </Page>
  );
}

/** The books you've both finished, with your stars and theirs: something to talk about. Nothing when there are none. */
function BothRead({ items, f, short }: { items: ShelfItem[] | undefined; f: Friend; short: string }) {
  const router = useRouter();
  const { get } = useDiary();
  const both = (items ?? []).flatMap(({ entry: e }) => {
    const mine = e.shelf === 'read' ? get(e.book.key) : undefined;
    return mine?.shelf === 'read' ? [{ e, mine }] : [];
  });
  if (!both.length) return null;
  return (
    <Rise i={2} style={{ marginTop: 28 }}>
      <SectionHead title="You’ve both read" sub={both.length === 1 ? 'One book in common' : `${both.length} books in common`} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 16 }}>
        {both.slice(0, 20).map(({ e, mine }) => (
          <Tap
            key={e.id}
            onPress={() => router.push({ pathname: '/entry/[id]', params: { id: mine.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${e.book.title}. You ${mine.rating ? `gave it ${mine.rating} stars` : 'read it'}, ${f.name} ${e.rating ? `gave it ${e.rating}` : 'read it'}`}
            scale={0.97}
            style={{ width: 124, gap: 8 }}>
            <RefCover b={e.book} width={124} />
            <View style={{ gap: 3 }}>
              {(
                [
                  ['You', mine.rating],
                  [short, e.rating],
                ] as const
              ).map(([who, stars], i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <T v="small" color={C.ink2} numberOfLines={1} style={{ flex: 1 }}>
                    {who}
                  </T>
                  {stars ? <Stars value={stars} size={11} color={C.flame} /> : <T v="small" color={C.mute}>Read</T>}
                </View>
              ))}
            </View>
          </Tap>
        ))}
      </ScrollView>
    </Rise>
  );
}

/** Their books on the way, the shape of the cards that take their place. */
function ShelfSkeleton() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ backgroundColor: C.card, borderRadius: R.card, borderWidth: 1, borderColor: C.line, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Shimmer width={62} height={93} radius={6} onCard />
          <View style={{ flex: 1, gap: 10 }}>
            <Shimmer width={i % 2 ? '64%' : '86%'} height={14} radius={6} onCard />
            <Shimmer width="48%" height={12} radius={6} onCard />
            <Shimmer width="34%" height={10} radius={6} onCard />
          </View>
        </View>
      ))}
    </>
  );
}

/** Their quotes on the way: the same slips of paper, the lines still to come. */
function QuotesSkeleton() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ borderRadius: R.card, backgroundColor: C.paper, overflow: 'hidden', paddingLeft: 22, paddingRight: 18, paddingVertical: 20, gap: 12 }}>
          <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: C.line }} />
          <Shimmer width="96%" height={15} radius={6} onCard />
          <Shimmer width={i % 2 ? '52%' : '74%'} height={15} radius={6} onCard />
          <Shimmer width="40%" height={11} radius={6} onCard />
        </View>
      ))}
    </>
  );
}

/** A line a friend kept and shared: the slip of paper of Quotes, without their note (that stays theirs). */
function SharedQuote({ q }: { q: FriendQuote }) {
  const tint = refTint(q.book);
  const tamil = hasTamil(q.text);
  const size = tamil ? 18 : q.text.length > 220 ? 18 : 20;
  return (
    <View style={{ borderRadius: R.card, backgroundColor: C.paper, overflow: 'hidden', paddingLeft: 22, paddingRight: 18, paddingVertical: 16, gap: 10 }}>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: tint }} />
      <T style={{ fontFamily: fontFor(F.serif, q.text), fontSize: size, lineHeight: Math.round(size * (tamil ? 1.7 : 1.38)), color: C.ink }} selectable>
        {`“${q.text}”`}
      </T>
      <T v="meta" color={C.ink2} numberOfLines={1}>
        {[q.book.title, quotePlace(q.page)].filter(Boolean).join(' · ')}
      </T>
    </View>
  );
}
