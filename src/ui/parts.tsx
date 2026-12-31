import { useNavigation, useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, RefreshControl, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions, PixelRatio } from 'react-native';
import type { FlatList, StyleProp, TextInputProps, TextProps, TextStyle, ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { usePlayerWith } from '@/lib/player';

import { half, letters } from './icons';
import type { IconName } from './icons';
import { Tap, tick } from './motion';
import { Sudar } from './sudar';
import { C, DARK, F, GUTTER, R, TAB_BAR, TAMIL_LEADING, TYPE, fontFor, hasTamil, inputFont, lift } from './theme';
import type { TypeRole } from './theme';

// The small pieces every screen is built from: text, icons, buttons, rows and the page frames.

export type { IconName };

/** An icon: Solar's linear at rest, its bold when `filled` (an open tab, a chosen option, a primary action), in one
 * tone. `fixed`: holds its size whatever the phone's text size, where its place can't grow (the tab bar). */
export function Icon({ name, size = 24, color = C.ink, filled, fixed }: { name: IconName; size?: number; color?: string; filled?: boolean; fixed?: boolean }) {
  const l = letters(name, filled);
  // Hidden from screen readers: the glyph would otherwise join a button's spoken name as an empty word, with a comma.
  return (
    <Text selectable={false} allowFontScaling={!fixed} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ fontFamily: l.family, fontSize: size, color }}>
      {l.tone ? <Text style={{ color: half(color) }}>{l.tone}</Text> : null}
      {l.main}
    </Text>
  );
}

type TProps = TextProps & { v?: TypeRole; color?: string; children?: ReactNode; style?: StyleProp<TextStyle>; justify?: boolean };

/** Long reading text set to both edges, as a printed page: a paragraph of a book's About, a summary, an episode's notes,
 * a review. Not a short line (its few words would stretch apart), and not with the phone's text very large, where a
 * line holds a few words and the gaps between them would open into rivers. Never Tamil: its words are long, so even at the
 * usual size a line holds two or three. */
const JUSTIFY_FROM = 140;
const justified = (text: string) => text.length >= JUSTIFY_FROM && PixelRatio.getFontScale() < 1.6;

/** Android cuts a shortened line to fit a "…" it measures in its own font (0.67 of the size) and without the phone's text
 * size, then draws ours, up to 1.0 wide and as large as the text: the last dot fell off the edge, or two of them. It takes
 * that size from the outer text, so a line that may be shortened wears a larger size outside, and its true one inside. */
const DOTS = 1.6;

function plain(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(plain).join('');
  return '';
}

/** Text in a role from the type scale. Tamil switches to the role's Noto Tamil partner and gets taller lines. */
/** The least line height Tamil text gets, as a multiple of its size (its letters' full height, with a little air). */
const TAMIL_MIN = 1.5;

export function T({ v = 'body', color = C.ink, style, children, justify, ...rest }: TProps) {
  const role = TYPE[v];
  const text = plain(children);
  const tamil = hasTamil(text);
  // Tamil's letters reach further above and below than English's: a line height set for English (a card's title at
  // 21 on 25) cuts their tops and bottoms off. So a Tamil line is never shorter than TAMIL_MIN times its size,
  // whatever the style asks.
  const own = tamil ? StyleSheet.flatten(style) : undefined;
  const size = own?.fontSize ?? role.size;
  const line = Math.round(role.line * (tamil ? TAMIL_LEADING : 1));
  const cut = Platform.OS === 'android' && !!rest.numberOfLines && !rest.adjustsFontSizeToFit;
  const drawn = cut ? (StyleSheet.flatten(style)?.fontSize ?? role.size) : 0;
  const tall = own ? Math.max(own.lineHeight ?? line, Math.ceil(size * TAMIL_MIN)) : undefined;
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: fontFor(role.family, text),
          fontSize: role.size,
          lineHeight: line,
          letterSpacing: tamil ? 0 : role.tracking,
          color,
        },
        // At its natural spacing: evened out with its letters drawn tighter, Android runs each line a little past the edge
        // and cuts its last letter.
        (justify ?? v === 'read') && !tamil && justified(text) ? { textAlign: 'justify', letterSpacing: 0 } : null,
        style,
        tall ? { lineHeight: tall } : null,
        cut ? { fontSize: drawn * DOTS * PixelRatio.getFontScale() } : null,
      ]}>
      {cut ? <Text style={{ fontSize: drawn }}>{children}</Text> : children}
    </Text>
  );
}

export type ButtonKind = 'fill' | 'light' | 'outline' | 'glass' | 'quiet';

const BUTTON: Record<ButtonKind, { bg: string; fg: string; pressed: string; border?: string }> = {
  // The flame's orange, with near-black type: everything you can press (DESIGN.md).
  fill: { bg: C.flame, fg: C.onFlame, pressed: '#E85A1E' },
  // On a book's colour: white with black type, at night too.
  light: { bg: C.white, fg: '#1C1712', pressed: '#F1E8DC' },
  outline: { bg: C.card, fg: C.ink, pressed: C.press, border: C.ink },
  glass: { bg: 'rgba(255,255,255,0.18)', fg: C.white, pressed: 'rgba(255,255,255,0.28)' },
  quiet: { bg: 'transparent', fg: C.ink, pressed: C.press },
};

/** A pill button. The label names its action. */
export function Button({
  label,
  icon,
  kind = 'fill',
  onPress,
  disabled,
  style,
  small,
  busy,
}: {
  label: string;
  icon?: IconName;
  kind?: ButtonKind;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  /** Working on it: a spinner in place of the icon, and no second press. */
  busy?: boolean;
}) {
  // Not ready to press: an orange button loses its orange (orange means press) and keeps a name that can be read; the
  // half-faded orange was dark brown on brown at night.
  const off = !!disabled && !busy;
  const k = off && kind === 'fill' ? { bg: C.press, fg: C.ink2, pressed: C.press, border: undefined } : BUTTON[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      style={({ pressed }) => [
        {
          // Grows with the phone's text size, and takes a second line before it cuts its name short.
          minHeight: small ? 40 : 52,
          paddingVertical: 4,
          minWidth: 48,
          paddingHorizontal: small ? 16 : 24,
          borderRadius: R.pill,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: busy ? 0.85 : off && kind !== 'fill' ? 0.55 : 1,
          backgroundColor: pressed ? k.pressed : k.bg,
          borderWidth: k.border ? 1.5 : 0,
          borderColor: k.border,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}>
      {busy ? <ActivityIndicator size="small" color={k.fg} /> : icon ? <Icon name={icon} size={small ? 19 : 21} color={k.fg} filled /> : null}
      <T v="label" color={k.fg} numberOfLines={label.includes(' ') ? 2 : 1} style={[{ flexShrink: 1, textAlign: 'center' }, small ? { fontSize: 14 } : { fontSize: 16 }]}>
        {label}
      </T>
    </Pressable>
  );
}

/**
 * A round 40dp button for a header (search, profile, more), as Apple Books puts them: white with a hairline on the
 * page, or a soft glass on a coloured page. `label` is what TalkBack reads; the touch area is 48dp.
 */
export function RoundButton({
  name,
  label,
  onPress,
  glass,
  color,
  size = 22,
  filled,
  tone,
  children,
}: {
  name?: IconName;
  label: string;
  onPress?: () => void;
  glass?: boolean;
  color?: string;
  size?: number;
  filled?: boolean;
  /** Colours for a page with its own ground (the reader's themes): its surface, ink and hairline. */
  tone?: { bg: string; fg: string; line: string };
  children?: ReactNode;
}) {
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      scale={0.92}
      style={{
        minWidth: 40,
        height: 40,
        borderRadius: R.pill,
        paddingHorizontal: children ? 10 : 0,
        flexDirection: 'row',
        gap: 4,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tone ? tone.bg : glass ? 'rgba(255,255,255,0.16)' : C.card,
        borderWidth: glass ? 0 : StyleSheet.hairlineWidth * 2,
        borderColor: tone ? tone.line : C.line,
      }}>
      {name ? <Icon name={name} size={size} color={color ?? (tone ? tone.fg : glass ? C.white : C.ink)} filled={filled} /> : null}
      {children}
    </Tap>
  );
}

/** The space a tab's page leaves at its foot, so its last row clears the floating tab bar. */
export function useTabBarRoom() {
  const insets = useSafeAreaInsets();
  // Something playing puts the mini player over the tab bar (60, and 8 between).
  const playing = usePlayerWith((s) => !!s.item);
  return insets.bottom + TAB_BAR.height + TAB_BAR.gap + 24 + (playing ? 68 : 0);
}

/** Room at the foot of a page off the tabs for the mini player there (PageMini), while something is put on. */
export function useMiniRoom() {
  return usePlayerWith((s) => (s.item ? 76 : 0));
}

/**
 * A tab's page: the big serif title at the top left with its actions beside it, then the content, which scrolls. As
 * the big title scrolls away, a compact solid bar with the title fades in, as Apple's apps do.
 */
/** How far a tab page has scrolled, for the sections drawn as it nears them (Later). */
const ScrollY = createContext<SharedValue<number> | null>(null);

// Sections waiting to be drawn, one a frame, so a page full of covers never holds the phone up for long: a tap still
// gets through between them.
const waiting: (() => void)[] = [];
let draining = false;
function drawSoon(show: () => void) {
  waiting.push(show);
  if (draining) return;
  draining = true;
  const next = () => {
    const f = waiting.shift();
    if (!f) {
      draining = false;
      return;
    }
    f();
    requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
}

/**
 * A section drawn while the page stands still, soon after it opens, one section a frame; or sooner, when the page is
 * scrolled to within two screens of it. Drawing a shelf (its covers and pictures) takes the same thread as scrolling,
 * so sections drawn during a fling made the scroll shake; drawn in the still moments, they are there before the reader
 * scrolls. Until then a space about its height (`height`). Off a tab page's scroll it is drawn at once (still a frame
 * later, in turn with the others).
 */
/** False while the page is still sliding in, then true: what's below the fold waits, so the slide stays smooth. */
export function useSettled() {
  const nav = useNavigation();
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 480);
    const off = nav.addListener('transitionEnd' as never, () => {
      clearTimeout(t);
      setSettled(true);
    });
    return () => {
      clearTimeout(t);
      off();
    };
  }, [nav]);
  return settled;
}

/** Drawn once the page has finished sliding in; until then a space of `height`. */
export function Settled({ height = 0, children }: { height?: number; children: ReactNode }) {
  return useSettled() ? <>{children}</> : <View style={{ height }} />;
}

export function Later({ height, children }: { height: number; children: ReactNode }) {
  const y = useContext(ScrollY);
  const settled = useSettled();
  const { height: screen } = useWindowDimensions();
  const [top, setTop] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const reveal = () => drawSoon(() => setShown(true));
  useEffect(() => {
    if (!y) {
      if (settled) drawSoon(() => setShown(true));
      return;
    }
    // Drawn once the page has stood still a moment: the scroll is read twice, a little apart.
    let t: ReturnType<typeof setTimeout>;
    const when = (wait: number) => {
      t = setTimeout(() => {
        const at = y.get();
        t = setTimeout(() => (y.get() === at ? drawSoon(() => setShown(true)) : when(300)), 120);
      }, wait);
    };
    when(500);
    return () => clearTimeout(t);
  }, [y, settled]);
  useAnimatedReaction(
    () => (y && top != null ? y.get() + screen * 2 > top : false),
    (near, was) => {
      if (near && !was) scheduleOnRN(reveal);
    },
    [top, screen],
  );
  if (shown) return <>{children}</>;
  return <View style={{ height }} onLayout={(e) => setTop(e.nativeEvent.layout.y)} />;
}

type Refresh = () => Promise<unknown>;
const PullSlot = createContext<((fn: Refresh | undefined) => void) | null>(null);

/**
 * Pull to refresh for the page this is drawn in, from a part of it that holds the list (a catalogue, a feed): while it
 * is on screen, pulling the page down runs `refresh`.
 */
export function useRefresh(refresh: Refresh | undefined) {
  const set = useContext(PullSlot);
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  const on = !!refresh;
  useEffect(() => {
    if (!set || !on) return;
    set(() => latest.current?.() ?? Promise.resolve());
    return () => set(undefined);
  }, [set, on]);
}

const PULL_MAX = 8000;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Pull to refresh, as every podcast app has it: the spinner in the page's own ink while `onRefresh` runs. */
export function usePull(onRefresh: (() => Promise<unknown>) | undefined, offset = 0) {
  const [busy, setBusy] = useState(false);
  // Always there, switched on or off: on Android a scroll view given a refresh control later (a section that loads
  // after the page, such as Friends lately once the account is read) is built again, and jumps back to the top.
  return (
    <RefreshControl
      enabled={!!onRefresh}
      refreshing={busy}
      onRefresh={() => {
        if (!onRefresh) return;
        setBusy(true);
        // The spinner shows the pull was felt, and never stays: past a few seconds the page keeps what it has and
        // takes in the rest as it comes (a slow catalogue or feed mustn't hold it).
        const settled = Promise.resolve()
          .then(onRefresh)
          .catch(() => {});
        Promise.all([Promise.race([settled, wait(PULL_MAX)]), wait(450)]).then(() => setBusy(false));
      }}
      progressViewOffset={offset}
      colors={[C.ink]}
      tintColor={C.ink}
      progressBackgroundColor={C.card}
    />
  );
}

/** A tab's page. `tint`: the colour of the book the reader is in, washing down from the top (DESIGN.md). */
/** A tab's page. `headline` is the big title in two parts, the second in the flame's italic ("Free to" "read."); `title`
 * names the page in the bar that comes in as it scrolls, and is the big title when there's no headline. */
export function TabPage({ title, headline, sub, actions, children, gap = 0, onRefresh }: { title: string; headline?: [string, string]; sub?: string; actions?: ReactNode; children: ReactNode; gap?: number; onRefresh?: () => Promise<unknown> }) {
  const insets = useSafeAreaInsets();
  const room = useTabBarRoom();
  const [inner, setInner] = useState<Refresh | undefined>(undefined);
  const register = useCallback((fn: Refresh | undefined) => setInner(() => fn), []);
  const pull = usePull(onRefresh ?? inner, insets.top);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const bar = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [28, 58], [0, 1], 'clamp') }));
  const big = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, 40], [1, 0], 'clamp'), transform: [{ scale: interpolate(y.get(), [-80, 0], [1.08, 1], 'clamp') }] }));
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <ScrollY.Provider value={y}>
        <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" refreshControl={pull} contentContainerStyle={{ paddingTop: insets.top + (headline ? 10 : 22), paddingBottom: room, gap }} showsVerticalScrollIndicator={false}>
          {headline ? (
            // A two-part headline takes the page's whole width: the greeting and the buttons sit on the line above it.
            <View style={[styles.tabHead, { flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 40 }}>
                <T v="metaM" color={C.ink2} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {sub ?? ''}
                </T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{actions}</View>
              </View>
              <Animated.View style={[{ transformOrigin: 'left center' }, big]}>
                <T v="display" accessibilityRole="header" accessibilityLabel={headline.join(' ')}>
                  {headline[0] + ' '}
                  <Text style={{ fontFamily: fontFor(F.italic, headline[1]), color: C.flame, letterSpacing: -0.4 }}>{headline[1]}</Text>
                </T>
              </Animated.View>
            </View>
          ) : (
            <View style={styles.tabHead}>
              <Animated.View style={[{ transformOrigin: 'left center', flexShrink: 1 }, big]}>
                {sub ? (
                  <T v="metaM" color={C.ink2} numberOfLines={1} style={{ marginBottom: 2 }}>
                    {sub}
                  </T>
                ) : null}
                <T v="display" accessibilityRole="header">
                  {title}
                </T>
              </Animated.View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{actions}</View>
            </View>
          )}
          <PullSlot.Provider value={register}>{children}</PullSlot.Provider>
        </Animated.ScrollView>
      </ScrollY.Provider>
      <Animated.View pointerEvents="none" style={[styles.bar, { height: insets.top + 46, paddingTop: insets.top }, bar]}>
        <T v="cardTitle">
          {title}
        </T>
      </Animated.View>
    </View>
  );
}

/** What the keyboard covers, on a page that scrolls: with the app drawn edge to edge, the window keeps its size under
 * the keyboard, so `KeyboardRoom` shortens the list by it, and the field being typed in comes up with what follows it
 * (usually the button) in view. `offset` is how far the list is scrolled. */
export function useKeyboardReveal(scrollTo: (y: number) => void, offset: () => number, top: number) {
  const now = useRef({ scrollTo, offset, top });
  useEffect(() => {
    now.current = { scrollTo, offset, top };
  });
  const navigation = useNavigation();
  // Only a field on this page: a question or a sheet over it has its own room.
  const mine = useRef(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const on = Keyboard.addListener('keyboardDidShow', (e) => {
      clearTimeout(t);
      // After the list has been shortened.
      t = setTimeout(() => {
        const field = TextInput.State.currentlyFocusedInput();
        if (!mine.current || !field || !navigation.isFocused()) return;
        field.measureInWindow((_x, y, _w, h) => {
          const { scrollTo: go, offset: at, top: head } = now.current;
          const under = y + h + FIELD_BELOW - e.endCoordinates.screenY;
          // Past the page's title, never resting halfway through its change into the bar's.
          if (under > 0) go(Math.max(TITLE_GONE, at() + Math.max(0, Math.min(under, y - head))));
        });
      }, 120);
    });
    return () => {
      clearTimeout(t);
      on.remove();
    };
  }, [navigation]);
  return { onFocus: () => void (mine.current = true), onBlur: () => void (mine.current = false) };
}
/** Room kept under the field being typed in: the gap to the next thing and a whole button. */
const FIELD_BELOW = 84;
/** How far a page scrolls before its big title has given way to the bar's. */
const TITLE_GONE = 60;

/** Around a page's scrolling list: ends it at the keyboard's top. */
export function KeyboardRoom({ children, ...focus }: { children: ReactNode; onFocus?: () => void; onBlur?: () => void }) {
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} {...focus}>
      {children}
    </KeyboardAvoidingView>
  );
}

/** A long list in a Page: its items, a key for each, and how to draw one. */
export type PageList<Item> = { data: readonly Item[]; keyOf: (item: Item, i: number) => string; row: (item: Item, i: number) => ReactNode };

/** A pushed page: a round back button, then a big title, then the content. Scrolled, a solid bar with the back button
 * and the title comes over the content (DESIGN.md: solid bars over scrolling content). */
/** The bar over a page once it has scrolled (`y`): its title and its Back, which sits over the page's own. */
export function TitleBar({ y, title, onBack, line = true }: { y: SharedValue<number>; title: string; onBack: () => void; line?: boolean }) {
  const insets = useSafeAreaInsets();
  const shown = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [24, 56], [0, 1], 'clamp') }));
  return (
    <Animated.View pointerEvents="box-none" style={[styles.bar, { height: insets.top + 56, paddingTop: insets.top, zIndex: 3 }, line ? null : { borderBottomWidth: 0 }, shown]}>
      <View style={{ position: 'absolute', left: 16, bottom: 8 }}>
        <RoundButton name="arrow-back" label="Back" onPress={onBack} />
      </View>
      <T v="label" numberOfLines={1} style={{ fontSize: 16, maxWidth: '62%' }}>
        {title}
      </T>
    </Animated.View>
  );
}

/** The pinned part's place in a Page's list (its first row). */
const PIN = { pinned: true };

/** `list`: a long list under the page's content, only the rows near the screen drawn (a chart of 100, a shelf of 500).
 * With a list, `pinned` (a search and its shelves) sits over the list and stays under the top bar as the rows scroll,
 * and `toTop` brings a Back to top button once the page is a screen down. */
export function Page<Item = never>({ title, barTitle, sub, children, actions, onRefresh, list: rows, pinned, toTop }: { title?: string; barTitle?: string; sub?: string; children?: ReactNode; actions?: ReactNode; onRefresh?: Refresh; list?: PageList<Item>; pinned?: ReactNode; toTop?: boolean }) {
  const insets = useSafeAreaInsets();
  // A part of the page can offer its own refresh (useRefresh); the page's own comes first.
  const [inner, setInner] = useState<Refresh | undefined>(undefined);
  const register = useCallback((fn: Refresh | undefined) => setInner(() => fn), []);
  const pull = usePull(onRefresh ?? inner, insets.top);
  const mini = useMiniRoom();
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  const list = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const long = useRef<FlatList<Item>>(null);
  const keyboard = useKeyboardReveal((to) => (long.current ? long.current.scrollToOffset({ offset: to, animated: true }) : list.current?.scrollTo({ y: to, animated: true })), () => y.get(), insets.top + 64);
  // With a pinned part the list starts under the top bar (its back button stays in the strip above, where it always
  // is), so the list's own sticky header holds the pinned part right under the bar. The bar's line moves to the foot of
  // the pinned part once it's holding.
  const pin = !!(rows && pinned);
  const barH = insets.top + 56;
  const room = { paddingTop: pin ? 0 : insets.top + 8, paddingBottom: insets.bottom + 40 + mini };
  const pinAt = useSharedValue(1e9);
  const pinLine = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [pinAt.get(), pinAt.get() + 8], [0, 1], 'clamp') }));
  const barLine = useAnimatedStyle(() => ({ opacity: Math.min(interpolate(y.get(), [0, 8], [0, 1], 'clamp'), interpolate(y.get(), [pinAt.get(), pinAt.get() + 8], [1, 0], 'clamp')) }));
  const height = useWindowDimensions().height;
  const [up, setUp] = useState(false);
  useAnimatedReaction(
    () => !!toTop && y.get() > height,
    (on, was) => {
      if (on !== was) scheduleOnRN(setUp, on);
    },
    [toTop, height],
  );
  const toTopIn = useAnimatedStyle(() => ({ opacity: withTiming(up ? 1 : 0, { duration: 180 }), transform: [{ scale: withTiming(up ? 1 : 0.9, { duration: 180 }) }] }));
  const topRow = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 }}>
      <RoundButton name="arrow-back" label="Back" onPress={back} />
      <View style={{ flexDirection: 'row', gap: 8 }}>{actions}</View>
    </View>
  );
  const head = (
    <View onLayout={pin ? (e) => pinAt.set(e.nativeEvent.layout.height) : undefined}>
      {pin ? null : topRow}
      {title ? (
        // Pinned, the title sits where it would under the back button: 8 + 40 + 14 from the safe area's top, less the bar.
        <T v="display" accessibilityRole="header" numberOfLines={3} style={{ paddingHorizontal: GUTTER, marginTop: pin ? 6 : 14, marginBottom: sub ? 2 : 8 }}>
          {title}
        </T>
      ) : null}
      {sub ? (
        <T v="meta" color={C.ink2} numberOfLines={3} style={{ paddingHorizontal: GUTTER, marginBottom: 12 }}>
          {sub}
        </T>
      ) : null}
      <PullSlot.Provider value={register}>{children}</PullSlot.Provider>
    </View>
  );
  const data: readonly (Item | typeof PIN)[] | undefined = pin ? [PIN, ...rows!.data] : rows?.data;
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      {/* The status bar's strip stays solid; the bar under it comes in as the page scrolls. Until then only its back
          button (over the page's own) takes a tap. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.page, zIndex: 2 }} />
      {/* Solid under the phone's own buttons, so nothing scrolls beneath them (DESIGN.md: solid bars). */}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page, zIndex: 2 }} />
      <TitleBar y={y} title={title ?? barTitle ?? ''} onBack={back} line={!pin} />
      {pin ? (
        <>
          <View style={{ height: barH, paddingTop: insets.top + 8 }}>{topRow}</View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: barH - StyleSheet.hairlineWidth * 2, left: 0, right: 0, height: StyleSheet.hairlineWidth * 2, backgroundColor: C.line, zIndex: 3 }, barLine]} />
        </>
      ) : null}
      <KeyboardRoom {...keyboard}>
        {rows ? (
          <Animated.FlatList
            ref={long as never}
            data={data}
            keyExtractor={(item, i) => (item === PIN ? 'pinned' : rows.keyOf(item as Item, pin ? i - 1 : i))}
            renderItem={({ item, index }) =>
              item === PIN ? (
                <View style={{ backgroundColor: C.page }}>
                  {pinned}
                  <Animated.View style={[{ height: StyleSheet.hairlineWidth * 2, backgroundColor: C.line }, pinLine]} />
                </View>
              ) : (
                <>{rows.row(item as Item, pin ? index - 1 : index)}</>
              )
            }
            ListHeaderComponent={head}
            stickyHeaderIndices={pin ? [1] : undefined}
            // A screenful at once, the rest as the page settles or scrolls.
            initialNumToRender={10}
            windowSize={9}
            onScroll={onScroll}
            scrollEventThrottle={16}
            keyboardShouldPersistTaps="handled"
            refreshControl={pull}
            contentContainerStyle={room}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <Animated.ScrollView ref={list} onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" refreshControl={pull} contentContainerStyle={room} showsVerticalScrollIndicator={false}>
            {head}
          </Animated.ScrollView>
        )}
      </KeyboardRoom>
      {toTop ? (
        <Animated.View pointerEvents={up ? 'box-none' : 'none'} style={[{ position: 'absolute', right: GUTTER, bottom: insets.bottom + 20 + mini, zIndex: 3 }, toTopIn]}>
          <Tap
            onPress={() => {
              tick();
              long.current?.scrollToOffset({ offset: 0, animated: true });
              list.current?.scrollTo({ y: 0, animated: true });
            }}
            accessibilityRole="button"
            accessibilityLabel="Back to top"
            hitSlop={6}
            scale={0.92}
            style={{ width: 48, height: 48, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: C.line, ...lift }}>
            <Icon name="keyboard-arrow-up" size={26} color={C.ink} />
          </Tap>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** A section's heading in the serif, with an optional chevron (it opens more) and a line under it. */
export function SectionHead({ title, sub, onPress, action, style }: { title: string; sub?: string; onPress?: () => void; action?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ paddingHorizontal: GUTTER }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : 'header'} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, flex: 1, minWidth: 0 }}>
          {/* A known width to measure against: shrink-wrapped, Android cut a two-word title to its first word. Android
              also measures a negatively tracked title a hair short and drops its last word ("Most read this"), so the
              head is set at its natural spacing. */}
          <T v="section" textBreakStrategy="simple" style={{ flexShrink: 1, flexGrow: onPress && !action ? 0 : 1, minWidth: 0, letterSpacing: 0 }}>
            {title}
          </T>
          {onPress && !action ? <Icon name="chevron-right" size={24} color={C.mute} /> : null}
        </Pressable>
        {action ? (
          <Pressable onPress={onPress} accessibilityRole="button" hitSlop={10} style={{ marginLeft: 12 }}>
            <T v="metaM" color={C.ink2}>
              {action}
            </T>
          </Pressable>
        ) : null}
      </View>
      {sub ? (
        <T v="meta" color={C.ink2} style={{ marginTop: 2 }}>
          {sub}
        </T>
      ) : null}
    </View>
  );
}

/** A field, to move on to the next one from the keyboard. */
export type FieldRef = ComponentRef<typeof TextInput>;

/** A form's field: its name above it, so it can still be read once something is typed. `hint` says the rest in a few
 * words, inside the empty field. */
export function Field({ label, hint, style, value, box, ...rest }: Omit<TextInputProps, 'placeholder' | 'value'> & { label: string; hint?: string; value: string; box?: StyleProp<ViewStyle>; ref?: Ref<FieldRef> }) {
  return (
    <View style={[{ gap: 8 }, box]}>
      <T v="metaM" color={C.ink2} importantForAccessibility="no" accessibilityElementsHidden>
        {label}
      </T>
      <TextInput
        value={value}
        placeholder={hint}
        placeholderTextColor={C.mute}
        selectionColor={C.flame}
        accessibilityLabel={hint ? `${label}, ${hint}` : label}
        {...rest}
        style={[
          { minHeight: 52, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, color: C.ink },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          inputFont(F.sans, 16, value),
          style,
        ]}
      />
    </View>
  );
}

/** Whether a row is in a Group: there it sits in from the group's edge, on a bare page on the page's own text edge. */
const InGroup = createContext(false);

/** A grouped list of rows, on a card: white with a fine edge by day, a step lighter at night (as Home's streak card). */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <InGroup.Provider value>
      <View style={[{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, overflow: 'hidden', marginHorizontal: GUTTER }, style]}>{children}</View>
    </InGroup.Provider>
  );
}

/** One row of a group: an icon, a title, an optional line under it, and a value or a chevron. */
export function Row({
  icon,
  title,
  sub,
  value,
  onPress,
  divider = true,
  external,
  on,
}: {
  icon?: IconName;
  title: string;
  sub?: string;
  value?: string;
  /** On or off: the row is a switch, and `onPress` turns it. */
  on?: boolean;
  onPress?: () => void;
  divider?: boolean;
  external?: boolean;
}) {
  const grouped = useContext(InGroup);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={on !== undefined ? 'switch' : external ? 'link' : onPress ? 'button' : undefined}
      accessibilityState={on !== undefined ? { checked: on } : undefined}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: grouped ? 16 : GUTTER, backgroundColor: pressed ? C.press : 'transparent' })}>
      {icon ? <Icon name={icon} size={22} color={C.ink} /> : null}
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          marginLeft: icon ? 14 : 0,
          paddingRight: grouped ? 14 : GUTTER - 6,
          paddingVertical: 12,
          borderTopWidth: divider ? StyleSheet.hairlineWidth * 2 : 0,
          borderTopColor: C.line,
          minHeight: 56,
        }}>
        <View style={{ flex: 1 }}>
          <T v="bodyM">{title}</T>
          {sub ? (
            <T v="meta" color={C.ink2} style={{ marginTop: 1 }}>
              {sub}
            </T>
          ) : null}
        </View>
        {value ? (
          <T v="meta" color={C.ink2}>
            {value}
          </T>
        ) : null}
        {on !== undefined ? (
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <Toggle value={on} onChange={() => onPress?.()} label={title} />
          </View>
        ) : onPress ? <Icon name={external ? 'open-in-new' : 'chevron-right'} size={external ? 18 : 22} color={C.mute} /> : null}
      </View>
    </Pressable>
  );
}

/** A small choice chip, black when chosen, with an icon. */
export function Chip({ label, icon, on, onPress }: { label: string; icon?: IconName; on?: boolean; onPress?: () => void }) {
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!on }}
      hitSlop={4}
      scale={0.95}
      style={{
        minHeight: 40,
        borderRadius: R.pill,
        paddingLeft: icon || on ? 11 : 15,
        paddingRight: 15,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        backgroundColor: on ? C.ink : C.card,
        borderWidth: on ? 0 : 1,
        borderColor: C.outline,
      }}>
      {on ? <Icon name="check" size={18} color={C.onInk} /> : icon ? <Icon name={icon} size={18} color={C.ink} /> : null}
      <T v="control" color={on ? C.onInk : C.ink}>
        {label}
      </T>
    </Tap>
  );
}

/** A few choices of which one holds (an order, a language), side by side in a band: the one chosen is a filled pill.
 * For narrowing a list; a choice that adds or removes something is a Chip. */
export function Segmented<V extends string>({ options, value, onChange, label }: { options: { id: V; label: string }[]; value: V; onChange: (v: V) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', alignSelf: 'flex-start', padding: 3, borderRadius: R.pill, backgroundColor: C.band }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            onPress={() => {
              if (on) return;
              tick();
              onChange(o.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            hitSlop={{ top: 4, bottom: 4 }}
            style={{ minHeight: 36, minWidth: 44, paddingHorizontal: 14, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : 'transparent' }}>
            <T v="control" color={on ? C.onInk : C.ink2}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small outlined tag under a cover, as Apple Books marks GET and SAMPLE. */
export function Tag({ label, color = C.ink }: { label: string; color?: string }) {
  return (
    <View style={{ borderWidth: 1.2, borderColor: color, borderRadius: R.pill, paddingHorizontal: 7, minHeight: 19, paddingVertical: 1, justifyContent: 'center' }}>
      <T v="small" color={color} style={{ lineHeight: 13, letterSpacing: 0.4 }}>
        {label}
      </T>
    </View>
  );
}

/** An empty state: a picture, a heading, one line and the next step. Empty is an invitation, never a complaint. */
export function Empty({ art, title, line, actions, style }: { art?: ReactNode; title: string; line: string; actions?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.hero, padding: 22, gap: 14, marginHorizontal: GUTTER }, style]}>
      {art ?? <Sudar size={64} mood="curious" />}
      <View style={{ gap: 6 }}>
        <T v="section" style={{ fontSize: 20, lineHeight: 26 }}>
          {title}
        </T>
        <T v="body" color={C.ink2}>
          {line}
        </T>
      </View>
      {actions ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: C.page,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderBottomColor: C.line,
  },
  tabHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: GUTTER,
    // Room under the page's title before its first section's own serif heading, so the two never read as one block.
    marginBottom: 32,
  },
});

/** A row with a switch at its end: a tap anywhere on it turns the switch, as in Settings. */
export function SwitchRow({ value, onChange, label, disabled, style, children }: { value: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center' }, style, pressed ? { backgroundColor: C.press } : null]}>
      {children}
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Toggle value={value} onChange={onChange} label={label} disabled={disabled} />
      </View>
    </Pressable>
  );
}

/** The one on/off switch: black with a white knob when on; in the dark look a grey track with a white knob, since
 *  Android's knob hangs over the track's ends and a dark one would vanish into a dark card. */
export function Toggle({ value, onChange, label, disabled }: { value: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      disabled={disabled}
      accessibilityLabel={label}
      trackColor={{ false: C.outline, true: DARK ? C.mute : C.ink }}
      thumbColor={value ? (DARK ? C.ink : C.white) : DARK ? C.ink2 : C.white}
      ios_backgroundColor={C.outline}
      {...(Platform.OS === 'web' ? { activeThumbColor: DARK ? C.ink : C.white } : null)}
    />
  );
}
