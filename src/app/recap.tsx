import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';

import { useDiary, type Entry } from '@/lib/diary';
import { useExtraAccess } from '@/lib/extras';
import { useProgress } from '@/lib/progress';
import { shareView } from '@/lib/shareImage';
import { hoursLabel, numbersFor, periodOf } from '@/lib/stats';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Chip, Icon, Page, T } from '@/ui/parts';
import { PremiumMark } from '@/ui/premium';
import { RECAP_LOOKS, RecapPicture, type RecapLook } from '@/ui/recapLooks';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// The Recap: a month or a year as a story picture (9 by 16), coloured by the book that led it, to keep or share. A
// quiet month says so kindly: no zeros, no reproach. The picture is made on the phone; it goes only where the reader
// sends it.

type Span = 'month' | 'year';

export default function Recap() {
  const params = useLocalSearchParams<{ span?: string }>();
  const [span, setSpan] = useState<Span>(params.span === 'year' ? 'year' : 'month');
  const [offset, setOffset] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [look, setLook] = useState<RecapLook>('cover');
  const router = useRouter();
  const card = useRef<ComponentRef<typeof View>>(null);
  const { width } = useWindowDimensions();
  const { days, kinds } = useProgress();
  const { all } = useDiary();
  const p = periodOf(span, offset);
  const n = numbersFor(p, days, kinds, all);

  // The books of the period: those finished, else those read in it.
  const touched = all.filter((e) => e.updatedAt >= p.start.getTime() && e.updatedAt < p.end.getTime() && e.shelf !== 'want');
  const seen = new Set<string>();
  const books: Entry[] = [...n.books.map((f) => f.entry).reverse(), ...touched].filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true))).slice(0, 12);

  const w = Math.min(width - GUTTER * 2, 360);
  const quiet = n.minutes < 1 && !n.books.length;
  const listened = n.byKind.book + n.byKind.podcast;
  const facts = [
    n.books.length ? { n: String(n.books.length), label: n.books.length === 1 ? 'book finished' : 'books finished' } : null,
    n.byKind.read >= 1 ? { n: hoursLabel(n.byKind.read), label: 'reading' } : null,
    listened >= 1 ? { n: hoursLabel(listened), label: 'listening' } : null,
    n.daysActive ? { n: String(n.daysActive), label: n.daysActive === 1 ? 'day with a story' : 'days with a story' } : null,
    n.bestRun > 1 ? { n: String(n.bestRun), label: 'days in a row at best' } : null,
    n.pages ? { n: n.pages.toLocaleString('en-IN'), label: 'pages' } : null,
  ].filter((x): x is { n: string; label: string } => !!x).slice(0, 4);
  const word = span === 'month' ? 'month' : 'year';
  const thisOne = offset === 0;

  const share = async () => {
    tick();
    setSharing(true);
    try {
      if (!(await shareView(card, 'Share your Recap'))) toast(Platform.OS === 'web' ? 'Share your Recap from the app on your phone' : 'This phone can’t share pictures', undefined, 'info');
    } catch {
      toast('The picture couldn’t be made. Try again.', undefined, 'info');
    } finally {
      setSharing(false);
    }
  };

  // The other five pictures, where Premium can be had: seen by everyone there, shared with it.
  const access = useExtraAccess();
  const picture = RECAP_LOOKS.find((l) => l.id === look)!;
  const d = { p, n, days, books, facts, quiet, now: thisOne };
  return (
    <Page title="Recap">
      <Rise reveal i={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: GUTTER }}>
        <Chip label="Month" on={span === 'month'} onPress={() => (setSpan('month'), setOffset(0))} />
        <Chip label="Year" on={span === 'year'} onPress={() => (setSpan('year'), setOffset(0))} />
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => setOffset(offset - 1)} accessibilityRole="button" accessibilityLabel={`Previous ${word}`} hitSlop={8} style={{ padding: 6 }}>
          <Icon name="chevron-left" color={C.ink2} />
        </Pressable>
        <Pressable onPress={() => setOffset(Math.min(0, offset + 1))} disabled={thisOne} accessibilityRole="button" accessibilityLabel={`Next ${word}`} hitSlop={8} style={{ padding: 6, opacity: thisOne ? 0.3 : 1 }}>
          <Icon name="chevron-right" color={C.ink2} />
        </Pressable>
      </Rise>

      <Rise reveal i={1} style={{ alignItems: 'center', marginTop: 16 }}>
        {/* The card is what's shared: everything in it is drawn at the card's own scale, unmoved by the text size. */}
        <RecapPicture ref={card} look={look} d={d} width={w} label={`Recap for ${p.label}. ${quiet ? `A quiet ${word}.` : `${hoursLabel(n.minutes)} with stories. ${facts.map((f) => `${f.n} ${f.label}`).join(', ')}.`}`} />
      </Rise>

      {access === 'hidden' ? null : (
        <Rise reveal i={2} style={{ marginTop: 18 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: GUTTER }}>
            {RECAP_LOOKS.map((l) => {
              const on = l.id === look;
              return (
                <Tap key={l.id} onPress={() => (tick(), setLook(l.id))} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${l.name}${l.plus && access === 'locked' ? ', with Premium' : ''}`} scale={0.95} style={{ alignItems: 'center', gap: 7 }}>
                  <View style={{ padding: 3, borderRadius: 12, borderWidth: 2, borderColor: on ? C.flame : 'transparent' }} importantForAccessibility="no-hide-descendants">
                    <RecapPicture look={l.id} d={d} width={72} />
                    {l.plus && access === 'locked' ? <View style={{ position: 'absolute', top: 9, right: 9, width: 10, height: 10, borderRadius: R.pill, backgroundColor: C.premium, borderWidth: 1.5, borderColor: C.white }} /> : null}
                  </View>
                  <T v="small" color={on ? C.ink : C.ink2}>
                    {l.name}
                  </T>
                </Tap>
              );
            })}
          </ScrollView>
        </Rise>
      )}

      <Rise reveal i={2} style={{ paddingHorizontal: GUTTER, marginTop: 20, gap: 10 }}>
        {picture.plus && access === 'locked' ? (
          <Tap onPress={() => (tick(), router.push('/premium'))} accessibilityRole="button" accessibilityLabel={`${picture.name} comes with Premium. See what it adds`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 18, borderRadius: R.pill, backgroundColor: C.premiumSoft }}>
            <T v="label" style={{ flex: 1 }}>{`${picture.name} comes with Premium`}</T>
            <View>
              <PremiumMark still />
            </View>
          </Tap>
        ) : (
          <Button label={sharing ? 'Making the picture…' : 'Share'} icon="ios-share" onPress={share} disabled={sharing} />
        )}
      </Rise>
    </Page>
  );
}
