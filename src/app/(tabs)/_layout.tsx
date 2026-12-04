import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MiniPlayer } from '@/ui/miniPlayer';
import { EASE_OUT, Tap, tick } from '@/ui/motion';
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

/** A tab's icon: filled and dark when it's the tab you're on. Tabs are switched many times a day, so it doesn't bounce. */
function TabIcon({ name, on }: { name: IconName; on: boolean }) {
  return <Icon name={name} size={22} color={on ? C.ink : '#B9B4AC'} filled={on} />;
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
            <Animated.View key={r.key} layout={LinearTransition.duration(200).easing(EASE_OUT).reduceMotion(ReduceMotion.System)}>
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
                  <Animated.View entering={FadeIn.duration(150).reduceMotion(ReduceMotion.System)}>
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
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.page }, animation: 'none' }}>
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
