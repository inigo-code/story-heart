import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { counts, dayKey, useProgress } from '@/lib/progress';
import { useSettings } from '@/lib/settings';
import { longestRun } from '@/lib/stats';
import { artFor } from '@/ui/cover';
import { Flame } from '@/ui/flame';
import { Rise } from '@/ui/motion';
import { Embers, MILESTONES, Medal, nextMilestone, useCountUp } from '@/ui/streakFx';
import { Icon, Page, T } from '@/ui/parts';
import { C, F, GUTTER, R } from '@/ui/theme';

// The streak page, Story Heart's own: a month as a bookcase. Each week is a shelf; each day read stands on it as a
// spine, taller for a longer read and coloured like a book; a missed day is only a gap. The streak is how many spines
// stand in a row up to today.

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function Streak() {
  const { days, streak, today } = useProgress();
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
  const stats = [
    { n: streak, label: streak === 1 ? 'day in a row' : 'days in a row' },
    { n: best, label: 'longest run' },
    { n: readThisMonth, label: readThisMonth === 1 ? 'day this month' : 'days this month' },
  ];

  return (
    <Page>
      <Rise reveal i={0} style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: GUTTER, marginTop: 10, gap: 14 }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: F.display, fontSize: 56, lineHeight: 60, letterSpacing: -1.2, color: C.ink }}>{streak ? `Day ${shown || 1}` : 'Day one'}</T>
          <T v="body" color={C.ink2} style={{ marginTop: 4 }}>
            {streak
              ? counts(today)
                ? 'Today’s spine is on the shelf. See you tomorrow.'
                : `Read ${Math.max(1, Math.ceil(goal - today))} more minutes to add today’s spine.`
              : `Read ${goal} minutes, and your first spine goes on the shelf.`}
          </T>
        </View>
        <View style={{ width: 110, height: 130, alignItems: 'center', justifyContent: 'flex-end' }}>
          {streak > 0 ? <Embers width={110} height={150} count={counts(today) ? 14 : 7} /> : null}
          <Flame size={96} lit={streak > 0} flicker={streak > 0} />
        </View>
      </Rise>

      <Rise reveal i={1} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, marginTop: 20 }}>
        {stats.map((x) => (
          <View key={x.label} style={{ flex: 1, borderRadius: R.md, backgroundColor: C.band, paddingVertical: 14, alignItems: 'center' }}>
            <T v="numeral">{x.n}</T>
            <T v="small" color={C.ink2} style={{ textAlign: 'center', paddingHorizontal: 6 }}>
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
              <View style={{ height: 5, borderRadius: 3, backgroundColor: C.plank }} />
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
