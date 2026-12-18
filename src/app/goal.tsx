import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";

import { useDiary } from "@/lib/diary";
import { setSettings, useSettings } from "@/lib/settings";
import { finishedIn, goalPace } from "@/lib/stats";
import { Ring } from "@/ui/goal";
import { Rise, Tap, tick } from "@/ui/motion";
import { Button, Chip, Page, RoundButton, SectionHead, T } from "@/ui/parts";
import { RefCover } from "@/ui/refCover";
import { C, F, GUTTER } from "@/ui/theme";

// The yearly goal: how many books the reader means to finish this year, and how it stands. A goal is a nudge, never a
// verdict: behind pace reads as what's left, not as a failure.

const PRESETS = [6, 12, 24, 52];

export default function Goal() {
  const router = useRouter();
  const s = useSettings();
  const { all } = useDiary();
  const now = new Date();
  const year = now.getFullYear();
  const done = finishedIn(all, new Date(year, 0, 1), new Date(year + 1, 0, 1));
  const goal = s.goal;
  const pace = goalPace(goal, done.length, now);
  const set = (n: number) => {
    tick();
    setSettings({ goal: Math.max(0, Math.min(365, n)) });
  };

  const days = pace.daysLeft === 1 ? "one day" : `${pace.daysLeft} days`;
  // More than a book every four days from here: counting down would only be a verdict.
  const far = pace.left > 2 && pace.left * 4 > pace.daysLeft;
  const line = !goal
    ? "Pick a number of books for the year. Every book you finish counts, read or heard."
    : done.length >= goal
      ? `Goal reached, with ${days} of ${year} to spare.`
      : pace.ahead >= 0.5
        ? `Ahead of pace. ${pace.left} to go.`
        : pace.ahead > -0.5
          ? `Right on pace. ${pace.left} to go.`
          : far
            ? `${done.length ? `${done.length === 1 ? "One book" : `${done.length} books`} finished this year, and every one counts.` : `There’s still time for a good book in ${year}.`} You can change the goal below.`
            : `${pace.left} to go, with ${days} left.`;

  return (
    <Page title={`Your ${year} goal`}>
      <Rise i={0} style={{ alignItems: "center", marginTop: 12 }}>
        <Ring done={done.length} goal={goal} size={196} stroke={12}>
          <View
            style={{ alignItems: "center" }}
            accessible
            accessibilityLabel={
              goal
                ? `${done.length} of ${goal} books`
                : `${done.length} books this year`
            }
          >
            <T
              style={{
                fontFamily: F.display,
                fontSize: 56,
                lineHeight: 62,
                color: C.ink,
              }}
            >
              {done.length}
            </T>
            <T v="meta" color={C.ink2}>
              {goal
                ? `of ${goal} books`
                : done.length === 1
                  ? "book this year"
                  : "books this year"}
            </T>
          </View>
        </Ring>
        <T
          v="body"
          color={C.ink2}
          style={{
            marginTop: 16,
            paddingHorizontal: GUTTER + 12,
            textAlign: "center",
          }}
        >
          {line}
        </T>
      </Rise>

      {/* With a goal set, what was finished comes first and changing the goal last (Inigo: the order felt illogical);
          with none yet, setting one leads. */}
      {goal ? (
        <>
          <Rise i={goal ? 1 : 2} style={{ marginTop: 28 }}>
            <SectionHead
              title={`Finished in ${year}`}
              sub={
                done.length
                  ? undefined
                  : "Books you finish show up here, with the day you finished them."
              }
            />
            {done.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: 12,
                  paddingHorizontal: GUTTER,
                  marginTop: 14,
                }}
              >
                {done
                  .slice()
                  .reverse()
                  .map((f, i) => (
                    <Tap
                      key={`${f.entry.id}@${f.at}#${i}`}
                      onPress={() =>
                        router.push({
                          pathname: "/entry/[id]",
                          params: { id: f.entry.id },
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={f.entry.book.title}
                      style={{ width: 92, gap: 6 }}
                    >
                      <RefCover b={f.entry.book} width={92} />
                      <T v="small" color={C.ink2} numberOfLines={1}>
                        {new Date(f.at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </T>
                    </Tap>
                  ))}
              </ScrollView>
            ) : null}
          </Rise>
          <Rise i={goal ? 2 : 1} style={{ marginTop: 28 }}>
            <SectionHead title={goal ? "Change the goal" : "Set a goal"} />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 24,
                marginTop: 16,
              }}
            >
              <RoundButton
                name="remove"
                label="One book fewer"
                onPress={() => set((goal || 12) - 1)}
              />
              <View style={{ minWidth: 110, alignItems: "center" }}>
                <T
                  style={{
                    fontFamily: F.display,
                    fontSize: 48,
                    lineHeight: 54,
                    color: C.ink,
                  }}
                >
                  {goal || "–"}
                </T>
                <T v="small" color={C.ink2}>
                  {goal === 1 ? "book" : "books"}
                </T>
              </View>
              <RoundButton
                name="add"
                label="One book more"
                onPress={() => set((goal || 11) + 1)}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                gap: 8,
                paddingHorizontal: GUTTER,
                marginTop: 18,
              }}
            >
              {PRESETS.map((n) => (
                <Chip
                  key={n}
                  label={
                    n === 52
                      ? "52, one a week"
                      : n === 12
                        ? "12, one a month"
                        : `${n} books`
                  }
                  on={goal === n}
                  onPress={() => set(n)}
                />
              ))}
            </ScrollView>
            {goal ? (
              <Button
                kind="quiet"
                small
                label="Remove the goal"
                style={{ alignSelf: "center", marginTop: 12 }}
                onPress={() => set(0)}
              />
            ) : null}
          </Rise>
        </>
      ) : (
        <>
          <Rise i={goal ? 2 : 1} style={{ marginTop: 28 }}>
            <SectionHead title={goal ? "Change the goal" : "Set a goal"} />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 24,
                marginTop: 16,
              }}
            >
              <RoundButton
                name="remove"
                label="One book fewer"
                onPress={() => set((goal || 12) - 1)}
              />
              <View style={{ minWidth: 110, alignItems: "center" }}>
                <T
                  style={{
                    fontFamily: F.display,
                    fontSize: 48,
                    lineHeight: 54,
                    color: C.ink,
                  }}
                >
                  {goal || "–"}
                </T>
                <T v="small" color={C.ink2}>
                  {goal === 1 ? "book" : "books"}
                </T>
              </View>
              <RoundButton
                name="add"
                label="One book more"
                onPress={() => set((goal || 11) + 1)}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                gap: 8,
                paddingHorizontal: GUTTER,
                marginTop: 18,
              }}
            >
              {PRESETS.map((n) => (
                <Chip
                  key={n}
                  label={
                    n === 52
                      ? "52, one a week"
                      : n === 12
                        ? "12, one a month"
                        : `${n} books`
                  }
                  on={goal === n}
                  onPress={() => set(n)}
                />
              ))}
            </ScrollView>
            {goal ? (
              <Button
                kind="quiet"
                small
                label="Remove the goal"
                style={{ alignSelf: "center", marginTop: 12 }}
                onPress={() => set(0)}
              />
            ) : null}
          </Rise>
          <Rise i={goal ? 1 : 2} style={{ marginTop: 28 }}>
            <SectionHead
              title={`Finished in ${year}`}
              sub={
                done.length
                  ? undefined
                  : "Books you finish show up here, with the day you finished them."
              }
            />
            {done.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: 12,
                  paddingHorizontal: GUTTER,
                  marginTop: 14,
                }}
              >
                {done
                  .slice()
                  .reverse()
                  .map((f, i) => (
                    <Tap
                      key={`${f.entry.id}@${f.at}#${i}`}
                      onPress={() =>
                        router.push({
                          pathname: "/entry/[id]",
                          params: { id: f.entry.id },
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={f.entry.book.title}
                      style={{ width: 92, gap: 6 }}
                    >
                      <RefCover b={f.entry.book} width={92} />
                      <T v="small" color={C.ink2} numberOfLines={1}>
                        {new Date(f.at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </T>
                    </Tap>
                  ))}
              </ScrollView>
            ) : null}
          </Rise>
        </>
      )}
    </Page>
  );
}
