import { useRouter } from 'expo-router';
import type { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';

import type { Quote } from '@/lib/diary';

import { tintOf } from './cover';
import { TapCard } from './motion';
import { T } from './parts';
import { RefCover, artOf } from './refCover';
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
  const n = [...q.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const k = BLOCKS[n % BLOCKS.length]!;
  const tamil = hasTamil(q.text);
  const long = q.text.length > 220;
  const size = tamil ? 17 : long ? 18 : 21;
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
          <T style={{ fontFamily: fontFor(F.italic, q.note), fontSize: 15.5, lineHeight: 22, color: k.fg, opacity: 0.78, marginTop: 10 }} numberOfLines={4}>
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
              <T v="meta" color={k.fg} numberOfLines={1} style={{ fontSize: 12.5, opacity: 0.75 }}>
                {[q.book.authors.split(',')[0], quotePlace(q.page)].filter(Boolean).join(' · ')}
              </T>
            </View>
          </View>
        ) : q.page ? (
          <T v="meta" color={k.fg} style={{ marginTop: 10, opacity: 0.75 }}>{quotePlace(q.page, true)}</T>
        ) : null}
      </View>
    </TapCard>
  );
}

/** A kept quote as a story picture (9 by 16) in its book's colour, to share: drawn off screen at a fixed size, so the
 * picture is the same whatever the phone's text size. */
export function QuoteStory({ q, view }: { q: Quote; view: RefObject<ComponentRef<typeof View> | null> }) {
  const ground = tintOf(artOf(q.book));
  const tamil = hasTamil(q.text);
  const n = q.text.length;
  const size = tamil ? (n > 260 ? 15 : 18) : n > 420 ? 15 : n > 240 ? 18 : n > 120 ? 22 : 26;
  const place = quotePlace(q.page, true);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0 }}>
      <View ref={view} collapsable={false} style={{ width: 360, height: 640, backgroundColor: ground, padding: 30, justifyContent: 'space-between' }}>
        <T allowFontScaling={false} style={{ fontFamily: F.display, fontSize: 84, lineHeight: 70, color: 'rgba(255,255,255,0.5)', marginBottom: -24 }}>
          “
        </T>
        <T allowFontScaling={false} style={{ fontFamily: fontFor(F.serif, q.text), fontSize: size, lineHeight: Math.round(size * (tamil ? 1.7 : 1.36)), color: C.white, letterSpacing: tamil ? 0 : -0.15 }} numberOfLines={18}>
          {q.text}
        </T>
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <RefCover b={q.book} width={40} flat />
            <View style={{ flex: 1 }}>
              <T v="label" allowFontScaling={false} color={C.white} numberOfLines={2}>
                {q.book.title}
              </T>
              <T v="meta" allowFontScaling={false} color="rgba(255,255,255,0.78)" numberOfLines={1}>
                {[q.book.authors.split(',')[0], place].filter(Boolean).join(' · ')}
              </T>
            </View>
          </View>
          <T v="small" allowFontScaling={false} color="rgba(255,255,255,0.7)">
            Kept in Story Heart
          </T>
        </View>
      </View>
    </View>
  );
}
