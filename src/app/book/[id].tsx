// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Share, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LEVELS, allBooks, comicSeries, booksIn, canRead, book as findBook } from '@/lib/catalog';
import { coverCredit } from '@/lib/covers';
import { settings } from '@/lib/settings';
import { SHELVES, fromCatalog, shelve, useDiary } from '@/lib/diary';
import { download, removeLater, sizeLabel, useDownloads } from '@/lib/downloads';
import { lengthLabel, prepareAudiobook } from '@/lib/librivox';
import { positionOf } from '@/lib/positions';
import { BookRow } from '@/ui/books';
import { Book3D } from '@/ui/book3d';
import { tintOf, toneOf } from '@/ui/cover';
import { SHELF_ICON, chooseShelf } from '@/ui/diary';
import { listenTo } from '@/ui/listen';
import { LikeButton } from '@/ui/likes';
import { chooseList } from '@/ui/lists';
import { openMenu, type MenuItem } from '@/ui/menu';
import { Grow, Rise, Tap, tick } from '@/ui/motion';
import { BookFriends, TogetherCard, friendItems } from '@/ui/friends';
import { favItem } from '@/ui/favs';
import { SummaryCard } from '@/ui/summary';
import { Button, Icon, RoundButton, SectionHead, Segmented, Settled, T, useMiniRoom } from '@/ui/parts';
import { C, DARK, F, GUTTER, R, fontFor, hasTamil } from '@/ui/theme';
import { toast } from '@/ui/toast';

// A book's page in the warm-and-bold look (DESIGN.md): a soft panel in the cover's colour, the cover big in it, the title
// with its last word in orange italic, a row of numbers, an orange Read and an outlined Listen, then what the book is
// about and more like it on the page itself.

/** Two #rrggbb colours mixed: `t` of the way from a to b. */
function mix(a: string, b: string, t: number) {
  const x = parseInt(a.slice(1, 7), 16);
  const y = parseInt(b.slice(1, 7), 16);
  const ch = (s: number) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

/** A painting's colour as light paper takes it: brighter and a little purer, or a dark painting's panel turns to grey. */
function lift(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const most = Math.max(...rgb, 1);
  return `#${rgb.map((c) => Math.round(Math.max(0, 205 - (205 - (c * 205) / most) * 1.45)).toString(16).padStart(2, '0')).join('')}`;
}

/** "61 chapters" as ["61", "chapters"]; anything else whole, under "parts". */
function splitCount(parts: string): [string, string] {
  const m = /^(\S+)\s+(.+)$/.exec(parts.trim());
  return m && /\d/.test(m[1]!) ? [m[1]!, m[2]!] : [parts, 'parts'];
}

/** A recording's length, short for the numbers row: "11 h", "45 min". */
function shortLength(secs: number) {
  const m = Math.round(secs / 60);
  return m < 60 ? `${Math.max(1, m)} min` : `${Math.round(m / 60)} h`;
}

/** How far the bookmark hangs below the cover. */
const RIBBON = 26;

/** A bookmark ribbon, as a hardback has: it slips out from between the pages at the book's foot when the book goes on a
 * shelf, and back in when it leaves. Drawn behind the cover, so it never covers a title (DESIGN.md). */
function Ribbon({ on }: { on: boolean }) {
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    t.set(withSpring(on ? 1 : 0, { duration: 420, dampingRatio: 0.72, reduceMotion: ReduceMotion.System }));
  }, [on, t]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: (t.get() - 1) * (RIBBON + 8) }], opacity: t.get() > 0.02 ? 1 : 0 }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: -RIBBON, right: 24 }, a]}>
      <Svg width={16} height={RIBBON + 24} viewBox={`0 0 16 ${RIBBON + 24}`}>
        <Path d={`M0 0 H16 V${RIBBON + 24} L8 ${RIBBON + 17} L0 ${RIBBON + 24} Z`} fill={C.flame} />
        <Path d={`M3 0 V${RIBBON + 19}`} stroke="rgba(255,255,255,0.35)" strokeWidth={1.2} />
      </Svg>
    </Animated.View>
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
  const screen = useWindowDimensions();
  const big = screen.fontScale >= 1.5;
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
  // The panel: the cover's colour, softened toward the page (pastel by day, deep at night).
  const tone = toneOf(b.art, b.cover);
  const panel = DARK ? mix(tintOf(tone), C.page, 0.45) : b.cover ? mix(lift(tone.bg), C.page, 0.66) : mix(tone.bg, C.page, 0.72);
  const by = b.authorRoman ?? b.author;
  const { langs } = settings();
  const more = allBooks()
    .filter((x) => x.id !== b.id && (x.authorRoman ?? x.author) === by && (x.other ? x.lang === b.lang : langs.includes(x.lang) || x.lang === b.lang))
    .slice(0, 12);
  // Books like it, in the reader's languages (no Tamil ones when Tamil books are off).
  // A picture book's are the other picture books in its language, the nearest in how much there is to read first.
  const near = (x: typeof b) => Math.abs((x.level ?? 9) - (b.level ?? 9));
  const alike = more.length
    ? more
    : b.level
      ? allBooks()
          .filter((x) => x.level && x.lang === b.lang && x.id !== b.id)
          .sort((x, y) => near(x) - near(y))
          .slice(0, 8)
      : booksIn(langs).filter((x) => x.id !== b.id && x.tags.some((t) => b.tags.includes(t) && t !== 'Classics')).slice(0, 8);
  // An issue of a comic: the ones after it (from the first again at the end), and all of them a tap away.
  const series = b.series ? comicSeries([b.lang]).find((s) => s.id === b.series) : undefined;
  const place = series?.issues.findIndex((x) => x.id === b.id) ?? -1;
  const issues = series && series.issues.length > 1 ? [...series.issues.slice(place + 1), ...series.issues.slice(0, place)].slice(0, 12) : null;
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
      { icon: 'playlist-add' as const, label: 'Put it on a list', onPress: () => chooseList(router, ref) },
    ];
    if ((b.epub || b.pages) && !b.mine)
      items.push(
        here
          ? { icon: 'delete-outline', label: 'Remove from this phone', onPress: () => void removeLater([b.id]) }
          : { icon: 'download', label: 'Download to read offline', onPress: () => void download(b).then((ok) => toast(ok ? 'On this phone. It reads with no connection.' : 'It couldn’t download just now. Try again in a moment.', undefined, ok ? 'download-done' : 'cloud-off')) },
      );
    items.push(favItem(ref), ...friendItems(ref));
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
  /** Pictures alone, with nothing to read aloud. */
  const quiet = comic || !!b.wordless;
  const facts = [
    ['Language', b.lang === 'ta' ? 'Tamil' : 'English'],
    ['Pictures by', b.illustrator],
    ['Translated by', b.translator],
    ['To read', b.wordless ? 'No words, only pictures' : b.level && LEVELS[b.level]],
    ['Length', b.parts],
    ['Published', b.year],
    ['Kind', b.kind],
    ['Source', b.source],
    ['Licence', b.licence],
    ['Cover', coverCredit(b.id)],
    here ? ['On this phone', sizeLabel(here.size)] : ['Download', b.size ? sizeLabel(b.size * 1024) : undefined],
  ].filter((f): f is [string, string] => !!f[1]);

  // The numbers under the title (as the mockup's 61 chapters · 11 h to listen): how it's divided, how long it plays,
  // when it was written, at most three.
  // A story in both languages has a button for each, in place of its language among the numbers.
  const switches = !!b.other && (langs.includes('ta') || b.lang === 'ta');
  const stats = [
    b.parts ? splitCount(b.parts) : null,
    b.librivox ? [shortLength(b.librivox[1]), 'to listen'] : null,
    b.year ? [b.year, 'published'] : null,
    switches ? null : [b.lang === 'ta' ? 'Tamil' : 'English', 'language'],
  ]
    .filter((x): x is [string, string] => !!x)
    .slice(0, 3);
  const words = b.title.trim().split(/\s+/);
  const lead = words.length > 1 ? words.slice(0, -1).join(' ') + ' ' : '';
  const last = words[words.length - 1]!;
  const tamilTitle = hasTamil(b.title);
  // A long Tamil word (about 0.9 of the size a letter, the pulli apart) has to stand on one line at any text size:
  // Android breaks one that doesn't fit, between any two letters.
  const longest = tamilTitle ? Math.max(...words.flatMap((w) => w.split('-')).map((w) => w.replace(/\u0BCD/g, '').length)) : 0;
  const titleSize = Math.min(32, Math.max(20, Math.floor((screen.width - 2 * GUTTER) / (longest * 0.9 * Math.min(Math.max(screen.fontScale, 1), 1.2)))));

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <ScrollView style={{ marginTop: insets.top + 56 }} contentContainerStyle={{ paddingBottom: insets.bottom + 40 + mini }} showsVerticalScrollIndicator={false}>
        {/* A soft panel in the book's colour behind the cover (DESIGN.md: warm and bold's book page). */}
        <View style={{ position: 'absolute', top: -80, left: 0, right: 0, height: 80 + 196, backgroundColor: panel, borderBottomLeftRadius: R.panel, borderBottomRightRadius: R.panel }} />
        <Grow style={{ alignItems: 'center', paddingTop: 4 }}>
          <Book3D b={b} width={164} behind={<Ribbon on={saved} />} />
        </Grow>

        <Rise reveal i={3} style={{ alignItems: 'center', paddingHorizontal: GUTTER, paddingTop: 30 }}>
          {/* Across the page, as below: shrunk to fit, a long last word was dropped (The Inspector-General). */}
          <T v="display" accessibilityRole="header" accessibilityLabel={b.title} style={{ alignSelf: 'stretch', textAlign: 'center', fontSize: titleSize, lineHeight: tamilTitle ? Math.round(titleSize * 1.625) : 36, letterSpacing: tamilTitle ? 0 : -0.6 }}>
            {lead}
            <Text style={{ fontFamily: fontFor(F.italic, last), color: C.flame, letterSpacing: -0.3 }}>{last}</Text>
          </T>
          {(b.roman ?? b.inEnglish) ? (
            // Across the page: shrunk to fit, Android measured the italic short and dropped its last word.
            <T v="body" color={C.ink2} style={{ alignSelf: 'stretch', textAlign: 'center', fontFamily: F.italic, fontSize: 18, marginTop: 4 }}>
              {b.roman ?? b.inEnglish}
            </T>
          ) : null}
          {/* Everything by the author: the free library's books and any in print. */}
          <Tap
            onPress={() => router.push({ pathname: '/search', params: { q: by } })}
            disabled={!by || b.mine}
            accessibilityRole="button"
            accessibilityLabel={`${by}. More by them`}
            scale={0.97}
            style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, minHeight: 36 }}>
            <T v="bodyM" color={C.ink2} style={{ fontSize: 16 }}>
              {[by, stats.some((x) => x[0] === b.year) ? undefined : b.year].filter(Boolean).join(' · ')}
            </T>
            {by && !b.mine ? <Icon name="chevron-right" size={20} color={C.mute} /> : null}
          </Tap>
        </Rise>

        {switches ? (
          <Rise reveal i={4} style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 12, marginBottom: 4 }}>
            <Segmented
              label="Language"
              options={[
                { id: 'en', label: 'English' },
                { id: 'ta', label: 'தமிழ்' },
              ]}
              value={b.lang}
              onChange={() => router.setParams({ id: b.other! })}
            />
          </Rise>
        ) : null}

        {stats.length > 1 ? (
          <Rise reveal i={4} style={{ flexDirection: 'row', marginHorizontal: GUTTER, marginTop: 14 }}>
            {stats.map(([n, what], i) => (
              <View key={what} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4, borderLeftWidth: i ? 1 : 0, borderLeftColor: C.line }}>
                <T v="display" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 27, lineHeight: hasTamil(n) ? 42 : 32, letterSpacing: -0.4 }}>
                  {n}
                </T>
                <T v="meta" color={C.ink2} numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 2 }}>
                  {what}
                </T>
              </View>
            ))}
          </Rise>
        ) : null}

        <Rise reveal i={4} style={{ marginHorizontal: GUTTER, marginTop: 20, flexDirection: big ? 'column' : 'row', gap: 10 }}>
          {/* A book with nothing to read inside the app offers no Read (PLAN.md section 2). */}
          {canRead(b) ? <Button label={readLabel} icon={comic ? 'auto-stories' : 'menu-book'} style={big ? undefined : { flex: at > 0.005 ? 1.6 : 1.25 }} onPress={read} /> : null}
          {/* Pictures aren't read aloud. */}
          {quiet ? null : <Button kind="outline" label={fetching ? 'Getting it…' : 'Listen'} icon={b.audiobook ? 'headphones' : 'record-voice-over'} style={big ? undefined : { flex: 1 }} onPress={listen} />}
        </Rise>
        <Rise reveal i={5} style={{ marginHorizontal: GUTTER, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={quiet ? 'menu-book' : b.audiobook ? 'headphones' : 'record-voice-over'} size={15} color={C.mute} />
          <T v="meta" color={C.mute} style={{ flexShrink: 1 }}>
            {quiet ? [b.parts, b.source].filter(Boolean).join(' · ') : b.librivox ? `Listen: read by LibriVox volunteers, ${lengthLabel(b.librivox[1])}` : 'Listen: your phone’s own voice reads it to you'}
          </T>
        </Rise>

        {b.firstLine ? (
          <Rise reveal i={5} style={{ marginHorizontal: GUTTER, marginTop: 24, paddingLeft: 16, borderLeftWidth: 3, borderLeftColor: C.flame }}>
            <T style={{ fontFamily: fontFor(F.italic, b.firstLine), fontSize: hasTamil(b.firstLine) ? 18 : 20, lineHeight: hasTamil(b.firstLine) ? 30 : 28, color: C.ink }}>{`“${b.firstLine}”`}</T>
          </Rise>
        ) : null}

        {/* Not for the reader's own files, whose titles may be anything. */}
        {b.mine || comic ? null : <SummaryCard title={b.authorRoman && b.roman ? b.roman : b.title} author={by} />}

        <View style={{ marginTop: 22 }}>
          <BookFriends bookKey={`free:${b.id}`} />
          <View style={{ marginHorizontal: GUTTER }}>
            <TogetherCard book={ref} mine={e ? Math.round(e.percent * 100) : 0} />
          </View>
          {b.about ? (
            <View style={{ paddingHorizontal: GUTTER }}>
              <T v="section" accessibilityRole="header">
                {comic ? 'About this comic' : 'About this book'}
              </T>
              <T v="read" color={C.ink2} style={{ marginTop: 8 }}>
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

          {issues && series ? (
            <Settled height={240}>
              <View style={{ marginTop: 28 }}>
                <SectionHead title={`More of ${series.name}`} sub={`${series.issues.length} in all`} onPress={() => router.push({ pathname: '/kind/[tag]', params: { tag: `series:${series.id}`, title: series.name } })} />
                <BookRow books={issues} width={108} titled />
              </View>
            </Settled>
          ) : alike.length ? (
            <Settled height={240}>
              <View style={{ marginTop: 28 }}>
                <SectionHead title={more.length ? `More by ${by}` : 'You may also like'} />
                <BookRow books={alike} width={108} />
              </View>
            </Settled>
          ) : null}
        </View>
      </ScrollView>

      {/* A solid bar in the panel's colour, so nothing scrolls through the buttons. */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 56, backgroundColor: panel }} />
      {/* Solid under the phone's own buttons, so nothing scrolls beneath them (DESIGN.md: solid bars). */}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page }} />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <RoundButton name="arrow-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <LikeButton b={ref} />
          {/* Save: the first tap puts it on Want to read (the ribbon drops), later ones choose its shelf. */}
          <RoundButton name={e ? SHELF_ICON[e.shelf] : 'bookmark-add'} label={e ? `On ${SHELVES.find((x) => x.id === e.shelf)!.short}. Change its shelf` : 'Save to Want to read'} filled={!!e} color={e ? C.flame : undefined} onPress={save} />
          <RoundButton name="more-horiz" label="More" onPress={moreMenu} />
        </View>
      </View>
    </View>
  );
}
