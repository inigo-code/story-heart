import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { entry, removeQuote, saveQuote, useDiary } from '@/lib/diary';
import type { BookRef } from '@/lib/diary';
import { tintOf } from '@/ui/cover';
import { RefCover, artOf, progressLine } from '@/ui/diary';
import { tick } from '@/ui/motion';
import { Button, Icon, RoundButton, T } from '@/ui/parts';
import { C, F, GUTTER, R, fontFor, hasTamil } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Keep a quote: written straight onto a slip of paper, with the page and a note of the reader's own. Opened from a
// book's page (the book is known), from the Quotes tab (choose the book first) or on a kept quote to change it.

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
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: GUTTER, marginTop: 14, padding: 16, borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.press : C.white })}>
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
  const params = useLocalSearchParams<{ id?: string; book?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { quote } = useDiary();
  const old = params.id ? quote(params.id) : undefined;
  const [book, setBook] = useState<BookRef | undefined>(old?.book ?? (params.book ? entry(params.book)?.book : undefined));
  const [text, setText] = useState(old?.text ?? '');
  const [page, setPage] = useState(old?.page ?? '');
  const [note, setNote] = useState(old?.note ?? '');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/quotes'));
  const tint = book ? tintOf(artOf(book)) : C.ink;
  const tamil = hasTamil(text);
  const web = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

  const save = () => {
    if (!book || !text.trim()) return;
    tick();
    saveQuote({ id: old?.id, bookKey: book.key, book, text, page, note });
    toast(old ? 'Quote saved' : 'Kept in Quotes', undefined, 'format-quote');
    back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: insets.top + 8, paddingBottom: 8 }}>
        <RoundButton name="close" label="Close" onPress={back} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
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
          {book ? <Button small label="Save" disabled={!text.trim()} onPress={save} /> : null}
        </View>
      </View>

      {!book ? (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
          <ChooseBook onPick={setBook} />
        </ScrollView>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 40 }}>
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
                autoFocus={!old}
                multiline
                placeholder="Write the line as the book has it"
                placeholderTextColor={C.mute}
                selectionColor={C.flame}
                accessibilityLabel="The quote"
                style={[{ minHeight: 120, fontFamily: fontFor(F.serif, text), fontSize: tamil ? 18 : 21, lineHeight: tamil ? 31 : 29, color: C.ink, padding: 0, textAlignVertical: 'top' }, web]}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.07)' }}>
                <RefCover b={book} width={26} flat />
                <View style={{ flex: 1 }}>
                  <T v="metaM" numberOfLines={1}>
                    {book.title}
                  </T>
                  <T v="meta" color={C.ink2} numberOfLines={1} style={{ fontSize: 12.5 }}>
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
              style={[{ flex: 1, height: 50, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, fontFamily: F.sans, fontSize: 16, color: C.ink }, web]}
            />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 10 }}>
            <Icon name="edit-note" size={22} color={C.ink2} />
            <TextInput
              value={note}
              onChangeText={setNote}
              multiline
              placeholder="Why it stayed with you (only you see this)"
              placeholderTextColor={C.mute}
              selectionColor={C.flame}
              accessibilityLabel="Your note"
              style={[{ flex: 1, minHeight: 90, borderRadius: R.md, backgroundColor: C.band, padding: 14, fontFamily: F.italic, fontSize: 16.5, lineHeight: 23, color: C.ink, textAlignVertical: 'top' }, web]}
            />
          </View>
          {!old ? <Button label="Keep this quote" icon="format-quote" disabled={!text.trim()} style={{ marginTop: 24 }} onPress={save} /> : null}
        </ScrollView>
      )}
    </View>
  );
}
