import type { ComponentRef, ReactNode, Ref } from 'react';
import { View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Entry } from '@/lib/diary';
import { counts, dayKey } from '@/lib/progress';
import { daysOf, hoursLabel, type Numbers, type Period } from '@/lib/stats';

import { Mark } from './mark';
import { T } from './parts';
import { RefCover, refTint } from './refCover';
import { Sudar } from './sudar';
import { BLOCKS, C, F, R, fontFor, hasTamil, shade } from './theme';
import { Wash } from './wash';

// The Recap's pictures: a month or a year as a story-sized card (360 by 640 units, drawn at any width, unmoved by the
// phone's text size). The first is everyone's; the other five come with Premium, each a thing a reader knows: a shelf, a
// calendar, a ticket, a poster and the night sky. Everything on them is the reader's own: covers on the days they were
// finished, a barcode and stars made of the days they read.

export type RecapLook = 'cover' | 'shelf' | 'calendar' | 'ticket' | 'poster' | 'sky';
export const RECAP_LOOKS: { id: RecapLook; name: string; plus?: boolean }[] = [
  { id: 'cover', name: 'Cover' },
  { id: 'shelf', name: 'Bookshelf', plus: true },
  { id: 'calendar', name: 'Calendar', plus: true },
  { id: 'ticket', name: 'Ticket', plus: true },
  { id: 'poster', name: 'Poster', plus: true },
  { id: 'sky', name: 'Night sky', plus: true },
];

export type Fact = { n: string; label: string };
export type RecapData = { p: Period; n: Numbers; days: Record<string, number>; books: Entry[]; facts: Fact[]; quiet: boolean; now: boolean };

type Look = { d: RecapData; u: (v: number) => number };

const WHITE = '#FFFFFF';
const SOFT = 'rgba(255,255,255,0.72)';
const INK = '#1C1712';
const PAPER = '#FBF4E6';
const PAPER_INK2 = '#6E6153';
const FLAME = '#FF6B2C';

export function RecapPicture({ look, d, width, ref, label }: { look: RecapLook; d: RecapData; width: number; ref?: Ref<ComponentRef<typeof View>>; label?: string }) {
  const u = (v: number) => (v * width) / 360;
  const Drawn = PICTURES[look];
  return (
    <View ref={ref} collapsable={false} accessible={!!label} accessibilityLabel={label} style={{ width, height: (width * 16) / 9, borderRadius: Math.min(R.hero, u(R.hero)), overflow: 'hidden' }}>
      <Drawn d={d} u={u} />
    </View>
  );
}

/** Words on a picture, in its own units. A short line of a few words gets a hair of room after it: at some widths Android
 * measures it a touch too narrow and drops the last word ("6 days with a"). */
function Say({ u, size, line, font = F.sansSemi, color, track, lines, style, children }: { u: Look['u']; size: number; line?: number; font?: string; color: string; track?: number; lines?: number; style?: StyleProp<TextStyle>; children: string }) {
  return (
    <T allowFontScaling={false} numberOfLines={lines} style={[{ fontFamily: fontFor(font, children), fontSize: u(size), lineHeight: u((line ?? size * 1.28) * (hasTamil(children) ? 1.25 : 1)), letterSpacing: hasTamil(children) ? 0 : u(track ?? 0), color }, style]}>
      {!lines && size < 30 && children.includes(' ') ? `${children}\u200a` : children}
    </T>
  );
}

function Brand({ u, color = WHITE, soft = SOFT, right }: { u: Look['u']; color?: string; soft?: string; right?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(8) }}>
      <Mark size={u(25)} />
      <Say u={u} size={14} line={18} font={F.sansBold} color={color}>
        Story Heart
      </Say>
      <View style={{ flex: 1 }} />
      {right ? (
        <Say u={u} size={12} line={16} color={soft}>
          {right}
        </Say>
      ) : null}
    </View>
  );
}

/** Ten hours and more go without their minutes: "385 h 12 min" would run into the number beside it. */
const short = (n: string) => n.replace(/^(\d\d+) h \d+ min$/, '$1 h');

function Facts({ u, facts, color, soft, style }: { u: Look['u']; facts: Fact[]; color: string; soft: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', rowGap: u(14) }, style]}>
      {facts.map((f) => (
        <View key={f.label} style={{ width: '50%' }}>
          <Say u={u} size={26} line={30} font={F.sansDisplay} color={color} track={-0.4}>
            {short(f.n)}
          </Say>
          <Say u={u} size={12.5} line={16} color={soft}>
            {f.label}
          </Say>
        </View>
      ))}
    </View>
  );
}

const nameOf = (p: Period) => (p.span === 'year' ? p.label : p.start.toLocaleDateString('en-IN', { month: 'long' }));
const yearOf = (p: Period) => String(p.start.getFullYear());
const mineOf = (p: Period) => (p.span === 'month' ? 'My month' : 'My year');

// ---- Cover: coloured by the book that led it

function CoverLook({ d, u }: Look) {
  const lead = d.books[0];
  const books = d.books.slice(0, 4);
  const word = d.p.span;
  return (
    <View style={{ flex: 1, backgroundColor: lead ? refTint(lead.book) : C.deep, padding: u(26), justifyContent: 'space-between' }}>
      <Brand u={u} right={mineOf(d.p)} />
      <View>
        <Say u={u} size={14} line={18} color={SOFT}>
          {d.now ? `${d.p.label}, so far` : d.p.label}
        </Say>
        <Say u={u} size={d.quiet ? 50 : 46} line={d.quiet ? 54 : 50} font={F.display} color={WHITE} track={-1} style={{ marginTop: u(6) }}>
          {d.quiet ? `A quiet ${word}` : `${hoursLabel(d.n.minutes)} with stories`}
        </Say>
        {d.quiet ? (
          <Say u={u} size={17} line={25} font={F.serif} color="rgba(255,255,255,0.8)" style={{ marginTop: u(10) }}>
            Every story waits for you. The next page can start any day.
          </Say>
        ) : null}
      </View>
      {books.length ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', height: u(150) }}>
          {books.map((e, i) => {
            const mid = (books.length - 1) / 2;
            return (
              <View key={e.id} style={{ marginLeft: i ? u(-22) : 0, transform: [{ rotate: `${(i - mid) * 7}deg` }, { translateY: Math.abs(i - mid) * u(8) }], zIndex: 10 - Math.round(Math.abs(i - mid) * 2) }}>
                <RefCover b={e.book} width={u(books.length > 2 ? 86 : 100)} />
              </View>
            );
          })}
        </View>
      ) : (
        <View style={{ alignItems: 'center', height: u(150), justifyContent: 'center' }}>
          <Sudar still={u(1) < 0.4} size={u(150)} mood="asleep" />
        </View>
      )}
      <Facts u={u} facts={d.facts} color={WHITE} soft={SOFT} />
      <Say u={u} size={11.5} line={15} font={F.sans} color="rgba(255,255,255,0.6)" lines={1}>
        {lead ? `Led by ${lead.book.title}` : 'A diary for everything you read and listen to'}
      </Say>
    </View>
  );
}

// ---- Bookshelf: the covers face out on oak, lit from above, Sudar at the end of the top board

function ShelfLook({ d, u }: Look) {
  const many = d.books.length > 6;
  const per = many ? 4 : 3;
  const books = d.books.slice(0, many ? 12 : 6);
  const wide = many ? 63 : 84;
  const rows = Array.from({ length: many ? 3 : 2 }, (_, r) => books.slice(r * per, r * per + per));
  const tall = many ? 116 : 156;
  // The first board with room beside its books is Sudar's.
  const perch = rows.findIndex((r) => r.length < per);
  return (
    <View style={{ flex: 1, backgroundColor: '#3A5A50' }}>
      <Wash id="shelf-lamp">
        <RadialGradient id="shelf-lamp" cx="50%" cy="0%" rx="90%" ry="80%">
          <Stop offset="0" stopColor="#FFE2A8" stopOpacity={0.4} />
          <Stop offset="0.6" stopColor="#FFE2A8" stopOpacity={0.06} />
          <Stop offset="1" stopColor="#0E1B17" stopOpacity={0.45} />
        </RadialGradient>
      </Wash>
      <View style={{ padding: u(26), paddingBottom: 0 }}>
        <Brand u={u} right={mineOf(d.p)} />
        <Say u={u} size={many ? 44 : 50} line={many ? 48 : 54} font={F.display} color={WHITE} track={-1} style={{ marginTop: u(many ? 12 : 20) }}>
          {nameOf(d.p)}
        </Say>
        <Say u={u} size={15} line={20} color="rgba(255,255,255,0.78)" style={{ marginTop: u(2) }}>
          {d.quiet ? 'A quiet shelf, with room for the next story' : `${hoursLabel(d.n.minutes)} with stories${d.now ? ', so far' : ''}`}
        </Say>
      </View>
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: u(24) }}>
        {rows.map((row, r) => (
          <View key={r} style={{ marginBottom: u(many ? 8 : 14) }}>
            <View style={{ height: u(tall), flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-start', gap: u(many ? 9 : 17), paddingHorizontal: u(34) }}>
              {row.map((e) => (
                <RefCover key={e.id} b={e.book} width={u(wide)} />
              ))}
              {r === perch ? (
                <View style={{ flex: 1, alignItems: 'center', marginBottom: u(-4) }}>
                  <Sudar still={u(1) < 0.4} size={u(many ? 84 : 96)} mood={d.quiet ? 'waiting' : 'proud'} />
                </View>
              ) : null}
            </View>
            {/* The board: its lit top edge, its face, and its shadow on the wall. */}
            <View style={{ marginHorizontal: u(18) }}>
              <View style={{ height: u(4), backgroundColor: '#E8C08A', borderTopLeftRadius: u(2), borderTopRightRadius: u(2) }} />
              <View style={{ height: u(9), backgroundColor: '#B98850', borderBottomLeftRadius: u(2), borderBottomRightRadius: u(2) }} />
              <View style={{ height: u(8), marginHorizontal: u(6), backgroundColor: 'rgba(8,18,15,0.26)', borderBottomLeftRadius: u(8), borderBottomRightRadius: u(8) }} />
            </View>
          </View>
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: u(16), paddingHorizontal: u(20) }}>
          {d.facts.slice(0, 3).map((f) => (
            <Say key={f.label} u={u} size={12.5} line={18} font={F.sansBold} color={WHITE}>
              {`${f.n} ${f.label}`}
            </Say>
          ))}
        </View>
      </View>
    </View>
  );
}

// ---- Calendar: a wall calendar's leaf; the days read are inked, the more the darker, and a finished book sits on its day

function CalendarLook({ d, u }: Look) {
  const finished = new Map(d.n.books.map((f) => [dayKey(new Date(f.at)), f.entry]));
  const most = Math.max(20, ...daysOf(d.p).map((x) => d.days[dayKey(x)] ?? 0));
  const inked = (m: number) => (m > 0 ? `rgba(255,107,44,${(0.22 + 0.78 * Math.min(1, m / most)).toFixed(2)})` : null);
  const today = dayKey(new Date());
  return (
    <View style={{ flex: 1, backgroundColor: PAPER }}>
      {/* The binding: a flame band with its rings. */}
      <View style={{ backgroundColor: FLAME, paddingHorizontal: u(26), paddingTop: u(22), paddingBottom: u(20) }}>
        <Brand u={u} color={INK} soft="rgba(28,23,18,0.72)" right={mineOf(d.p)} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: u(44), marginTop: u(-9) }}>
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <View key={k} style={{ width: u(8), height: u(20), borderRadius: u(4), backgroundColor: '#4A4038', borderWidth: u(1.5), borderColor: '#2A231D' }} />
        ))}
      </View>
      <View style={{ flex: 1, paddingHorizontal: u(24), paddingTop: u(10), paddingBottom: u(24), justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: u(10) }}>
          <Say u={u} size={46} line={52} font={F.display} color={INK} track={-1}>
            {nameOf(d.p)}
          </Say>
          {d.p.span === 'month' ? (
            <Say u={u} size={22} line={28} font={F.italic} color={PAPER_INK2}>
              {yearOf(d.p)}
            </Say>
          ) : null}
        </View>
        {d.p.span === 'month' ? (
          <View>
            <View style={{ flexDirection: 'row', marginBottom: u(4) }}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, k) => (
                <Say key={k} u={u} size={11.5} line={16} font={F.sansBold} color={PAPER_INK2} style={{ flex: 1, textAlign: 'center' }}>
                  {w}
                </Say>
              ))}
            </View>
            {weeksOf(d.p).map((week, r, weeks) => (
              <View key={r} style={{ flexDirection: 'row', height: u(Math.min(66, 326 / weeks.length)), borderTopWidth: u(1), borderTopColor: '#E6D9C3' }}>
                {week.map((day, k) => {
                  if (!day) return <View key={k} style={{ flex: 1 }} />;
                  const key = dayKey(day);
                  const book = finished.get(key);
                  const ink = inked(d.days[key] ?? 0);
                  return (
                    <View key={k} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                      {book ? (
                        <RefCover b={book.book} width={u(33)} flat />
                      ) : (
                        <View style={{ width: u(34), height: u(34), borderRadius: u(17), backgroundColor: ink ?? 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          <Say u={u} size={13} line={17} font={ink ? F.sansBold : F.sans} color={ink ? INK : key > today ? '#C9BBA5' : PAPER_INK2}>
                            {String(day.getDate())}
                          </Say>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: u(12), columnGap: u(18) }}>
            {Array.from({ length: 12 }, (_, m) => {
              const month: Period = { span: 'month', start: new Date(d.p.start.getFullYear(), m, 1), end: new Date(d.p.start.getFullYear(), m + 1, 1), label: '' };
              return (
                <View key={m} style={{ width: u(92) }}>
                  <Say u={u} size={11.5} line={16} font={F.sansBold} color={INK}>
                    {month.start.toLocaleDateString('en-IN', { month: 'short' })}
                  </Say>
                  {weeksOf(month).map((week, r) => (
                    <View key={r} style={{ flexDirection: 'row', gap: u(3), marginTop: u(3) }}>
                      {week.map((day, k) => {
                        const key = day ? dayKey(day) : '';
                        const book = !!day && finished.has(key);
                        return <View key={k} style={{ width: u(10), height: u(10), borderRadius: u(book ? 2 : 5), backgroundColor: !day ? 'transparent' : book ? INK : (inked(d.days[key] ?? 0) ?? '#EBDFCA') }} />;
                      })}
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
        )}
        {d.facts.length ? (
        <View style={{ flexDirection: 'row', borderTopWidth: u(1.5), borderTopColor: INK, paddingTop: u(12) }}>
          {d.facts.slice(0, 3).map((f, k) => (
            <View key={f.label} style={{ flex: 1, paddingLeft: k ? u(10) : 0 }}>
              <Say u={u} size={20} line={25} font={F.sansDisplay} color={INK} track={-0.3} lines={1}>
                {short(f.n)}
              </Say>
              <Say u={u} size={11.5} line={15} color={PAPER_INK2}>
                {f.label}
              </Say>
            </View>
          ))}
        </View>
        ) : null}
      </View>
    </View>
  );
}

/** A month's weeks, Monday first, with the days of its neighbours left empty. */
function weeksOf(p: Period): (Date | null)[][] {
  const days = daysOf(p);
  const lead = (p.start.getDay() + 6) % 7;
  const cells: (Date | null)[] = [...Array<null>(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
}

// ---- Ticket: a night at the library, torn at the stub; its barcode is the days, thick where more was read

const TICKET_GROUND = BLOCKS[3].bg;
/** The bite a punch takes out of the ticket's side: the ground showing through. */
const Notch = ({ u, side }: { u: Look['u']; side: 'left' | 'right' }) => <View style={{ position: 'absolute', [side]: u(-13), top: u(-13), width: u(26), height: u(26), borderRadius: u(13), backgroundColor: TICKET_GROUND }} />;

/** A title beside its cover: smaller for a long Tamil word, which would break in the middle. */
const titleSize = (title: string) => (hasTamil(title) ? Math.max(13, Math.min(18, (18 * 12) / Math.max(...title.split(/\s+/).map((w) => w.length)))) : 18);

function TicketLook({ d, u }: Look) {
  const lead = d.books[0];
  const days = d.p.span === 'month' ? daysOf(d.p).map((x) => d.days[dayKey(x)] ?? 0) : d.n.bars.flatMap((b) => [b.read, b.book + b.podcast, (b.read + b.book + b.podcast) / 3]);
  const most = Math.max(1, ...days);
  const cells = [
    { n: String(d.n.books.length), label: 'Books' },
    { n: d.n.minutes >= 60 ? String(Math.round(d.n.minutes / 60)) : String(Math.round(d.n.minutes)), label: d.n.minutes >= 60 ? 'Hours' : 'Minutes' },
    { n: String(d.n.daysActive), label: 'Days' },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: TICKET_GROUND, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', top: u(26), left: u(26), right: u(26) }}>
        <Brand u={u} color={INK} soft="rgba(28,23,18,0.7)" right={mineOf(d.p)} />
      </View>
      <View style={{ width: u(284), marginTop: u(26), transform: [{ rotate: '-3deg' }] }}>
        <View style={{ position: 'absolute', left: u(5), right: u(-5), top: u(9), bottom: u(-9), borderRadius: u(16), backgroundColor: 'rgba(58,36,110,0.26)' }} />
        <View style={{ backgroundColor: PAPER, borderRadius: u(16), overflow: 'hidden' }}>
          <View style={{ padding: u(20), paddingBottom: u(16) }}>
            <Say u={u} size={d.p.span === 'year' ? 64 : 44} line={d.p.span === 'year' ? 68 : 48} font={F.display} color={INK} track={-1} lines={1}>
              {nameOf(d.p)}
            </Say>
            <Say u={u} size={18} line={24} font={F.italic} color="#C2410C">
              {d.p.span === 'month' ? `${yearOf(d.p)}${d.now ? ', so far' : ''}` : d.now ? 'the year so far' : 'the whole year'}
            </Say>
            {d.quiet ? null : (
            <View style={{ flexDirection: 'row', marginTop: u(14), borderTopWidth: u(1), borderBottomWidth: u(1), borderColor: '#DCCDB4', paddingVertical: u(11) }}>
              {cells.map((c, k) => (
                <View key={c.label} style={{ flex: 1, borderLeftWidth: k ? u(1) : 0, borderLeftColor: '#DCCDB4', paddingLeft: k ? u(12) : 0 }}>
                  <Say u={u} size={11.5} line={15} color={PAPER_INK2}>
                    {c.label}
                  </Say>
                  <Say u={u} size={27} line={32} font={F.sansDisplay} color={INK} track={-0.5}>
                    {c.n}
                  </Say>
                </View>
              ))}
            </View>
            )}
            {lead ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(14), marginTop: u(16) }}>
                <RefCover b={lead.book} width={u(62)} />
                <View style={{ flex: 1 }}>
                  <Say u={u} size={11.5} line={15} color={PAPER_INK2}>
                    Now showing
                  </Say>
                  <Say u={u} size={titleSize(lead.book.title)} line={23} font={F.title} color={INK} lines={2} style={{ marginTop: u(3) }}>
                    {lead.book.title}
                  </Say>
                  <Say u={u} size={12.5} line={17} font={F.sans} color={PAPER_INK2} lines={1} style={{ marginTop: u(2) }}>
                    {lead.book.authors}
                  </Say>
                </View>
              </View>
            ) : (
              <Say u={u} size={18} line={26} font={F.serif} color={INK} style={{ marginTop: u(16) }}>
                The seat is yours. Any story, any day.
              </Say>
            )}
          </View>
          {/* The tear, with a bite out of each side. */}
          <View>
            <Svg width="100%" height={u(2)}>
              <Line x1={u(18)} y1={u(1)} x2={u(266)} y2={u(1)} stroke="#CDBC9F" strokeWidth={u(2)} strokeDasharray={`${u(6)} ${u(5)}`} />
            </Svg>
            <Notch u={u} side="left" />
            <Notch u={u} side="right" />
          </View>
          <View style={{ padding: u(20), paddingTop: u(18) }}>
            <View style={{ flexDirection: 'row', height: u(54), alignItems: 'stretch', justifyContent: 'space-between' }}>
              {days.map((m, k) => (
                <View key={k} style={{ width: u(d.p.span === 'month' ? 1.4 + 5 * (m / most) : 1.4 + 4 * (m / most)), backgroundColor: INK, opacity: m ? 1 : 0.28 }} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: u(8) }}>
              <Say u={u} size={11.5} line={15} color={PAPER_INK2}>
                {`No. ${yearOf(d.p)}${d.p.span === 'month' ? `·${String(d.p.start.getMonth() + 1).padStart(2, '0')}` : ''}`}
              </Say>
              <Say u={u} size={11.5} line={15} color={PAPER_INK2}>
                {d.n.bestRun > 1 ? `Best run ${d.n.bestRun} days` : 'Good for any seat'}
              </Say>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

// ---- Poster: one great number over a sun, and the pile of books that made it, spines out

function PosterLook({ d, u }: Look) {
  const big = d.n.minutes >= 60 ? String(Math.round(d.n.minutes / 60)) : String(Math.max(0, Math.round(d.n.minutes)));
  const what = d.n.minutes >= 60 ? (big === '1' ? 'hour' : 'hours') : big === '1' ? 'minute' : 'minutes';
  const pile = d.books.slice(0, 6);
  const size = big.length > 3 ? 132 : big.length > 2 ? 176 : 236;
  return (
    <View style={{ flex: 1, backgroundColor: BLOCKS[2].bg }}>
      {/* The sun rises clear of the month's name (its letters end at 88, a y's tail at 95), and is wide enough at the great
          number's shoulders to hold them. */}
      <View style={{ position: 'absolute', left: u(-50), top: u(108), width: u(460), height: u(460), borderRadius: u(230), backgroundColor: BLOCKS[0].bg }} />
      <View style={{ padding: u(26), paddingBottom: 0 }}>
        <Brand u={u} right={mineOf(d.p)} />
        <Say u={u} size={30} line={34} font={F.cover} color={WHITE} track={-0.5} style={{ marginTop: u(12) }}>
          {d.p.label}
        </Say>
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: u(size > 200 ? 119 : 149), alignItems: 'center' }}>
        {d.quiet ? (
          <View style={{ height: u(236), justifyContent: 'center' }}>
            <Sudar still={u(1) < 0.4} size={u(190)} mood="asleep" />
          </View>
        ) : (
          <Say u={u} size={size} line={size * 1.04} font={F.cover} color={INK} track={-size * 0.045}>
            {big}
          </Say>
        )}
        <Say u={u} size={23} line={28} font={F.cover} color={INK} track={-0.3} style={{ marginTop: u(size > 200 ? -20 : -6) }}>
          {d.quiet ? `A quiet ${d.p.span}` : `${what} with stories`}
        </Say>
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: u(54), alignItems: 'center' }}>
        {pile.map((e, k) => {
          const tint = shade(refTint(e.book), 0.12);
          return (
            <View key={e.id} style={{ width: u([252, 276, 262, 290, 270, 300][k]!), marginLeft: u([10, -8, 14, -4, 6, 0][k]!), height: u(pile.length > 4 ? 33 : 38), borderRadius: u(4), backgroundColor: tint, flexDirection: 'row', alignItems: 'center', paddingHorizontal: u(16), borderBottomWidth: u(2), borderBottomColor: shade(tint, -0.3), overflow: 'hidden' }}>
              <View style={{ position: 'absolute', left: u(7), top: 0, bottom: 0, width: u(2), backgroundColor: 'rgba(255,255,255,0.4)' }} />
              <View style={{ position: 'absolute', right: u(7), top: 0, bottom: 0, width: u(2), backgroundColor: 'rgba(255,255,255,0.4)' }} />
              <Say u={u} size={13.5} line={18} font={F.cover} color={WHITE} lines={1} style={{ flex: 1 }}>
                {e.book.title}
              </Say>
              <Say u={u} size={10.5} line={14} font={F.coverBy} color="rgba(255,255,255,0.82)" lines={1} style={{ maxWidth: u(92), marginLeft: u(8) }}>
                {e.book.authors.split(',')[0]!.split(' ').at(-1)!}
              </Say>
            </View>
          );
        })}
        {pile.length ? null : (
          <Say u={u} size={18} line={25} font={F.serif} color={INK} style={{ textAlign: 'center', paddingHorizontal: u(50), marginBottom: u(90) }}>
            The pile starts with one book.
          </Say>
        )}
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: u(54), backgroundColor: INK, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: u(16) }}>
        {d.facts
          .filter((f) => !/reading|listening/.test(f.label))
          .slice(0, 2)
          .map((f) => (
            <Say key={f.label} u={u} size={13} line={17} font={F.sansBold} color={PAPER}>
              {`${f.n} ${f.label}`}
            </Say>
          ))}
        {d.facts.length ? null : (
          <Say u={u} size={12} line={16} color="rgba(251,244,230,0.72)">
            A diary for everything you read and listen to
          </Say>
        )}
      </View>
    </View>
  );
}

// ---- Night sky: every day read is a star, brighter the longer; days in a row are joined; a finished book flares

/** The same small nudge for the same star each time. */
const nudge = (k: number, by: number) => (((Math.sin(k * 127.1 + 11.7) * 43758.5453) % 1) + 1) % 1 * by * 2 - by;

function SkyLook({ d, u }: Look) {
  const done = new Set(d.n.books.map((f) => dayKey(new Date(f.at))));
  const all = daysOf(d.p);
  const most = Math.max(20, ...all.map((x) => d.days[dayKey(x)] ?? 0));
  type Star = { x: number; y: number; m: number; book: boolean; joined: boolean };
  const lines: Star[][] = [];
  if (d.p.span === 'month') {
    // A constellation a week, each hung a little lower and leaning its own way.
    weeksOf(d.p).forEach((week, r, weeks) => {
      const gap = 236 / weeks.length;
      lines.push(
        week.flatMap((day, k) => {
          if (!day) return [];
          const key = dayKey(day);
          const m = d.days[key] ?? 0;
          return [{ x: 40 + k * 46 + nudge(r * 7 + k, 11), y: 206 + r * gap + Math.sin((k + r * 2) * 0.9) * 13 + nudge(r * 7 + k + 60, 7), m, book: done.has(key), joined: counts(m, key) }];
        }),
      );
    });
  } else {
    // A constellation a month: its weeks, on a small ring of their own.
    for (let m = 0; m < 12; m++) {
      const cx = 72 + (m % 3) * 108;
      const cy = 216 + Math.floor(m / 3) * 64;
      const days = all.filter((x) => x.getMonth() === m);
      lines.push(
        Array.from({ length: 5 }, (_, w) => {
          const part = days.slice(w * 7, w * 7 + 7);
          const sum = part.reduce((a, x) => a + (d.days[dayKey(x)] ?? 0), 0) / 4;
          return { x: cx - 38 + w * 19 + nudge(m * 5 + w, 5), y: cy + Math.sin(w * 1.5 + m) * 15 + nudge(m * 5 + w + 90, 5), m: sum, book: part.some((x) => done.has(dayKey(x))), joined: sum > 0 };
        }),
      );
    }
  }
  const spark = (x: number, y: number, r: number) => `M${x} ${y - r}Q${x + r * 0.12} ${y - r * 0.12} ${x + r} ${y}Q${x + r * 0.12} ${y + r * 0.12} ${x} ${y + r}Q${x - r * 0.12} ${y + r * 0.12} ${x - r} ${y}Q${x - r * 0.12} ${y - r * 0.12} ${x} ${y - r}Z`;
  return (
    <View style={{ flex: 1, backgroundColor: '#0E1430' }}>
      <Svg width="100%" height="100%" viewBox="0 0 360 640" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="night" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0B1029" />
            <Stop offset="0.55" stopColor="#1D2452" />
            <Stop offset="0.8" stopColor="#5B3A66" />
            <Stop offset="0.93" stopColor="#D9714A" />
          </LinearGradient>
          <RadialGradient id="glow">
            <Stop offset="0" stopColor="#FFD27A" stopOpacity={0.75} />
            <Stop offset="1" stopColor="#FFD27A" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={360} height={640} fill="url(#night)" />
        {/* Faint stars of nobody's in particular, for depth. */}
        {Array.from({ length: 70 }, (_, k) => (
          <Circle key={k} cx={180 + nudge(k + 200, 178)} cy={226 + nudge(k + 400, 222)} r={0.5 + ((k * 7) % 5) * 0.13} fill="#FFFFFF" opacity={0.32} />
        ))}
        {lines.map((row, r) =>
          row.map((s, k) => {
            const next = row[k + 1];
            return next && s.joined && next.joined ? <Line key={`${r}-${k}`} x1={s.x} y1={s.y} x2={next.x} y2={next.y} stroke="#FFFFFF" strokeOpacity={0.34} strokeWidth={1} /> : null;
          }),
        )}
        {lines.flat().map((s, k) =>
          s.book ? (
            <Circle key={`g${k}`} cx={s.x} cy={s.y} r={d.p.span === 'month' ? 22 : 15} fill="url(#glow)" />
          ) : null,
        )}
        {lines.flat().map((s, k) =>
          s.book ? (
            <Path key={k} d={spark(s.x, s.y, d.p.span === 'month' ? 14 : 9)} fill="#FFE3A3" />
          ) : s.m > 0 ? (
            <Circle key={k} cx={s.x} cy={s.y} r={1.6 + 3 * Math.sqrt(Math.min(1, s.m / most))} fill="#FFFFFF" />
          ) : null,
        )}
        {/* The far hills and the near one Sudar sits on. */}
        <Path d="M0 560Q60 520 130 548T270 536T360 552V640H0Z" fill="#2B1F45" />
        <Ellipse cx={262} cy={668} rx={230} ry={104} fill="#150F26" />
        <Rect x={0} y={636} width={360} height={4} fill="#150F26" />
      </Svg>
      <View style={{ position: 'absolute', right: u(30), top: u(486) }}>
        <Sudar still={u(1) < 0.4} size={u(96)} mood={d.quiet ? 'asleep' : 'curious'} />
      </View>
      <View style={{ padding: u(26) }}>
        <Brand u={u} right={mineOf(d.p)} />
        <Say u={u} size={15} line={20} color={SOFT} style={{ marginTop: u(16) }}>
          {d.now ? `${d.p.label}, so far` : d.p.label}
        </Say>
        <Say u={u} size={38} line={43} font={F.display} color={WHITE} track={-0.8} style={{ marginTop: u(6) }}>
          {d.quiet ? 'A dark sky, waiting' : `${hoursLabel(d.n.minutes)} under the stars`}
        </Say>
      </View>
      <View style={{ position: 'absolute', left: u(26), bottom: u(24), width: u(196), gap: u(3) }}>
        {d.facts
          .filter((f) => !/reading|listening/.test(f.label))
          .slice(0, 3)
          .map((f) => (
            <Say key={f.label} u={u} size={13} line={18} font={F.sansBold} color={WHITE}>
              {`${f.n} ${f.label}`}
            </Say>
          ))}
      </View>
    </View>
  );
}

const PICTURES: Record<RecapLook, (x: Look) => ReactNode> = { cover: CoverLook, shelf: ShelfLook, calendar: CalendarLook, ticket: TicketLook, poster: PosterLook, sky: SkyLook };
