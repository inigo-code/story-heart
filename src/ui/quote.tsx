import { useRouter } from 'expo-router';
import type { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';

import type { Quote } from '@/lib/diary';

import { tintOf } from './cover';
import { TapCard } from './motion';
import { T } from './parts';
import { RefCover, artOf } from './refCover';
import { C, F, R, fontFor, hasTamil } from './theme';

// A kept quote, as a slip of paper: the book's colour in its big opening mark and the thread down its edge, the line in
// the serif, the reader's note under it in italic, and the book at its foot.

/** Where a quote is: a typed number reads "page 12", a chapter kept from the reader reads as itself. */
export function quotePlace(page: string | undefined, start = false): string | null {
  const p = page?.trim();
  if (!p) return null;
  if (/^\d+$/.test(p)) return `${start ? 'Page' : 'page'} ${p}`;
  return /^chapter\b/i.test(p) || !/^[IVXLC]+$/.test(p) ? p : `Chapter ${p}`;
}

export function QuoteCard({ q, showBook = true }: { q: Quote; showBook?: boolean }) {
  const router = useRouter();
  const tint = tintOf(artOf(q.book));
  const tamil = hasTamil(q.text);
  const long = q.text.length > 220;
  const size = tamil ? 17 : long ? 18 : 21;
  return (
    <TapCard
      onPress={() => router.push({ pathname: '/quote', params: { id: q.id } })}
      accessibilityLabel={`“${q.text}” ${q.book.title}${quotePlace(q.page) ? `, ${quotePlace(q.page)}` : ''}. Edit`}
      style={{ borderRadius: R.card, backgroundColor: C.paper, overflow: 'hidden' }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: tint }} />
      <View pointerEvents="none" style={{ paddingLeft: 22, paddingRight: 20, paddingTop: 14, paddingBottom: 18 }}>
        <T style={{ fontFamily: F.display, fontSize: 52, lineHeight: 44, color: tint, marginBottom: -12 }} accessibilityElementsHidden importantForAccessibility="no">
          “
        </T>
        <T style={{ fontFamily: fontFor(F.serif, q.text), fontSize: size, lineHeight: Math.round(size * (tamil ? 1.7 : 1.38)), color: C.ink, letterSpacing: tamil ? 0 : -0.15 }} numberOfLines={12}>
          {q.text}
        </T>
        {q.note ? (
          <T style={{ fontFamily: fontFor(F.italic, q.note), fontSize: 15.5, lineHeight: 22, color: C.ink2, marginTop: 10 }} numberOfLines={4}>
            {q.note}
          </T>
        ) : null}
        {showBook ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.07)' }}>
            <RefCover b={q.book} width={26} flat />
            <View style={{ flex: 1 }}>
              <T v="metaM" numberOfLines={1}>
                {q.book.title}
              </T>
              <T v="meta" color={C.ink2} numberOfLines={1} style={{ fontSize: 12.5 }}>
                {[q.book.authors.split(',')[0], quotePlace(q.page)].filter(Boolean).join(' · ')}
              </T>
            </View>
          </View>
        ) : q.page ? (
          <T v="meta" color={C.ink2} style={{ marginTop: 10 }}>{quotePlace(q.page, true)}</T>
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
