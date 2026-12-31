import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { BOOKS, picksFor, todaysLibraries, todaysPick } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { SHELVES, useDiary } from '@/lib/diary';
import type { Entry as DiaryEntry } from '@/lib/diary';
import { useProfile } from '@/lib/profile';
import { dayKey, previewCelebration, useProgress } from '@/lib/progress';
import { useSettings } from '@/lib/settings';
import { accountsOn } from '@/lib/sync';
import { whenShown } from '@/lib/start';
import { finishedIn, longestRun } from '@/lib/stats';
import { Avatar } from '@/ui/avatar';
import { BookCover, BookRow, CollectionCard } from '@/ui/books';
import { tintOf } from '@/ui/cover';
import { ContinueCard, RefCover, SHELF_ICON } from '@/ui/diary';
import { Sudar, sudarCheers, sudarLine, type Minding } from '@/ui/sudar';
import { DayBadges, Ring } from '@/ui/goal';
import { listenTo } from '@/ui/listen';
import { Rise, Tap, tick } from '@/ui/motion';
import { FromYourFeeds } from '@/ui/articles';
import { FriendsButton, FriendsLately } from '@/ui/friends';
import { SummaryShelf } from '@/ui/summary';
import { growUp, useCountUp } from '@/ui/streakFx';
import { NewYearCard } from '@/ui/newYear';
import { Button, Icon, Later, RoundButton, SectionHead, T, TabPage } from '@/ui/parts';
import { C, DARK, F, GUTTER, PLANK, R, fontFor, hasTamil, lift } from '@/ui/theme';

// Home: the reader's own books first, never a feed (Apple Books' Home, with Headway's streak and Blinkist's book of the
// day), in three bands. Yours: the books being read as Continue cards, the streak with Sudar, Your shelves (three
// shelves and the year's goal), friends lately (above Up next, as in Watch Heart: Inigo, 2026-12-20) and Up next. New
// today: your feeds, today's first line. To discover:
// picks from what the reader likes, free audiobooks, key ideas and little libraries. An empty diary asks what they're
// reading in place of the shelves.

/** Good morning, afternoon or evening, by name when the reader has given one and the line has room for it (`room` in
 * letters): a greeting cut short ("Good evening, An…") is worse than one without the name, or none in very large text. */
function greeting(name: string, room: number) {
  const now = new Date();
  const h = now.getHours();
  // The first week of the year is wished here too.
  const part = now.getMonth() === 0 && now.getDate() <= 7 ? 'Happy New Year' : h < 5 ? 'Reading late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = name.trim().split(/\s+/)[0];
  const full = first ? `${part}, ${first}` : part;
  return full.length <= room ? full : part.length <= room ? part : '';
}

export default function Home() {
  const router = useRouter();
  const s = useSettings();
  const { today: minutes, streak, days, done } = useProgress();
  const mine = picksFor(s.langs, s.interests);
  const today = todaysPick(mine, s.interests) ?? BOOKS[0]!;
  const picks = mine.filter((b) => b.id !== today.id).slice(0, 10);
  // Those not in the row just above come first: what a reader likes best is often both.
  const heard = mine.filter((b) => b.audiobook && b.id !== today.id);
  const listen = [...heard.filter((b) => !picks.includes(b)), ...heard.filter((b) => picks.includes(b))].slice(0, 10);
  const collections = todaysLibraries(s.langs, 1);
  const diary = useDiary();
  // The newest ten: a diary brought from Goodreads can have dozens on the go, and each card is a big cover to draw. The
  // rest are on the shelf, a tap below.
  const reading = diary.on('reading').slice(0, 10);
  const year = new Date().getFullYear();
  // What Sudar asks after: a book finished today, else the one being read.
  const ended = diary.on('read').find((e) => e.finishedAt && dayKey(new Date(e.finishedAt)) === dayKey());
  const minding = ended ? { title: ended.book.title, percent: 1, finished: true } : reading[0] ? { title: reading[0].book.title, percent: reading[0].percent } : undefined;
  const upNext = diary.on('want').slice(0, 12);
  const finished = finishedIn(diary.all, new Date(year, 0, 1), new Date(year + 1, 0, 1)).length;
  const { width, fontScale } = useWindowDimensions();
  const me = useProfile();
  // What's left of the line beside the streak, Friends and the photo, in letters of about 7.4 at the phone's own text size.
  const room = Math.floor((width - GUTTER * 2 - 12 - 80 - (accountsOn ? 48 : 0) - 48 - 9 * String(streak).length * fontScale) / (7.4 * fontScale));

  return (
    <TabPage
      title="Home"
      headline={reading.length ? ['Pick up where you', 'left off.'] : diary.all.length ? ['What will you', 'read next?'] : ['Find your next', 'story.']}
      sub={greeting(me.name, room)}
      actions={
        <>
          <DayBadges streak={streak} minutes={minutes} goal={s.dailyMinutes} done={done} onPress={() => router.push('/streak')} onLongPress={previewCelebration} />
          <FriendsButton />
          {me.photo || me.name ? (
            <Tap onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel="You" hitSlop={4} scale={0.92}>
              <Avatar uri={me.photo} name={me.name} size={40} />
            </Tap>
          ) : (
            <RoundButton name="account-circle" label="You" size={28} filled onPress={() => router.push('/profile')} />
          )}
        </>
      }>
      {reading.length ? (
        <Rise i={0} style={{ marginTop: -14 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={reading.length > 1 ? width - GUTTER * 2 - 28 + 12 : undefined}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 0, paddingBottom: 8, gap: 12 }}>
            {reading.map((e) => (
              <ContinueCard key={e.id} e={e} width={reading.length > 1 ? width - GUTTER * 2 - 28 : width - GUTTER * 2} />
            ))}
          </ScrollView>
        </Rise>
      ) : null}

      <View style={{ marginHorizontal: GUTTER, marginTop: reading.length ? 6 : 0 }}>
        <NewYearCard />
      </View>

      <StreakCard streak={streak} minutes={minutes} goal={s.dailyMinutes} done={done} name={me.name} days={days} book={reading[0]} minding={minding} />

      <YourShelves finished={finished} goal={s.goal} empty={!diary.all.length} />

      <FriendsLately i={1} />

      {upNext.length ? (
        <Rise i={1} style={{ marginBottom: 26 }}>
          <SectionHead title="Up next" onPress={() => router.push({ pathname: '/shelf', params: { s: 'want' } })} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 12 }}>
            {upNext.map((e) => (
              <Tap key={e.id} onPress={() => router.push({ pathname: '/entry/[id]', params: { id: e.id } })} accessibilityRole="button" accessibilityLabel={`${e.book.title}, ${e.book.authors}`} scale={0.95}>
                <RefCover b={e.book} width={88} />
              </Tap>
            ))}
          </ScrollView>
        </Rise>
      ) : null}

      <FromYourFeeds i={1} />

      <Rise
        i={1}
        style={{
          backgroundColor: C.band,
          paddingTop: 20,
          paddingBottom: 22,
        }}>
        <SectionHead title="Today’s first line" sub="A free book a day, from what you like. Know it?" />
        <TodayCard b={today} />
      </Rise>

      <Later height={300}>
        <Rise i={2} style={{ marginTop: 26 }}>
          <SectionHead title="Chosen for you" onPress={() => router.push({ pathname: '/kind/[tag]', params: { tag: 'picks', title: 'Chosen for you' } })} />
          <BookRow books={picks} />
        </Rise>
      </Later>

      {listen.length ? (
        <Later height={280}>
          <Rise i={3} style={{ marginTop: 26 }}>
            <SectionHead title="Audiobooks" sub="Free, read by volunteers" onPress={() => router.push({ pathname: '/kind/[tag]', params: { tag: 'audio', title: 'Audiobooks' } })} />
            <BookRow books={listen} width={108} />
          </Rise>
        </Later>
      ) : null}

      <Later height={300}>
        <SummaryShelf i={3} limit={10} />
      </Later>

      <Later height={330}>
        <Rise
          i={4}
          style={{
            backgroundColor: C.band,
            marginTop: 28,
            paddingTop: 20,
            paddingBottom: 22,
          }}>
          <SectionHead title="Little libraries" sub="Hand-picked shelves to wander" onPress={() => router.push('/little-libraries')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: GUTTER,
              paddingTop: 14,
              gap: 12,
            }}>
            {collections.map((c, n) => (
              <CollectionCard key={c.id} c={c} i={n} width={Math.min(330, width - GUTTER * 2 - 24)} />
            ))}
          </ScrollView>
        </Rise>
      </Later>

    </TabPage>
  );
}

/** The streak, the day's second hero: Sudar large, with the days in a row in big numerals and what he says, and this
 * week's minutes as orange bars along the foot (today's in ink while it's still going). A tap opens the streak. */
/** Whether Home's streak card has had its moment since the app opened. */
const streakShown = { done: false };

function StreakCard({ streak, minutes, goal, done, name, days, book, minding }: { streak: number; minutes: number; goal: number; done: boolean; name: string; days: Record<string, number>; book?: DiaryEntry; minding?: Minding }) {
  const router = useRouter();
  const { tails, daysRead } = useProgress();
  const said = sudarLine({ streak, minutes, goal, done, daysRead }, name, minding);
  const { mood } = said;
  // Tapped, Sudar answers shyly (sudar.tsx `boop`) and says something else to keep the reader going, a new line at each tap.
  const [taps, setTaps] = useState(0);
  const cheers = sudarCheers({ streak, minutes, goal, done, daysRead }, longestRun(days), tails, minding);
  const line = taps ? cheers[(taps - 1) % cheers.length]! : said.line;
  // This week, Monday first, as the streak page has it (design review FINDING-025).
  const now = new Date();
  const todayAt = (now.getDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayAt + i);
    return { day: d.toLocaleDateString('en-GB', { weekday: 'narrow' }), m: i <= todayAt ? (days[dayKey(d)] ?? 0) : 0, today: i === todayAt, ahead: i > todayAt };
  });
  const most = Math.max(goal || 15, ...week.map((w) => w.m));
  // The first time Home shows after the app opens, the number counts up and the week's bars grow; after that they're
  // simply there (Home is opened many times a day).
  const [first] = useState(() => !streakShown.done);
  // It waits for the splash to go (the card is drawn behind it), then plays.
  const [go, setGo] = useState(!first);
  useEffect(() => {
    streakShown.done = true;
    if (first) return whenShown(() => setGo(true), 150);
  }, [first]);
  const counted = useCountUp(first && go ? streak : 0, 800);
  return (
    <Rise i={1} style={{ marginHorizontal: GUTTER, marginTop: 14, marginBottom: 26 }}>
      <Tap
        onPress={() => router.push('/streak')}
        accessibilityRole="button"
        accessibilityLabel={`${streak} ${streak === 1 ? 'day' : 'days'} in a row. ${line}`}
        scale={0.98}
        style={{ borderRadius: R.hero, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 16, gap: 12 }}>
        {/* Sudar large beside the day's count and what he says; the week's minutes along the foot. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Sudar size={148} mood={mood} tails={tails} place="home" onPress={() => setTaps((n) => n + 1)} a11y="Sudar. Tap for a word of cheer" />
          <View style={{ flex: 1, gap: 6 }}>
            {/* It grows with the reader's text size, a little less than the words (to 1.5x), so it stays the lead at 200%
                (design review FINDING-024). */}
            <T maxFontSizeMultiplier={1.5} style={{ fontFamily: F.display, fontSize: 40, lineHeight: 42, letterSpacing: -1, color: C.ink }}>
              {(first ? counted : streak).toLocaleString('en-IN')}
              <T style={{ fontFamily: F.italic, fontSize: 20, letterSpacing: 0, color: C.ink }}>{streak === 1 ? ' day' : ' days'}</T>
            </T>
            <T v="body" color={C.ink2} style={{ fontSize: 14, lineHeight: 20 }}>
              {line}
            </T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          {/* The week's spines standing on a shelf: a day read rises by its minutes, a day missed is a low stub, a day to
              come is bare shelf. A quiet week still reads as a shelf waiting (design review FINDING-025). */}
          <View style={{ flex: 1 }} importantForAccessibility="no-hide-descendants">
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 44, paddingHorizontal: 6, borderBottomWidth: 2, borderColor: C.outline }}>
              {week.map((w, i) => (
                <View key={i} style={{ width: 14, alignItems: 'center' }}>
                  {w.ahead ? null : (
                    <Animated.View
                      key={go ? 'go' : 'wait'}
                      entering={first && go ? growUp(i * 60) : undefined}
                      style={{ width: 11, height: w.m ? Math.max(8, Math.round((w.m / most) * 40)) : 5, borderTopLeftRadius: R.pill, borderTopRightRadius: R.pill, transformOrigin: 'bottom', opacity: go ? 1 : 0, backgroundColor: w.m ? (w.today && w.m < goal ? C.ink : C.flame) : C.outline }}
                    />
                  )}
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6, marginTop: 6 }}>
              {week.map((w, i) => (
                <View key={i} style={{ width: 14, alignItems: 'center' }}>
                  <T v="small" color={w.today ? C.ink : C.mute} allowFontScaling={false}>
                    {w.day}
                  </T>
                </View>
              ))}
            </View>
          </View>
          {book ? null : (
            <View style={{ marginBottom: 18 }}>
              <Icon name="chevron-right" size={18} color={C.mute} />
            </View>
          )}
        </View>
      </Tap>
    </Rise>
  );
}

/** Your shelves, right under the streak: the three shelves as three cubbies (a count, the shelf's mark, and its newest
 * covers standing on a plank; blank spines while a shelf is empty), and the year's goal under them. An empty diary
 * shows the question that starts it instead of the cubbies. */
function YourShelves({ finished, goal, empty }: { finished: number; goal: number; empty: boolean }) {
  const router = useRouter();
  const { on, all } = useDiary();
  return (
    <Rise i={1} style={{ marginBottom: 26 }}>
      {empty ? (
        <StartDiary />
      ) : (
        <>
          <SectionHead title="Your shelves" sub={`${all.length.toLocaleString('en-IN')} ${all.length === 1 ? 'book' : 'books'} in your diary`} onPress={() => router.push('/shelf')} />
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, marginTop: 14 }}>
            {SHELVES.map((s) => {
              const list = on(s.id);
              return (
                <Tap
                  key={s.id}
                  onPress={() => router.push({ pathname: '/shelf', params: { s: s.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.label}, ${list.length}`}
                  scale={0.96}
                  style={{ flex: 1, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 12, overflow: 'hidden' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon name={SHELF_ICON[s.id]} size={16} color={list.length ? C.flame : C.mute} filled />
                    {/* One line that shrinks rather than breaking a word in two at large text sizes. */}
                    <T v="metaM" color={C.ink2} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ flexShrink: 1 }}>
                      {s.short}
                    </T>
                  </View>
                  <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontFamily: F.display, fontSize: 32, lineHeight: 38, color: list.length ? C.ink : C.mute, marginTop: 2 }}>
                    {list.length.toLocaleString('en-IN')}
                  </T>
                  {/* The shelf itself: its newest covers, or blank spines, standing on a plank. */}
                  <View style={{ height: 54, marginTop: 4, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants">
                    {list.length
                      ? list.slice(0, 3).map((e, i, a) => (
                          <View key={e.id} style={{ marginLeft: i ? -8 : 0, zIndex: a.length - i, transform: [{ rotate: i === a.length - 1 && a.length > 1 ? '7deg' : '0deg' }, { translateX: i === a.length - 1 && a.length > 1 ? 2 : 0 }] }}>
                            <RefCover b={e.book} width={34} flat />
                          </View>
                        ))
                      : [38, 48, 34].map((h, i) => <View key={i} style={{ width: 11, height: h, marginLeft: i ? 3 : 0, borderRadius: 2, backgroundColor: C.band, transform: [{ rotate: i === 2 ? '9deg' : '0deg' }] }} />)}
                  </View>
                  <View style={{ ...PLANK, marginHorizontal: -4 }} />
                </Tap>
              );
            })}
          </View>
        </>
      )}
      <Tap
        onPress={() => router.push('/goal')}
        accessibilityRole="button"
        scale={0.98}
        style={{ marginHorizontal: GUTTER, marginTop: 10, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {goal ? (
          <Ring done={finished} goal={goal} size={34} stroke={3}>
            <Icon name="flag" size={15} />
          </Ring>
        ) : (
          <Icon name="flag" size={22} color={C.flame} />
        )}
        <View style={{ flex: 1 }}>
          <T v="bodyM">{goal ? `${finished} of ${goal} books in ${new Date().getFullYear()}` : `Set a goal for ${new Date().getFullYear()}`}</T>
          <T v="small" color={C.ink2}>
            {goal ? (finished >= goal ? 'Goal reached. Well read!' : `${goal - finished} to go this year`) : 'How many books will you read this year?'}
          </T>
        </View>
        <Icon name="chevron-right" color={C.mute} />
      </Tap>
    </Rise>
  );
}

/** An empty diary: three blank spines leaning on a plank, and the one question that starts it. */
function StartDiary() {
  const router = useRouter();
  return (
    <View style={{ marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 20, flexDirection: 'row', gap: 18, alignItems: 'center' }}>
      <View style={{ alignItems: 'center' }} importantForAccessibility="no-hide-descendants">
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
          {[
            [56, C.ink],
            [66, C.flame],
            [48, DARK ? '#5A554E' : '#C9C2B8'],
          ].map(([h, c], i) => (
            <View key={i} style={{ width: 16, height: h as number, borderRadius: 3, backgroundColor: c as string, transform: [{ rotate: i === 2 ? '14deg' : '0deg' }], marginLeft: i === 2 ? 6 : 0 }} />
          ))}
        </View>
        <View style={{ ...PLANK, width: 74 }} />
      </View>
      <View style={{ flex: 1, gap: 10 }}>
        <View>
          <T v="cardTitle">What are you reading?</T>
          <T v="meta" color={C.ink2}>
            Put any book on your shelves, free or not, and keep your place.
          </T>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button small label="Add a book" icon="add" onPress={() => router.push('/search')} />
          <Button small kind="outline" label="From Goodreads" onPress={() => router.push('/import')} />
        </View>
      </View>
    </View>
  );
}

/**
 * Today's first line: a small daily ritual of Story Heart's own. The card in the book's colour shows only its opening
 * sentence and asks which book it is, the book lying face down beside it; Reveal turns it over (in 3D, lifted a little
 * as a hand turns a book) with its name. A book with no first line on file
 * shows its title instead.
 */
function TodayCard({ b }: { b: Book }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [shown, setShown] = useState(!b.firstLine);
  const open = () => router.push(`/book/${b.id}`);
  const bg = tintOf(b.art);
  const line = b.firstLine ?? b.title;
  const tamil = hasTamil(line);
  const size = tamil ? 18 : line.length > 110 ? 20 : line.length > 60 ? 23 : 27;
  const t = useSharedValue(shown ? 1 : 0);
  const reveal = () => {
    tick();
    setShown(true);
    t.set(withSpring(1, { duration: 900, dampingRatio: 0.68, reduceMotion: ReduceMotion.System }));
  };
  // The book turns over about its middle: its back until half way, then its cover; lifted and a little nearer at the
  // turn, and settling at the slight angle it rests at.
  const turned = (v: number) => {
    'worklet';
    return (1 - v) * 180;
  };
  const lifted = (v: number) => {
    'worklet';
    return Math.sin(Math.min(1, Math.max(0, v)) * Math.PI);
  };
  const coverIn = useAnimatedStyle(() => {
    const a = turned(t.get());
    return { opacity: a < 90 ? 1 : 0, transform: [{ perspective: 700 }, { translateY: -lifted(t.get()) * 14 }, { rotateY: `${a}deg` }, { rotate: `${6 * t.get()}deg` }, { scale: 1 + lifted(t.get()) * 0.1 }] };
  });
  const backIn = useAnimatedStyle(() => {
    const a = turned(t.get());
    return { opacity: a >= 90 ? 1 : 0, transform: [{ perspective: 700 }, { translateY: -lifted(t.get()) * 14 }, { rotateY: `${a - 180}deg` }, { scale: 1 + lifted(t.get()) * 0.1 }] };
  });
  const nameIn = useAnimatedStyle(() => ({ opacity: t.get(), transform: [{ translateY: (1 - t.get()) * 10 }] }));
  const cw = Math.min(84, width * 0.21);
  return (
    <View style={[{ marginHorizontal: GUTTER, marginTop: 16, borderRadius: R.hero, backgroundColor: bg, overflow: 'hidden', padding: 22 }, lift]}>
      <T style={{ fontFamily: F.display, fontSize: 56, lineHeight: 46, color: 'rgba(255,255,255,0.32)', marginBottom: -6 }} accessibilityElementsHidden importantForAccessibility="no">
        “
      </T>
      <T
        color={C.white}
        accessibilityLabel={b.firstLine ? `Today’s first line: ${line}` : undefined}
        style={{ fontFamily: fontFor(F.serif, line), fontSize: size, lineHeight: Math.round(size * (tamil ? 1.65 : 1.32)), letterSpacing: tamil ? 0 : -0.2 }}>
        {line}
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 20, gap: 14, minHeight: cw * 1.5 }}>
        <View style={{ flex: 1, justifyContent: 'flex-end', gap: 12 }}>
          {shown ? (
            <Animated.View style={nameIn}>
              <T v="label" color={C.white} numberOfLines={2} style={{ fontFamily: fontFor(F.sansBold, b.title) }}>
                {b.title}
              </T>
              <T v="meta" color="rgba(255,255,255,0.75)">{`${b.authorRoman ?? b.author} · free to read and keep`}</T>
            </Animated.View>
          ) : (
            <T v="bodyM" color="rgba(255,255,255,0.85)">
              Which book is it?
            </T>
          )}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {shown ? (
              <>
                <Button small kind="light" label="Read free" icon="menu-book" onPress={open} />
                <RoundButton name="headphones" label={b.audiobook ? 'Listen' : 'Hear it read aloud'} glass filled onPress={() => void listenTo(b, router)} />
              </>
            ) : (
              <Button small kind="light" label="Reveal" icon="menu-book" onPress={reveal} />
            )}
          </View>
        </View>
        <View>
          {/* The book face down: its back in a deeper shade of its colour, a question mark where the title will be. */}
          <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', width: cw, height: Math.round(cw * 1.5), borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }, backIn]}>
            <View style={{ position: 'absolute', left: 6, top: 0, bottom: 0, width: 1.5, backgroundColor: 'rgba(255,255,255,0.16)' }} />
            <T allowFontScaling={false} style={{ fontFamily: F.italic, fontSize: 40, lineHeight: 46, color: 'rgba(255,255,255,0.8)' }}>
              ?
            </T>
          </Animated.View>
          <Animated.View style={coverIn} pointerEvents={shown ? 'auto' : 'none'}>
            <Tap onPress={open} accessibilityRole="link" accessibilityLabel={`Open ${b.roman ?? b.title}`} scale={0.95}>
              <BookCover b={b} width={cw} />
            </Tap>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}
