import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { Standing } from '@/lib/badges';
import { toGo } from '@/lib/growth';

import { Badge, openBadge } from './badge3d';
import { Tap, tick } from './motion';
import { T } from './parts';
import { C, GUTTER, PLANK, R } from './theme';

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
          <T key={i} v="small" color={badges[i] && (whose || badges[i].at !== undefined) ? C.ink : C.mute} numberOfLines={2} style={{ flex: 1, textAlign: 'center' }}>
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
