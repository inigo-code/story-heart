// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, Share, useWindowDimensions, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { allBooks, canRead, book as findBook } from '@/lib/catalog';
import { SHELVES, fromCatalog, shelve, useDiary } from '@/lib/diary';
import { download, removeLater, sizeLabel, useDownloads } from '@/lib/downloads';
import { lengthLabel, prepareAudiobook } from '@/lib/librivox';
import { positionOf } from '@/lib/positions';
import { BookCover, BookRow } from '@/ui/books';
import { tintOf } from '@/ui/cover';
import { SHELF_ICON, chooseShelf } from '@/ui/diary';
import { listenTo } from '@/ui/listen';
import { openMenu, type MenuItem } from '@/ui/menu';
import { Rise, Tap, tick } from '@/ui/motion';
import { BookFriends, TogetherCard, friendItems } from '@/ui/friends';
import { SummaryCard } from '@/ui/summary';
import { Button, Icon, RoundButton, SectionHead, Settled, T, useMiniRoom } from '@/ui/parts';
import { C, F, GUTTER, R, fontFor, hasTamil } from '@/ui/theme';
import { toast } from '@/ui/toast';

// A book's page, as Apple Books lays one out: the page takes the cover's colour, the cover leads, then a card to read
// and one to listen, then the white sheet with what the book is about and more like it.

const GLASS = 'rgba(0,0,0,0.18)';

/** A bookmark ribbon that drops from the cover's top edge when the book goes on a shelf, and lifts away when it leaves. */
function Ribbon({ on }: { on: boolean }) {
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    t.set(withSpring(on ? 1 : 0, { duration: 420, dampingRatio: 0.72, reduceMotion: ReduceMotion.System }));
  }, [on, t]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -66 + t.get() * 66 }], opacity: t.get() > 0.02 ? 1 : 0 }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 22, width: 26, height: 74, overflow: 'hidden' }}>
      <Animated.View style={a}>
        <Svg width={26} height={74} viewBox="0 0 26 74">
          <Path d="M0 0 H26 V74 L13 62 L0 74 Z" fill={C.flame} />
          <Path d="M4 0 V66" stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} />
        </Svg>
      </Animated.View>
    </View>
  );
}

export default function BookPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const b = findBook(id ?? '');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mini = useMiniRoom();
  const { get } = useDiary();
  const downloads = useDownloads();
  const [fetching, setFetching] = useState(false);
  // At a large text size the two buttons go one above the other, so neither label is cut short.
  const big = useWindowDimensions().fontScale >= 1.5;
  // Its audiobook is fetched while the page is read, so Listen starts at once.
  useEffect(() => {
    if (b?.librivox) prepareAudiobook(b);
  }, [b]);
  if (!b) return <Redirect href="/" />;
  const ref = fromCatalog(b);
  const e = get(ref.key);
  const saved = !!e;
  // The first tap puts the book on Want to Read (the ribbon drops); once it's on a shelf, taps open the shelf sheet.
  const save = () => {
    tick();
    if (e) return chooseShelf(ref);
    shelve(ref, 'want');
    toast('On Want to read', { label: 'Change', run: () => chooseShelf(ref) }, 'bookmark');
  };
  const bg = tintOf(b.art);
  const by = b.authorRoman ?? b.author;
  const every = allBooks();
  const more = every.filter((x) => x.id !== b.id && (x.authorRoman ?? x.author) === by).slice(0, 12);
  const alike = more.length ? more : every.filter((x) => x.id !== b.id && x.tags.some((t) => b.tags.includes(t) && t !== 'Classics')).slice(0, 8);
  const here = downloads.done[b.id];
  const getting = downloads.busy(b.id);
  const at = positionOf(b.id)?.fraction ?? 0;
  const readLabel = getting !== undefined ? `Getting it · ${Math.round(getting * 100)}%` : at > 0.005 && e?.shelf !== 'read' ? `Continue · ${Math.round(at * 100)}%` : b.mine ? 'Read' : 'Read free';
  // More: what can be done with the book besides reading and listening.
  const moreMenu = () => {
    tick();
    const items: MenuItem[] = [
      { icon: 'ios-share' as const, label: 'Share this book', onPress: () => void Share.share({ message: `${b.title}, by ${by}. Free to read in Story Heart.` }).catch(() => {}) },
      { icon: e ? SHELF_ICON[e.shelf] : ('bookmark-add' as const), label: e ? 'Change its shelf' : 'Add to a shelf', onPress: () => chooseShelf(ref) },
    ];
    if ((b.epub || b.pages) && !b.mine)
      items.push(
        here
          ? { icon: 'delete-outline', label: 'Remove from this phone', onPress: () => void removeLater([b.id]) }
          : { icon: 'download', label: 'Download to read offline', onPress: () => void download(b).then((ok) => toast(ok ? 'On this phone. It reads with no connection.' : 'It couldn’t download just now. Try again in a moment.', undefined, ok ? 'download-done' : 'cloud-off')) },
      );
    items.push(...friendItems(ref));
    openMenu(b.title, items);
  };
  const read = () => {
    tick();
    if (!canRead(b)) return;
    router.push(`/read/${b.id}`);
  };
  const listen = () => {
    if (fetching) return;
    tick();
    setFetching(true);
    listenTo(b, router).finally(() => setFetching(false));
  };
  const comic = !!b.pages || b.kind === 'Comic';
  const facts = [
    ['Language', b.lang === 'ta' ? 'Tamil' : 'English'],
    ['Translated by', b.translator],
    ['Length', b.parts],
    ['Published', b.year],
    ['Kind', b.kind],
    ['Source', b.source],
    ['Licence', b.licence],
    here ? ['On this phone', sizeLabel(here.size)] : ['Download', b.size ? sizeLabel(b.size * 1024) : undefined],
  ].filter((f): f is [string, string] => !!f[1]);

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style="light" />
      <ScrollView style={{ marginTop: insets.top + 56 }} contentContainerStyle={{ paddingTop: 4 }} showsVerticalScrollIndicator={false}>
        <Rise i={0} style={{ alignItems: 'center' }}>
          <View>
            <BookCover b={b} width={172} />
            <Ribbon on={saved} />
          </View>
        </Rise>

        <Rise i={1} style={{ alignItems: 'center', paddingHorizontal: GUTTER + 6, paddingTop: 24 }}>
          <T v="title" color={C.white} accessibilityRole="header" style={{ textAlign: 'center' }}>
            {b.title}
          </T>
          {b.roman ? (
            <T v="body" color="rgba(255,255,255,0.8)" style={{ fontFamily: F.italic, fontSize: 17, marginTop: 2 }}>
              {b.roman}
            </T>
          ) : null}
          {/* Everything by the author: the free library's books and any in print. */}
          <Tap
            onPress={() => router.push({ pathname: '/search', params: { q: by } })}
            disabled={!by || b.mine}
            accessibilityRole="button"
            accessibilityLabel={`${by}. More by them`}
            scale={0.97}
            style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, minHeight: 36 }}>
            <T v="bodyM" color="rgba(255,255,255,0.92)" style={{ fontSize: 16 }}>
              {by}
            </T>
            {by && !b.mine ? <Icon name="chevron-right" size={20} color="rgba(255,255,255,0.7)" /> : null}
          </Tap>
          <T v="meta" color="rgba(255,255,255,0.7)" style={{ marginTop: 6, textAlign: 'center' }}>
            {[b.tags.find((t) => t !== 'Classics' && t !== 'Tamil literature') ?? b.kind, b.year, b.licence.split(',')[0]].filter(Boolean).join(' · ')}
          </T>
        </Rise>

        {b.firstLine ? (
          <Rise i={2} style={{ marginHorizontal: GUTTER, marginTop: 22 }}>
            <T
              color={C.white}
              style={{ fontFamily: fontFor(F.italic, b.firstLine), fontSize: hasTamil(b.firstLine) ? 17 : 20, lineHeight: hasTamil(b.firstLine) ? 30 : 28 }}>
              {`“${b.firstLine}”`}
            </T>
          </Rise>
        ) : null}

        <Rise i={2} style={{ marginHorizontal: 18, marginTop: 22, backgroundColor: GLASS, borderRadius: R.card, padding: 16, gap: 14 }}>
          <View style={big ? { gap: 4 } : { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T v="label" color={C.white}>
                {comic ? 'Comic' : 'Book'}
              </T>
              <Icon name="info" size={16} color="rgba(255,255,255,0.7)" />
            </View>
            <T v="meta" color="rgba(255,255,255,0.8)" numberOfLines={big ? undefined : 1} style={{ flexShrink: 1 }}>
              {[b.parts, b.source].filter(Boolean).join(' · ')}
            </T>
          </View>
          <View style={{ flexDirection: big ? 'column-reverse' : 'row', gap: 10 }}>
            <Button kind="glass" label={e ? (e.shelf === 'read' ? 'Read it' : SHELVES.find((x) => x.id === e.shelf)!.short) : 'Save'} icon={e ? SHELF_ICON[e.shelf] : 'bookmark-add'} style={big ? undefined : { flex: 1 }} onPress={save} />
            {/* A book with nothing to read inside the app offers no Read (PLAN.md section 2). */}
            {canRead(b) ? <Button kind="light" label={readLabel} style={big ? undefined : { flex: 1.4 }} onPress={read} /> : null}
          </View>
        </Rise>

        {/* Pictures aren't read aloud. */}
        {comic ? null : (
          <Rise i={3}>
            <Tap
              onPress={listen}
              accessibilityRole="button"
              scale={0.985}
              style={{ marginHorizontal: 18, marginTop: 10, backgroundColor: GLASS, borderRadius: R.card, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={b.audiobook ? 'headphones' : 'record-voice-over'} color={C.white} filled />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <T v="label" color={C.white}>
                    {b.audiobook ? 'Audiobook' : 'Read aloud'}
                  </T>
                  <Icon name="chevron-right" size={18} color="rgba(255,255,255,0.7)" />
                </View>
                <T v="meta" color="rgba(255,255,255,0.75)">
                  {b.librivox ? `Read by LibriVox volunteers · ${lengthLabel(b.librivox[1])}` : 'Your phone’s own voice reads it to you'}
                </T>
              </View>
              <View style={{ minHeight: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center' }}>
                <T v="label" color={C.white} style={{ fontSize: 13.5 }}>
                  {fetching ? 'Getting it…' : 'Listen'}
                </T>
              </View>
            </Tap>
          </Rise>
        )}
        {/* Not for the reader's own files, whose titles may be anything. */}
        {b.mine || comic ? null : <SummaryCard title={b.authorRoman && b.roman ? b.roman : b.title} author={by} />}

        <View style={{ backgroundColor: C.page, marginTop: 26, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 24, paddingBottom: insets.bottom + 40 + mini, minHeight: 600 }}>
          <BookFriends bookKey={`free:${b.id}`} />
          <View style={{ marginHorizontal: GUTTER }}>
            <TogetherCard book={ref} mine={e ? Math.round(e.percent * 100) : 0} />
          </View>
          {b.about ? (
            <View style={{ paddingHorizontal: GUTTER }}>
              <T v="section" accessibilityRole="header">
                {comic ? 'About this comic' : 'About this book'}
              </T>
              <T v="read" color={C.ink2} style={{ marginTop: 8, fontSize: 17, lineHeight: hasTamil(b.about) ? 35 : 27 }}>
                {b.about}
              </T>
              {b.machineAbout ? (
                <T v="meta" color={C.mute} style={{ marginTop: 6 }}>
                  {`A summary written by machine, from ${b.source}’s catalogue`}
                </T>
              ) : null}
            </View>
          ) : null}

          <View style={{ marginHorizontal: GUTTER, marginTop: 20, borderTopWidth: 1, borderTopColor: C.line }}>
            {facts.map(([k, v]) => (
              <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line, gap: 16 }}>
                <T v="meta" color={C.ink2}>
                  {k}
                </T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 }}>
                  <T v="metaM" style={{ flexShrink: 1, textAlign: 'right' }}>
                    {v}
                  </T>
                  {k === 'On this phone' ? (
                    <Tap
                      onPress={() => {
                        tick();
                        const undo = removeLater([b.id]);
                        toast('Removed from this phone. Your place and quotes stay', { label: 'Undo', run: undo }, 'delete-outline');
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Remove the book from this phone"
                      hitSlop={10}>
                      <T v="metaM" color={C.ink2} style={{ textDecorationLine: 'underline' }}>
                        Remove
                      </T>
                    </Tap>
                  ) : null}
                </View>
              </View>
            ))}
          </View>

          {alike.length ? (
            <Settled height={240}>
              <View style={{ marginTop: 28 }}>
                <SectionHead title={more.length ? `More by ${by}` : 'You may also like'} />
                <BookRow books={alike} width={108} />
              </View>
            </Settled>
          ) : null}
        </View>
      </ScrollView>

      {/* A solid bar in the book's colour, so nothing scrolls through the buttons. */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 56, backgroundColor: bg }} />
      {/* Solid under the phone's own buttons, so nothing scrolls beneath them (DESIGN.md: solid bars). */}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page }} />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <RoundButton name="close" label="Close" glass onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        {/* Saving is the Save button under the title (and in More): one place for it. */}
        <RoundButton name="more-horiz" label="More" glass onPress={moreMenu} />
      </View>
    </View>
  );
}
