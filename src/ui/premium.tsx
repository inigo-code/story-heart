import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useExtraAccess } from '@/lib/extras';
import { PatronBadge, usePatron, type PatronLevel } from '@/lib/premium';
import { patronOf } from '@/lib/premiumAccount';
import { PREMIUM_UI } from '@/lib/premiumSetup';

import { Tap, tick } from './motion';
import { Icon, T } from './parts';
import { C, F, GUTTER, R } from './theme';

// Premium's small gold mark, the card that says what an extra is, and the badges of those who support the app. None of
// it shows where Premium can't be bought (lib/extras.ts).

/** The word in gold; a tap opens Premium's page. `still`: only the word, inside something that already opens it. */
export function PremiumMark({ still, style }: { still?: boolean; style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  const tag = (
    <View style={[{ alignSelf: 'flex-start', borderRadius: R.pill, backgroundColor: C.premium, paddingHorizontal: 10, paddingVertical: 4 }, still ? style : null]}>
      <T v="small" color={C.onPremium} style={{ fontFamily: F.sansBold }}>
        Premium
      </T>
    </View>
  );
  if (still) return tag;
  return (
    <Tap onPress={() => (tick(), router.push('/premium'))} accessibilityRole="button" accessibilityLabel="Premium. See what it adds" hitSlop={12} scale={0.95} style={style}>
      {tag}
    </Tap>
  );
}

/** An extra where it would be, for a reader who can buy it: what it is, a glimpse, and the way to Premium's page. */
export function PremiumPeek({ title, line, children, style }: { title: string; line: string; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  if (useExtraAccess() !== 'locked') return null;
  return (
    <Tap
      onPress={() => (tick(), router.push('/premium'))}
      accessibilityRole="button"
      accessibilityLabel={`Premium. ${title}. ${line}`}
      scale={0.985}
      style={[{ marginHorizontal: GUTTER, borderRadius: R.hero, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, padding: 18, gap: 12, overflow: 'hidden' }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <T v="section" style={{ flex: 1, fontSize: 20, lineHeight: 26 }}>
          {title}
        </T>
        <PremiumMark still />
        <Icon name="chevron-right" size={22} color={C.mute} />
      </View>
      <T v="body" color={C.ink2}>
        {line}
      </T>
      {children}
    </Tap>
  );
}

/** The reader's own badge, beside their name. */
export function MyBadge({ style }: { style?: StyleProp<ViewStyle> }) {
  return <PatronBadge ui={PREMIUM_UI} level={usePatron().visible} style={style} />;
}

/** A friend's, when they have one and show it. */
export function FriendBadge({ id, style }: { id: string; style?: StyleProp<ViewStyle> }) {
  const [level, setLevel] = useState<PatronLevel | null>(null);
  useEffect(() => {
    let live = true;
    void patronOf(id).then((l) => live && setLevel(l));
    return () => {
      live = false;
    };
  }, [id]);
  return <PatronBadge ui={PREMIUM_UI} level={level} style={style} />;
}
