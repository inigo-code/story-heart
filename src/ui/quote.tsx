import { useRouter } from 'expo-router';
import type { ComponentRef, RefObject } from 'react';
import { Image, View } from 'react-native';

import type { Quote } from '@/lib/diary';

import { TapCard } from './motion';
import { T } from './parts';
import { RefCover } from './refCover';
import { BLOCKS, C, F, R, fontFor, hasTamil } from './theme';

// A kept quote, as a colour block (DESIGN.md): the line in the serif on one of the blocks' bright grounds, the same one
// every time for the same quote, tipped a degree either way like a card laid down; the reader's note under it in
// italic, and the book at its foot.

/** Where a quote is: a typed number reads "page 12", a chapter kept from the reader reads as itself. */
export function quotePlace(page: string | undefined, start = false): string | null {
  const p = page?.trim();
  if (!p) return null;
  if (/^\d+$/.test(p)) return `${start ? 'Page' : 'page'} ${p}`;
  return /^chapter\b/i.test(p) || !/^[IVXLC]+$/.test(p) ? p : `Chapter ${p}`;
}

export function QuoteCard({ q, showBook = true }: { q: Quote; showBook?: boolean }) {
  const router = useRouter();
  const { k, n } = blockOf(q);
  const tamil = hasTamil(q.text);
  const long = q.text.length > 220;
  const size = tamil || long ? 18 : 20;
  return (
    <TapCard
      onPress={() => router.push({ pathname: '/quote', params: { id: q.id } })}
      accessibilityLabel={`“${q.text}” ${q.book.title}${quotePlace(q.page) ? `, ${quotePlace(q.page)}` : ''}. Edit`}
      style={{ borderRadius: R.hero, backgroundColor: k.bg, overflow: 'hidden', transform: [{ rotate: `${n % 2 ? 0.8 : -0.8}deg` }] }}>
      <View pointerEvents="none" style={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 16 }}>
        <T style={{ fontFamily: fontFor(F.title, q.text), fontSize: size, lineHeight: Math.round(size * (tamil ? 1.7 : 1.28)), color: k.fg, letterSpacing: tamil ? 0 : -0.2 }} numberOfLines={12}>
          {`“${q.text}”`}
        </T>
        {q.note ? (
          <T style={{ fontFamily: fontFor(F.italic, q.note), fontSize: 16, lineHeight: 23, color: k.fg, opacity: 0.78, marginTop: 10 }} numberOfLines={4}>
            {q.note}
          </T>
        ) : null}
        {showBook ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
            <RefCover b={q.book} width={26} flat />
            <View style={{ flex: 1 }}>
              <T v="metaM" color={k.fg} numberOfLines={1} style={{ fontFamily: F.sansBold }}>
                {q.book.title}
              </T>
              {q.book.authors || q.page ? (
                <T v="meta" color={k.fg} numberOfLines={1} style={{ opacity: 0.75 }}>
                  {[q.book.authors.split(',')[0], quotePlace(q.page)].filter(Boolean).join(' · ')}
                </T>
              ) : null}
            </View>
          </View>
        ) : q.page ? (
          <T v="meta" color={k.fg} style={{ marginTop: 10, opacity: 0.75 }}>{quotePlace(q.page, true)}</T>
        ) : null}
      </View>
    </TapCard>
  );
}

/** A quote's colour block, the same one each time for the same quote (its card in Quotes and its story picture). */
export function blockOf(q: Pick<Quote, 'id'>) {
  const n = [...q.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return { k: BLOCKS[n % BLOCKS.length]!, n };
}

/** `hex` at `a` opacity (a block's ink, quieter). */
function faded(hex: string, a: number) {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
}

const MARK = require('../../assets/icon.png');

/** A kept quote as a story picture (9 by 16), to share: the quote's own colour block, as in Quotes, with a big quote
 * mark, the line in the display serif (as big as it can be for its length), the book's cover and name, and Story
 * Heart's mark at the foot. Drawn off screen at a fixed size, so the picture is the same whatever the phone's text
 * size. */
export function QuoteStory({ q, view }: { q: Quote; view: RefObject<ComponentRef<typeof View> | null> }) {
  const { k } = blockOf(q);
  const tamil = hasTamil(q.text);
  const n = q.text.length;
  const size = tamil ? (n > 260 ? 15 : n > 120 ? 18 : 22) : n > 420 ? 16 : n > 260 ? 19 : n > 160 ? 23 : n > 90 ? 28 : 33;
  const heavy = !tamil && n <= 160;
  const place = quotePlace(q.page, true);
  const quiet = faded(k.fg, 0.7);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0 }}>
      <View ref={view} collapsable={false} style={{ width: 360, height: 640, backgroundColor: k.bg, paddingHorizontal: 32, paddingTop: 30, paddingBottom: 28 }}>
        <T allowFontScaling={false} style={{ fontFamily: F.display, fontSize: 150, lineHeight: 150, height: 96, color: k.fg, marginLeft: -6 }}>
          “
        </T>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <T
            allowFontScaling={false}
            style={{ fontFamily: fontFor(heavy ? F.display : F.serif, q.text), fontSize: size, lineHeight: Math.round(size * (tamil ? 1.7 : heavy ? 1.18 : 1.34)), color: k.fg, letterSpacing: tamil ? 0 : heavy ? -0.6 : -0.15 }}
            numberOfLines={18}>
            {q.text}
          </T>
          <View style={{ width: 44, height: 4, borderRadius: R.pill, backgroundColor: k.fg, marginTop: 22 }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 22 }}>
          <View style={{ transform: [{ rotate: '-4deg' }], shadowColor: C.deep, shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
            <RefCover b={q.book} width={58} flat />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T allowFontScaling={false} numberOfLines={2} style={{ fontFamily: fontFor(F.title, q.book.title), fontSize: 18, lineHeight: hasTamil(q.book.title) ? 28 : 22, color: k.fg }}>
              {q.book.title}
            </T>
            <T v="meta" allowFontScaling={false} color={quiet} numberOfLines={2}>
              {[q.book.authors.split(',')[0], place].filter(Boolean).join(' · ')}
            </T>
          </View>
        </View>
        <View style={{ height: 1.5, backgroundColor: faded(k.fg, 0.22), marginTop: 22, marginBottom: 14 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Image source={MARK} style={{ width: 22, height: 22, borderRadius: R.xs }} />
          <T v="small" allowFontScaling={false} color={quiet} style={{ fontFamily: F.sansBold }}>
            Kept in Story Heart
          </T>
        </View>
      </View>
    </View>
  );
}
