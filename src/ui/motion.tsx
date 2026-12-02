import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';
import type { PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

// The app's motion, kept small: things you touch give way under the finger, and a page's sections rise into place
// once, in order. Both follow the phone's reduce-motion setting.

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

/** A light tick for choices (a chip, a goal), on phones that have it. */
export function tick() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

/** A card or cover you can press: it sinks a little under the finger and springs back. */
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
        s.set(withSpring(scale, SPRING));
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withSpring(1, SPRING));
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
  accessibilityLabel,
  scale = 0.985,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
  accessibilityLabel: string;
  scale?: number;
}) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Animated.View style={[style, a]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => s.set(withSpring(scale, SPRING))}
        onPressOut={() => s.set(withSpring(1, SPRING))}
        accessibilityRole="link"
        accessibilityLabel={accessibilityLabel}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </Animated.View>
  );
}

/** A section that rises into place when the page opens; `i` is its order on the page. */
export function Rise({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  // The web preview's layout animations leave stale layers behind when a page scrolls; phones keep the motion.
  if (Platform.OS === 'web') return <Animated.View style={style}>{children}</Animated.View>;
  return (
    <Animated.View
      entering={FadeInDown.delay(60 + i * 70)
        .duration(420)
        .withInitialValues({ opacity: 0, transform: [{ translateY: 14 }] })
        .reduceMotion(ReduceMotion.System)}
      style={style}>
      {children}
    </Animated.View>
  );
}
