import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';

import { SHELVES, shelve } from '@/lib/diary';
import type { Shelf } from '@/lib/diary';
import { RefCover, SHELF_ICON } from '@/ui/diary';
import { openLog } from '@/ui/log';
import { tick } from '@/ui/motion';
import { Button, Chip, Page, T } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Add a book by hand, for one no catalogue knows: a title, who wrote it, and pages if the reader wants to count them.
// Its cover is drawn as they type.

export default function AddByHand() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const router = useRouter();
  const [title, setTitle] = useState(q ?? '');
  const [authors, setAuthors] = useState('');
  const [pages, setPages] = useState('');
  const [shelf, setShelf] = useState<Shelf>('reading');
  const [key] = useState(() => `me:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  const field = [
    { minHeight: 52, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, color: C.ink },
    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
  ];
  const typed = (v: string) => [...field, inputFont(F.sans, 16, v)];
  const book = { key, title: title.trim() || 'Your book', authors: authors.trim(), pages: Number(pages) || undefined, source: 'hand' as const };

  return (
    <Page title="Add a book">
      <View style={{ flexDirection: 'row', gap: 18, paddingHorizontal: GUTTER, marginTop: 8 }}>
        <RefCover b={book} width={96} />
        <View style={{ flex: 1, gap: 10 }}>
          <TextInput value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={C.mute} selectionColor={C.flame} autoFocus={!q} accessibilityLabel="Title" style={typed(title)} />
          <TextInput value={authors} onChangeText={setAuthors} placeholder="Author" placeholderTextColor={C.mute} selectionColor={C.flame} accessibilityLabel="Author" style={typed(authors)} />
          <TextInput
            value={pages}
            onChangeText={(t) => setPages(t.replace(/[^0-9]/g, ''))}
            placeholder="Pages (if you like)"
            placeholderTextColor={C.mute}
            keyboardType="number-pad"
            selectionColor={C.flame}
            accessibilityLabel="Pages"
            style={typed(pages)}
          />
        </View>
      </View>
      <T v="label" style={{ paddingHorizontal: GUTTER, marginTop: 26 }}>
        Which shelf
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER, marginTop: 10 }}>
        {SHELVES.map((s) => (
          <Chip key={s.id} label={s.label} icon={SHELF_ICON[s.id]} on={shelf === s.id} onPress={() => setShelf(s.id)} />
        ))}
      </View>
      <Button
        label="Add to my diary"
        disabled={!title.trim()}
        style={{ marginHorizontal: GUTTER, marginTop: 30 }}
        onPress={() => {
          tick();
          shelve(book, shelf);
          toast(`On ${SHELVES.find((s) => s.id === shelf)!.label}`, undefined, SHELF_ICON[shelf]);
          router.replace({ pathname: '/entry/[id]', params: { id: key } });
          if (shelf === 'read') setTimeout(() => openLog(key, true), 450);
        }}
      />
    </Page>
  );
}
