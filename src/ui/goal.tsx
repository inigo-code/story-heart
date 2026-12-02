import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { T } from './parts';
import { K, alpha } from './theme';

// The day's reading: a ring that fills with minutes read and listened, and the week as seven days. A missed day is
// an empty circle, never a mark against the reader.

export function Ring({ done, goal, size = 68 }: { done: number; goal: number; size?: number }) {
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const part = goal ? Math.min(1, done / goal) : 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={`${done} of ${goal} minutes today`}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(K.indigo, 0.14)} strokeWidth={stroke} fill="none" />
        {part > 0 ? (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={K.indigo} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c * part} ${c}`} />
        ) : null}
      </Svg>
      <T v="numeral" color={K.indigo} allowFontScaling={false} style={{ fontSize: 20, lineHeight: 24 }}>
        {done}
      </T>
      <T v="small" color={K.ink2} allowFontScaling={false} style={{ fontSize: 10, lineHeight: 12, marginTop: -2 }}>
        {`of ${goal} min`}
      </T>
    </View>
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
          <View key={i} style={{ alignItems: 'center', gap: 5 }}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? K.indigo : isToday ? K.card : 'transparent',
                borderWidth: on ? 0 : 1.5,
                borderColor: isToday ? K.indigo : K.ring,
              }}>
              <T v="small" color={on ? '#FFFFFF' : isToday ? K.indigo : K.mute} allowFontScaling={false} style={{ fontSize: 11.5 }}>
                {d}
              </T>
            </View>
          </View>
        );
      })}
    </View>
  );
}
