import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { giftWords, useGreeting, useNewYear } from '@/lib/newYear';
import { newYear, useWho } from '@/lib/newYearGift';
import { useProfile } from '@/lib/profile';
import { useSettings } from '@/lib/settings';
import { whenShown } from '@/lib/start';
import { whatsNewWaits } from '@/lib/whatsNew';

import { SheetBackdrop, SheetModal, SheetPressable, Tap } from './motion';
import { Button, Icon, T } from './parts';
import { Sudar } from './sudar';
import { BLOCKS, C, F, PLANK, R } from './theme';

// New Year 2027 (Inigo, 2026-12-31): the year as four books that slide onto a shelf beside Sudar, over the gift of a free
// month of Premium. Once, from midnight on the reader's own phone; the gift stays on Home and on the Premium page all
// January.

/** The pages with the tab bar, where the greeting may open. */
const MAIN = ['/', '/library', '/articles', '/podcasts', '/quotes'];

/** The books, left to right: the four that spell the year, and slim ones between and after them. */
const SPINES: { d?: string; w: number; h: number; block: number; lean?: number }[] = [
  { w: 13, h: 92, block: 3 },
  { d: '2', w: 43, h: 122, block: 1 },
  { d: '0', w: 39, h: 108, block: 0 },
  { d: '2', w: 43, h: 128, block: 2 },
  { d: '7', w: 40, h: 114, block: 4 },
  { w: 14, h: 98, block: 5, lean: -7 },
];

export function NewYearGreeting() {
  const s = useSettings();
  const path = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const me = useProfile();
  const who = useWho();
  const [shown, setShown] = useState(false);
  useEffect(() => whenShown(() => setShown(true), 700), []);
  const free = shown && !!s.opened && !whatsNewWaits(s);
  const g = useGreeting(newYear, who, free && MAIN.includes(path), free);
  const words = giftWords(g.phase, g.until, who.member, who.paying);
  const gift = g.phase === 'offer' || g.phase === 'signin';
  const name = me.name.trim().split(/\s+/)[0];
  const act = () => {
    if (g.phase === 'offer') return void g.claim();
    if (g.phase === 'signin') newYear.want();
    g.close();
    if (g.phase === 'signin') router.navigate('/account');
  };
  return (
    <SheetModal visible={g.open} onRequestClose={g.close}>
      <SheetBackdrop onPress={g.close} accessibilityLabel="Close">
        <SheetPressable style={{ maxHeight: height - insets.top - 24, backgroundColor: C.page, borderTopLeftRadius: R.hero, borderTopRightRadius: R.hero, paddingTop: 14, paddingBottom: insets.bottom + 16 }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 14 }} />
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 24 }} bounces={false}>
            <YearShelf />
            <T accessibilityRole="header" style={{ fontFamily: F.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.6, color: C.ink, textAlign: 'center', marginTop: 22 }}>
              Happy <T style={{ fontFamily: F.italic, fontSize: 32, lineHeight: 38, letterSpacing: -0.4, color: C.flame }}>New Year{name ? ',' : '!'}</T>
              {name ? ` ${name}!` : ''}
            </T>
            <T v="body" color={C.ink2} style={{ textAlign: 'center', marginTop: 8 }}>
              {words.body}
            </T>
            {g.failed ? (
              <T v="small" color={C.danger} style={{ textAlign: 'center', marginTop: 10 }}>
                That didn’t go through. Check your connection and try again.
              </T>
            ) : null}
            <Button label={words.button} icon={gift ? 'auto-awesome' : undefined} busy={g.busy} onPress={act} style={{ marginTop: 20 }} />
            {gift ? <Button label="Maybe later" kind="quiet" onPress={g.close} style={{ marginTop: 2 }} /> : null}
            {words.small ? (
              <T v="small" color={C.mute} style={{ textAlign: 'center', marginTop: 4 }}>
                {words.small}
              </T>
            ) : null}
          </ScrollView>
        </SheetPressable>
      </SheetBackdrop>
    </SheetModal>
  );
}

function YearShelf() {
  return (
    <View accessible accessibilityLabel="2027, on a shelf beside Sudar">
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', height: 148, gap: 2 }}>
        {SPINES.map((b, i) => (
          <Spine key={i} {...b} i={i} />
        ))}
        <View style={{ marginLeft: 2, marginBottom: -7 }}>
          <Sudar size={112} mood="cheer" />
        </View>
      </View>
      <View style={PLANK} />
    </View>
  );
}

/** A book from its spine: two bands at head and foot, and its number. */
function Spine({ d, w, h, block, lean = 0, i }: (typeof SPINES)[number] & { i: number }) {
  const reduced = useReducedMotion();
  const { bg, fg } = BLOCKS[block]!;
  const t = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) t.set(withDelay(260 + i * 80, withSpring(1, { duration: 560, dampingRatio: 0.72 })));
  }, [i, reduced, t]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get() * 3), transform: [{ translateY: (1 - t.get()) * -70 }, { rotate: `${lean * t.get()}deg` }] }));
  return (
    <Animated.View style={[{ width: w, height: h, borderTopLeftRadius: 4, borderTopRightRadius: 4, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transformOrigin: 'bottom left', marginLeft: lean ? 10 : 0 }, a]}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 10, height: 2, backgroundColor: fg, opacity: 0.55 }} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 10, height: 2, backgroundColor: fg, opacity: 0.55 }} />
      {d ? (
        <T allowFontScaling={false} style={{ fontFamily: F.display, fontSize: 46, lineHeight: 54, letterSpacing: -1, color: fg }}>
          {d}
        </T>
      ) : null}
    </Animated.View>
  );
}

/** The gift through January, on Home and on the Premium page (`stay`): until it's claimed a card to tap, then a quiet line
 * with the day it ends, which can be put away on Home. */
export function NewYearCard({ stay }: { stay?: boolean }) {
  const router = useRouter();
  const who = useWho();
  const ny = useNewYear(newYear, who);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!ny.on || (!stay && (ny.hidden || !ny.seen))) return null;
  const words = giftWords(ny.phase, ny.until, who.member, who.paying);
  const row = { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: R.card, paddingVertical: 14, paddingHorizontal: 16 } as const;
  if (ny.phase === 'offer' || ny.phase === 'signin') {
    const press = async () => {
      if (ny.phase === 'signin') {
        newYear.want();
        return router.navigate('/account');
      }
      setBusy(true);
      setFailed(!(await newYear.claim()));
      setBusy(false);
    };
    return (
      <Tap onPress={() => void press()} disabled={busy} scale={0.98} accessibilityRole="button" accessibilityLabel={`${words.card}. ${words.cardLine}`} style={{ ...row, backgroundColor: C.premium }}>
        <Icon name="auto-awesome" size={26} color={C.onPremium} filled />
        <View style={{ flex: 1, gap: 1 }}>
          <T v="label" color={C.onPremium} style={{ fontSize: 16 }}>
            {words.card}
          </T>
          <T v="small" color={C.onPremium}>
            {busy ? 'One moment…' : failed ? 'That didn’t go through. Tap to try again' : words.cardLine}
          </T>
        </View>
        <Icon name="chevron-right" size={20} color={C.onPremium} />
      </Tap>
    );
  }
  if (stay && (ny.phase === 'forever' || ny.phase === 'wishes')) return null;
  return (
    <View style={{ ...row, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
      <Icon name="auto-awesome" size={24} color={C.flame} />
      <View style={{ flex: 1, gap: 1 }}>
        <T v="label">{words.card}</T>
        <T v="small" color={C.ink2}>
          {words.cardLine}
        </T>
      </View>
      {stay ? null : (
        <Tap onPress={newYear.hide} hitSlop={12} accessibilityRole="button" accessibilityLabel="Put this away" scale={0.9}>
          <Icon name="close" size={20} color={C.mute} />
        </Tap>
      )}
    </View>
  );
}
