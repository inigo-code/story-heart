import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { SHELVES } from '@/lib/diary';
import { bring, readExport, type Found } from '@/lib/importBooks';
import { pickText } from '@/lib/importFile';
import { SHELF_ICON } from '@/ui/diary';
import { Rise, tick } from '@/ui/motion';
import { Button, Group, Icon, Page, T } from '@/ui/parts';
import { Progress } from '@/ui/progress';
import { Sudar } from '@/ui/sudar';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Bring your books: the shelves a reader kept on Goodreads or StoryGraph, from the file each site hands over. The file
// is read on the phone; what's in it is shown first, and nothing goes on the shelves until the reader says so.

const books = (n: number) => `${n.toLocaleString('en-IN')} ${n === 1 ? 'book' : 'books'}`;

const HOW = [
  { name: 'Goodreads', steps: 'On its website, open My Books, then Import and export, and choose Export library.' },
  { name: 'StoryGraph', steps: 'In its menu, open Manage account, then Manage your data, and choose Export StoryGraph library.' },
];

export default function ImportPage() {
  const router = useRouter();
  const [found, setFound] = useState<Found | null>(null);
  const [part, setPart] = useState<number | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const undo = useRef<(() => void) | null>(null);

  const pick = async () => {
    tick();
    const text = await pickText();
    if (text === null) return;
    const f = text ? readExport(text) : null;
    if (!f) return toast('That isn’t a file from Goodreads or StoryGraph. Look for one that ends in .csv.', undefined, 'info');
    setAdded(null);
    setFound(f);
  };
  const add = async () => {
    if (!found) return;
    tick();
    setPart(0);
    // The bar is on screen before the library's own books are gone through.
    await new Promise((r) => setTimeout(r, 60));
    const r = await bring(found.books, setPart);
    undo.current = r.undo;
    setPart(null);
    setFound(null);
    setAdded(r.added);
  };

  const n = (shelf: string) => found?.books.filter((b) => b.shelf === shelf).length ?? 0;
  const out = found
    ? [found.had ? `${books(found.had)} already in your diary ${found.had === 1 ? 'stays' : 'stay'} as ${found.had === 1 ? 'it is' : 'they are'}.` : '', found.left ? `${books(found.left)} you stopped reading ${found.left === 1 ? 'is' : 'are'} left out.` : ''].filter(Boolean).join(' ')
    : '';

  return (
    <Page title="Bring your books">
      {added !== null ? (
        <Rise i={0} style={{ alignItems: 'center', paddingHorizontal: GUTTER, marginTop: 18, gap: 8 }}>
          <Sudar size={168} mood="glad" />
          <T v="title" style={{ alignSelf: 'stretch', textAlign: 'center' }} accessibilityRole="header">
            {`${books(added)} brought home`}
          </T>
          <T v="body" color={C.ink2} style={{ textAlign: 'center' }}>
            With their dates, stars and reviews. The ones that are free here open and read.
          </T>
          <Button label="See your shelves" icon="auto-stories" style={{ alignSelf: 'stretch', marginTop: 14 }} onPress={() => router.replace({ pathname: '/shelf', params: { s: 'read' } })} />
          <Button
            kind="outline"
            label="Take them off again"
            style={{ alignSelf: 'stretch' }}
            onPress={() => {
              tick();
              undo.current?.();
              setAdded(null);
              toast('Your shelves are as they were', undefined, 'check-circle');
            }}
          />
        </Rise>
      ) : part !== null ? (
        <Progress label="Finding their covers" icon="menu-book" done={part} total={found?.books.length} style={{ marginTop: 12 }} />
      ) : found ? (
        <Rise i={0} style={{ marginHorizontal: GUTTER, marginTop: 12, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, padding: 18, gap: 14 }}>
          <T v="cardTitle">{found.books.length ? `${books(found.books.length)} from ${found.from}` : 'Nothing new in this file'}</T>
          {found.books.length ? (
            <View style={{ gap: 10 }}>
              {SHELVES.filter((s) => n(s.id)).map((s) => (
                <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Icon name={SHELF_ICON[s.id]} size={20} color={C.flame} filled />
                  <T v="bodyM" style={{ flex: 1 }}>
                    {s.label}
                  </T>
                  <T v="bodyM">{n(s.id).toLocaleString('en-IN')}</T>
                </View>
              ))}
            </View>
          ) : null}
          {out ? (
            <T v="meta" color={C.ink2}>
              {out}
            </T>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {found.books.length ? <Button label="Add them" icon="library-add" style={{ flex: 1 }} onPress={() => void add()} /> : null}
            <Button kind="outline" label="Not now" style={{ flex: 1 }} onPress={() => setFound(null)} />
          </View>
        </Rise>
      ) : (
        <>
          <Rise i={0}>
            <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
              Your shelves from Goodreads or StoryGraph, with their dates, stars and reviews. Get your file from the site, then choose it here.
            </T>
          </Rise>
          <Rise i={1} style={{ marginTop: 18 }}>
            <Group>
              {HOW.map((h, i) => (
                <View key={h.name} style={{ padding: 16, gap: 4, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
                  <T v="label">{h.name}</T>
                  <T v="meta" color={C.ink2}>
                    {h.steps}
                  </T>
                </View>
              ))}
            </Group>
          </Rise>
          <Rise i={2} style={{ paddingHorizontal: GUTTER, marginTop: 20, gap: 12 }}>
            <Button label="Choose the file" icon="folder-open" onPress={() => void pick()} />
            <T v="meta" color={C.ink2}>
              The file is read on your phone. Only titles and book numbers go to Open Library, to find covers.
            </T>
          </Rise>
        </>
      )}
    </Page>
  );
}
