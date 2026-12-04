import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';

import { useDiary, type Entry } from '@/lib/diary';
import { useProgress } from '@/lib/progress';
import { shareView } from '@/lib/shareImage';
import { hoursLabel, numbersFor, periodOf } from '@/lib/stats';
import { Flame } from '@/ui/flame';
import { Rise, tick } from '@/ui/motion';
import { Button, Chip, Icon, Page, T } from '@/ui/parts';
import { RefCover, artOf } from '@/ui/refCover';
import { tintOf } from '@/ui/cover';
import { C, F, GUTTER, R, fontFor, hasTamil } from '@/ui/theme';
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
  const card = useRef<ComponentRef<typeof View>>(null);
  const { width } = useWindowDimensions();
  const { days, kinds } = useProgress();
  const { all } = useDiary();
  const p = periodOf(span, offset);
  const n = numbersFor(p, days, kinds, all);

  // The books of the period: those finished, else those read in it.
  const touched = all.filter((e) => e.updatedAt >= p.start.getTime() && e.updatedAt < p.end.getTime() && e.shelf !== 'want');
  const seen = new Set<string>();
  const books: Entry[] = [...n.books.map((f) => f.entry).reverse(), ...touched].filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true))).slice(0, 4);
  const lead = books[0];
  const ground = lead ? tintOf(artOf(lead.book)) : C.ink;

  const w = Math.min(width - GUTTER * 2, 360);
  const u = w / 360;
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

  const unit = (v: number) => v * u;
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
        <View
          ref={card}
          collapsable={false}
          accessible
          accessibilityLabel={`Recap for ${p.label}. ${quiet ? `A quiet ${word}.` : `${hoursLabel(n.minutes)} with stories. ${facts.map((f) => `${f.n} ${f.label}`).join(', ')}.`}`}
          style={{ width: w, height: (w * 16) / 9, borderRadius: R.hero, backgroundColor: ground, overflow: 'hidden', padding: unit(26), justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: unit(8) }}>
            <Flame size={unit(22)} lit={!quiet} />
            <T allowFontScaling={false} style={{ fontFamily: F.sansBold, fontSize: unit(14), lineHeight: unit(18), color: C.white }}>
              Story Heart
            </T>
            <View style={{ flex: 1 }} />
            <T allowFontScaling={false} style={{ fontFamily: F.sansSemi, fontSize: unit(12), lineHeight: unit(16), color: 'rgba(255,255,255,0.72)' }}>
              {span === 'month' ? 'My month' : 'My year'}
            </T>
          </View>

          <View>
            <T allowFontScaling={false} style={{ fontFamily: F.sansSemi, fontSize: unit(14), lineHeight: unit(18), color: 'rgba(255,255,255,0.72)' }}>
              {thisOne ? `${p.label}, so far` : p.label}
            </T>
            <T allowFontScaling={false} style={{ fontFamily: F.display, fontSize: unit(quiet ? 50 : 46), lineHeight: unit(quiet ? 54 : 50), letterSpacing: unit(-1), color: C.white, marginTop: unit(6) }}>
              {quiet ? `A quiet ${word}` : `${hoursLabel(n.minutes)} with stories`}
            </T>
            {quiet ? (
              <T allowFontScaling={false} style={{ fontFamily: F.serif, fontSize: unit(17), lineHeight: unit(25), color: 'rgba(255,255,255,0.8)', marginTop: unit(10) }}>
                Every story waits for you. The next page can start any day.
              </T>
            ) : null}
          </View>

          {books.length ? (
            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', height: unit(150) }}>
              {books.map((e, i) => {
                const mid = (books.length - 1) / 2;
                return (
                  <View key={e.id} style={{ marginLeft: i ? unit(-22) : 0, transform: [{ rotate: `${(i - mid) * 7}deg` }, { translateY: Math.abs(i - mid) * unit(8) }], zIndex: 10 - Math.round(Math.abs(i - mid) * 2) }}>
                    <RefCover b={e.book} width={unit(books.length > 2 ? 86 : 100)} />
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={{ alignItems: 'center', height: unit(150), justifyContent: 'center' }}>
              <Flame size={unit(110)} lit={false} />
            </View>
          )}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: unit(16) }}>
            {facts.map((f) => (
              <View key={f.label} style={{ width: '50%' }}>
                <T allowFontScaling={false} style={{ fontFamily: F.sansDisplay, fontSize: unit(26), lineHeight: unit(30), letterSpacing: unit(-0.4), color: C.white }}>
                  {f.n}
                </T>
                <T allowFontScaling={false} style={{ fontFamily: F.sansSemi, fontSize: unit(12.5), lineHeight: unit(16), color: 'rgba(255,255,255,0.72)' }}>
                  {f.label}
                </T>
              </View>
            ))}
          </View>

          <T allowFontScaling={false} numberOfLines={1} style={{ fontFamily: fontFor(F.sans, lead?.book.title ?? ''), fontSize: unit(11.5), lineHeight: unit(lead && hasTamil(lead.book.title) ? 19 : 15), color: 'rgba(255,255,255,0.6)' }}>
            {lead ? `Led by ${lead.book.title}` : 'A diary for everything you read and listen to'}
          </T>
        </View>
      </Rise>

      <Rise reveal i={2} style={{ paddingHorizontal: GUTTER, marginTop: 20, gap: 10 }}>
        <Button label={sharing ? 'Making the picture…' : 'Share'} icon="ios-share" onPress={share} disabled={sharing} />
        <T v="small" color={C.mute} style={{ textAlign: 'center' }}>
          The picture is made on this phone, and goes only where you send it.
        </T>
      </Rise>
    </Page>
  );
}
