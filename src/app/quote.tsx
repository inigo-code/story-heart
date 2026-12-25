// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { book as findBook } from '@/lib/catalog';
import { entry, removeQuote, saveQuote, useDiary } from '@/lib/diary';
import { shareView } from '@/lib/shareImage';
import type { BookRef } from '@/lib/diary';
import { HIGHLIGHTS, type HighlightId } from '@/reader/look';
import { RefCover, progressLine, refTint } from '@/ui/diary';
import { openMenu } from '@/ui/menu';
import { tick } from '@/ui/motion';
import { Button, Icon, KeyboardRoom, RoundButton, SwitchRow, T, useKeyboardReveal } from '@/ui/parts';
import { friendsNow } from '@/lib/friends';
import { touchedNow } from '@/lib/sync';
import { QuoteStory } from '@/ui/quote';
import { C, F, GUTTER, R, fontFor, hasTamil, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Keep a quote: written straight onto a slip of paper, with the page and a note of the reader's own. Opened from a
// book's page (the book is known), from the Quotes tab (choose the book first) or on a kept quote to change it. A line
// highlighted in the reader keeps its place in the book and its colour, and opens the book there.

function ChooseBook({ onPick }: { onPick: (b: BookRef) => void }) {
  const router = useRouter();
  const { all } = useDiary();
  const order = { reading: 0, read: 1, want: 2 } as const;
  const books = [...all].sort((a, b) => order[a.shelf] - order[b.shelf]);
  return (
    <View style={{ paddingTop: 8 }}>
      <T v="title" accessibilityRole="header" style={{ paddingHorizontal: GUTTER }}>
        From which book?
      </T>
      <View style={{ marginTop: 14 }}>
        {books.map((e) => (
          <Pressable
            key={e.id}
            onPress={() => {
              tick();
              onPick(e.book);
            }}
            accessibilityRole="button"
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 10, backgroundColor: pressed ? C.press : 'transparent' })}>
            <RefCover b={e.book} width={44} flat />
            <View style={{ flex: 1 }}>
              <T v="label" numberOfLines={2}>
                {e.book.title}
              </T>
              <T v="meta" color={C.ink2} numberOfLines={1}>
                {`${e.book.authors} · ${progressLine(e)}`}
              </T>
            </View>
          </Pressable>
        ))}
      </View>
      <Pressable
        onPress={() => router.push('/search')}
        accessibilityRole="button"
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: GUTTER, marginTop: 14, padding: 16, borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.press : C.card })}>
        <Icon name="search" size={22} />
        <T v="label" style={{ flex: 1 }}>
          {books.length ? 'Another book' : 'Find the book first'}
        </T>
        <Icon name="chevron-right" color={C.mute} />
      </Pressable>
    </View>
  );
}

export default function QuotePage() {
  const params = useLocalSearchParams<{ id?: string; book?: string; focus?: string; from?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { quote } = useDiary();
  const old = params.id ? quote(params.id) : undefined;
  const [book, setBook] = useState<BookRef | undefined>(old?.book ?? (params.book ? entry(params.book)?.book : undefined));
  const [text, setText] = useState(old?.text ?? '');
  const [page, setPage] = useState(old?.page ?? '');
  const [note, setNote] = useState(old?.note ?? '');
  const [shared, setShared] = useState(!!old?.shared);
  const withFriends = friendsNow().length > 0;
  const [color, setColor] = useState<HighlightId>((old?.color as HighlightId | undefined) ?? 'yellow');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/quotes'));
  const tint = book ? refTint(book) : C.ink;
  const tamil = hasTamil(text);
  const web = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;
  const story = useRef<ComponentRef<typeof View>>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const at = useRef(0);
  const keyboard = useKeyboardReveal((y) => list.current?.scrollTo({ y, animated: true }), () => at.current, insets.top + 64);
  const share = async () => {
    tick();
    try {
      if (!(await shareView(story, 'Share this quote'))) toast(Platform.OS === 'web' ? 'Share quotes from the app on your phone' : 'This phone can’t share pictures', undefined, 'info');
    } catch {
      toast('The picture couldn’t be made. Try again.', undefined, 'info');
    }
  };

  const save = () => {
    if (!book || !text.trim()) return;
    tick();
    saveQuote({ ...old, id: old?.id, bookKey: book.key, book, text, page, note, color: old?.cfi ? color : old?.color, shared: shared || undefined });
    // Shared or taken back, friends see it so at once.
    if (shared !== !!old?.shared) touchedNow();
    toast(old ? 'Quote saved' : 'Kept in Quotes', undefined, 'format-quote');
    back();
  };

  // Closed with words typed and not kept (the X, or the phone's Back), it asks first.
  const typed = !!text.trim() && (text !== (old?.text ?? '') || page !== (old?.page ?? '') || note !== (old?.note ?? ''));
  const leave = () => {
    if (!typed || !book) return back();
    openMenu(old ? 'Save your changes?' : 'Keep this quote?', [
      { label: old ? 'Save them' : 'Keep it', onPress: save },
      { label: old ? 'Leave it as it was' : 'Leave it out', onPress: back },
    ]);
  };
  const onBack = useEffectEvent(() => {
    if (!typed || !book) return false;
    leave();
    return true;
  });
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => onBack());
    return () => sub.remove();
  }, [focused]);

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      {old ? <QuoteStory q={old} view={story} /> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: insets.top + 8, paddingBottom: 8 }}>
        <RoundButton name="close" label="Close" onPress={leave} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {old ? <RoundButton name="ios-share" label="Share as a card" onPress={share} /> : null}
          {old ? (
            <RoundButton
              name="delete"
              label="Delete this quote"
              onPress={() => {
                tick();
                const undo = removeQuote(old.id);
                toast('Quote deleted', { label: 'Undo', run: undo }, 'delete');
                back();
              }}
            />
          ) : null}
          {book ? <Button small label={old ? 'Save' : 'Keep'} disabled={!text.trim()} onPress={save} /> : null}
        </View>
      </View>

      {!book ? (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
          <ChooseBook onPick={setBook} />
        </ScrollView>
      ) : (
        <KeyboardRoom {...keyboard}>
        <ScrollView ref={list} onScroll={(e) => void (at.current = e.nativeEvent.contentOffset.y)} scrollEventThrottle={32} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 40 }}>
          {/* The slip of paper the quote is written on. */}
          <View style={{ borderRadius: R.card, backgroundColor: C.paper, overflow: 'hidden', minHeight: 230 }}>
            <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: tint }} />
            <View style={{ paddingLeft: 22, paddingRight: 18, paddingTop: 14, paddingBottom: 16 }}>
              <T style={{ fontFamily: F.display, fontSize: 56, lineHeight: 46, color: tint, marginBottom: -10 }} accessibilityElementsHidden importantForAccessibility="no">
                “
              </T>
              <TextInput
                value={text}
                onChangeText={setText}
                autoFocus={!old && params.focus !== 'note'}
                multiline
                placeholder="Write the line as the book has it"
                placeholderTextColor={C.mute}
                selectionColor={C.flame}
                accessibilityLabel="The quote"
                style={[{ minHeight: 120, fontFamily: fontFor(F.serif, text), fontSize: tamil ? 18 : 20, lineHeight: tamil ? 31 : 29, color: C.ink, padding: 0, textAlignVertical: 'top' }, web]}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.07)' }}>
                <RefCover b={book} width={26} flat />
                <View style={{ flex: 1 }}>
                  <T v="metaM" numberOfLines={1}>
                    {book.title}
                  </T>
                  <T v="meta" color={C.ink2} numberOfLines={1}>
                    {book.authors.split(',')[0]}
                  </T>
                </View>
                {!old && !params.book ? (
                  <Pressable onPress={() => setBook(undefined)} accessibilityRole="button" hitSlop={8}>
                    <T v="metaM" color={C.ink2}>
                      Change
                    </T>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 }}>
            <Icon name="bookmark-border" size={22} color={C.ink2} />
            <TextInput
              value={page}
              onChangeText={setPage}
              placeholder="Page"
              placeholderTextColor={C.mute}
              selectionColor={C.flame}
              accessibilityLabel="Page"
              style={[{ flex: 1, minHeight: 50, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, ...inputFont(F.sans, 16, page), color: C.ink }, web]}
            />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 10 }}>
            <Icon name="edit-note" size={22} color={C.ink2} />
            <TextInput
              value={note}
              onChangeText={setNote}
              multiline
              placeholder="Why it stayed with you (only you see this)"
              autoFocus={params.focus === 'note'}
              placeholderTextColor={C.mute}
              selectionColor={C.flame}
              accessibilityLabel="Your note"
              style={[{ flex: 1, minHeight: 90, borderRadius: R.md, backgroundColor: C.band, padding: 14, ...inputFont(F.italic, 16, note, 23), color: C.ink, textAlignVertical: 'top' }, web]}
            />
          </View>

          {withFriends || shared ? (
            <SwitchRow value={shared} onChange={(on) => (tick(), setShared(on))} label="Share with friends" style={{ gap: 12, marginTop: 18, padding: 14, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
              <Icon name="group" size={22} color={C.ink2} />
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bodyM">Share with friends</T>
                <T v="meta" color={C.ink2}>
                  They see the line, its book and page. Your note stays yours.
                </T>
              </View>
            </SwitchRow>
          ) : null}

          {old?.cfi ? (
            <View style={{ marginTop: 22, gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Icon name="border-color" size={22} color={C.ink2} />
                <View style={{ flexDirection: 'row', gap: 4 }} accessibilityRole="radiogroup" accessibilityLabel="Highlight colour">
                  {HIGHLIGHTS.map((h) => (
                    <Pressable
                      key={h.id}
                      onPress={() => {
                        tick();
                        setColor(h.id);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: color === h.id }}
                      accessibilityLabel={h.name}
                      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                      <View style={{ width: 32, height: 32, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color === h.id ? C.ink : 'transparent' }}>
                        <View style={{ width: 24, height: 24, borderRadius: R.pill, backgroundColor: h.color }} />
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
              {/* Opened from the reader, the book is just behind. */}
              {old.book.freeId && findBook(old.book.freeId) && params.from !== 'reader' ? (
                <Button
                  label="Read it in the book"
                  icon="auto-stories"
                  kind="outline"
                  onPress={() => {
                    tick();
                    router.push({ pathname: '/read/[id]', params: { id: old.book.freeId!, at: old.cfi } });
                  }}
                />
              ) : null}
            </View>
          ) : null}
        </ScrollView>
        </KeyboardRoom>
      )}
    </View>
  );
}
