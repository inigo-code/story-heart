import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { BOOKS, COLLECTIONS, picksFor, todaysPick } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { SHELVES, useDiary } from '@/lib/diary';
import type { Entry as DiaryEntry } from '@/lib/diary';
import { useProfile } from '@/lib/profile';
import { previewCelebration, useProgress } from '@/lib/progress';
import { useSettings } from '@/lib/settings';
import { finishedIn } from '@/lib/stats';
import { Avatar } from '@/ui/avatar';
import { BookCover, BookRow, CollectionCard } from '@/ui/books';
import { tintOf } from '@/ui/cover';
import { ContinueCard, RefCover, SHELF_ICON, artOf, openContinue } from '@/ui/diary';
import { Ember, emberLine } from '@/ui/ember';
import { DayBadges, Ring, Week } from '@/ui/goal';
import { listenTo } from '@/ui/listen';
import { Rise, Tap, tick } from '@/ui/motion';
import { FriendsLately } from '@/ui/friends';
import { SummaryShelf } from '@/ui/summary';
import { Button, Icon, Later, RoundButton, SectionHead, T, TabPage } from '@/ui/parts';
import { C, DARK, F, GUTTER, PLANK, R, fontFor, hasTamil, lift } from '@/ui/theme';

// Home: the reader's own books first, never a feed (Apple Books' Home, with Headway's streak and Blinkist's book of the
// day). The books being read lead, as Continue cards; then the three shelves; then today's free book, picks from what
// the reader likes, free audiobooks, collections and the daily reading. An empty diary asks what they're reading.

const YEAR = new Date().getFullYear();

/** Good morning, afternoon or evening, by name when the reader has given one. */
function greeting(name: string) {
  const h = new Date().getHours();
  const part = h < 5 ? 'Reading late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = name.trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}

export default function Home() {
  const router = useRouter();
  const s = useSettings();
  const { today: minutes, streak, days } = useProgress();
  const mine = picksFor(s.langs, s.interests);
  const today = todaysPick(mine, s.interests) ?? BOOKS[0]!;
  const picks = mine.filter((b) => b.id !== today.id).slice(0, 10);
  const listen = mine.filter((b) => b.audiobook && b.id !== today.id).slice(0, 10);
  const collections = COLLECTIONS.filter((c) => c.books.some((id) => mine.some((b) => b.id === id)));
  const diary = useDiary();
  const reading = diary.on('reading');
  const finished = finishedIn(diary.all, new Date(YEAR, 0, 1), new Date(YEAR + 1, 0, 1)).length;
  const { width } = useWindowDimensions();
  const me = useProfile();

  return (
    <TabPage
      title="Home"
      tint={reading[0] ? tintOf(artOf(reading[0].book)) : undefined}
      sub={greeting(me.name)}
      actions={
        <>
          <DayBadges streak={streak} minutes={minutes} goal={s.dailyMinutes || 15} onPress={() => router.push('/streak')} onLongPress={previewCelebration} />
          {me.photo || me.name ? (
            <Tap onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel="You" hitSlop={4} scale={0.92}>
              <Avatar uri={me.photo} name={me.name} size={40} />
            </Tap>
          ) : (
            <RoundButton name="account-circle" label="You" size={28} filled onPress={() => router.push('/profile')} />
          )}
        </>
      }>
      <EmberSays streak={streak} minutes={minutes} goal={s.dailyMinutes || 15} name={me.name} book={reading[0]} />
      {reading.length ? (
        <Rise i={0} style={{ marginTop: 4, marginBottom: 26 }}>
          <SectionHead title="Continue" onPress={() => router.push({ pathname: '/shelf', params: { s: 'reading' } })} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={reading.length > 1 ? width - GUTTER * 2 - 28 + 12 : undefined}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 8, gap: 12 }}>
            {reading.map((e) => (
              <ContinueCard key={e.id} e={e} width={reading.length > 1 ? width - GUTTER * 2 - 28 : width - GUTTER * 2} />
            ))}
          </ScrollView>
        </Rise>
      ) : null}

      {diary.all.length ? <Shelves /> : <StartDiary />}

      <Rise
        i={1}
        style={{
          backgroundColor: C.band,
          marginTop: 26,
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
          <SectionHead title="Little libraries" sub="Hand-picked shelves to wander" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: GUTTER,
              paddingTop: 14,
              gap: 12,
            }}>
            {collections.map((c) => (
              <CollectionCard key={c.id} c={c} />
            ))}
          </ScrollView>
        </Rise>
      </Later>

      <FriendsLately i={5} />

      <Later height={320}>
        <Rise i={5} style={{ marginTop: 26, paddingHorizontal: GUTTER }}>
          <T v="section" accessibilityRole="header">
            Your reading
          </T>
          <View
            style={{
              marginTop: 14,
              borderRadius: R.card,
              borderWidth: 1,
              borderColor: C.line,
              padding: 18,
              gap: 18,
            }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: C.flameSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Icon name="local-fire-department" size={24} color={C.flame} filled />
              </View>
              <View style={{ flex: 1 }}>
                <T v="label">{s.dailyMinutes ? `${s.dailyMinutes} minutes a day` : 'Read a little every day'}</T>
                <T v="meta" color={C.ink2}>
                  {`Reading and listening both count. ${streak > 1 ? `${streak.toLocaleString('en-IN')} days in a row.` : minutes > 0 ? 'Come back tomorrow to start a streak.' : 'Start a streak today.'}`}
                </T>
              </View>
            </View>
            <Week days={days} />
            <Tap
              onPress={() => router.push('/goal')}
              accessibilityRole="button"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                borderTopWidth: 1,
                borderTopColor: C.line,
                paddingTop: 16,
              }}>
              {s.goal ? (
                <Ring done={finished} goal={s.goal} size={30} stroke={3}>
                  <Icon name="flag" size={14} />
                </Ring>
              ) : (
                <Icon name="flag" size={22} />
              )}
              <T v="bodyM" style={{ flex: 1 }}>{s.goal ? `${finished} of ${s.goal} books in ${YEAR}` : `Set a goal for ${YEAR}`}</T>
              <Icon name="chevron-right" color={C.mute} />
            </Tap>
          </View>
        </Rise>
      </Later>
    </TabPage>
  );
}

/** Ember, the streak's flame, says where today stands, and a tap does what it asks: back into the book being read
 * (the streak badge beside the title is the way to the streak), or to the library for a first book. */
function EmberSays({ streak, minutes, goal, name, book }: { streak: number; minutes: number; goal: number; name: string; book?: DiaryEntry }) {
  const router = useRouter();
  const { mood, line } = emberLine(streak, minutes, goal, name);
  const act = book ? 'Read' : 'Find a book';
  // Library is a tab: `navigate` switches to it (a push laid a second set of tabs over Home at each tap).
  const go = () => (book ? openContinue(router as never, book) : router.navigate('/library'));
  return (
    <Tap onPress={go} accessibilityRole="button" accessibilityLabel={`Ember: ${line} ${book ? `Read ${book.book.title}` : 'Find a book'}`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingHorizontal: GUTTER, marginTop: -14, marginBottom: 24 }}>
      <Ember size={62} mood={mood} lit={mood !== 'asleep'} />
      <View style={{ flex: 1, marginBottom: 10 }}>
        {/* The bubble's tail, a turned square under its left edge. */}
        <View style={{ position: 'absolute', left: -5, bottom: 12, width: 14, height: 14, backgroundColor: C.card, borderLeftWidth: 1, borderBottomWidth: 1, borderColor: C.line, transform: [{ rotate: '45deg' }] }} />
        <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12, marginLeft: 2 }}>
          <T v="body" style={{ fontSize: 15.5, lineHeight: 21 }}>
            {line}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 2 }}>
            <T v="label" numberOfLines={1} style={{ fontSize: 14, flexShrink: 1 }}>
              {book ? `${act} ${book.book.title}` : act}
            </T>
            <Icon name="chevron-right" size={18} color={C.ink} />
          </View>
        </View>
      </View>
    </Tap>
  );
}

/** The three shelves as three book-ends: a count, the shelf's mark, and the newest covers peeking out. */
function Shelves() {
  const router = useRouter();
  const { on } = useDiary();
  return (
    <Rise i={1} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER }}>
      {SHELVES.map((s) => {
        const list = on(s.id);
        return (
          <Tap
            key={s.id}
            onPress={() => router.push({ pathname: '/shelf', params: { s: s.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${s.label}, ${list.length}`}
            scale={0.96}
            style={{ flex: 1, minHeight: 118, borderRadius: R.card, borderWidth: 1, borderColor: C.line, padding: 12, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ flexShrink: 1, fontFamily: F.display, fontSize: 32, lineHeight: 36, color: C.ink }}>
                {list.length.toLocaleString('en-IN')}
              </T>
              <Icon name={SHELF_ICON[s.id]} size={18} color={list.length ? C.flame : C.mute} filled />
            </View>
            {/* One line that shrinks rather than breaking a word in two at large text sizes. */}
            <T v="metaM" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ marginTop: 2 }}>
              {s.short}
            </T>
            {/* The newest covers peek over the card's foot, under the label. */}
            <View pointerEvents="none" style={{ position: 'absolute', right: -4, bottom: -18, flexDirection: 'row' }} importantForAccessibility="no-hide-descendants">
              {list.slice(0, 2).map((e, i) => (
                <View key={e.id} style={{ marginLeft: -14, transform: [{ rotate: `${i ? 8 : -4}deg` }], opacity: 0.95 }}>
                  <RefCover b={e.book} width={30} flat />
                </View>
              ))}
            </View>
          </Tap>
        );
      })}
    </Rise>
  );
}

/** An empty diary: three blank spines leaning on a plank, and the one question that starts it. */
function StartDiary() {
  const router = useRouter();
  return (
    <Rise i={0} style={{ marginHorizontal: GUTTER, marginTop: 4, borderRadius: R.hero, borderWidth: 1, borderColor: C.line, padding: 20, flexDirection: 'row', gap: 18, alignItems: 'center' }}>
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
        <Button small label="Add a book" icon="add" style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/search')} />
      </View>
    </Rise>
  );
}

/**
 * Today's first line: a small daily ritual of Story Heart's own. The card in the book's colour shows only its opening
 * sentence and asks which book it is; Reveal swings the cover in with its name. A book with no first line on file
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
  const size = tamil ? 18 : line.length > 110 ? 19 : line.length > 60 ? 22 : 26;
  const t = useSharedValue(shown ? 1 : 0);
  const reveal = () => {
    tick();
    setShown(true);
    t.set(withSpring(1, { damping: 12, stiffness: 120, reduceMotion: ReduceMotion.System }));
  };
  const coverIn = useAnimatedStyle(() => ({ opacity: t.get(), transform: [{ translateX: (1 - t.get()) * 60 }, { rotate: `${8 - t.get() * 2}deg` }] }));
  const nameIn = useAnimatedStyle(() => ({ opacity: t.get(), transform: [{ translateY: (1 - t.get()) * 10 }] }));
  const cw = Math.min(84, width * 0.21);
  return (
    <View style={[{ marginHorizontal: GUTTER, marginTop: 16, borderRadius: R.hero, backgroundColor: bg, overflow: 'hidden', padding: 22 }, lift]}>
      <T style={{ fontFamily: F.display, fontSize: 64, lineHeight: 52, color: 'rgba(255,255,255,0.32)', marginBottom: -6 }} accessibilityElementsHidden importantForAccessibility="no">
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
        <Animated.View style={coverIn} pointerEvents={shown ? 'auto' : 'none'}>
          <Tap onPress={open} accessibilityRole="link" accessibilityLabel={`Open ${b.roman ?? b.title}`} scale={0.95}>
            <BookCover b={b} width={cw} />
          </Tap>
        </Animated.View>
      </View>
    </View>
  );
}
