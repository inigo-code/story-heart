import { Tabs } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, T } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { K } from '@/ui/theme';

// Five tabs, as on the approved board: Shelf leads.
const TABS: { name: string; icon: IconName; label: string }[] = [
  { name: 'index', icon: 'auto-stories', label: 'Shelf' },
  { name: 'library', icon: 'local-library', label: 'Library' },
  { name: 'podcasts', icon: 'podcasts', label: 'Podcasts' },
  { name: 'quotes', icon: 'format-quote', label: 'Quotes' },
  { name: 'you', icon: 'person', label: 'You' },
];

type BarProps = {
  state: { index: number; routes: { name: string; key: string }[] };
  navigateToTab: (routeKey: string) => void;
};

function NavBar({ state, navigateToTab }: BarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: K.ground, paddingBottom: insets.bottom, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: K.hair }}>
      <View style={{ flexDirection: 'row', height: 80 }}>
        {state.routes.map((r) => {
          const tab = TABS.find((t) => t.name === r.name);
          if (!tab) return null;
          const on = state.routes[state.index]?.name === r.name;
          return (
            <Pressable
              key={r.key}
              onPress={() => !on && navigateToTab(r.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={tab.label}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <View style={{ width: 60, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? K.indigoSoft : 'transparent' }}>
                <Icon name={tab.icon} filled={on} color={on ? K.indigo : K.mute} />
              </View>
              <T v="small" color={on ? K.indigo : K.mute} numberOfLines={1} allowFontScaling={false}>
                {tab.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(p) => <NavBar {...(p as unknown as BarProps)} />}
      backBehavior="history"
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: K.ground }, animation: 'fade' }}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} />
      ))}
    </Tabs>
  );
}
