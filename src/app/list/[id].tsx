import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { recall, remember, useDiary, type BookRef } from '@/lib/diary';
import { moveOnList, nameList, noteOnList, removeList, takeOffList, useLists } from '@/lib/lists';
import { progressLine, shelfName } from '@/ui/diary';
import { countOf } from '@/ui/lists';
import { askName, openMenu } from '@/ui/menu';
import { Tap, tick } from '@/ui/motion';
import { Button, Empty, Icon, Page, RoundButton, T } from '@/ui/parts';
import { RefCover } from '@/ui/refCover';
import { C, F, GUTTER, R, fontFor } from '@/ui/theme';
import { toast } from '@/ui/toast';

// One of the reader's lists: its books numbered in the order they chose, each with its note and where it stands in the
// diary. A book's own menu moves it, writes its note or takes it off.

export default function ListPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const l = useLists().find((x) => x.id === id);
  const { get } = useDiary();
  if (!l) return <Redirect href="/lists" />;

  const add = () => router.push({ pathname: '/favourite', params: { kind: 'list', to: l.id } });
  const open = (b: BookRef) => {
    if (!get(b.key) && !recall(b.key)) remember(b);
    router.push({ pathname: '/entry/[id]', params: { id: b.key } });
  };
  const more = () =>
    openMenu(l.name, [
      { icon: 'edit', label: 'Change its name', onPress: () => askName('This list’s name', l.name, (name) => name && nameList(l.id, name)) },
      {
        icon: 'delete-outline',
        label: 'Take the list away',
        onPress: () => {
          const undo = removeList(l.id);
          if (router.canGoBack()) router.back();
          else router.replace('/lists');
          toast(`${l.name} is gone`, { label: 'Undo', run: undo }, 'delete-outline');
        },
      },
    ]);
  const bookMenu = (b: BookRef, i: number) => {
    tick();
    const last = l.books.length - 1;
    openMenu(b.title, [
      ...(i > 0 ? [{ icon: 'keyboard-arrow-up' as const, label: 'Move up', onPress: () => moveOnList(l.id, b.key, i - 1) }] : []),
      ...(i < last ? [{ icon: 'keyboard-arrow-down' as const, label: 'Move down', onPress: () => moveOnList(l.id, b.key, i + 1) }] : []),
      ...(i > 1 ? [{ icon: 'flag' as const, label: 'Make it the first', onPress: () => moveOnList(l.id, b.key, 0) }] : []),
      {
        icon: 'edit-note',
        label: l.notes?.[b.key] ? 'Change its note' : 'Write a note',
        onPress: () => askName(b.title, l.notes?.[b.key] ?? '', (note) => noteOnList(l.id, b.key, note), 'Why it’s on this list', { max: 280, lines: true }),
      },
      { icon: 'playlist-remove', label: 'Take it off this list', onPress: () => toast(`Taken off ${l.name}`, { label: 'Undo', run: takeOffList(l.id, b.key) }, 'playlist-remove') },
    ]);
  };

  const row = (b: BookRef, i: number) => {
    const e = get(b.key);
    const note = l.notes?.[b.key];
    const where = e ? (e.shelf === 'reading' ? progressLine(e) : shelfName(e.shelf)) : null;
    return (
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingLeft: GUTTER, paddingRight: GUTTER - 8, paddingVertical: 12 }}>
        <Tap onPress={() => open(b)} accessibilityRole="button" accessibilityLabel={`${i + 1}. ${b.title}, ${b.authors}${where ? `. ${where}` : ''}${note ? `. ${note}` : ''}`} scale={0.985} style={{ flex: 1, flexDirection: 'row', gap: 14 }}>
          <RefCover b={b} width={64} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="label" numberOfLines={3}>
              <T v="label" color={C.mute}>{`${i + 1}  `}</T>
              {b.title}
            </T>
            <T v="meta" color={C.ink2} numberOfLines={1}>
              {b.authors || 'Unknown author'}
            </T>
            {where ? (
              <T v="small" color={C.mute} numberOfLines={1}>
                {where}
              </T>
            ) : null}
            {note ? (
              <T style={{ fontFamily: fontFor(F.italic, note), fontSize: 16, lineHeight: 23, color: C.ink, marginTop: 4 }}>{note}</T>
            ) : null}
          </View>
        </Tap>
        <RoundButton name="more-horiz" label={`More for ${b.title}`} onPress={() => bookMenu(b, i)} />
      </View>
    );
  };

  return (
    <Page
      title={l.name}
      sub={l.books.length ? countOf(l.books.length) : undefined}
      list={{ data: l.books, keyOf: (b) => b.key, row }}
      toTop
      actions={
        <>
          <RoundButton name="add" label="Add books" onPress={add} />
          <RoundButton name="more-horiz" label="More" onPress={more} />
        </>
      }>
      {l.books.length ? null : (
        <Empty
          style={{ marginTop: 40 }}
          art={
            <View style={{ width: 72, height: 72, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="library-add" size={32} color={C.ink2} />
            </View>
          }
          title="Room for the first one"
          line="Choose from your shelves, or find any other book by its name."
          actions={<Button label="Add books" icon="add" onPress={add} />}
        />
      )}
    </Page>
  );
}
