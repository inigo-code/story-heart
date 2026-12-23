import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

import { book } from '@/lib/catalog';
import { useDiary } from '@/lib/diary';
import type { Quote } from '@/lib/diary';
import { useExtraAccess } from '@/lib/extras';
import { useProfile } from '@/lib/profile';
import { canPdf, shareQuotes } from '@/lib/quotesBookFile';
import { BookCover } from '@/ui/books';
import { openMenu } from '@/ui/menu';
import { Rise, tick } from '@/ui/motion';
import { Button, Icon, Later, RoundButton, T, TabPage } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { PremiumPeek } from '@/ui/premium';
import { QuoteCard } from '@/ui/quote';
import { RefCover } from '@/ui/refCover';
import { StoryLinesDoor } from '@/ui/storyLines';
import { C, F, GUTTER, R, inputFont, lift } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Quotes: every kept line, newest first, searchable, and narrowed to one book by its cover along the top. Until the
// first is kept, the page shows what one looks like, with a line from a public-domain book.

const matches = (q: Quote, words: string[]) => {
  const hay = `${q.text} ${q.note ?? ''} ${q.book.title} ${q.book.authors}`.toLowerCase();
  return words.every((w) => hay.includes(w));
};

/** Quote cards drawn with the page; the rest come as it scrolls. */
const FIRST = 8;

export default function Quotes() {
  const router = useRouter();
  const { quotes } = useDiary();
  const [find, setFind] = useState('');
  const [only, setOnly] = useState<string | null>(null);
  const access = useExtraAccess();
  const me = useProfile();
  const add = <RoundButton name="add" label="Keep a quote" onPress={() => router.push('/quote')} />;
  if (!quotes.length) return <FirstQuote action={add} />;

  const books = [...new Map(quotes.map((q) => [q.bookKey, q.book])).values()];
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = quotes.filter((q) => (!only || q.bookKey === only) && matches(q, words));
  // What's on the page is what goes: one book's lines, or a search's, when it's narrowed to them.
  const send = (kind: 'pdf' | 'markdown') => {
    if (kind === 'pdf') toast('Making your book…');
    shareQuotes(kind, shown, me.name).then(
      (ok) => ok || toast('Your phone can’t share files from here'),
      () => toast('That didn’t work. Try again in a moment'),
    );
  };
  const asBook = () =>
    openMenu(
      'Your quotes as a book',
      [
        ...(canPdf() ? [{ icon: 'auto-stories' as const, label: 'A PDF to read or print', onPress: () => send('pdf') }] : []),
        { icon: 'description', label: 'A Markdown file for a notes app', onPress: () => send('markdown') },
      ],
      `${shown.length === quotes.length ? 'Every line you kept' : `The ${shown.length} ${shown.length === 1 ? 'line' : 'lines'} on this page`}, with its page and your note.`,
    );
  const actions =
    access === 'open' && shown.length ? (
      <>
        <RoundButton name="ios-share" label="Your quotes as a book" onPress={asBook} />
        {add}
      </>
    ) : (
      add
    );
  return (
    <TabPage title="Quotes" headline={['Lines you', 'kept.']} actions={actions}>
      <StoryLinesDoor style={{ marginBottom: 14 }} />
      <View style={{ marginHorizontal: GUTTER, minHeight: 48, borderRadius: R.md, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10 }}>
        <Icon name="search" size={21} color={C.ink2} />
        <TextInput
          value={find}
          onChangeText={setFind}
          placeholder={`Search ${quotes.length} ${quotes.length === 1 ? 'quote' : 'quotes'}`}
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          accessibilityLabel="Search quotes"
          style={[{ flex: 1, ...inputFont(F.sans, 16, find), color: C.ink, paddingVertical: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
        />
      </View>

      {books.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 10, alignItems: 'flex-end' }}>
          <Pressable
            onPress={() => {
              tick();
              setOnly(null);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: !only }}
            style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: R.pill, justifyContent: 'center', backgroundColor: !only ? C.ink : C.band }}>
            <T v="control" color={!only ? C.onInk : C.ink}>
              All
            </T>
          </Pressable>
          {books.map((b) => {
            const on = only === b.key;
            return (
              <Pressable
                key={b.key}
                onPress={() => {
                  tick();
                  setOnly(on ? null : b.key);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={b.title}
                style={{ transform: [{ translateY: on ? -4 : 0 }], opacity: only && !on ? 0.55 : 1 }}>
                <RefCover b={b} width={26} flat />
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={{ paddingHorizontal: GUTTER, paddingTop: 16, gap: 14 }}>
        {shown.slice(0, FIRST).map((q, i) => (
          <Rise key={q.id} i={Math.min(i, 6)}>
            <QuoteCard q={q} />
          </Rise>
        ))}
        {/* The rest as the reader scrolls near them: every card at once held the tab up the first time it opened. */}
        {shown.length > FIRST ? (
          <Later key={`${only}|${find}`} height={(shown.length - FIRST) * 190}>
            <View style={{ gap: 14 }}>
              {shown.slice(FIRST).map((q) => (
                <QuoteCard key={q.id} q={q} />
              ))}
            </View>
          </Later>
        ) : null}
        {!shown.length ? (
          <T v="meta" color={C.ink2} style={{ textAlign: 'center', paddingTop: 30 }}>
            No quote has those words
          </T>
        ) : null}
      </View>
      {access === 'locked' ? <PremiumPeek title="Your quotes as a book" line="Every line you kept, with its page and your note, as a PDF to print or a Markdown file for your notes app." style={{ marginTop: 22 }} /> : null}
    </TabPage>
  );
}

function FirstQuote({ action }: { action: ReactNode }) {
  const router = useRouter();
  const g = book('gitanjali')!;
  const steps: { icon: IconName; line: string }[] = [
    { icon: 'edit-note', line: 'Type one from a paper book, with its page' },
    { icon: 'touch-app', line: 'Or hold a line in the reader, and keep it in a colour' },
    { icon: 'ios-share', line: 'Share any of them as a card' },
  ];
  return (
    <TabPage title="Quotes" actions={action}>
      <Rise i={0}>
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          The lines that stayed with you, with their page and your note.
        </T>
      </Rise>
      <Rise i={1}>
        <View style={[{ marginHorizontal: GUTTER, marginTop: 18, borderRadius: R.hero, backgroundColor: C.paper, padding: 24, gap: 18 }, lift]}>
          <Icon name="format-quote" size={40} color="#B23A1E" filled />
          <T style={{ fontFamily: F.serif, fontSize: 23, lineHeight: 34, color: C.ink, letterSpacing: -0.2 }}>
            Where the mind is without fear and the head is held high; where knowledge is free.
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 16 }}>
            <BookCover b={g} width={34} flat />
            <View style={{ flex: 1 }}>
              <T v="control">
                Gitanjali
              </T>
              <T v="meta" color={C.ink2}>
                Rabindranath Tagore · poem 35
              </T>
            </View>
            <View style={{ minHeight: 24, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: 'rgba(0,0,0,0.06)', justifyContent: 'center' }}>
              <T v="small" color={C.ink2}>
                Example
              </T>
            </View>
          </View>
        </View>
      </Rise>
      <Rise i={2} style={{ marginHorizontal: GUTTER, marginTop: 22, borderRadius: R.card, borderWidth: 1, borderColor: C.line }}>
        {steps.map((s, i) => (
          <View key={s.icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ width: 38, height: 38, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={s.icon} size={20} />
            </View>
            <T v="bodyM" style={{ flex: 1 }}>
              {s.line}
            </T>
          </View>
        ))}
      </Rise>
      <Rise i={3} style={{ paddingHorizontal: GUTTER, marginTop: 20 }}>
        <Button label="Keep your first quote" icon="format-quote" onPress={() => router.push('/quote')} />
      </Rise>
      <Rise i={4} style={{ marginTop: 26 }}>
        <StoryLinesDoor />
      </Rise>
    </TabPage>
  );
}
