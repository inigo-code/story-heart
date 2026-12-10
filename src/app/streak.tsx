import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { counts, dayKey, useProgress, type MinuteKind } from '@/lib/progress';
import { useSettings } from '@/lib/settings';
import { longestRun } from '@/lib/stats';
import { artFor } from '@/ui/cover';
import { Ember } from '@/ui/ember';
import { Rise } from '@/ui/motion';
import { Embers, MILESTONES, Medal, nextMilestone, popIn, useCountUp } from '@/ui/streakFx';
import { Icon, Page, T, type IconName } from '@/ui/parts';
import { C, F, GUTTER, PLANK, R } from '@/ui/theme';

// The streak page: Ember and the run on the dark stage (DESIGN.md), the week's minutes, the badges, and a month as a
// bookcase. Each week is a shelf; each day read stands on it as a
// spine, taller for a longer read and coloured like a book; a missed day is only a gap. The streak is how many spines
// stand in a row up to today.

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Minutes as the tiles show them: "45 m", "4 h 12 m". */
function hours(min: number) {
  const m = Math.round(min);
  return m < 60 ? `${m} m` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} m` : ''}`;
}

export default function Streak() {
  const { days, kinds, streak, today } = useProgress();
  const shown = useCountUp(streak);
  const s = useSettings();
  const [offset, setOffset] = useState(0);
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
  const readThisMonth = cells.filter((d) => d && counts(days[dayKey(d)] ?? 0)).length;
  const best = longestRun(days);
  const next = nextMilestone(Math.max(streak, 0));
  // Badges are earned by the longest run, so a broken streak keeps what it won.
  const badges = MILESTONES.filter((m) => m.n <= Math.max(best, 30) || m.n <= (next?.n ?? 0));
  // This week, Monday first: each day read, today, and the days gone by.
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const k = dayKey(d);
    return { on: counts(days[k] ?? 0), today: k === dayKey(now), past: d < now && k !== dayKey(now) };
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
    { n: String(best), label: 'longest run', icon: 'local-fire-department' },
    { n: String(readThisMonth), label: readThisMonth === 1 ? 'day this month' : 'days this month', icon: 'task-alt' },
  ];

  return (
    <Page>
      {/* The hero, on the dark stage (DESIGN.md): Ember lit in a glow, the run in big numerals, this week as rounds. */}
      <Rise reveal i={0} style={{ marginHorizontal: GUTTER, marginTop: 8, borderRadius: R.hero, backgroundColor: C.stage, overflow: 'hidden', paddingTop: 22, paddingBottom: 22, paddingHorizontal: 20, alignItems: 'center' }}>
        <View style={{ width: 200, height: 150, alignItems: 'center', justifyContent: 'flex-end' }}>
          {streak > 0 ? (
            <Svg width={220} height={220} style={{ position: 'absolute', top: -40, left: -10 }} pointerEvents="none">
              <Defs>
                <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={C.flame} stopOpacity={0.5} />
                  <Stop offset="1" stopColor={C.flame} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={110} cy={110} r={110} fill="url(#glow)" />
            </Svg>
          ) : null}
          {streak > 0 ? <Embers width={200} height={170} count={counts(today) ? 14 : 7} /> : null}
          <Ember size={118} mood={!streak ? 'asleep' : counts(today) ? 'glad' : 'waiting'} lit={streak > 0} />
        </View>
        <T accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 104, lineHeight: 110, letterSpacing: -3, color: C.cream, marginTop: 10 }}>
          {String(streak ? shown || 1 : 0)}
        </T>
        <T v="label" color={C.cream} style={{ fontSize: 16 }}>
          {streak === 1 ? 'day in a row' : 'days in a row'}
        </T>
        <T style={{ fontFamily: F.italic, fontSize: 20, lineHeight: 26, color: C.flame, marginTop: 2 }}>
          {!streak ? 'Day one starts today.' : streak >= best ? 'Your best yet.' : `Your best: ${best} days.`}
        </T>
        <T v="body" color={C.cream2} style={{ marginTop: 8, textAlign: 'center' }}>
          {streak
            ? counts(today)
              ? 'Today’s spine is on the shelf. See you tomorrow.'
              : `Read ${Math.max(1, Math.ceil(goal - today))} more minutes to add today’s spine.`
            : `Read ${goal} minutes, and your first spine goes on the shelf.`}
        </T>
        <View style={{ flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-between', marginTop: 20 }} accessible accessibilityLabel={`This week: ${week.filter((d) => d.on).length} of 7 days read`}>
          {week.map((d, i) => (
            <View key={i} style={{ alignItems: 'center', gap: 6 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: d.past ? C.stage2 : 'transparent',
                  borderWidth: d.past && !d.on ? 0 : 2,
                  borderColor: d.today ? C.flame : C.stage2,
                }}>
                {/* Each day read fills in turn as the page opens. */}
                {d.on ? (
                  <Animated.View entering={popIn(350 + i * 90)} style={{ position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 18, backgroundColor: C.flame, alignItems: 'center', justifyContent: 'center' }}>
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
      </Rise>

      <Rise reveal i={1} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: GUTTER, marginTop: 14 }}>
        {stats.map((x) => (
          <View key={x.label} style={{ flexBasis: '47%', flexGrow: 1, borderRadius: R.card, backgroundColor: C.band, padding: 16 }}>
            <Icon name={x.icon} size={20} color={C.flame} filled />
            <T style={{ fontFamily: F.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.6, color: C.ink, marginTop: 10 }}>{x.n}</T>
            <T v="small" color={C.ink2} style={{ marginTop: 2 }}>
              {x.label}
            </T>
          </View>
        ))}
      </Rise>

      <Rise reveal i={2} style={{ marginTop: 28 }}>
        <View style={{ paddingHorizontal: GUTTER }}>
          <T v="section">Badges</T>
          <T v="meta" color={C.ink2} style={{ marginTop: 2 }}>
            {next ? `Read ${next.n - streak} more ${next.n - streak === 1 ? 'day' : 'days'} in a row for your next badge.` : 'Every badge is yours.'}
          </T>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 14, paddingTop: 14 }}>
          {badges.map((m) => {
            const earned = best >= m.n;
            const isNext = m.n === next?.n;
            return (
              <View key={m.n} style={{ width: 76, alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`${m.name}${earned ? ', earned' : isNext ? `, ${m.n - streak} days to go` : ''}`}>
                <Medal n={m.n} earned={earned} size={68} />
                <T v="small" color={earned ? C.ink : C.mute} style={{ textAlign: 'center' }} numberOfLines={2}>
                  {m.name}
                </T>
                {isNext ? (
                  <View style={{ alignSelf: 'stretch', height: 4, borderRadius: 2, backgroundColor: C.band, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.round((streak / m.n) * 100)}%`, height: 4, backgroundColor: C.flame }} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      </Rise>

      <Rise reveal i={3} style={{ paddingHorizontal: GUTTER, marginTop: 28 }}>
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
          {`Each spine is a day you read your ${goal} minutes. Taller means longer.`}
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
                  const on = !!d && counts(m);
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
                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.line, marginBottom: 4 }} />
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
    </Page>
  );
}
