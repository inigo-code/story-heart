import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOOKS, book as findBook } from '@/lib/catalog';
import { BookCover, BookRow } from '@/ui/books';
import { BlockPrint, Fade } from '@/ui/cover';
import { Rise, tick } from '@/ui/motion';
import { Button, Icon, IconButton, SectionHead, T } from '@/ui/parts';
import { F, GUTTER, K, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// A book's page, as on the approved board: its own block print as the endpaper, the cover, the facts, and Read pinned
// at the bottom beside Listen, so it stays in reach while you scroll.

export default function BookPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const b = findBook(id ?? '');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [saved, setSaved] = useState(false);
  if (!b) return <Redirect href="/" />;
  const more = BOOKS.filter((x) => x.id !== b.id && (x.authorRoman ?? x.author) === (b.authorRoman ?? b.author));
  const alike = more.length ? more : BOOKS.filter((x) => x.id !== b.id && x.lang === b.lang).slice(0, 5);
  const soon = (what: string) => toast(`${what} comes in a later update`, undefined, 'auto-stories');
  const hero = insets.top + 330;

  return (
    <View style={{ flex: 1, backgroundColor: K.ground }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={{ height: hero }}>
          <BlockPrint width={width} height={hero} tone={{ ...b.tone, ink: b.tone.ink }} scale={0.9} />
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
            <Fade width={width} height={hero * 0.55} color={K.ground} />
          </View>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}>
            <Rise i={0}>
              <BookCover b={b} width={156} />
            </Rise>
          </View>
        </View>

        <Rise i={1} style={{ paddingHorizontal: GUTTER + 6, paddingTop: 22, alignItems: 'center' }}>
          <T v="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {b.title}
          </T>
          {b.roman ? (
            <T v="body" color={K.ink2} style={{ fontFamily: F.italic, fontSize: 15.5, marginTop: 2 }}>
              {b.roman}
            </T>
          ) : null}
          <T v="label" color={K.indigo} style={{ marginTop: 6, fontSize: 14 }}>
            {b.authorRoman ?? b.author}
          </T>
        </Rise>

        <Rise i={2} style={{ flexDirection: 'row', marginHorizontal: GUTTER + 4, marginTop: 18, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: K.hair }}>
          {[
            { top: b.parts.split(' ')[0], under: b.parts.split(' ').slice(1).join(' ') || ' ' },
            { top: b.lang === 'ta' ? 'Tamil' : 'English', under: 'language' },
            { top: 'Free', under: b.licence.toLowerCase(), green: true },
          ].map((x, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i ? 1 : 0, borderLeftColor: K.hair, paddingHorizontal: 4 }}>
              <T v="label" color={x.green ? K.leaf : K.ink} numberOfLines={1}>
                {x.top}
              </T>
              <T v="small" color={K.mute} numberOfLines={1} style={{ marginTop: 2, fontSize: 11.5 }}>
                {x.under}
              </T>
            </View>
          ))}
        </Rise>

        <Rise i={3} style={{ paddingHorizontal: GUTTER + 6, paddingTop: 16, gap: 12 }}>
          <T v="body" color={K.ink2} style={{ fontSize: 15.5, lineHeight: 25 }}>
            {b.about}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[b.kind, b.year, b.audiobook ? 'Audiobook' : 'Read aloud'].filter(Boolean).map((t) => (
              <View key={t} style={{ paddingHorizontal: 12, height: 30, borderRadius: R.pill, backgroundColor: K.card, borderWidth: 1, borderColor: K.hair, justifyContent: 'center' }}>
                <T v="small" color={K.ink2}>
                  {t}
                </T>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="public" size={16} color={K.mute} />
            <T v="meta" color={K.mute}>{`${b.source} · ${b.licence}`}</T>
          </View>
        </Rise>

        {alike.length ? (
          <Rise i={4} style={{ paddingHorizontal: GUTTER, paddingTop: 18 }}>
            <SectionHead title={more.length ? `More by ${b.authorRoman ?? b.author}` : 'You may also like'} />
            <BookRow books={alike} width={104} />
          </Rise>
        ) : null}
      </ScrollView>

      <View style={{ position: 'absolute', top: insets.top + 6, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton name="arrow-back" label="Back" filled={K.card} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <IconButton
          name={saved ? 'bookmark' : 'bookmark-border'}
          label={saved ? 'On your Want to read shelf' : 'Want to read'}
          filled={K.card}
          color={saved ? K.indigo : K.ink}
          onPress={() => {
            tick();
            setSaved(!saved);
            toast(saved ? 'Taken off Want to read' : 'Added to Want to read', undefined, 'bookmark');
          }}
        />
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: K.ground, borderTopWidth: 1, borderTopColor: K.hair, paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 12, flexDirection: 'row', gap: 10 }}>
        <Button kind="tonal" label="Listen" icon="headphones" onPress={() => soon('Listening')} style={{ flex: 1 }} />
        <Button label="Read" icon="menu-book" onPress={() => soon('The reader')} style={{ flex: 1.25 }} />
      </View>
    </View>
  );
}
