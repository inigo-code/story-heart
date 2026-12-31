import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { yearBeside } from '@/lib/deepStats';
import { useDiary } from '@/lib/diary';
import { useExtraAccess } from '@/lib/extras';
import { useProgress } from '@/lib/progress';
import { hoursLabel, longestRun, numbersFor, periodOf, type Span } from '@/lib/stats';
import { BesideChart, DeepStats } from '@/ui/deepStats';
import { Rise, Tap } from '@/ui/motion';
import { Button, Chip, Icon, Page, SectionHead, T } from '@/ui/parts';
import { PremiumPeek } from '@/ui/premium';
import { RefCover } from '@/ui/refCover';
import { BLOCKS, C, F, GUTTER, R } from '@/ui/theme';

// Statistics: time read and listened, books and pages finished, and the days read, by week, month or year. Worked out
// on the phone from the diary and the day's minutes; nothing is sent anywhere.

const SPANS: { id: Span; label: string }[] = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
];

/** The three kinds of time: reading in the flame's orange, as on Home's week, and listening in two of the colour
 * blocks (DESIGN.md), so the bars read warm and bold like the rest. */
const KINDS = [
  { id: 'read', label: 'Reading', color: C.flame },
  { id: 'book', label: 'Audiobooks', color: BLOCKS[0].bg },
  { id: 'podcast', label: 'Podcasts', color: BLOCKS[3].bg },
] as const;

export default function Stats() {
  const router = useRouter();
  const { days, kinds, streak } = useProgress();
  const { all } = useDiary();
  const [span, setSpan] = useState<Span>('week');
  const [offset, setOffset] = useState(0);
  const p = periodOf(span, offset);
  const n = numbersFor(p, days, kinds, all);
  const access = useExtraAccess();
  const beside = access === 'locked' ? yearBeside(all) : null;
  const top = Math.max(1, ...n.bars.map((b) => b.read + b.book + b.podcast));
  const choose = (s: Span) => {
    setSpan(s);
    setOffset(0);
  };

  const tiles = [
    { n: String(n.books.length), label: n.books.length === 1 ? 'book finished' : 'books finished' },
    // Pages when the books finished have them on file; else the minutes of an average day read, never a dash.
    n.pages ? { n: n.pages.toLocaleString('en-IN'), label: 'pages' } : { n: String(n.daysActive ? Math.round(n.minutes / n.daysActive) : 0), label: 'minutes a day' },
    { n: String(n.daysActive), label: n.daysActive === 1 ? 'day read' : 'days read' },
    { n: String(span === 'week' && offset === 0 ? streak : n.bestRun), label: span === 'week' && offset === 0 ? 'day streak' : 'longest run' },
  ];

  return (
    <Page title="Statistics">
      <Rise i={0} style={{ flexDirection: 'row', gap: 8, paddingHorizontal: GUTTER }}>
        {SPANS.map((s) => (
          <Chip key={s.id} label={s.label} on={span === s.id} onPress={() => choose(s.id)} />
        ))}
      </Rise>

      <Rise i={1} style={{ paddingHorizontal: GUTTER, marginTop: 22 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T v="metaM" color={C.ink2} style={{ flex: 1 }}>
            {p.label}
          </T>
          <Pressable onPress={() => setOffset(offset - 1)} accessibilityRole="button" accessibilityLabel={`Previous ${span}`} hitSlop={8} style={{ padding: 6 }}>
            <Icon name="chevron-left" color={C.ink2} />
          </Pressable>
          <Pressable onPress={() => setOffset(Math.min(0, offset + 1))} disabled={offset === 0} accessibilityRole="button" accessibilityLabel={`Next ${span}`} hitSlop={8} style={{ padding: 6, opacity: offset === 0 ? 0.3 : 1 }}>
            <Icon name="chevron-right" color={C.ink2} />
          </Pressable>
        </View>
        <T style={{ fontFamily: F.display, fontSize: 48, lineHeight: 54, letterSpacing: -1, color: C.ink }}>{hoursLabel(n.minutes)}</T>
        <T v="meta" color={C.ink2}>
          {n.minutes ? 'read and listened' : span === 'week' ? 'A quiet week so far. Ten minutes starts it.' : `A quiet ${span}.`}
        </T>

        {/* The chart: a bar a day (a month a bar for a year), reading at the foot, then audiobooks, then podcasts. */}
        <View
          style={{ flexDirection: 'row', alignItems: 'flex-end', height: 132, marginTop: 20, gap: span === 'month' ? 2 : span === 'year' ? 6 : 10 }}
          accessible
          accessibilityLabel={`${hoursLabel(n.minutes)} in ${p.label}: ${KINDS.map((k) => `${k.label} ${hoursLabel(n.byKind[k.id])}`).join(', ')}`}>
          {n.bars.map((b, i) => {
            const h = (b.read + b.book + b.podcast) / top;
            return (
              <View key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                {h > 0 ? (
                  <View style={{ height: `${Math.max(4, h * 100)}%`, borderRadius: span === 'month' ? 2 : 5, overflow: 'hidden', flexDirection: 'column-reverse' }}>
                    {KINDS.map((k) => (b[k.id] > 0 ? <View key={k.id} style={{ flex: b[k.id], backgroundColor: k.color }} /> : null))}
                  </View>
                ) : (
                  <View style={{ height: 3, borderRadius: R.pill, backgroundColor: C.line }} />
                )}
              </View>
            );
          })}
        </View>
        {span === 'month' ? (
          // A month's thirty bars are too narrow for a date under each: the 1st, every fifth day and the last, each
          // centred under its bar at the same size as a week's.
          <View style={{ height: 15, marginTop: 6 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {n.bars.map((b, i) =>
              i % 5 === 0 || i === n.bars.length - 1 ? (
                <T key={i} v="small" color={C.mute} allowFontScaling={false} style={{ position: 'absolute', left: `${((i + 0.5) / n.bars.length) * 100}%`, width: 28, marginLeft: -14, textAlign: 'center', fontSize: 11.5 }}>
                  {b.label}
                </T>
              ) : null,
            )}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', marginTop: 6, gap: span === 'year' ? 6 : 10 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {n.bars.map((b, i) => (
              <T key={i} v="small" color={C.mute} allowFontScaling={false} style={{ flex: 1, textAlign: 'center',  }}>
                {b.label}
              </T>
            ))}
          </View>
        )}
      </Rise>

      <Rise i={2} style={{ paddingHorizontal: GUTTER, marginTop: 22, gap: 10 }}>
        {KINDS.map((k) => (
          <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: k.color }} />
            <T v="bodyM" style={{ flex: 1 }}>
              {k.label}
            </T>
            <T v="body" color={C.ink2}>
              {hoursLabel(n.byKind[k.id])}
            </T>
          </View>
        ))}
      </Rise>

      <Rise i={3} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: GUTTER, marginTop: 24 }}>
        {tiles.map((x) => (
          <View key={x.label} style={{ width: '48%', flexGrow: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, paddingVertical: 16, paddingHorizontal: 16 }}>
            <T v="numeral">{x.n}</T>
            <T v="small" color={C.ink2}>
              {x.label}
            </T>
          </View>
        ))}
      </Rise>

      {n.books.length ? (
        <Rise i={4} style={{ marginTop: 28 }}>
          <SectionHead title="Finished" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: GUTTER, marginTop: 14 }}>
            {n.books.map((f, i) => (
              <Tap key={`${f.entry.id}@${f.at}#${i}`} onPress={() => router.push({ pathname: '/entry/[id]', params: { id: f.entry.id } })} accessibilityRole="button" accessibilityLabel={f.entry.book.title} style={{ width: 84 }}>
                <RefCover b={f.entry.book} width={84} />
              </Tap>
            ))}
          </ScrollView>
        </Rise>
      ) : null}

      {access === 'open' ? (
        <Rise i={5} style={{ marginTop: 30, gap: 14 }}>
          <SectionHead title="In full" />
          <DeepStats entries={all} minutes={days} />
        </Rise>
      ) : access === 'locked' ? (
        <Rise i={5} style={{ marginTop: 28 }}>
          <PremiumPeek title="Statistics in full" line="This year beside the last, how fast each book went, your kinds, writers and days of the week, and how you rate.">
            {beside ? <BesideChart b={beside} height={86} /> : null}
          </PremiumPeek>
        </Rise>
      ) : null}

      <Rise i={6} style={{ paddingHorizontal: GUTTER, marginTop: 28, gap: 10 }}>
        <Button label="Your Recap" icon="auto-awesome" onPress={() => router.push({ pathname: '/recap', params: { span: span === 'year' ? 'year' : 'month' } })} />
        {longestRun(days) ? (
          <T v="small" color={C.mute} style={{ textAlign: 'center' }}>
            {`Longest run ever: ${longestRun(days)} ${longestRun(days) === 1 ? 'day' : 'days'}.`}
          </T>
        ) : null}
      </Rise>
    </Page>
  );
}
