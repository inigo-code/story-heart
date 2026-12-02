import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";

import { BOOKS, COLLECTIONS, picksFor, todaysPick } from "@/lib/catalog";
import type { Book } from "@/lib/catalog";
import { previewCelebration, useProgress } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { BookCover, BookRow, CollectionCard } from "@/ui/books";
import { tintOf } from "@/ui/cover";
import { DayBadges, Week } from "@/ui/goal";
import { Rise, Tap, TapCard } from "@/ui/motion";
import { Button, Icon, RoundButton, SectionHead, T, TabPage } from "@/ui/parts";
import { C, F, GUTTER, R, fontFor, hasTamil, lift } from "@/ui/theme";
import { toast } from "@/ui/toast";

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
  const listen = mine
    .filter((b) => b.audiobook && b.id !== today.id)
    .slice(0, 10);
  const collections = COLLECTIONS.filter((c) =>
    c.books.some((id) => mine.some((b) => b.id === id)),
  );

  return (
    <TabPage
      title="Home"
      actions={
        <>
          <DayBadges
            streak={streak}
            minutes={minutes}
            goal={s.dailyMinutes || 15}
            onPress={() => router.push("/streak")}
            onLongPress={previewCelebration}
          />
          <RoundButton
            name="account-circle"
            label="You"
            size={28}
            filled
            onPress={() => router.push("/profile")}
          />
        </>
      }
    >
      <Rise
        i={1}
        style={{
          backgroundColor: C.band,
          marginTop: 4,
          paddingTop: 20,
          paddingBottom: 22,
        }}
      >
        <SectionHead
          title="Today’s free book"
          sub="A new one every day, picked from what you like"
        />
        <TodayCard b={today} />
      </Rise>

      <Rise i={2} style={{ marginTop: 26 }}>
        <SectionHead
          title="Picked for you"
          onPress={() => router.navigate("/library")}
        />
        <BookRow books={picks} />
      </Rise>

      {listen.length ? (
        <Rise i={3} style={{ marginTop: 26 }}>
          <SectionHead
            title="Listen free"
            sub="Audiobooks read by volunteers"
            onPress={() => router.navigate("/library")}
          />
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
        }}
      >
        <SectionHead title="More to explore" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: GUTTER,
            paddingTop: 14,
            gap: 12,
          }}
        >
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
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: C.flameSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon
                name="local-fire-department"
                size={24}
                color={C.flame}
                filled
              />
            </View>
            <View style={{ flex: 1 }}>
              <T v="label">
                {s.dailyMinutes
                  ? `${s.dailyMinutes} minutes a day`
                  : "Read a little every day"}
              </T>
              <T v="meta" color={C.ink2}>
                Reading and listening both count. Start a streak today.
              </T>
            </View>
          </View>
          <Week days={days} />
          <Tap
            onPress={() =>
              toast(
                "Goals come with the diary, in the next update",
                undefined,
                "flag",
              )
            }
            accessibilityRole="button"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              borderTopWidth: 1,
              borderTopColor: C.line,
              paddingTop: 16,
            }}
          >
            <Icon name="flag" size={22} />
            <T v="bodyM" style={{ flex: 1 }}>{`Set a goal for ${YEAR}`}</T>
            <Icon name="chevron-right" color={C.mute} />
          </Tap>
        </View>
      </Rise>
    </TabPage>
  );
}

/** The cover tips into place with a spring when the card appears, as if set down on a table. */
function TippedCover({ b, width }: { b: Book; width: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withDelay(
        350,
        withSpring(1, {
          damping: 11,
          stiffness: 120,
          reduceMotion: ReduceMotion.System,
        }),
      ),
    );
  }, [t]);
  const a = useAnimatedStyle(() => ({
    transform: [
      { translateY: (1 - t.get()) * 40 },
      { rotate: `${t.get() * 6}deg` },
      { translateX: 6 },
    ],
  }));
  return (
    <Animated.View style={[{ paddingTop: 22, paddingRight: 18 }, a]}>
      <BookCover b={b} width={width} />
    </Animated.View>
  );
}

/** Today's free book as one bold card in the book's own colour, its cover tipped out of the corner (Headway's daily read). */
function TodayCard({ b }: { b: Book }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const open = () => router.push(`/book/${b.id}`);
  const bg = tintOf(b.art);
  const cw = Math.min(118, width * 0.3);
  const name = b.roman && hasTamil(b.title) ? b.title : b.title;
  return (
    <TapCard
      onPress={open}
      accessibilityLabel={`Today’s free book: ${b.roman ?? b.title}, ${b.authorRoman ?? b.author}`}
      style={[
        {
          marginHorizontal: GUTTER,
          marginTop: 16,
          height: 222,
          borderRadius: R.hero,
          backgroundColor: bg,
          overflow: "hidden",
          flexDirection: "row",
        },
        lift,
      ]}
    >
      <View
        pointerEvents="box-none"
        style={{ flex: 1, padding: 20, paddingRight: 8 }}
      >
        <View pointerEvents="none">
          <T
            numberOfLines={3}
            color={C.white}
            style={{
              fontFamily: fontFor(F.cover, name),
              fontSize: hasTamil(name) ? 21 : 27,
              lineHeight: hasTamil(name) ? 31 : 28,
              letterSpacing: hasTamil(name) ? 0 : -0.6,
            }}
          >
            {name}
          </T>
          <T v="meta" color="rgba(255,255,255,0.78)" style={{ marginTop: 6 }}>
            {`${b.authorRoman ?? b.author} · ${b.parts}`}
          </T>
        </View>
        <View pointerEvents="none" style={{ flex: 1 }} />
        <View pointerEvents="box-none" style={{ flexDirection: "row", gap: 8 }}>
          <Button
            small
            kind="light"
            label="Read free"
            icon="menu-book"
            onPress={open}
          />
          <RoundButton
            name="headphones"
            label={b.audiobook ? "Listen" : "Hear it read aloud"}
            glass
            filled
            onPress={open}
          />
        </View>
      </View>
      <View pointerEvents="none">
        <TippedCover b={b} width={cw} />
      </View>
    </TapCard>
  );
}
