import { useRouter } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { photoFor, usePhotos, wantPhotos } from '@/lib/authorPhotos';
import { kindsOf, paceOf, ratingsOf, weekdaysOf, writersOf, yearBeside, type YearBeside } from '@/lib/deepStats';
import type { Entry } from '@/lib/diary';
import { hoursLabel } from '@/lib/stats';

import { Avatar } from './avatar';
import { Tap, tick } from './motion';
import { STAR } from './log';
import { T } from './parts';
import { RefCover } from './refCover';
import { BLOCKS, C, DARK, F, GUTTER, R } from './theme';

// Statistics in full: each card says what it found in a sentence, then shows it. A card with too little to go on isn't
// drawn.

/** A bar that isn't the one to look at: seen on a card in both looks. */
const QUIET = DARK ? C.outline : C.band;
const WEEKDAYS = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const KIND_COLORS = [C.flame, BLOCKS[0].bg, BLOCKS[3].bg, BLOCKS[4].bg, BLOCKS[5].bg];

const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);
const books = (n: number) => (n === 1 ? '1 book' : `${n} books`);

function Card({ over, says, children, a11y }: { over: string; says: string; children: ReactNode; /** What the chart shows, for a screen reader. */ a11y?: string }) {
  return (
    <View style={{ marginHorizontal: GUTTER, borderRadius: R.hero, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, padding: 18, gap: 16 }}>
      <View style={{ gap: 3 }}>
        <T v="metaM" color={C.ink2}>
          {over}
        </T>
        <T v="section" accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26 }}>
          {says}
        </T>
      </View>
      <View accessible={!!a11y} accessibilityLabel={a11y}>
        {children}
      </View>
    </View>
  );
}

export function DeepStats({ entries, minutes }: { entries: Entry[]; minutes: Record<string, number> }) {
  const router = useRouter();
  const beside = yearBeside(entries);
  const week = weekdaysOf(minutes);
  const pace = paceOf(entries);
  const kinds = kindsOf(entries);
  const writers = writersOf(entries);
  const rated = ratingsOf(entries);
  usePhotos();
  const names = writers?.map((w) => w.name).join('|') ?? '';
  useEffect(() => {
    if (names) wantPhotos(names.split('|'));
  }, [names]);

  if (!beside && !week && !pace && !kinds && !writers && !rated)
    return (
      <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
        Finish a book or two and read for a couple of weeks, and this page starts to tell you things.
      </T>
    );
  return (
    <View style={{ gap: 12 }}>
      {beside ? <Beside b={beside} /> : null}
      {week ? (
        <Card over="Days of the week" says={`You read most on ${WEEKDAYS[week.best]}`} a11y={week.minutes.map((m, k) => `${WEEKDAYS[k]} ${hoursLabel(m)}`).join(', ')}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 9 }}>
            {week.minutes.map((m, k) => {
              const on = k === week.best;
              return (
                <View key={k} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <T v="small" color={on ? C.ink : C.ink2} allowFontScaling={false}>
                    {String(Math.round(m))}
                  </T>
                  <View style={{ width: '100%', height: Math.max(4, (m / Math.max(1, week.minutes[week.best]!)) * 92), borderRadius: 6, backgroundColor: on ? C.flame : QUIET }} />
                  <T v="small" color={on ? C.ink : C.ink2} allowFontScaling={false}>
                    {WEEKDAYS[k]!.slice(0, 1)}
                  </T>
                </View>
              );
            })}
          </View>
          <T v="small" color={C.ink2} style={{ marginTop: 12 }}>
            Minutes on an average day, over the last twelve weeks
          </T>
        </Card>
      ) : null}
      {pace ? (
        <Card over="How fast each book went" says={`A book usually takes you ${days(pace.usual)}`}>
          <View style={{ gap: 12 }}>
            {pace.books.map((x) => (
              <Tap key={x.entry.id} onPress={() => (tick(), router.push({ pathname: '/entry/[id]', params: { id: x.entry.id } }))} accessibilityRole="button" accessibilityLabel={`${x.entry.book.title}, ${days(x.days)}${x.pages ? `, ${x.pages} pages a day` : ''}`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <RefCover b={x.entry.book} width={30} flat />
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
                    <T v="metaM" numberOfLines={1} style={{ flex: 1 }}>
                      {x.entry.book.title}
                    </T>
                    <T v="small" color={C.ink2}>
                      {x.pages ? `${days(x.days)} · ${x.pages} pages a day` : days(x.days)}
                    </T>
                  </View>
                  <View style={{ height: 6, borderRadius: R.pill, backgroundColor: QUIET }}>
                    <View style={{ height: 6, borderRadius: R.pill, backgroundColor: C.flame, width: `${Math.max(3, (x.days / Math.max(...pace.books.map((y) => y.days))) * 100)}%` }} />
                  </View>
                </View>
              </Tap>
            ))}
          </View>
        </Card>
      ) : null}
      {kinds ? (
        <Card over="Kinds you read" says={mostly(kinds.kinds, kinds.known)}>
          <View style={{ flexDirection: 'row', height: 18, borderRadius: R.xs, overflow: 'hidden', gap: 2 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {top(kinds.kinds).map((k, i) => (
              <View key={k.name} style={{ flex: k.n, backgroundColor: KIND_COLORS[i] }} />
            ))}
          </View>
          <View style={{ gap: 9, marginTop: 14 }}>
            {top(kinds.kinds).map((k, i) => (
              <View key={k.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: KIND_COLORS[i] }} />
                <T v="bodyM" style={{ flex: 1 }}>
                  {k.name}
                </T>
                <T v="body" color={C.ink2}>
                  {books(k.n)}
                </T>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
      {writers ? (
        <Card over="Writers you read most" says={writers[0]!.n > writers[1]!.n ? writers[0]!.name : `${writers[0]!.name} and ${writers[1]!.name}`}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {writers.slice(0, 4).map((w) => (
              <Tap key={w.name} onPress={() => (tick(), router.push({ pathname: '/search', params: { q: w.name } }))} accessibilityRole="button" accessibilityLabel={`${w.name}, ${books(w.n)}`} scale={0.95} style={{ width: '23%', alignItems: 'center', gap: 6 }}>
                <Avatar portrait uri={photoFor(w.name)} name={w.name} size={58} />
                <T v="small" numberOfLines={2} style={{ textAlign: 'center' }}>
                  {w.name}
                </T>
                <T v="small" color={C.ink2} style={{ marginTop: -3 }}>
                  {books(w.n)}
                </T>
              </Tap>
            ))}
          </View>
        </Card>
      ) : null}
      {rated ? (
        <Card over="How you rate" says={`${rated.average.toFixed(1)} stars on average`} a11y={rated.counts.map((n, k) => (n ? `${(k + 1) / 2} stars: ${n}` : '')).filter(Boolean).join(', ')}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 84, gap: 4 }}>
            {rated.counts.map((n, k) => (
              <View key={k} style={{ flex: 1, height: n ? Math.max(8, (n / Math.max(...rated.counts)) * 84) : 3, borderRadius: n ? 5 : 2, backgroundColor: n ? (n === Math.max(...rated.counts) ? C.flame : QUIET) : C.line }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
            <SmallStars n={1} />
            <T v="small" color={C.ink2}>
              {`${rated.total} ratings`}
            </T>
            <SmallStars n={5} />
          </View>
        </Card>
      ) : null}
    </View>
  );
}

/** What the kinds come to, said no more strongly than they do. */
function mostly(all: { name: string; n: number }[], known: number) {
  const [a, b] = all;
  const name = a!.name === 'Children’s' ? 'Children’s books' : a!.name;
  if (a!.n * 2 > known) return `Mostly ${name.toLowerCase()}`;
  return a!.n > b!.n ? `${name} most often` : 'A bit of everything';
}

const SmallStars = ({ n }: { n: number }) => (
  <Svg width={n * 14} height={14} viewBox={`0 0 ${n * 24} 24`}>
    {Array.from({ length: n }, (_, k) => (
      <Path key={k} d={STAR} fill={C.ink2} transform={`translate(${k * 24} 0)`} />
    ))}
  </Svg>
);

/** The four most, and the rest as one. */
const top = (all: { name: string; n: number }[]) => (all.length > 5 ? [...all.slice(0, 4), { name: 'Other kinds', n: all.slice(4).reduce((a, k) => a + k.n, 0) }] : all);

/** Two climbs over the year's months: last year's in grey, this year's in the flame, up to where it stands. */
export function BesideChart({ b, height = 120 }: { b: YearBeside; height?: number }) {
  const most = Math.max(1, ...b.now, ...b.then);
  const W = 320;
  const x = (m: number) => 6 + (m * (W - 12)) / 12;
  const y = (n: number) => 8 + (height - 14) * (1 - n / most);
  const line = (v: number[]) => `M${x(0)} ${y(0)}` + v.map((n, m) => `L${x(m + 1)} ${y(n)}`).join('');
  const at = b.now.length;
  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none">
        <Line x1={0} x2={W} y1={height - 6} y2={height - 6} stroke={C.line} strokeWidth={1} />
        {b.then[11] ? <Path d={line(b.then)} fill="none" stroke={C.mute} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray="2 6" /> : null}
        <Path d={`${line(b.now)}L${x(at)} ${height - 6}L${x(0)} ${height - 6}Z`} fill={C.flame} opacity={0.14} />
        <Path d={line(b.now)} fill="none" stroke={C.flame} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={x(at)} cy={y(b.now[at - 1]!)} r={5.5} fill={C.flame} stroke={C.card} strokeWidth={2} />
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {['Jan', 'Apr', 'Jul', 'Oct', 'Dec'].map((m) => (
          <T key={m} v="small" color={C.ink2} allowFontScaling={false}>
            {m}
          </T>
        ))}
      </View>
    </View>
  );
}

function Beside({ b }: { b: YearBeside }) {
  const by = b.soFar - b.thenSoFar;
  const says = !b.then[11] ? `${books(b.soFar)} so far this year` : by > 0 ? `${books(by)} ahead of last year` : by < 0 ? `${books(-by)} to catch last year` : 'Level with last year';
  return (
    <Card over={`${b.year} beside ${b.year - 1}`} says={says}>
      <BesideChart b={b} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6, marginTop: 14 }}>
        <Key color={C.flame} text={`${b.year}: ${books(b.soFar)}`} />
        <Key color={C.mute} text={b.then[11] ? `${b.year - 1}: ${b.thenSoFar} by this day, ${b.then[11]} in all` : `Nothing kept for ${b.year - 1}`} />
      </View>
    </Card>
  );
}

const Key = ({ color, text }: { color: string; text: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
    <View style={{ width: 14, height: 4, borderRadius: R.pill, backgroundColor: color }} />
    <T v="small" color={C.ink2} style={{ fontFamily: F.sansSemi }}>
      {text}
    </T>
  </View>
);
