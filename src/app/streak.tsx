import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';

import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useDiary } from '@/lib/diary';
import { WEEK_DAYS, daysThisWeek, longestWeeks, standing, weeksInRow, wonFor, type Family } from '@/lib/growth';
import { counts, dayKey, useProgress, type MinuteKind } from '@/lib/progress';
import { useSettings } from '@/lib/settings';
import { finishedIn, longestRun } from '@/lib/stats';
import { artFor } from '@/ui/cover';
import { Sudar, sudarCheers } from '@/ui/sudar';
import { Rise, tick } from '@/ui/motion';
import { Badge, openBadge } from '@/ui/badge3d';
import { Embers, popIn, useCountUp } from '@/ui/streakFx';
import { Icon, Page, T, type IconName } from '@/ui/parts';
import { C, F, GUTTER, PLANK, R } from '@/ui/theme';

// The streak page: Sudar and the run on the dark stage (DESIGN.md), this week and the weeks in a row, the week's
// minutes, the badges in their five families, and a month as a bookcase. Each week is a shelf; each day read stands on it as a
// spine, taller for a longer read and coloured like a book; a missed day is only a gap. The streak is how many spines
// stand in a row up to today.

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The badge families as the page lists them, and how each one's next badge is reached. */
const FAMILIES: { id: Family; title: string; toGo: (left: number, name: string) => string }[] = [
  { id: 'days', title: 'Days in a row', toGo: (n, name) => `Read ${plural(n, 'more day', 'more days')} in a row for ${name}.` },
  { id: 'weeks', title: 'Weeks in a row', toGo: (n, name) => `${plural(n, 'more week', 'more weeks')} of ${WEEK_DAYS} reading days for ${name}.` },
  { id: 'books', title: 'Books finished', toGo: (n, name) => `Finish ${plural(n, 'more book', 'more books')} for ${name}.` },
  { id: 'heard', title: 'Hours listened', toGo: (n, name) => `Listen ${plural(n, 'more hour', 'more hours')} for ${name}.` },
  { id: 'quotes', title: 'Quotes kept', toGo: (n, name) => `Keep ${plural(n, 'more quote', 'more quotes')} for ${name}.` },
];

/** Minutes as the tiles show them: "45 m", "4 h 12 m". */
function hours(min: number) {
  const m = Math.round(min);
  return m < 60 ? `${m} m` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} m` : ''}`;
}

export default function Streak() {
  const { days, kinds, streak, today, done: doneToday, tails, daysRead } = useProgress();
  const shown = useCountUp(streak);
  const s = useSettings();
  const [offset, setOffset] = useState(0);
  // Tapped, Sudar hops and says a line over its head, a new one at each tap.
  const [taps, setTaps] = useState(0);
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const label = month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const lead = (month.getDay() + 6) % 7;
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => {
    const n = i - lead + 1;
    return n >= 1 && n <= length ? new Date(month.getFullYear(), month.getMonth(), n) : null;
  });
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  const goal = s.dailyMinutes || 15;
  // With no daily goal any reading counts, so what's left to do is a minute, not the quarter hour the shelf is drawn by.
  const left = Math.max(1, Math.ceil((s.dailyMinutes || 1) - today));
  const readThisMonth = cells.filter((d) => d && counts(days[dayKey(d)] ?? 0, dayKey(d))).length;
  const best = longestRun(days);
  const weekRun = weeksInRow(days, now);
  const thisWeek = daysThisWeek(days, now);
  const { all, quotes } = useDiary();
  // Every family counts by the best ever done (a broken run keeps what it won); runs measure the next badge by the
  // run going now.
  const heard = Object.values(kinds).reduce((sum, k) => sum + (k.book ?? 0) + (k.podcast ?? 0), 0);
  const have: Record<Family, { best: number; now: number }> = {
    days: { best, now: streak },
    weeks: { best: longestWeeks(days), now: weekRun },
    books: { best: finishedIn(all, new Date(0), new Date(8.64e15)).length, now: -1 },
    heard: { best: Math.floor(heard / 60), now: -1 },
    quotes: { best: quotes.filter((q) => !q.bank).length, now: -1 },
  };
  const [open, setOpen] = useState<Family | null>('days');
  const weekLine =
    thisWeek >= WEEK_DAYS
      ? weekRun > 1
        ? `This week counts: ${weekRun} weeks in a row.`
        : 'This week counts: your weeks in a row begin.'
      : weekRun
        ? `${plural(WEEK_DAYS - thisWeek, 'more day', 'more days')} this week makes it ${weekRun + 1} weeks in a row.`
        : `Read on ${plural(WEEK_DAYS - thisWeek, 'more day', 'more days')} this week and your weeks in a row begin.`;
  // This week, Monday first: each day read, today, and the days gone by.
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const k = dayKey(d);
    return { on: counts(days[k] ?? 0, k), today: k === dayKey(now), past: d < now && k !== dayKey(now) };
  });
  const weekOf = (pick: (k: Partial<Record<MinuteKind, number>>, total: number) => number) =>
    week.reduce((sum, _, i) => {
      const k = dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
      return sum + pick(kinds[k] ?? {}, days[k] ?? 0);
    }, 0);
  // Days before minutes were kept by kind count as reading.
  const readWeek = weekOf((k, total) => (Object.keys(k).length ? (k.read ?? 0) : total));
  const heardWeek = weekOf((k) => (k.book ?? 0) + (k.podcast ?? 0));
  const stats: { n: string; label: string; icon: IconName }[] = [
    { n: hours(readWeek), label: 'read this week', icon: 'menu-book' },
    { n: hours(heardWeek), label: 'listened this week', icon: 'headphones' },
    { n: String(weekRun), label: weekRun === 1 ? 'week in a row' : 'weeks in a row', icon: 'done-all' },
    { n: String(best), label: 'longest run', icon: 'local-fire-department' },
  ];

  // What Sudar says at each tap, one line after another (the lists differ in length: a fixed count gave an empty bubble).
  const cheers = sudarCheers({ streak, minutes: today, goal: s.dailyMinutes, done: doneToday, daysRead }, best, tails);

  return (
    // Its hero leads, so its name shows only in the bar that comes in on scrolling (design review FINDING-023).
    <Page barTitle="Your streak">
      {/* The hero, on the dark stage (DESIGN.md): Sudar lit in a glow, the run in big numerals, this week as rounds. */}
      <Rise reveal i={0} style={{ marginHorizontal: GUTTER, marginTop: 8, borderRadius: R.hero, backgroundColor: C.stage, overflow: 'hidden', paddingTop: 22, paddingBottom: 22, paddingHorizontal: 20, alignItems: 'center' }}>
        <View style={{ width: 240, height: 184, alignItems: 'center', justifyContent: 'flex-end' }}>
          {streak > 0 ? (
            <Svg width={260} height={260} style={{ position: 'absolute', top: -38, left: -10 }} pointerEvents="none">
              <Defs>
                <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={C.flame} stopOpacity={0.5} />
                  <Stop offset="1" stopColor={C.flame} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={130} cy={130} r={130} fill="url(#glow)" />
            </Svg>
          ) : null}
          {streak > 0 ? <Embers width={240} height={204} count={doneToday ? 14 : 7} loops={4} /> : null}
          <Sudar size={184} mood={!streak ? (today > 0 ? 'curious' : daysRead > 0 ? 'out' : 'asleep') : doneToday ? 'glad' : 'waiting'} tails={tails} place="streak" onPress={() => setTaps((n) => n + 1)} a11y="Sudar. Tap for a word of cheer" />
          {taps ? <Says key={taps} line={cheers[(taps - 1) % cheers.length]!} /> : null}
        </View>
        <T accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 104, lineHeight: 110, letterSpacing: -3, color: C.cream, marginTop: 10 }}>
          {String(streak ? shown || 1 : 0)}
        </T>
        <T v="cardTitle" color={C.cream}>
          {streak === 1 ? 'day in a row' : 'days in a row'}
        </T>
        <T style={{ fontFamily: F.italic, fontSize: 20, lineHeight: 26, color: C.flame, marginTop: 2 }}>
          {!streak ? 'Day one starts today.' : streak >= best ? 'Your best yet.' : `Your best: ${best} days.`}
        </T>
        <T v="body" color={C.cream2} style={{ marginTop: 8, textAlign: 'center' }}>
          {streak
            ? doneToday
              ? 'Today’s spine is on the shelf. See you tomorrow.'
              : `Read ${left} more ${left > 1 ? 'minutes' : 'minute'} to add today’s spine.`
            : `Read ${today > 0 ? `${left} more ${left > 1 ? 'minutes' : 'minute'}` : left > 1 ? `${left} minutes` : 'for a minute'}, and ${daysRead > 0 ? 'today’s' : 'your first'} spine goes on the shelf.`}
        </T>
        <View style={{ flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-between', marginTop: 20 }} accessible accessibilityLabel={`This week: ${week.filter((d) => d.on).length} of 7 days read`}>
          {week.map((d, i) => (
            <View key={i} style={{ alignItems: 'center', gap: 6 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: R.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: d.past ? C.stage2 : 'transparent',
                  borderWidth: d.past && !d.on ? 0 : 2,
                  borderColor: d.today ? C.flame : C.stage2,
                }}>
                {/* Each day read fills in turn as the page opens. */}
                {d.on ? (
                  <Animated.View entering={popIn(350 + i * 90)} style={{ position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: R.pill, backgroundColor: C.flame, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="check" size={18} color={C.onFlame} />
                  </Animated.View>
                ) : null}
              </View>
              <T v="small" color={d.today ? C.flame : C.cream2}>
                {WEEKDAYS[i]}
              </T>
            </View>
          ))}
        </View>
        <T v="small" color={C.cream2} style={{ marginTop: 14, textAlign: 'center' }}>
          {weekLine}
        </T>
      </Rise>

      <Rise reveal i={1} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: GUTTER, marginTop: 14 }}>
        {stats.map((x) => (
          <View key={x.label} style={{ flexBasis: '47%', flexGrow: 1, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 16 }}>
            <Icon name={x.icon} size={20} color={C.flame} filled />
            <T style={{ fontFamily: F.display, fontSize: 27, lineHeight: 32, letterSpacing: -0.6, color: C.ink, marginTop: 10 }}>{x.n}</T>
            <T v="small" color={C.ink2} style={{ marginTop: 2 }}>
              {x.label}
            </T>
          </View>
        ))}
      </Rise>

      {/* This month's spines straight after this week, then the badges (Inigo: the order felt illogical). */}
      <Rise reveal i={2} style={{ paddingHorizontal: GUTTER, marginTop: 28 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T v="section" style={{ flex: 1 }}>
            {label}
          </T>
          <Pressable onPress={() => setOffset(offset - 1)} accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={8} style={{ padding: 6 }}>
            <Icon name="chevron-left" color={C.ink2} />
          </Pressable>
          <Pressable onPress={() => setOffset(Math.min(0, offset + 1))} disabled={offset === 0} accessibilityRole="button" accessibilityLabel="Next month" hitSlop={8} style={{ padding: 6, opacity: offset === 0 ? 0.3 : 1 }}>
            <Icon name="chevron-right" color={C.ink2} />
          </Pressable>
        </View>
        <T v="meta" color={C.ink2} style={{ marginTop: 2 }}>
          {`${plural(readThisMonth, 'day', 'days')} read. Each spine is a day you read your ${goal} minutes; taller means longer.`}
        </T>

        <View style={{ flexDirection: 'row', marginTop: 16 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {WEEKDAYS.map((x, i) => (
            <T key={i} v="small" color={C.mute} style={{ flex: 1, textAlign: 'center' }}>
              {x}
            </T>
          ))}
        </View>

        <View style={{ marginTop: 4, gap: 18 }} accessible accessibilityLabel={`${readThisMonth} days read in ${label}`}>
          {weeks.map((week, w) => (
            <View key={w}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 70 }}>
                {week.map((d, i) => {
                  const m = d ? (days[dayKey(d)] ?? 0) : 0;
                  const on = !!d && counts(m, dayKey(d));
                  const art = artFor(d ? dayKey(d) : `x${i}`);
                  const h = 34 + Math.min(36, (m / goal) * 18);
                  return (
                    <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
                      {on ? (
                        <View style={{ width: '62%', maxWidth: 28, height: h, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: art.bg, overflow: 'hidden', justifyContent: 'flex-start', paddingTop: h * 0.18 }}>
                          <View style={{ height: 4, backgroundColor: art.fg, opacity: 0.9 }} />
                          <View style={{ height: 2, backgroundColor: art.fg, opacity: 0.6, marginTop: 4 }} />
                        </View>
                      ) : d && d <= now ? (
                        <View style={{ width: 6, height: 6, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 4 }} />
                      ) : null}
                    </View>
                  );
                })}
              </View>
              <View style={PLANK} />
              <View style={{ flexDirection: 'row', marginTop: 5 }}>
                {week.map((d, i) => {
                  const isToday = !!d && dayKey(d) === dayKey(now);
                  return (
                    <T key={i} v="small" color={isToday ? C.flame : C.mute} style={{ flex: 1, textAlign: 'center' }}>
                      {d ? d.getDate() : ''}
                    </T>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      </Rise>

      <Rise reveal i={3} style={{ marginTop: 28 }}>
        <View style={{ paddingHorizontal: GUTTER }}>
          <T v="section">Badges</T>
          <T v="meta" color={C.ink2} style={{ marginTop: 2 }}>
            Each one is yours for good, even when a run ends.
          </T>
        </View>
        <View style={{ marginTop: 10 }}>
          {FAMILIES.map((f) => (
            <BadgeRow key={f.id} f={f} best={have[f.id].best} now={have[f.id].now} open={open === f.id} onPress={() => setOpen(open === f.id ? null : f.id)} />
          ))}
        </View>
      </Rise>
    </Page>
  );
}

/** A badge family: its best medal, how far to the next, and, opened, every medal in it. */
function BadgeRow({ f, best, now, open, onPress }: { f: (typeof FAMILIES)[number]; best: number; now: number; open: boolean; onPress: () => void }) {
  const st = standing(f.id, best, now < 0 ? best : now);
  const shown = st.top ?? st.tiers[0]!;
  const line = st.next ? f.toGo(st.next.n - Math.max(0, st.now), st.next.name) : 'Every badge is yours.';
  return (
    <View>
      <Pressable
        onPress={() => {
          tick();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${f.title}: ${st.earned.length} of ${st.tiers.length} badges. ${line}`}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
        <Badge family={f.id} n={shown.n} earned={!!st.top} size={56} plain />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <T v="bodyM" style={{ flex: 1 }}>
              {f.title}
            </T>
            <T v="small" color={C.ink2}>{`${st.earned.length} of ${st.tiers.length}`}</T>
          </View>
          <T v="small" color={C.ink2} style={{ marginTop: 2 }}>
            {line}
          </T>
          <View style={{ height: 4, borderRadius: R.pill, backgroundColor: C.band, overflow: 'hidden', marginTop: 8 }}>
            <View style={{ width: `${Math.round(st.part * 100)}%`, height: 4, borderRadius: R.pill, backgroundColor: C.flame }} />
          </View>
        </View>
        <Icon name={open ? 'expand-less' : 'expand-more'} size={20} color={C.mute} />
      </Pressable>
      {open ? (
        <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 14, paddingTop: 6, paddingBottom: 10 }}>
            {st.tiers.map((m) => {
              const earned = best >= m.n;
              const isNext = m.n === st.next?.n;
              return (
                <Pressable
                  key={m.n}
                  onPress={() => {
                    tick();
                    openBadge({ family: f.id, n: m.n, name: m.name, earned, line: earned ? wonFor(f.id, m.n) : f.toGo(m.n - Math.max(0, st.now), m.name) });
                  }}
                  style={({ pressed }) => ({ width: 76, alignItems: 'center', gap: 6, transform: [{ scale: pressed ? 0.95 : 1 }] })}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.name}${earned ? ', earned' : isNext ? ', next' : ''}`}>
                  <Badge family={f.id} n={m.n} earned={earned} size={68} />
                  <T v="small" color={earned ? C.ink : C.mute} style={{ textAlign: 'center' }} numberOfLines={2}>
                    {m.name}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Sudar's line over its head after a tap: a bubble that pops up from it and goes a few seconds later. */
function Says({ line }: { line: string }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setOn(false), 4000);
    return () => clearTimeout(t);
  }, []);
  if (!on || !line) return null;
  return (
    <Animated.View
      entering={FadeInDown.springify().duration(420).dampingRatio(0.7).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(200)}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{ position: 'absolute', top: -19, alignSelf: 'center', width: 300, alignItems: 'center' }}>
      <View style={{ maxWidth: 290, backgroundColor: C.cream, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 7 }}>
        <T v="bodyM" color={C.stage} maxFontSizeMultiplier={1.3} numberOfLines={2} style={{ textAlign: 'center', fontSize: 14, lineHeight: 19 }}>
          {line}
        </T>
      </View>
      {/* Its point, down to Sudar. */}
      <View style={{ width: 10, height: 10, backgroundColor: C.cream, transform: [{ translateY: -6 }, { rotate: '45deg' }] }} />
    </Animated.View>
  );
}
