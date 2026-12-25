import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bookInfo, keptInfo, type BookInfo } from '@/lib/bookinfo';
import { allBooks, book as freeBook } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { percentOf, readAgain, recall, remember, remove, setProgress, shelve, useDiary } from '@/lib/diary';
import type { BookRef, Entry } from '@/lib/diary';
import { BookCover } from '@/ui/books';
import { RefCover, SHELF_ICON, refTint, chooseShelf, shelfName } from '@/ui/diary';
import { Stars, openLog, ratingWord } from '@/ui/log';
import { Rise, Tap, tick } from '@/ui/motion';
import { FavButton } from '@/ui/favs';
import { LikeButton } from '@/ui/likes';
import { BookComments, BookFriends, FriendButtons, ReviewReplies, TogetherCard } from '@/ui/friends';
import { SummaryCard } from '@/ui/summary';
import { QuoteCard } from '@/ui/quote';
import { Button, Icon, RoundButton, SectionHead, T, useMiniRoom } from '@/ui/parts';
import { PageStatus } from '@/ui/statusBar';
import { C, F, GUTTER, R, fontFor } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { Track } from '@/ui/track';

// A book in the diary: its cover on the book's colour, which shelf it's on, and how far along. Progress is kept by
// page when the book has a page count, or by a bar the reader drags. Reaching the end moves it to Read.

const RM = ReduceMotion.System;
const fmt = (t?: number) => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function Progress({ e }: { e: Entry }) {
  const pages = e.book.pages;
  const [live, setLive] = useState<number | null>(null);
  const pct = live ?? e.percent;
  const [pageText, setPageText] = useState('');
  const [pagesText, setPagesText] = useState('');
  const shown = pages ? Math.round(pct * pages) : null;
  const pop = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const commit = (p: { page?: number; percent?: number }) => {
    tick();
    const before = e.shelf;
    setProgress(e.id, p);
    pop.set(withSequence(withTiming(1.06, { duration: 90, reduceMotion: RM }), withSpring(1, { duration: 300, dampingRatio: 0.7, reduceMotion: RM })));
    const done = (p.percent ?? (pages && p.page !== undefined ? p.page / pages : 0)) >= 1;
    if (done && before !== 'read') setTimeout(() => openLog(e.id, true), 350);
  };
  const input = [
    { fontFamily: F.sansSemi, fontSize: 16, color: C.ink, width: 96, height: 44, borderRadius: R.md, backgroundColor: C.band, textAlign: 'center' as const, paddingHorizontal: 10 },
    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
  ];
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 14 }}>
        <Animated.View style={[{ flexDirection: 'row', alignItems: 'baseline' }, a]}>
          <T style={{ fontFamily: F.display, fontSize: 56, lineHeight: 62, letterSpacing: -1.5, color: C.ink }}>{percentOf(pct)}</T>
          <T style={{ fontFamily: F.display, fontSize: 27, lineHeight: 30, color: C.ink2 }}>%</T>
        </Animated.View>
        <T v="metaM" color={C.ink2} style={{ flexShrink: 1, textAlign: 'right' }}>
          {shown !== null ? `Page ${shown.toLocaleString('en-IN')} of ${(pages ?? 0).toLocaleString('en-IN')}` : e.shelf === 'read' ? 'Finished' : 'Drag to where you are'}
        </T>
      </View>
      <Track value={e.percent} label="How far along" onMove={setLive} onDone={(p) => (setLive(null), commit({ percent: p }))} />
      {pages ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <T v="bodyM">I’m on page</T>
          <TextInput
            value={pageText}
            onChangeText={(t) => setPageText(t.replace(/[^0-9]/g, ''))}
            placeholder={String(e.page ?? shown ?? 0)}
            placeholderTextColor={C.mute}
            keyboardType="number-pad"
            returnKeyType="done"
            selectionColor={C.flame}
            onSubmitEditing={() => {
              if (pageText) commit({ page: Number(pageText) });
              setPageText('');
            }}
            accessibilityLabel="Page you’re on"
            style={input}
          />
          <T v="bodyM" color={C.ink2}>{`of ${pages}`}</T>
          {pageText ? (
            <Button
              small
              label="Save"
              style={{ marginLeft: 'auto' }}
              onPress={() => {
                commit({ page: Number(pageText) });
                setPageText('');
              }}
            />
          ) : null}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <T v="meta" color={C.ink2} style={{ flex: 1 }}>
            Know how many pages? Add them to keep count by page.
          </T>
          <TextInput
            value={pagesText}
            onChangeText={(t) => setPagesText(t.replace(/[^0-9]/g, ''))}
            placeholder="Pages"
            placeholderTextColor={C.mute}
            keyboardType="number-pad"
            returnKeyType="done"
            selectionColor={C.flame}
            onSubmitEditing={() => {
              const n = Number(pagesText);
              if (n > 0) shelve({ ...e.book, pages: n }, e.shelf);
              setPagesText('');
            }}
            accessibilityLabel="Number of pages"
            style={input}
          />
        </View>
      )}
    </View>
  );
}

/** The rating and review of this reading, or an invitation to add them. */
function Thoughts({ e }: { e: Entry }) {
  const has = e.rating || e.review;
  if (!has)
    return (
      <Tap
        onPress={() => openLog(e.id)}
        accessibilityRole="button"
        scale={0.98}
        style={{ marginTop: 26, padding: 16, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Stars value={0} size={20} />
        <T v="label" style={{ flex: 1 }}>
          {e.shelf === 'read' ? 'Rate and review' : 'Thoughts so far'}
        </T>
        <Icon name="chevron-right" color={C.mute} />
      </Tap>
    );
  return (
    <Tap onPress={() => openLog(e.id)} accessibilityRole="button" accessibilityHint="Change your rating and review" scale={0.99} style={{ marginTop: 30 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="section" accessibilityRole="header">
          Your thoughts
        </T>
        <T v="metaM" color={C.ink2}>
          Edit
        </T>
      </View>
      {e.rating ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <Stars value={e.rating} size={22} />
          <T v="label">{ratingWord(e.rating)}</T>
        </View>
      ) : null}
      {e.review ? (
        <T justify style={{ fontFamily: fontFor(F.italic, e.review), fontSize: 18, lineHeight: 27, color: C.ink, marginTop: 10 }} numberOfLines={8}>
          {e.review}
        </T>
      ) : null}
    </Tap>
  );
}

/** The quotes kept from this book, and a way to keep another. */
function BookQuotes({ e }: { e: Entry }) {
  const router = useRouter();
  const { quotesOf } = useDiary();
  const list = quotesOf(e.id);
  const add = () => router.push({ pathname: '/quote', params: { book: e.id } });
  return (
    <View style={{ marginTop: 30 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="section" accessibilityRole="header">
          {list.length ? `Quotes · ${list.length}` : 'Quotes'}
        </T>
        <RoundButton name="add" label="Keep a quote from this book" onPress={add} />
      </View>
      {list.length ? (
        <View style={{ gap: 12, marginTop: 12 }}>
          {list.map((q) => (
            <QuoteCard key={q.id} q={q} showBook={false} />
          ))}
        </View>
      ) : (
        <Tap onPress={add} accessibilityRole="button" scale={0.98} style={{ marginTop: 12, padding: 16, borderRadius: R.card, backgroundColor: C.paper, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <T style={{ fontFamily: F.display, fontSize: 40, lineHeight: 40, color: refTint(e.book), marginTop: 6 }} importantForAccessibility="no">
            “
          </T>
          <T v="bodyM" color={C.ink2} style={{ flex: 1 }}>
            A line that stayed with you? Keep it here with its page.
          </T>
        </Tap>
      )}
    </View>
  );
}

const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const surname = (a: string) => norm(a.split(',')[0] ?? '').split(' ').pop() ?? '';

/** The free library's own copy of a book found in search (same title, same author's surname), so it can be read here. */
function freeCopyOf(b: BookRef): Book | undefined {
  if (b.freeId || !b.authors) return undefined;
  const t = norm(b.title.split(':')[0]!);
  const who = surname(b.authors);
  // The first word as it stands comes first: tidying every title of a library of thousands took too long.
  const first = t.split(' ')[0]!;
  return allBooks().find((x) => x.title.toLowerCase().includes(first) && norm(x.title.split(':')[0]!) === t && [x.author, x.authorRoman ?? ''].some((a) => a && surname(a) === who));
}

/** Free books here by the same author, first in "More by". */
function freeByAuthor(b: BookRef, not?: string): Book[] {
  const who = surname(b.authors);
  if (!who || who.length < 3) return [];
  return allBooks()
    .filter((x) => x.id !== not && [x.author, x.authorRoman ?? ''].some((a) => a && a.toLowerCase().includes(who) && surname(a) === who && norm(a).split(' ')[0] === norm(b.authors.split(',')[0]!).split(' ')[0]))
    .slice(0, 8);
}

/** What the book is about, who wrote it and more by them, from Open Library or Google Books (lib/bookinfo). */
function Details({ b }: { b: BookRef }) {
  const router = useRouter();
  const [info, setInfo] = useState<BookInfo | null | undefined>(() => keptInfo(b));
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [bioOpen, setBioOpen] = useState(false);
  useEffect(() => {
    let live = true;
    bookInfo(b)
      .then((i) => live && setInfo(i))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [b]);
  const free = freeByAuthor(b, b.freeId);
  const more = info?.more.slice(0, 12) ?? [];
  const by = info?.author?.name ?? b.authors.split(',')[0];
  if (info === null && !free.length) return null;
  const loading = info === undefined && !failed;
  return (
    <View style={{ marginTop: 30 }}>
      {info?.about ? (
        <View style={{ paddingHorizontal: GUTTER }}>
          <T v="section" accessibilityRole="header">
            About this book
          </T>
          <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityHint={open ? 'Shows less' : 'Shows all of it'}>
            <T v="read" color={C.ink2} numberOfLines={open ? undefined : 6} style={{ marginTop: 8 }}>
              {info.about}
            </T>
            {info.about.length > 320 ? (
              <T v="metaM" style={{ marginTop: 6, textDecorationLine: 'underline' }}>
                {open ? 'Less' : 'More'}
              </T>
            ) : null}
          </Pressable>
        </View>
      ) : loading ? (
        <View style={{ paddingHorizontal: GUTTER, gap: 8 }}>
          <View style={{ width: '50%', height: 18, borderRadius: R.pill, backgroundColor: C.band }} />
          <View style={{ width: '100%', height: 12, borderRadius: R.pill, backgroundColor: C.band }} />
          <View style={{ width: '90%', height: 12, borderRadius: R.pill, backgroundColor: C.band }} />
          <View style={{ width: '70%', height: 12, borderRadius: R.pill, backgroundColor: C.band }} />
        </View>
      ) : null}

      {info?.subjects.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER, marginTop: 14 }}>
          {info.subjects.map((t) => (
            <View key={t} style={{ minHeight: 30, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.band, justifyContent: 'center' }}>
              <T v="meta">{t}</T>
            </View>
          ))}
        </View>
      ) : null}

      {info?.author?.bio || info?.author?.photo ? (
        <View style={{ paddingHorizontal: GUTTER, marginTop: 28 }}>
          <T v="section" accessibilityRole="header">
            About the author
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 }}>
            {info.author.photo ? (
              <Image source={{ uri: info.author.photo }} style={{ width: 56, height: 56, borderRadius: R.pill, backgroundColor: C.band }} contentFit="cover" cachePolicy="memory-disk" accessibilityIgnoresInvertColors />
            ) : (
              <View style={{ width: 56, height: 56, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="person" size={26} color={C.ink2} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <T v="label">
                {info.author.name}
              </T>
              {info.author.years ? (
                <T v="meta" color={C.ink2}>
                  {info.author.years}
                </T>
              ) : null}
            </View>
          </View>
          {info.author.bio ? (
            <Pressable onPress={() => setBioOpen((o) => !o)} accessibilityRole="button" accessibilityHint={bioOpen ? 'Shows less' : 'Shows all of it'}>
              <T v="body" color={C.ink2} numberOfLines={bioOpen ? undefined : 4} style={{ marginTop: 10 }}>
                {info.author.bio}
              </T>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {free.length || more.length ? (
        <View style={{ marginTop: 28 }}>
          <SectionHead title={`More by ${by}`} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 14, paddingTop: 14 }}>
            {free.map((x) => (
              <Tap key={x.id} onPress={() => router.push(`/book/${x.id}`)} accessibilityRole="button" accessibilityLabel={`${x.title}. Free to ${x.audiobook ? 'read or listen to' : 'read'} here`} scale={0.97} style={{ width: 100 }}>
                <BookCover b={x} width={100} flat />
                <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8, paddingHorizontal: 9, minHeight: 24, borderRadius: R.pill, backgroundColor: C.ink }}>
                  {/* Headphones when it can be heard too, as under every cover. */}
                  {x.audiobook ? <Icon name="headphones" size={14} color={C.onInk} /> : null}
                  <T v="metaM" color={C.onInk}>
                    Free
                  </T>
                </View>
                <T v="meta" numberOfLines={2} style={{ marginTop: 4 }}>
                  {x.title}
                </T>
              </Tap>
            ))}
            {more.map((r) => (
              <Tap
                key={r.key}
                onPress={() => {
                  remember(r);
                  router.push({ pathname: '/entry/[id]', params: { id: r.key } });
                }}
                accessibilityRole="button"
                accessibilityLabel={`${r.title}${r.year ? `, ${r.year}` : ''}`}
                scale={0.97}
                style={{ width: 100 }}>
                <RefCover b={r} width={100} flat />
                <T v="meta" numberOfLines={2} style={{ marginTop: 8 }}>
                  {r.title}
                </T>
                {r.year ? (
                  <T v="meta" color={C.mute}>
                    {r.year}
                  </T>
                ) : null}
              </Tap>
            ))}
          </ScrollView>
        </View>
      ) : null}
      {info?.about || more.length ? (
        <T v="meta" color={C.mute} style={{ paddingHorizontal: GUTTER, marginTop: 18 }}>
          {b.source === 'googlebooks' ? 'Details from Google Books' : 'Details from Open Library'}
        </T>
      ) : null}
    </View>
  );
}

export default function EntryPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mini = useMiniRoom();
  const { get } = useDiary();
  const e = get(id ?? '');
  const b: BookRef | undefined = e?.book ?? recall(id ?? '');
  if (!b) return <Redirect href="/" />;
  const bg = refTint(b);
  // A book found in search that the free library also has can be read here, not only tracked.
  // (Its own free copy may have left the library since.)
  const freeId = b.freeId && freeBook(b.freeId) ? b.freeId : freeCopyOf(b)?.id;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const dates = e
    ? ([
        ['Added', fmt(e.addedAt)],
        ['Started', fmt(e.startedAt)],
        ['Finished', fmt(e.finishedAt)],
      ].filter((d) => d[1]) as [string, string][])
    : [];

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <PageStatus look="light" />
      <ScrollView style={{ marginTop: insets.top + 56 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Rise i={0} style={{ alignItems: 'center' }}>
          <RefCover b={b} width={150} />
        </Rise>
        <Rise i={1} style={{ alignItems: 'center', paddingHorizontal: GUTTER + 6, paddingTop: 22 }}>
          <T v="title" color={C.white} accessibilityRole="header" style={{ alignSelf: 'stretch', textAlign: 'center' }}>
            {b.title}
          </T>
          <T v="bodyM" color="rgba(255,255,255,0.9)" style={{ fontSize: 16, marginTop: 4, textAlign: 'center' }}>
            {b.authors || 'Unknown author'}
          </T>
          <T v="meta" color="rgba(255,255,255,0.7)" style={{ marginTop: 4 }}>
            {[b.year, b.pages ? `${b.pages} pages` : null].filter(Boolean).join(' · ')}
          </T>
        </Rise>

        <Rise i={2} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 20, paddingHorizontal: GUTTER }}>
          <Button kind="light" small icon={e ? SHELF_ICON[e.shelf] : 'add'} label={e ? shelfName(e.shelf) : 'Put it on a shelf'} onPress={() => chooseShelf(b)} />
          {freeId ? <Button kind="glass" small icon="menu-book" label="Free to read here" onPress={() => router.push(`/book/${freeId}`)} /> : null}
          {e && e.shelf !== 'want' ? <FavButton b={b} /> : null}
        </Rise>
        {b.source === 'hand' ? null : <SummaryCard title={b.title} author={b.authors} />}

        <View style={{ backgroundColor: C.page, marginTop: 26, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: 24, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 40 + mini, minHeight: 520 }}>
          <BookFriends bookKey={b.key} flush />
          <TogetherCard book={b} mine={e ? Math.round(e.percent * 100) : 0} />
          <FriendButtons book={b} />
          {e ? (
            <>
              <T v="section" accessibilityRole="header">
                {e.shelf === 'want' ? 'Not started yet' : e.shelf === 'read' ? 'You read it' : 'How far along'}
              </T>
              <View style={{ marginTop: 10 }}>
                <Progress e={e} key={`${e.book.pages ?? 0}`} />
              </View>
              {e.shelf !== 'read' ? (
                <Tap
                  onPress={() => {
                    tick();
                    shelve(e.book, 'read');
                    setTimeout(() => openLog(e.id, true), 250);
                  }}
                  accessibilityRole="button"
                  scale={0.98}
                  style={{ marginTop: 18, minHeight: 52, borderRadius: R.pill, borderWidth: 1, borderColor: C.outline, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <Icon name="task-alt" size={21} />
                  <T v="label">I finished it</T>
                </Tap>
              ) : null}

              {e.shelf !== 'want' ? <Thoughts e={e} /> : null}
              <BookComments entryId={e.id} />
              {e.review ? <ReviewReplies entryId={e.id} /> : null}
              <BookQuotes e={e} />

              <T v="section" accessibilityRole="header" style={{ marginTop: 30 }}>
                Diary
              </T>
              <View style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
                {dates.map(([k, v]) => (
                  <Pressable
                    key={k}
                    disabled={k === 'Added'}
                    onPress={() => openLog(e.id)}
                    accessibilityRole={k === 'Added' ? undefined : 'button'}
                    style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: pressed ? C.press : 'transparent' })}>
                    <T v="meta" color={C.ink2}>
                      {k}
                    </T>
                    <T v="metaM">{v}</T>
                  </Pressable>
                ))}
                {(e.past ?? []).map((r, i) => (
                  <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
                    <T v="meta" color={C.ink2}>
                      {i === 0 ? 'Read before' : 'And before that'}
                    </T>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {r.rating ? <Stars value={r.rating} size={13} /> : null}
                      <T v="metaM">{fmt(r.finishedAt) || 'Finished'}</T>
                    </View>
                  </View>
                ))}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
                  <T v="meta" color={C.ink2}>
                    From
                  </T>
                  <T v="metaM">{{ free: 'Story Heart’s free library', openlibrary: 'Open Library', googlebooks: 'Google Books', hand: 'Added by you' }[b.source]}</T>
                </View>
              </View>
              {e.shelf === 'read' ? (
                <Button
                  kind="quiet"
                  icon="replay"
                  label="Read it again"
                  style={{ marginTop: 14 }}
                  onPress={() => {
                    tick();
                    readAgain(e.id);
                    toast('Back on Reading now. Your first reading is kept.', undefined, 'replay');
                  }}
                />
              ) : null}
              <View style={{ marginHorizontal: -GUTTER }}>
                <Details b={b} />
              </View>
            </>
          ) : (
            // Not on a shelf yet: the button above puts it on one; here, what it is.
            <View style={{ marginHorizontal: -GUTTER, marginTop: -30 }}>
              <Details b={b} />
            </View>
          )}
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 56, backgroundColor: bg }} />
      {/* Solid under the phone's own buttons, so nothing scrolls beneath them (DESIGN.md: solid bars). */}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page }} />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <RoundButton name="close" label="Close" glass onPress={back} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <LikeButton b={b} glass />
          {e ? (
            <RoundButton
              name="delete"
              label="Take it off my shelves"
              glass
              onPress={() => {
                tick();
                const undo = remove(e.id);
                toast('Taken off your shelves', { label: 'Undo', run: undo }, 'delete');
                back();
              }}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}
