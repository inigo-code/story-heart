import { useEffect, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Tap } from '@/ui/motion';
import { Icon, RoundButton, T } from '@/ui/parts';
import { F, GUTTER, R, TAMIL_LEADING, fontFor, hasTamil, inputFont } from '@/ui/theme';

import type { ReaderTheme } from './look';

// Search inside the book: a field at the top of a page in the book's own colours, the places listed by chapter as the
// page finds them, each with the words around it. Picking one goes there and leaves a small bar at the foot of the page
// to step to the next or the one before (SearchBar), with every place outlined on the page.

export type Hit = { cfi: string; pre: string; match: string; post: string; chapter: string };

export type BookSearch = {
  id: number;
  query: string;
  hits: Hit[];
  /** How far through the book it is, 0 to 1. */
  progress: number;
  done: boolean;
  /** It stopped at 500 places. */
  more: boolean;
};

type Row = { key: string; head: string } | { key: string; hit: Hit; i: number };

const rowsOf = (hits: Hit[]): Row[] => {
  const out: Row[] = [];
  hits.forEach((hit, i) => {
    if (i === 0 || hits[i - 1]!.chapter !== hit.chapter) out.push({ key: `h${i}`, head: hit.chapter });
    out.push({ key: hit.cfi, hit, i });
  });
  return out;
};

function status(s: BookSearch | null) {
  if (!s) return 'Find a word or a phrase anywhere in the book.';
  if (!s.done) return s.hits.length ? `${s.hits.length} so far, searching…` : 'Searching…';
  if (s.more) return 'Over 500 places. Add a word to narrow it down.';
  if (!s.hits.length) return 'Not in this book.';
  return s.hits.length === 1 ? '1 place' : `${s.hits.length} places`;
}

export function SearchPanel({
  theme,
  search,
  onQuery,
  onPick,
  onClose,
}: {
  theme: ReaderTheme;
  search: BookSearch | null;
  /** The words to find, as the reader types (after a pause) or presses search; '' clears. */
  onQuery: (q: string) => void;
  onPick: (i: number) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState(search?.query ?? '');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  // Typing searches after a short pause (from two letters), so each key doesn't start a pass through the book.
  const type = (t: string) => {
    setQ(t);
    if (timer.current) clearTimeout(timer.current);
    const want = t.trim();
    if (!want) return onQuery('');
    if (want.length < 2) return;
    timer.current = setTimeout(() => onQuery(want), 450);
  };
  const submit = () => {
    if (timer.current) clearTimeout(timer.current);
    if (q.trim() && q.trim() !== search?.query) onQuery(q.trim());
  };

  const rows = search && q.trim() ? rowsOf(search.hits) : [];

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg, paddingTop: insets.top + 8 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
        <RoundButton name="arrow-back" label="Back to the page" tone={{ bg: theme.bar, fg: theme.fg, line: theme.line }} onPress={onClose} />
        <View style={{ flex: 1, minHeight: 50, borderRadius: R.pill, backgroundColor: theme.dark ? theme.bar : theme.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <Icon name="search" size={21} color={theme.mute} />
          <TextInput
            autoFocus={!search}
            value={q}
            onChangeText={type}
            onSubmitEditing={submit}
            placeholder="Search in this book"
            placeholderTextColor={theme.mute}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            selectionColor={theme.fg}
            style={[{ flex: 1, ...inputFont(F.sans, 16, q), color: theme.fg, paddingVertical: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            accessibilityLabel="Search in this book"
          />
          {q ? (
            <Pressable onPress={() => type('')} accessibilityRole="button" accessibilityLabel="Clear" hitSlop={10}>
              <Icon name="cancel" size={20} color={theme.mute} filled />
            </Pressable>
          ) : null}
        </View>
      </View>

      <T v="meta" color={theme.mute} accessibilityLiveRegion="polite" style={{ paddingHorizontal: GUTTER, marginTop: 14, marginBottom: 4 }}>
        {status(q.trim() ? search : null)}
      </T>
      {search && !search.done ? (
        <View style={{ height: 2, marginHorizontal: GUTTER, borderRadius: R.pill, backgroundColor: theme.line, overflow: 'hidden' }}>
          <View style={{ height: 2, width: `${Math.round(search.progress * 100)}%`, backgroundColor: theme.fg }} />
        </View>
      ) : null}

      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={14}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        renderItem={({ item }) =>
          'head' in item ? (
            <T v="metaM" color={theme.fg} numberOfLines={1} style={{ paddingHorizontal: GUTTER, paddingTop: 20, paddingBottom: 6 }}>
              {item.head || 'Untitled part'}
            </T>
          ) : (
            <HitRow hit={item.hit} theme={theme} onPress={() => onPick(item.i)} />
          )
        }
      />
    </View>
  );
}

function HitRow({ hit, theme, onPress }: { hit: Hit; theme: ReaderTheme; onPress: () => void }) {
  const text = `${hit.pre}${hit.match}${hit.post}`;
  const tamil = hasTamil(text);
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={`Go to “${text.slice(0, 100)}”`} scale={0.99} style={{ paddingHorizontal: GUTTER, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.line }}>
      <Text numberOfLines={3} style={{ fontFamily: fontFor(F.serif, text), fontSize: 16, lineHeight: Math.round(23 * (tamil ? TAMIL_LEADING : 1)), color: theme.mute }}>
        {hit.pre}
        <Text style={{ fontFamily: fontFor(F.title, hit.match), color: theme.fg }}>{hit.match}</Text>
        {hit.post}
      </Text>
    </Tap>
  );
}

/** At the foot of the page after picking a place: the one before, which of how many (back to the list), the next, done. */
export function SearchBar({ theme, at, count, onStep, onList, onDone }: { theme: ReaderTheme; at: number; count: number; onStep: (by: 1 | -1) => void; onList: () => void; onDone: () => void }) {
  const button = { width: 44, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 52, paddingHorizontal: 6, borderRadius: R.pill, backgroundColor: theme.bar, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.line }}>
      <Tap onPress={() => onStep(-1)} disabled={at <= 0} accessibilityRole="button" accessibilityLabel="The place before" scale={0.9} style={[button, { opacity: at <= 0 ? 0.35 : 1 }]}>
        <Icon name="chevron-left" size={26} color={theme.fg} />
      </Tap>
      <Tap onPress={onList} accessibilityRole="button" accessibilityLabel={`Place ${at + 1} of ${count}. Show them all`} scale={0.96} style={{ minHeight: 44, minWidth: 92, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }}>
        <T v="label" color={theme.fg}>
          {`${at + 1} of ${count}`}
        </T>
      </Tap>
      <Tap onPress={() => onStep(1)} disabled={at >= count - 1} accessibilityRole="button" accessibilityLabel="The next place" scale={0.9} style={[button, { opacity: at >= count - 1 ? 0.35 : 1 }]}>
        <Icon name="chevron-right" size={26} color={theme.fg} />
      </Tap>
      <View style={{ width: StyleSheet.hairlineWidth * 2, height: 26, backgroundColor: theme.line, marginHorizontal: 4 }} />
      <Tap onPress={onDone} accessibilityRole="button" accessibilityLabel="End the search" scale={0.9} style={button}>
        <Icon name="close" size={22} color={theme.fg} />
      </Tap>
    </View>
  );
}
