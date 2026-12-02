import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Tap } from './motion';
import { Icon, T } from './parts';
import { C, alpha } from './theme';

// The day's reading: a ring that fills with minutes read and listened, and the streak beside it, as Headway shows its
// streak and Apple Books its reading goal at the top of Home. A missed day is never a mark against the reader.

/** A ring of `size`, filled `done` of `goal`. */
export function Ring({ done, goal, size = 40, stroke = 3.5, children }: { done: number; goal: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const part = goal ? Math.min(1, done / goal) : 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(C.flame, 0.16)} strokeWidth={stroke} fill="none" />
        {part > 0 ? <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.flame} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c * part} ${c}`} /> : null}
      </Svg>
      {children}
    </View>
  );
}

/** The streak and today's ring, for the top of Home. */
export function DayBadges({ streak, minutes, goal, onPress }: { streak: number; minutes: number; goal: number; onPress?: () => void }) {
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${streak} day streak. ${minutes} of ${goal} minutes today`}
      scale={0.94}
      style={{ flexDirection: 'row', alignItems: 'center', height: 40, borderRadius: 20, backgroundColor: C.white, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: C.line, paddingLeft: 8, paddingRight: 4, gap: 6 }}>
      <Icon name="local-fire-department" size={21} color={streak ? C.flame : C.mute} filled />
      <T v="label" style={{ fontSize: 14 }}>
        {streak}
      </T>
      <View style={{ width: StyleSheet.hairlineWidth * 2, height: 20, backgroundColor: C.line, marginHorizontal: 2 }} />
      <Ring done={minutes} goal={goal} size={32} stroke={3.2}>
        <T v="small" style={{ fontSize: 10.5, lineHeight: 12 }} allowFontScaling={false}>
          {minutes}
        </T>
      </Ring>
    </Tap>
  );
}

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** This week, Monday first. `read` holds the weekdays (0 = Monday) with any reading. */
export function Week({ read = [] }: { read?: number[] }) {
  const today = (new Date().getDay() + 6) % 7;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessible accessibilityLabel={read.length ? `Read on ${read.length} days this week` : 'No reading yet this week'}>
      {DAYS.map((d, i) => {
        const on = read.includes(i);
        const isToday = i === today;
        return (
          <View key={i} style={{ alignItems: 'center', gap: 6 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? C.flame : isToday ? C.white : 'transparent',
                borderWidth: on ? 0 : 1.5,
                borderColor: isToday ? C.ink : C.line,
              }}>
              {on ? <Icon name="check" size={18} color={C.white} /> : null}
            </View>
            <T v="small" color={isToday ? C.ink : C.mute} allowFontScaling={false}>
              {d}
            </T>
          </View>
        );
      })}
    </View>
  );
}
