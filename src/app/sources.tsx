import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, TextInput, View } from 'react-native';

import { feed } from '@/lib/opds';
import { tryServer, hostOf, nameOf, ownServer, tidyUrl, useServers } from '@/lib/servers';
import { SUGGESTED, readLink, removeList, useSourceLists, type Source } from '@/lib/sources';
import { tick } from '@/ui/motion';
import { Button, Icon, Page, Row, SectionHead, T, type IconName } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Sources, as the comic and reading apps have them: what Story Heart reads from, catalogues to add with a tap, the
// reader's own servers, and any catalogue or source list by its address. A source is a catalogue (OPDS), never code.

const BUILT_IN: { icon: IconName; name: string; line: string }[] = [
  { icon: 'auto-stories', name: 'Project Gutenberg', line: '15,000 English classics, public domain' },
  { icon: 'translate', name: 'Tamil Wikisource', line: 'Tamil books Tamil Nadu made free, proofread by volunteers' },
  { icon: 'menu-book', name: 'FreeTamilEbooks.com', line: 'New Tamil writing, shared by its writers under Creative Commons' },
  { icon: 'headphones', name: 'LibriVox', line: 'Free audiobooks read by volunteers' },
  { icon: 'image', name: 'StoryWeaver', line: 'Pratham Books’ children’s picture books, in English and Tamil, CC BY 4.0' },
  { icon: 'image', name: 'Book Dash', line: 'Children’s picture books made in South Africa, CC BY 4.0' },
  { icon: 'image', name: 'NASA', line: 'Its own science books and comics, free of copyright' },
  { icon: 'view-day', name: 'Pepper&Carrot', line: 'David Revoy’s webcomic, in English and Tamil, CC BY 4.0' },
];

export default function Sources() {
  const router = useRouter();
  const servers = useServers();
  // Unglue.it, there from the start, shows under Free catalogues.
  const own = servers.filter(ownServer);
  const lists = useSourceLists();
  const [link, setLink] = useState('');
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState('');
  const [adding, setAdding] = useState<string | null>(null);

  const added = (url: string) => servers.find((s) => s.kind === 'opds' && tidyUrl(s.url) === tidyUrl(url));
  const open = (id: string) => router.push({ pathname: '/server/[id]', params: { id } });

  const add = async (src: Source) => {
    const there = added(src.url);
    if (there) return open(there.id);
    if (adding) return;
    tick();
    setAdding(src.url);
    try {
      const s = await tryServer({ kind: 'opds', name: src.name, url: src.url }, feed);
      toast(`${src.name} is in your Library`, { label: 'Open', run: () => open(s.id) }, 'library-add');
    } catch {
      toast('That catalogue didn’t answer. Try again in a while.', undefined, 'cloud-off');
    } finally {
      setAdding(null);
    }
  };

  const addLink = async () => {
    if (!link.trim() || reading) return;
    tick();
    setReading(true);
    setProblem('');
    const found = await readLink(link);
    setReading(false);
    if (found.kind === 'list') {
      setLink('');
      toast(`${found.list.name}: ${found.list.sources.length === 1 ? 'one catalogue' : `${found.list.sources.length} catalogues`} to choose from`, undefined, 'hub');
    } else if (found.kind === 'catalogue') {
      setLink('');
      await add({ name: hostOf(found.url), url: found.url, about: '' });
    } else {
      setProblem(found.kind === 'private' ? 'That one asks for a name and password. Add it with Add your server, above.' : found.kind === 'offline' ? 'That address couldn’t be reached. Check it, and the connection.' : 'There’s no catalogue or source list at that address.');
    }
  };

  const sourceRow = (src: Source, i: number) => {
    const there = added(src.url);
    const busy = adding === src.url;
    return (
      <View key={src.url} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: GUTTER, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
        <View style={{ flex: 1 }}>
          <T v="bodyM">{there?.label ?? src.name}</T>
          {src.about ? (
            <T v="meta" color={C.ink2} style={{ marginTop: 2 }}>
              {src.about}
            </T>
          ) : null}
          <T v="small" color={C.mute} style={{ marginTop: 2 }}>
            {hostOf(src.url)}
          </T>
        </View>
        <Pressable
          onPress={() => void add(src)}
          accessibilityRole="button"
          accessibilityLabel={there ? `Open ${src.name}` : `Add ${src.name}`}
          style={({ pressed }) => ({ minWidth: 76, minHeight: 38, paddingHorizontal: 14, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: there ? (pressed ? C.press : C.band) : pressed ? C.ink2 : C.ink })}>
          {busy ? (
            <ActivityIndicator size="small" color={C.onInk} />
          ) : (
            <T v="control" color={there ? C.ink : C.onInk}>
              {there ? 'Open' : 'Add'}
            </T>
          )}
        </Pressable>
      </View>
    );
  };

  return (
    <Page title="Net Library">
      <SectionHead title="Your servers" sub="Komga, Kavita, Calibre-Web, Calibre and Audiobookshelf" style={{ marginTop: 8 }} />
      <View style={{ marginTop: 6 }}>
        {own.map((s, i) => (
          <Row key={s.id} icon={s.kind === 'abs' ? 'headphones' : 'dns'} title={nameOf(s)} sub={hostOf(s.url)} divider={i > 0} onPress={() => open(s.id)} />
        ))}
        <Row icon="add" title="Add your server" sub="With its address, and a name and password if it asks" divider={own.length > 0} onPress={() => router.push('/server-add')} />
      </View>

      <SectionHead title="Free catalogues" sub="In your Net Library, in Library. Hold one there to take it off." style={{ marginTop: 26 }} />
      <View style={{ marginTop: 6 }}>{SUGGESTED.map(sourceRow)}</View>

      {lists.map((l) => (
        <View key={l.url} style={{ marginTop: 26 }}>
          <SectionHead
            title={l.name}
            sub={`A source list from ${hostOf(l.url)}`}
            action="Remove"
            onPress={() => {
              tick();
              removeList(l.url);
              toast(`${l.name} removed. Catalogues you added from it stay.`, undefined, 'hub');
            }}
          />
          <View style={{ marginTop: 6 }}>{l.sources.map(sourceRow)}</View>
        </View>
      ))}

      <SectionHead title="Add by link" sub="A catalogue’s address, or a list of them that someone shares." style={{ marginTop: 26 }} />
      <View style={{ paddingHorizontal: GUTTER, marginTop: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: R.md, backgroundColor: C.band, paddingLeft: 14 }}>
          <Icon name="link" size={20} color={C.ink2} />
          <TextInput
            value={link}
            onChangeText={(v) => {
              setLink(v);
              setProblem('');
            }}
            onSubmitEditing={() => void addLink()}
            placeholder="https://…"
            placeholderTextColor={C.mute}
            selectionColor={C.flame}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="go"
            accessibilityLabel="Address of a catalogue or a source list"
            style={[{ flex: 1, minHeight: 52, color: C.ink, paddingRight: 14 }, inputFont(F.sans, 16, link), Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
          />
        </View>
        {problem ? <T v="body">{problem}</T> : null}
        <Button label={reading ? 'Looking…' : 'Add'} icon="add" onPress={() => void addLink()} disabled={!link.trim() || reading} />
        <T v="small" color={C.mute}>
          Story Heart reads only what a catalogue lists. Catalogues you add are your choice: read what you have the right to read.
        </T>
      </View>

      <SectionHead title="Already in the free library" style={{ marginTop: 26 }} />
      <View style={{ marginTop: 6 }}>
        {BUILT_IN.map((b, i) => (
          <Row key={b.name} icon={b.icon} title={b.name} sub={b.line} divider={i > 0} />
        ))}
      </View>
    </Page>
  );
}
