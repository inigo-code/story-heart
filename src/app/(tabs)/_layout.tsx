import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MiniPlayer } from '@/ui/miniPlayer';
import { Tap, tick } from '@/ui/motion';
import { Icon, T } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, TAB_BAR, lift } from '@/ui/theme';

// Story Heart's own tab bar: one solid ink pill. The open tab unfolds into a cream capsule with its name beside its
// icon, the others stay as quiet icons, and search sits at the bar's end after a hairline, so everything is in one
// object under the thumb. The reader's profile and settings live behind the button at the top of Home.
const TABS: { name: string; icon: IconName; label: string }[] = [
  { name: 'index', icon: 'home', label: 'Home' },
  { name: 'library', icon: 'local-library', label: 'Library' },
  { name: 'podcasts', icon: 'podcasts', label: 'Podcasts' },
  { name: 'quotes', icon: 'format-quote', label: 'Quotes' },
];

const CREAM = '#FBF3E2';

type BarProps = {
  state: { index: number; routes: { name: string; key: string }[] };
  navigateToTab: (routeKey: string) => void;
};

/** A tab's icon gives a small bounce when the tab is chosen. */
function TabIcon({ name, on }: { name: IconName; on: boolean }) {
  const s = useSharedValue(1);
  useEffect(() => {
    if (on) s.set(withSequence(withTiming(0.8, { duration: 90 }), withSpring(1, { damping: 8, stiffness: 260, reduceMotion: ReduceMotion.System })));
  }, [on, s]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Animated.View style={a}>
      <Icon name={name} size={22} color={on ? C.ink : '#B9B4AC'} filled={on} />
    </Animated.View>
  );
}

function TabBar({ state, navigateToTab }: BarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + TAB_BAR.gap }}>
      <MiniPlayer ink={C.ink} cream={CREAM} />
      <View style={[styles.bar, lift]}>
        {state.routes.map((r) => {
          const tab = TABS.find((t) => t.name === r.name);
          if (!tab) return null;
          const on = state.routes[state.index]?.name === r.name;
          return (
            <Animated.View key={r.key} layout={LinearTransition.springify().damping(18).stiffness(220)}>
              <Pressable
                onPress={() => {
                  if (on) return;
                  tick();
                  navigateToTab(r.key);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={tab.label}
                style={{ minHeight: 46, minWidth: 44, borderRadius: 23, paddingHorizontal: on ? 14 : 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: on ? CREAM : 'transparent' }}>
                <TabIcon name={tab.icon} on={on} />
                {on ? (
                  <Animated.View entering={FadeIn.duration(220)}>
                    <T v="label" color={C.ink} allowFontScaling={false} numberOfLines={1} style={{ fontSize: 13.5 }}>
                      {tab.label}
                    </T>
                  </Animated.View>
                ) : null}
              </Pressable>
            </Animated.View>
          );
        })}
        <View style={{ width: StyleSheet.hairlineWidth * 2, height: 26, backgroundColor: 'rgba(255,255,255,0.18)', marginHorizontal: 4 }} />
        <Tap onPress={() => router.push('/search')} accessibilityRole="search" accessibilityLabel="Search" scale={0.9} style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="search" size={23} color={CREAM} />
        </Tap>
      </View>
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
  bar: {
    height: TAB_BAR.height,
    borderRadius: TAB_BAR.height / 2,
    backgroundColor: C.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
});
