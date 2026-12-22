import { libraryReady } from '@/lib/catalog';
import { idleFor, whenShown } from '@/lib/start';
import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { MiniPlayer } from '@/ui/miniPlayer';
import { tick } from '@/ui/motion';
import { Icon, T, useMiniRoom } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, R, TAB_BAR, lift } from '@/ui/theme';

// Story Heart's own tab bar: one solid ink pill with five equal places, each an icon with its name under it. The open
// tab sits in an orange capsule, icon and name together, and the capsule slides to the tab you tap (the one thing that
// moves: every tab keeps its place, since a capsule that unfolded with the name beside the icon pushed the others along). Search lives in the tabs that have
// something to search (Library, Podcasts, Quotes), not here too. The reader's profile and settings live behind the
// button at the top of Home.
const TABS: { name: string; icon: IconName; label: string }[] = [
  { name: 'index', icon: 'home', label: 'Home' },
  { name: 'library', icon: 'local-library', label: 'Library' },
  { name: 'articles', icon: 'rss-feed', label: 'Articles' },
  { name: 'podcasts', icon: 'podcasts', label: 'Podcasts' },
  { name: 'quotes', icon: 'format-quote', label: 'Quotes' },
];

// The open tab's capsule is the flame's orange, holding its icon and name in near-black (DESIGN.md: orange for what
// you can press); the bar stays warm near-black, so it's the same by day and at night.
const LIGHT = C.cream;
const INK = C.onFlame;
/** A tab at rest, its icon and name: quiet on the ink bar. */
const REST = 'rgba(246,239,230,0.62)';

type BarProps = {
  state: { index: number; routes: { name: string; key: string }[] };
  navigateToTab: (routeKey: string) => void;
};

/** A tab's icon and name, twice over: quiet on the bar, and dark and filled on the capsule. Each shows as the capsule
 * passes under it, so the tab lights as the capsule arrives and never shows dark on the dark bar. */
function TabFace({ tab, i, slot, x }: { tab: (typeof TABS)[number]; i: number; slot: number; x: SharedValue<number> }) {
  const lit = useAnimatedStyle(() => ({ opacity: x.get() < 0 || !slot ? 0 : Math.max(0, 1 - Math.abs(x.get() - (6 + i * slot)) / (slot * 0.6)) }));
  const rest = useAnimatedStyle(() => ({ opacity: x.get() < 0 || !slot ? 1 : Math.min(1, Math.abs(x.get() - (6 + i * slot)) / (slot * 0.6)) }));
  const face = (color: string, filled: boolean) => (
    <>
      <Icon name={tab.icon} size={22} color={color} filled={filled} fixed />
      <T v="label" color={color} allowFontScaling={false} numberOfLines={1} style={{ fontSize: 11.5, lineHeight: 15 }}>
        {tab.label}
      </T>
    </>
  );
  return (
    <>
      <Animated.View style={[styles.face, rest]}>{face(REST, false)}</Animated.View>
      <Animated.View style={[styles.face, lit]}>{face(INK, true)}</Animated.View>
    </>
  );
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
  // A tab tapped opens at once, and the capsule slides there once the page is in: started together, the new page's
  // first drawing held the UI thread in the middle of the slide, and the capsule stopped and jumped. Started after it,
  // the slide runs whole, quick and with a little give, within a fifth of a second (tabs are switched many times a day).
  const current = state.routes[state.index]?.name;
  const shown = state.routes.filter((r) => TABS.some((t) => t.name === r.name));
  const at = Math.max(0, shown.findIndex((r) => r.name === current));
  const [w, setW] = useState(0);
  const slot = (w - 12) / Math.max(1, shown.length);
  const x = useSharedValue(-1);
  useEffect(() => {
    if (!slot) return;
    const to = 6 + at * slot;
    // The first place is set, not slid to.
    x.set(x.get() < 0 ? to : withSpring(to, { duration: 260, dampingRatio: 0.78, reduceMotion: ReduceMotion.System }));
  }, [at, slot, x]);
  const capsule = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], opacity: x.get() < 0 ? 0 : 1 }));
  // Once Home has settled, the other tabs are drawn behind it, so opening one is instant (and Podcasts has its lists
  // from the phone ready): one at a time, and only while the reader leaves the screen alone. All three at once, a
  // second and a half in, held Home up for about a second just as the reader began to scroll it.
  useEffect(() => {
    const left = ['/library', '/podcasts', '/quotes'] as const;
    let i = 0;
    let t: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      t = setTimeout(() => {
        // Library waits for its books, made a part at a time (warmLibrary): drawn before, it made them all at once.
        if (!idleFor(2500) || (left[i] === '/library' && !libraryReady())) return next();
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
        <View style={[styles.bar, lift]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {/* The capsule is solid orange with its rounded ends, always drawn: a see-through one that took its colour
              when lit came back on Android as a square. */}
          <Animated.View pointerEvents="none" collapsable={false} style={[styles.capsule, { width: Math.max(0, slot - 6) }, capsule]} />
          {state.routes.map((r) => {
            const i = shown.findIndex((t) => t.key === r.key);
            const tab = TABS.find((t) => t.name === r.name);
            if (!tab || i < 0) return null;
            const on = current === r.name;
            return (
              <Pressable
                key={r.key}
                onPress={() => {
                  if (on) return;
                  tick();
                  // Articles opens on Feeds each time it's pressed, whichever half was open before.
                  if (r.name === 'articles') router.navigate({ pathname: '/articles', params: { at: String(Date.now()) } });
                  else navigateToTab(r.key);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={tab.label}
                style={{ flex: 1, height: TAB_BAR.height }}>
                <TabFace tab={tab} i={i} slot={slot} x={x} />
              </Pressable>
            );
          })}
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
  face: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 3 },
  capsule: { position: 'absolute', top: 7, left: 3, bottom: 7, borderRadius: R.pill, backgroundColor: C.flame },
  bar: {
    height: TAB_BAR.height,
    borderRadius: TAB_BAR.height / 2,
    backgroundColor: C.deep,
    flexDirection: 'row',
    alignItems: 'center',
    // Five equal places; the first and last icons sit well in from the bar's rounded ends.
    paddingHorizontal: 6,
  },
});
