import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Tap, tick } from '@/ui/motion';
import { Icon, T } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, TAB_BAR, lift } from '@/ui/theme';

// Four tabs in a floating pill, with search as its own round button beside it, as Apple Books does. The reader's
// profile and settings live behind the round button at the top of Home.
const TABS: { name: string; icon: IconName; label: string }[] = [
  { name: 'index', icon: 'home', label: 'Home' },
  { name: 'library', icon: 'local-library', label: 'Library' },
  { name: 'podcasts', icon: 'podcasts', label: 'Podcasts' },
  { name: 'quotes', icon: 'format-quote', label: 'Quotes' },
];

type BarProps = {
  state: { index: number; routes: { name: string; key: string }[] };
  navigateToTab: (routeKey: string) => void;
};

/** A tab's icon gives a small bounce when the tab is chosen. */
function TabIcon({ name, on }: { name: IconName; on: boolean }) {
  const s = useSharedValue(1);
  useEffect(() => {
    if (on) s.set(withSequence(withTiming(0.82, { duration: 90 }), withSpring(1, { damping: 8, stiffness: 260, reduceMotion: ReduceMotion.System })));
  }, [on, s]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Animated.View style={a}>
      <Icon name={name} size={23} color={C.ink} filled={on} />
    </Animated.View>
  );
}

function TabBar({ state, navigateToTab }: BarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + TAB_BAR.gap, flexDirection: 'row', gap: 10 }}>
      <View style={[styles.pill, lift]}>
        {state.routes.map((r) => {
          const tab = TABS.find((t) => t.name === r.name);
          if (!tab) return null;
          const on = state.routes[state.index]?.name === r.name;
          return (
            <Pressable
              key={r.key}
              onPress={() => {
                if (on) return;
                tick();
                navigateToTab(r.key);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={tab.label}
              style={{ flex: 1, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', gap: 1, backgroundColor: on ? C.press : 'transparent' }}>
              <TabIcon name={tab.icon} on={on} />
              <T v="small" color={C.ink} allowFontScaling={false} numberOfLines={1} style={{ fontSize: 10.5, lineHeight: 13 }}>
                {tab.label}
              </T>
            </Pressable>
          );
        })}
      </View>
      <Tap onPress={() => router.push('/search')} accessibilityRole="search" accessibilityLabel="Search" scale={0.92} style={[styles.round, lift]}>
        <Icon name="search" size={26} color={C.ink} />
      </Tap>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(p) => <TabBar {...(p as unknown as BarProps)} />}
      backBehavior="history"
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.page }, animation: 'fade' }}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  pill: {
    flex: 1,
    height: TAB_BAR.height,
    borderRadius: TAB_BAR.height / 2,
    backgroundColor: C.white,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: C.line,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 2,
  },
  round: {
    width: TAB_BAR.height,
    height: TAB_BAR.height,
    borderRadius: TAB_BAR.height / 2,
    backgroundColor: C.white,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
