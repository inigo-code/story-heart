import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { BOOKS, COLLECTIONS, picksFor, todaysPick } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { previewCelebration, useProgress } from '@/lib/progress';
import { useSettings } from '@/lib/settings';
import { BookCover, BookRow, CollectionCard } from '@/ui/books';
import { tintOf } from '@/ui/cover';
import { DayBadges, Week } from '@/ui/goal';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Icon, RoundButton, SectionHead, T, TabPage } from '@/ui/parts';
import { C, F, GUTTER, R, fontFor, hasTamil, lift } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Home: the reader's own books first, never a feed (Apple Books' Home, with Headway's streak and Blinkist's book of the
// day). Until the diary holds books (milestone 1) it opens on today's free book, picks from what the reader likes, free
// audiobooks, collections and the daily reading.

const YEAR = new Date().getFullYear();

export default function Home() {
  const router = useRouter();
  const s = useSettings();
  const { today: minutes, streak, days } = useProgress();
  const mine = picksFor(s.langs, s.interests);
  const today = todaysPick(mine, s.interests) ?? BOOKS[0]!;
  const picks = mine.filter((b) => b.id !== today.id).slice(0, 10);
  const listen = mine.filter((b) => b.audiobook && b.id !== today.id).slice(0, 10);
  const collections = COLLECTIONS.filter((c) => c.books.some((id) => mine.some((b) => b.id === id)));

  return (
    <TabPage
      title="Home"
      actions={
        <>
          <DayBadges streak={streak} minutes={minutes} goal={s.dailyMinutes || 15} onPress={() => router.push('/streak')} onLongPress={previewCelebration} />
          <RoundButton name="account-circle" label="You" size={28} filled onPress={() => router.push('/profile')} />
        </>
      }>
      <Rise
        i={1}
        style={{
          backgroundColor: C.band,
          marginTop: 4,
          paddingTop: 20,
          paddingBottom: 22,
        }}>
        <SectionHead title="Today’s first line" sub="A free book a day, from what you like. Know it?" />
        <TodayCard b={today} />
      </Rise>

      <Rise i={2} style={{ marginTop: 26 }}>
        <SectionHead title="Chosen for you" onPress={() => router.navigate('/library')} />
        <BookRow books={picks} />
      </Rise>

      {listen.length ? (
        <Rise i={3} style={{ marginTop: 26 }}>
          <SectionHead title="Listen free" sub="Audiobooks read by volunteers" onPress={() => router.navigate('/library')} />
          <BookRow books={listen} width={108} />
        </Rise>
      ) : null}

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
                Reading and listening both count. Start a streak today.
              </T>
            </View>
          </View>
          <Week days={days} />
          <Tap
            onPress={() => toast('Goals come with the diary, in the next update', undefined, 'flag')}
            accessibilityRole="button"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              borderTopWidth: 1,
              borderTopColor: C.line,
              paddingTop: 16,
            }}>
            <Icon name="flag" size={22} />
            <T v="bodyM" style={{ flex: 1 }}>{`Set a goal for ${YEAR}`}</T>
            <Icon name="chevron-right" color={C.mute} />
          </Tap>
        </View>
      </Rise>
    </TabPage>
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
                <RoundButton name="headphones" label={b.audiobook ? 'Listen' : 'Hear it read aloud'} glass filled onPress={open} />
              </>
            ) : (
              <Button small kind="light" label="Reveal" icon="auto-awesome" onPress={reveal} />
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
