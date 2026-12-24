import * as Haptics from 'expo-haptics';
import { useNavigation } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import type { PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

// The app's motion, kept small and quick. Things you touch give way under the finger at once and come back without a
// wobble; sheets slide up over a dimming page; pages open whole. A page's sections rise into place only where it's an
// occasion (the welcome, a recap, a streak), not on pages opened many times a day, where waiting for the last section to
// arrive is lag. All of it follows the phone's reduce-motion setting.

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A strong ease-out for things entering or answering a touch: quick at first, so the change is seen at once. */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
/** The sheet curve (iOS's), for sheets rising from the foot of the screen. */
const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

/**
 * Runs `go` two frames on, so a slide doesn't start inside the costly frame that first draws its sheet. Returns a
 * cancel.
 */
function afterFirstFrame(go: () => void): () => void {
  let id = requestAnimationFrame(() => {
    id = requestAnimationFrame(go);
  });
  return () => cancelAnimationFrame(id);
}

// Whether a sheet's window is on screen yet. Android shows a Modal's window a few frames after it mounts (it was
// measured at 200 to 300 ms as the app starts): a slide started at mount had run by then, so sheets popped up whole
// instead of rising. Inside a SheetModal, the backdrop and sheet wait for its onShow.
const Shown = createContext<boolean | undefined>(undefined);

/** The Modal for a bottom sheet: see-through, edge to edge, no animation of its own (the sheet's is ours). */
export function SheetModal({ visible, onRequestClose, children }: { visible: boolean; onRequestClose: () => void; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  if (!visible && shown) setShown(false);
  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onShow={() => setShown(true)} onRequestClose={onRequestClose}>
      <Shown.Provider value={shown}>{children}</Shown.Provider>
    </Modal>
  );
}

/** How long a sheet takes to slide away; a host that animates its sheet out waits this long before unmounting it. */
export const SHEET_OUT = 220;

const PRESS_IN = { duration: 100, easing: EASE_OUT, reduceMotion: ReduceMotion.System };
const PRESS_OUT = { duration: 160, easing: EASE_OUT, reduceMotion: ReduceMotion.System };

/**
 * A bottom sheet's backdrop: the page behind dims as the sheet rises, and a tap on it closes the sheet. Its Modal has no
 * animation of its own (Android's window fade held the sheet back a few hundred ms after the tap). What's pressed lies
 * behind the sheet, never around it: on Android a button around a list takes the finger from it, and a slow drag
 * didn't scroll (What's new, 2026-12-24).
 */
export function SheetBackdrop({ children, leaving, pointerEvents, ...rest }: Omit<PressableProps, 'style'> & { children: ReactNode; leaving?: boolean }) {
  const reduced = useReducedMotion();
  const shown = useContext(Shown) ?? true;
  const t = useSharedValue(0);
  useEffect(() => {
    const go = () => t.set(withTiming(leaving ? 0 : 1, { duration: reduced ? 120 : leaving ? SHEET_OUT : 240, easing: EASE_OUT }));
    if (leaving) go();
    else if (shown) return afterFirstFrame(go);
  }, [reduced, t, leaving, shown]);
  const a = useAnimatedStyle(() => ({ backgroundColor: `rgba(0,0,0,${(0.38 * t.get()).toFixed(3)})` }));
  return (
    <Animated.View pointerEvents={pointerEvents} style={[{ flex: 1, justifyContent: 'flex-end' }, a]}>
      <Pressable {...rest} style={StyleSheet.absoluteFill} />
      {children}
    </Animated.View>
  );
}

/**
 * A bottom sheet's body: it slides up from the foot of the screen, by its own height, while its Modal fades the page
 * behind it. (A layout animation's `entering` doesn't run inside Android's Modal, so it's driven from its measured
 * height.) With reduce motion it is simply there, as the Modal fades in. A plain view: a tap on it does nothing, and its
 * list has the finger to itself.
 */
export function SheetPressable({ style, children, leaving }: { style?: StyleProp<ViewStyle>; children: ReactNode; leaving?: boolean }) {
  const reduced = useReducedMotion();
  const shown = useContext(Shown) ?? true;
  const [measured, setMeasured] = useState(false);
  const h = useSharedValue(0);
  const y = useSharedValue(reduced ? 0 : 1);
  // It rises once it has its height and its window is on screen.
  useEffect(() => {
    if (measured && shown && !leaving && !reduced) return afterFirstFrame(() => y.set(withTiming(0, { duration: 300, easing: EASE_SHEET })));
  }, [measured, shown, leaving, reduced, y]);
  // `leaving`: the sheet slides back down (its host takes it away after SHEET_OUT), so closing isn't a cut.
  useEffect(() => {
    if (leaving && !reduced) y.set(withTiming(1, { duration: SHEET_OUT, easing: EASE_OUT }));
  }, [leaving, reduced, y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() * (h.get() || 2000) }] }));
  return (
    <Animated.View
      onLayout={(e) => {
        // Kept current (a sheet can grow, as a line's sheet does for Share), so sliding away clears its whole height.
        h.set(e.nativeEvent.layout.height);
        if (!measured) setMeasured(true);
      }}
      style={[style, a]}>
      {children}
    </Animated.View>
  );
}

/** A light tick for choices (a chip, a goal), on phones that have it. */
export function tick() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

/** A card or cover you can press: it sinks a little under the finger and comes back. */
export function Tap({
  children,
  style,
  scale = 0.97,
  ...rest
}: Omit<PressableProps, 'style'> & { children: ReactNode; style?: StyleProp<ViewStyle>; scale?: number }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        s.set(withTiming(scale, PRESS_IN));
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withTiming(1, PRESS_OUT));
        rest.onPressOut?.(e);
      }}
      style={[style, a]}>
      {children}
    </AnimatedPressable>
  );
}

/**
 * A card that opens something when pressed and has its own buttons inside (a Read button on a book's card). The card's
 * tap area lies behind its content, so the buttons sit beside it rather than inside it (a button inside a button is
 * wrong on the web and confuses screen readers); the whole card still sinks under the finger.
 */
export function TapCard({
  children,
  style,
  onPress,
  onLongPress,
  accessibilityLabel,
  accessibilityHint,
  scale = 0.985,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
  /** More things to do with it (a menu), as a long press. */
  onLongPress?: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  scale?: number;
}) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Animated.View style={[style, a]}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityHint={accessibilityHint}
        onPressIn={() => s.set(withTiming(scale, PRESS_IN))}
        onPressOut={() => s.set(withTiming(1, PRESS_OUT))}
        accessibilityRole="link"
        accessibilityLabel={accessibilityLabel}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </Animated.View>
  );
}

/**
 * A section of a page. On an occasion (`reveal`: the welcome, a recap, a streak) it rises into place when the page
 * opens, `i` its order; elsewhere it's simply there, as a page opened many times a day should be.
 */
export function Rise({ i = 0, reveal = false, children, style }: { i?: number; reveal?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  // The web preview's layout animations leave stale layers behind when a page scrolls.
  if (!reveal || Platform.OS === 'web') return <View style={style}>{children}</View>;
  return (
    <Animated.View
      entering={FadeInDown.delay(40 + i * 50)
        .duration(320)
        .easing(EASE_OUT)
        .withInitialValues({ opacity: 0, transform: [{ translateY: 12 }] })
        .reduceMotion(ReduceMotion.System)}
      style={style}>
      {children}
    </Animated.View>
  );
}

/**
 * A book's cover growing into its page as the page opens: up from a little below and smaller, settling with a small
 * spring, as the cover in Apple Books grows from its tile. Still when the phone asks for less motion.
 */
export function Grow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = useSharedValue(0);
  const still = useReducedMotion();
  const navigation = useNavigation();
  // It starts as the page begins to come in (the page is built a moment before it shows, and a spring begun then is
  // over before anyone sees it); a page with no transition starts it a little after it's built.
  useEffect(() => {
    let done = false;
    const start = () => {
      if (done) return;
      done = true;
      p.set(still ? 1 : withSpring(1, { duration: 620, dampingRatio: 0.72 }));
    };
    const off = navigation.addListener('transitionStart' as never, (e: { data?: { closing?: boolean } }) => {
      if (!e.data?.closing) start();
    });
    const t = setTimeout(start, 450);
    return () => {
      off();
      clearTimeout(t);
    };
  }, [p, still, navigation]);
  const a = useAnimatedStyle(() => {
    const t = p.get();
    return { opacity: Math.min(1, t * 4), transform: [{ translateY: (1 - t) * 70 }, { scale: 0.72 + 0.28 * t }] };
  });
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

