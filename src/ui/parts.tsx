import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextProps, TextStyle, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Outlined, Rounded } from './icons';
import type { IconName } from './icons';
import { GUTTER, K, R, TAMIL_LEADING, TYPE, fontFor, hasTamil, lift } from './theme';
import type { TypeRole } from './theme';

// The small pieces every screen is built from: text, icons, buttons, rows and the page frame.

export type { IconName };

/** An icon: outlined at rest, rounded and filled when `filled` (a selected tab, an active control). */
export function Icon({ name, size = 24, color = K.ink, filled }: { name: IconName; size?: number; color?: string; filled?: boolean }) {
  const Set = filled ? Rounded : Outlined;
  return <Set name={name} size={size} color={color} />;
}

type TProps = TextProps & { v?: TypeRole; color?: string; children?: ReactNode; style?: StyleProp<TextStyle> };

function plain(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(plain).join('');
  return '';
}

/** Text in a role from the type scale. Tamil switches to the role's Noto Tamil partner and gets taller lines. */
export function T({ v = 'body', color = K.ink, style, children, ...rest }: TProps) {
  const role = TYPE[v];
  const text = plain(children);
  const tamil = hasTamil(text);
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: fontFor(role.family, text),
          fontSize: role.size,
          lineHeight: Math.round(role.line * (tamil ? TAMIL_LEADING : 1)),
          letterSpacing: tamil ? 0 : role.tracking,
          color,
        },
        style,
      ]}>
      {children}
    </Text>
  );
}

type ButtonKind = 'fill' | 'tonal' | 'outline' | 'quiet';

/** A pill button. The label names its action. */
export function Button({
  label,
  icon,
  kind = 'fill',
  onPress,
  disabled,
  style,
  small,
}: {
  label: string;
  icon?: IconName;
  kind?: ButtonKind;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const fg = kind === 'fill' ? '#FFFFFF' : K.indigo;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        {
          height: small ? 40 : 48,
          minWidth: 48,
          paddingHorizontal: small ? 18 : 22,
          borderRadius: R.pill,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.45 : 1,
          backgroundColor:
            kind === 'fill' ? (pressed ? K.indigoDeep : K.indigo) : kind === 'tonal' ? (pressed ? '#DDE1F3' : K.indigoSoft) : pressed ? K.indigoSoft : 'transparent',
          borderWidth: kind === 'outline' ? 1 : 0,
          borderColor: K.outline,
        },
        style,
      ]}>
      {icon ? <Icon name={icon} size={small ? 18 : 20} color={fg} /> : null}
      <T v="label" color={fg} numberOfLines={1} style={small ? { fontSize: 14 } : null}>
        {label}
      </T>
    </Pressable>
  );
}

/** A round icon button with a 48dp target. `label` is what TalkBack reads. */
export function IconButton({
  name,
  label,
  onPress,
  color = K.ink,
  filled,
  size = 24,
}: {
  name: IconName;
  label: string;
  onPress?: () => void;
  color?: string;
  filled?: string;
  size?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? K.indigoSoft : (filled ?? 'transparent'),
      })}>
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

/**
 * A tab's page: its serif title at the top left with up to two actions beside it, then the content, which scrolls.
 * The tab bar sits below, so the page needs no bottom inset of its own.
 */
export function TabPage({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: K.ground, paddingTop: insets.top }}>
      <View style={styles.tabHead}>
        <T v="display" accessibilityRole="header">
          {title}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>{actions}</View>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 32, gap: 14 }}>{children}</ScrollView>
    </View>
  );
}

/** A pushed page: back arrow and a title, then the content. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: K.ground, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 4, gap: 4 }}>
        <IconButton name="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T v="headline" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </T>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: insets.bottom + 32, gap: 14 }}>
        {children}
      </ScrollView>
    </View>
  );
}

/** A white card with a soft lift. */
export function Card({ children, style, tint }: { children: ReactNode; style?: StyleProp<ViewStyle>; tint?: string }) {
  return <View style={[{ backgroundColor: tint ?? K.card, borderRadius: R.card, padding: 16 }, tint ? null : lift, style]}>{children}</View>;
}

/** A section's heading, with an optional action on the right ("See all"). */
export function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8 }}>
      <T v="headline" accessibilityRole="header">
        {title}
      </T>
      {action ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={10}>
          <T v="metaM" color={K.indigo} style={{ fontSize: 13.5 }}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A grouped list of rows on a white card. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: K.card, borderRadius: R.card, overflow: 'hidden' }, lift, style]}>{children}</View>;
}

/** One row of a group: an icon, a title, an optional line under it and a value or chevron. */
export function Row({
  icon,
  title,
  sub,
  value,
  onPress,
  divider = true,
  external,
}: {
  icon?: IconName;
  title: string;
  sub?: string;
  value?: string;
  onPress?: () => void;
  divider?: boolean;
  external?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={external ? 'link' : onPress ? 'button' : undefined}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 56,
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: pressed ? K.indigoSoft : 'transparent',
        borderTopWidth: divider ? StyleSheet.hairlineWidth : 0,
        borderTopColor: K.hair,
      })}>
      {icon ? <Icon name={icon} size={22} color={K.indigo} /> : null}
      <View style={{ flex: 1 }}>
        <T v="bodyM">{title}</T>
        {sub ? (
          <T v="meta" color={K.ink2} style={{ marginTop: 2 }}>
            {sub}
          </T>
        ) : null}
      </View>
      {value ? (
        <T v="meta" color={K.mute}>
          {value}
        </T>
      ) : null}
      {onPress ? <Icon name={external ? 'open-in-new' : 'chevron-right'} size={external ? 18 : 22} color={K.mute} /> : null}
    </Pressable>
  );
}

/**
 * An empty state: a picture (a cover, a shelf), a short heading, one line and the next step. Empty is an invitation,
 * never a complaint.
 */
export function Empty({
  art,
  title,
  line,
  actions,
  tint = K.indigoSoft,
}: {
  art?: ReactNode;
  title: string;
  line: string;
  actions?: ReactNode;
  tint?: string;
}) {
  return (
    <View style={{ backgroundColor: tint, borderRadius: R.panel, padding: 20, gap: 14 }}>
      {art}
      <View style={{ gap: 6 }}>
        <T v="cardTitle">{title}</T>
        <T v="body" color={K.ink2}>
          {line}
        </T>
      </View>
      {actions ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tabHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 22,
    paddingRight: 12,
    paddingTop: 10,
    paddingBottom: 14,
  },
});
