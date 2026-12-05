import { idleFor, whenShown } from '@/lib/start';
import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { MiniPlayer } from '@/ui/miniPlayer';
import { Tap, tick } from '@/ui/motion';
import { Icon, T, useMiniRoom } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, TAB_BAR, lift } from '@/ui/theme';

// Story Heart's own tab bar: one solid ink pill. The open tab unfolds into a near-white capsule with its name beside its
// icon, the others stay as quiet icons, and search sits at the bar's end after a hairline, so everything is in one
// object under the thumb. The reader's profile and settings live behind the button at the top of Home.
const TABS: { name: string; icon: IconName; label: string }[] = [
  { name: 'index', icon: 'home', label: 'Home' },
  { name: 'library', icon: 'local-library', label: 'Library' },
  { name: 'podcasts', icon: 'podcasts', label: 'Podcasts' },
  { name: 'quotes', icon: 'format-quote', label: 'Quotes' },
];

// The open tab's capsule: the near-white of a chosen chip at night (dark mode's `C.ink`), so every chosen thing is one
// colour; the bar stays dark, so it's the same by day. Black on it, by day and at night.
const LIGHT = '#F2F2F2';
const INK = '#111111';

type BarProps = {
  state: { index: number; routes: { name: string; key: string }[] };
  navigateToTab: (routeKey: string) => void;
};

/** A tab's icon: filled and dark when it's the tab you're on. Tabs are switched many times a day, so it doesn't bounce. */
function TabIcon({ name, on }: { name: IconName; on: boolean }) {
  return <Icon name={name} size={22} color={on ? INK : '#B9B4AC'} filled={on} />;
}

/** The page's own colour rising from the foot of the screen to the middle of the bar, so what scrolls under the bar
 * fades out there and never shows through the phone's navigation buttons below it. */
function Fade({ height }: { height: number }) {
  // Fully solid from 36 px down: a page that shows faintly behind the navigation buttons looks unfinished.
  const fade = Math.min(0.5, 36 / height);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="foot" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.page} stopOpacity={0} />
            <Stop offset={String(fade)} stopColor={C.page} stopOpacity={1} />
            <Stop offset="1" stopColor={C.page} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#foot)" />
      </Svg>
    </View>
  );
}

function TabBar({ state, navigateToTab }: BarProps) {
  const insets = useSafeAreaInsets();
  const mini = useMiniRoom();
  const router = useRouter();
  // The tab tapped lights at once, and the page follows a frame later: a tab opened for the first time takes a moment
  // to draw, and the bar shouldn't wait for it and then jump. The capsule changes in place, with no sliding: tabs are
  // switched many times a day.
  const current = state.routes[state.index]?.name;
  const [want, setWant] = useState<{ name: string; from?: string } | null>(null);
  // Only while the page it was tapped from is still open; once the new page is in, the bar follows the page.
  const lit = want && want.from === current ? want.name : current;
  // Once Home has settled, the other tabs are drawn behind it, so opening one is instant (and Podcasts has its lists
  // from the phone ready): one at a time, and only while the reader leaves the screen alone. All three at once, a
  // second and a half in, held Home up for about a second just as the reader began to scroll it.
  useEffect(() => {
    const left = ['/library', '/podcasts', '/quotes'] as const;
    let i = 0;
    let t: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      t = setTimeout(() => {
        if (!idleFor(2500)) return next();
        try {
          router.prefetch(left[i]!);
        } catch {
          // Drawn when first opened instead.
        }
        if (++i < left.length) next();
      }, 1500);
    };
    const cancel = whenShown(next, 3000);
    return () => {
      cancel();
      if (t) clearTimeout(t);
    };
  }, [router]);
  return (
    <>
      {/* With the mini player up, the solid foot reaches behind it too: nothing shows in the gap between it and the bar. */}
      <Fade height={insets.bottom + TAB_BAR.gap + TAB_BAR.height / 2 + 40 + mini} />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + TAB_BAR.gap }}>
        <MiniPlayer ink={C.deep} light={LIGHT} />
        <View style={[styles.bar, lift]}>
          {state.routes.map((r) => {
            const tab = TABS.find((t) => t.name === r.name);
            if (!tab) return null;
            const on = lit === r.name;
            return (
              <View key={r.key}>
                <Pressable
                  onPress={() => {
                    if (on) return;
                    tick();
                    setWant({ name: r.name, from: current });
                    requestAnimationFrame(() => setTimeout(() => navigateToTab(r.key), 0));
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={tab.label}
                  style={{ minHeight: 46, minWidth: 44, borderRadius: 23, paddingHorizontal: on ? 14 : 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: on ? LIGHT : 'transparent' }}>
                  <TabIcon name={tab.icon} on={on} />
                  {/* The name comes with the capsule, in the same frame: a fade waited for the new page to draw, and the
                      capsule showed empty for half a second, like a glitch. */}
                  {on ? (
                    <T v="label" color={INK} allowFontScaling={false} numberOfLines={1} style={{ fontSize: 13.5 }}>
                      {tab.label}
                    </T>
                  ) : null}
                </Pressable>
              </View>
            );
          })}
          <View style={{ width: StyleSheet.hairlineWidth * 2, height: 26, backgroundColor: 'rgba(255,255,255,0.18)', marginHorizontal: 4 }} />
          <Tap onPress={() => router.push('/search')} accessibilityRole="search" accessibilityLabel="Search" scale={0.9} style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="search" size={23} color={LIGHT} />
          </Tap>
        </View>
      </View>
    </>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(p) => <TabBar {...(p as unknown as BarProps)} />}
      backBehavior="history"
      screenOptions={{ headerShown: false, freezeOnBlur: true, sceneStyle: { backgroundColor: C.page }, animation: 'none' }}>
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
    backgroundColor: C.deep,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
});
