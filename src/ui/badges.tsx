import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Standing } from '@/lib/badges';
import { BADGE_COUNT, titleFor, toGo } from '@/lib/growth';

import { Badge, openBadge } from './badge3d';
import { Tap, tick } from './motion';
import { Icon, T } from './parts';
import { C, F, GUTTER, LOOKS, PLANK, R, plankOf } from './theme';

// Badges in a page: three to a shelf, standing on the same plank as the books, and the next one to win with how far it is.

/** Up to three badges on a shelf. Fewer leave their room empty, so shelves line up down the page. `whose`: a friend's. */
export function BadgeShelf({ badges, whose, friend, style }: { badges: (Pick<Standing, 'family' | 'n' | 'name'> & { at?: number })[]; whose?: string; friend?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ paddingHorizontal: GUTTER }, style]}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[0, 1, 2].map((i) => {
          const b = badges[i];
          if (!b) return <View key={i} style={{ flex: 1 }} />;
          const won = !!whose || b.at !== undefined;
          return (
            <Tap
              key={i}
              onPress={() => (tick(), openBadge({ family: b.family, n: b.n, name: b.name, whose, friend }))}
              accessibilityRole="button"
              accessibilityLabel={`${b.name}${won ? '' : ', not won yet'}`}
              scale={0.95}
              style={{ flex: 1, alignItems: 'center' }}>
              {/* Its foot rests on the plank, so the light under it falls on the shelf. */}
              <Badge family={b.family} n={b.n} earned={won} size={96} />
            </Tap>
          );
        })}
      </View>
      <View style={[PLANK, { marginTop: -3 }]} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 7 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {[0, 1, 2].map((i) => (
          <T key={i} v="small" color={badges[i] && (whose || badges[i].at !== undefined) ? C.ink : C.mute} numberOfLines={2} maxFontSizeMultiplier={1.5} style={{ flex: 1, textAlign: 'center' }}>
            {badges[i]?.name ?? ''}
          </T>
        ))}
      </View>
    </View>
  );
}

/** A badge still to win: itself in clay, what's left to do, and how far along. */
export function NextBadge({ s, style }: { s: Standing; style?: StyleProp<ViewStyle> }) {
  return (
    <Tap
      onPress={() => (tick(), openBadge(s))}
      accessibilityRole="button"
      accessibilityLabel={`Next: ${s.name}. ${toGo(s.family, s.n, s.left)}`}
      scale={0.98}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, paddingVertical: 12, paddingLeft: 12, paddingRight: 18 }, style]}>
      <Badge family={s.family} n={s.n} earned={false} size={64} />
      <View style={{ flex: 1, gap: 2 }}>
        <T v="label" numberOfLines={2}>
          {s.name}
        </T>
        <T v="meta" color={C.ink2}>
          {toGo(s.family, s.n, s.left)}
        </T>
        <View style={{ height: 6, borderRadius: R.pill, backgroundColor: C.band, overflow: 'hidden', marginTop: 6 }}>
          <View style={{ width: `${Math.max(2, Math.round(s.part * 100))}%`, height: 6, borderRadius: R.pill, backgroundColor: C.flame }} />
        </View>
      </View>
    </Tap>
  );
}

type Shown = Pick<Standing, 'family' | 'n' | 'name'> & { at?: number };

/**
 * The badges on a profile: a dark case with a lamp over each of its three places, so the metal and enamel shine, on a
 * shelf of dark wood. The head opens them all; a badge is picked up with a tap. `next`: the closest to being won, on the
 * reader's own. `whose`: a friend's.
 */
export function BadgeCase({ badges, count, next, whose, friend, onAll }: { badges: Shown[]; count: number; next?: Standing; whose?: string; friend?: string; onAll?: () => void }) {
  return (
    <View style={{ marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: C.stage, borderWidth: StyleSheet.hairlineWidth, borderColor: CASE_EDGE, overflow: 'hidden', paddingBottom: 18 }}>
      <Tap onPress={onAll} disabled={!onAll} accessibilityRole={onAll ? 'button' : 'header'} accessibilityLabel={`${titleFor(count)}. Badges, ${count} of ${BADGE_COUNT}${onAll ? '. See all' : ''}`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 4 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontFamily: F.italic, fontSize: 23, lineHeight: 28, color: C.flame }}>{titleFor(count) || 'Badges'}</T>
          <T v="meta" color={C.cream2}>
            {count ? `${count} of ${BADGE_COUNT} badges` : 'Your first is one book away'}
          </T>
        </View>
        {onAll ? <Icon name="chevron-right" size={24} color={C.cream2} /> : null}
      </Tap>
      <View>
        <Lamps on={[0, 1, 2].map((i) => !!badges[i] && (!!whose || badges[i].at !== undefined))} />
        <View style={{ flexDirection: 'row', paddingHorizontal: 12, paddingTop: 6 }}>
          {[0, 1, 2].map((i) => {
            const b = badges[i];
            const won = !!b && (!!whose || b.at !== undefined);
            return (
              <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                {b ? (
                  <Tap onPress={() => (tick(), openBadge({ family: b.family, n: b.n, name: b.name, whose, friend }))} accessibilityRole="button" accessibilityLabel={`${b.name}${won ? '' : ', not won yet'}`} scale={0.95}>
                    <Badge family={b.family} n={b.n} earned={won} size={104} dim={won ? undefined : 0.55} />
                  </Tap>
                ) : null}
              </View>
            );
          })}
        </View>
        <View style={[CASE_PLANK, { borderRadius: 0, marginTop: -7 }]} />
        <View style={{ flexDirection: 'row', paddingHorizontal: 12, gap: 8, marginTop: 9 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {[0, 1, 2].map((i) => (
            <T key={i} v="small" color={badges[i] && (whose || badges[i].at !== undefined) ? C.cream : C.cream2} numberOfLines={2} maxFontSizeMultiplier={1.5} style={{ flex: 1, textAlign: 'center' }}>
              {badges[i]?.name ?? ''}
            </T>
          ))}
        </View>
      </View>
      {next ? (
        <Tap onPress={() => (tick(), openBadge(next))} accessibilityRole="button" accessibilityLabel={`Next: ${next.name}. ${toGo(next.family, next.n, next.left)}`} scale={0.98} style={{ marginTop: 16, marginHorizontal: 20, gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
            <T v="metaM" color={C.cream} style={{ flexGrow: 1 }}>{`Next: ${next.name}`}</T>
            <T v="meta" color={C.cream2}>
              {toGo(next.family, next.n, next.left)}
            </T>
          </View>
          <View style={{ height: 6, borderRadius: R.pill, backgroundColor: C.stage2, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(2, Math.round(next.part * 100))}%`, height: 6, borderRadius: R.pill, backgroundColor: C.flame }} />
          </View>
        </Tap>
      ) : null}
    </View>
  );
}

// The case is dark in both looks, so its wood is the dark look's; at night its edge keeps it apart from the page.
const CASE_PLANK = plankOf(LOOKS.night);
const CASE_EDGE = LOOKS.night.line;

/**
 * The case's lamps: over each badge won, a cone of warm light from the top of the case down to the shelf, and its glow on
 * the wall behind the badge. Drawn from above the head, so nothing of it is cut.
 */
function Lamps({ on }: { on: boolean[] }) {
  const { width } = useWindowDimensions();
  const wide = width - GUTTER * 2;
  const tall = LAMP_UP + SHELF_AT;
  const place = (wide - 24) / 3;
  return (
    <Svg pointerEvents="none" width={wide} height={tall} style={{ position: 'absolute', left: 0, top: -LAMP_UP }}>
      <Defs>
        <LinearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFD9A8" stopOpacity={0} />
          <Stop offset="0.35" stopColor="#FFD9A8" stopOpacity={0.004} />
          <Stop offset="1" stopColor="#FFD9A8" stopOpacity={0.026} />
        </LinearGradient>
        <RadialGradient id="wall" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#FFB870" stopOpacity={0.5} />
          <Stop offset="0.5" stopColor="#FFB870" stopOpacity={0.2} />
          <Stop offset="1" stopColor="#FFB870" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {on.map((lit, i) => {
        if (!lit) return null;
        const x = 12 + place * (i + 0.5);
        const glow = place * 1.3;
        return (
          <G key={i}>
            {FEATHER.map((w) => (
              <Path key={w} d={`M${x - 16 * w} 0 L${x + 16 * w} 0 L${x + (place / 2) * w} ${tall} L${x - (place / 2) * w} ${tall} Z`} fill="url(#cone)" />
            ))}
            <Rect x={x - glow / 2} y={tall - 60 - glow / 2} width={glow} height={glow} fill="url(#wall)" />
          </G>
        );
      })}
    </Svg>
  );
}

// The cone laid over itself, each a little narrower, so its edge is soft.
const FEATHER = [1.12, 1.04, 0.96, 0.88, 0.8, 0.72, 0.64];

// From the case's top to the badges' row, and from there to the shelf's top.
const LAMP_UP = 76;
const SHELF_AT = 104;
