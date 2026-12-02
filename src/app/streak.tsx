import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { counts, dayKey, useProgress } from '@/lib/progress';
import { useSettings } from '@/lib/settings';
import { Flame } from '@/ui/flame';
import { Rise } from '@/ui/motion';
import { Icon, Page, T } from '@/ui/parts';
import { C, GUTTER, R, alpha } from '@/ui/theme';

// The streak page, after Duolingo's: the count and the flame, a line of encouragement, the days read this month, and
// the month as a calendar with each run of read days joined into one band.

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function Streak() {
  const { days, streak, today } = useProgress();
  const s = useSettings();
  const [offset, setOffset] = useState(0);
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const label = month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const lead = (month.getDay() + 6) % 7;
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: lead + length }, (_, i) => (i < lead ? null : new Date(month.getFullYear(), month.getMonth(), i - lead + 1)));
  const read = (d: Date | null) => !!d && counts(days[dayKey(d)] ?? 0);
  const practised = cells.filter(read).length;
  const goal = s.dailyMinutes;

  return (
    <Page>
      <Rise i={0} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: GUTTER, marginTop: 10 }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: 'Inter-Display', fontSize: 72, lineHeight: 78, letterSpacing: -2.5, color: streak ? C.flame : C.mute }}>{streak}</T>
          <T v="title" color={streak ? C.flame : C.ink2} style={{ marginTop: -6 }}>
            day streak
          </T>
        </View>
        <Flame size={120} lit={streak > 0} flicker={streak > 0} />
      </Rise>

      <Rise i={1} style={{ marginHorizontal: GUTTER, marginTop: 20, borderRadius: R.card, borderWidth: 1, borderColor: C.line, padding: 16, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Flame size={34} lit={streak > 0} />
        <T v="body" style={{ flex: 1 }}>
          {streak
            ? counts(today)
              ? 'Today is done. Come back tomorrow to keep your streak.'
              : `Read ${goal ? `${Math.max(1, Math.ceil(goal - today))} more minutes` : 'a little'} today to keep your streak.`
            : goal
              ? `Read ${goal} minutes today to start a streak. Listening counts too.`
              : 'Read or listen a little today to start a streak.'}
        </T>
      </Rise>

      <Rise i={2} style={{ paddingHorizontal: GUTTER, marginTop: 28 }}>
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

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <View style={{ flex: 1, borderRadius: R.md, borderWidth: 1, borderColor: C.line, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="check-circle" color={C.flame} filled />
            <View>
              <T v="numeral" style={{ fontSize: 20, lineHeight: 24 }}>
                {practised}
              </T>
              <T v="small" color={C.ink2}>
                {practised === 1 ? 'day read' : 'days read'}
              </T>
            </View>
          </View>
          <View style={{ flex: 1, borderRadius: R.md, borderWidth: 1, borderColor: C.line, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="timer" color={C.ink} />
            <View>
              <T v="numeral" style={{ fontSize: 20, lineHeight: 24 }}>
                {goal || '–'}
              </T>
              <T v="small" color={C.ink2}>
                minutes a day
              </T>
            </View>
          </View>
        </View>

        <View style={{ marginTop: 14, borderRadius: R.card, borderWidth: 1, borderColor: C.line, padding: 12 }}>
          <View style={{ flexDirection: 'row' }}>
            {WEEKDAYS.map((d, i) => (
              <T key={i} v="small" color={C.mute} style={{ flex: 1, textAlign: 'center' }}>
                {d}
              </T>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
            {cells.map((d, i) => {
              const on = read(d);
              const prev = i % 7 !== 0 && read(cells[i - 1] ?? null);
              const next = i % 7 !== 6 && read(cells[i + 1] ?? null);
              const isToday = d && dayKey(d) === dayKey(now);
              return (
                <View key={i} style={{ width: `${100 / 7}%`, height: 44, justifyContent: 'center' }}>
                  {on ? (
                    <View
                      style={{
                        position: 'absolute',
                        left: prev ? 0 : 4,
                        right: next ? 0 : 4,
                        height: 34,
                        backgroundColor: alpha(C.flame, 0.9),
                        borderTopLeftRadius: prev ? 0 : 17,
                        borderBottomLeftRadius: prev ? 0 : 17,
                        borderTopRightRadius: next ? 0 : 17,
                        borderBottomRightRadius: next ? 0 : 17,
                      }}
                    />
                  ) : null}
                  {d ? (
                    <T v="metaM" color={on ? C.white : isToday ? C.flame : C.ink2} style={{ textAlign: 'center' }}>
                      {d.getDate()}
                    </T>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      </Rise>
    </Page>
  );
}
