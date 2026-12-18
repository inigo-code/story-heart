import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Icon, T } from './parts';
import type { IconName } from './parts';
import { C, GUTTER, R } from './theme';

// A first load the reader waits on (shows brought from another app, a library opened for the first time): what is
// happening, in a few words, over a bar. Counted when the work can be counted ("23 of 45"); else a short stretch
// that runs along the bar, on the UI thread, so it keeps moving while the app is busy.

export function Progress({ label, icon = 'downloading', done, total, style }: { label: string; icon?: IconName; done?: number; total?: number; style?: object }) {
  const counted = total != null && total > 0 && done != null;
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    if (counted) return;
    x.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }), -1, false));
    return () => cancelAnimation(x);
  }, [counted, x]);
  const run = useAnimatedStyle(() => ({ transform: [{ translateX: -w * 0.35 + x.get() * w * 1.35 }] }));
  const part = counted ? Math.max(0.04, Math.min(1, done! / total!)) : 0;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={counted ? { min: 0, max: total, now: done } : undefined}
      style={[{ marginHorizontal: GUTTER, padding: 16, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, gap: 12 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={icon} size={20} color={C.ink2} />
        <T v="label" style={{ flex: 1 }} numberOfLines={2}>
          {label}
        </T>
        {counted ? (
          <T v="small" color={C.ink2} style={{ fontVariant: ['tabular-nums'] }}>
            {`${done} of ${total}`}
          </T>
        ) : null}
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 4, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden' }}>
        {counted ? (
          <View style={{ width: `${Math.round(part * 100)}%`, height: 4, borderRadius: R.pill, backgroundColor: C.ink }} />
        ) : w ? (
          <Animated.View style={[{ width: w * 0.35, height: 4, borderRadius: R.pill, backgroundColor: C.ink }, run]} />
        ) : null}
      </View>
    </View>
  );
}
