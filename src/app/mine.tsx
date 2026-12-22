import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';

import { sizeLabel } from '@/lib/downloads';
import { addFolder, addFolderFile, audioPlayable, findCovers, folderTitle, fromOf, myAudio, bookOf, isComic, pickFiles, removeAudio, removeFolder, removeMine, scanAudio, scanFolder, useMyBooks, type FolderFile, type Mine, type MyAudio } from '@/lib/mybooks';
import { play } from '@/lib/player';
import { nameOf, useServers } from '@/lib/servers';
import { BookCover } from '@/ui/books';
import { Cover, artFor } from '@/ui/cover';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Chip, Icon, Page, Row, SectionHead, T } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Your books: the reader's own files (picked, or in folders they chose, looked through each time this opens) and their
// own libraries (OPDS catalogues, Audiobookshelf). Every book reads in the same reader as the free library's. Nothing
// here leaves the phone, except to the reader's own servers.

/** What the reader's books are, by their files: an ebook, a comic (CBZ, CBT), or an audiobook. */
type Shelf = 'all' | 'ebooks' | 'audio' | 'comics';
const SHELF: { id: Shelf; label: string; icon: IconName }[] = [
  { id: 'all', label: 'All', icon: 'apps' },
  { id: 'ebooks', label: 'Ebooks', icon: 'menu-book' },
  { id: 'audio', label: 'Audiobooks', icon: 'headphones' },
  { id: 'comics', label: 'Comics', icon: 'collections' },
];
const comicFile = (name: string) => /\.(cbz|cbt)$/i.test(name);

const KIND: Record<Mine['format'], string> = { epub: 'EPUB', pdf: 'PDF', mobi: 'Kindle', fb2: 'FB2', fbz: 'FB2', cbz: 'Comic', cbt: 'Comic', txt: 'Text', md: 'Markdown', html: 'Web page', docx: 'Word', odt: 'OpenDocument', rtf: 'RTF' };

type Line = { key: string } & ({ audio: MyAudio } | { book: Mine } | { folder: { uri: string; name: string }; note?: string } | { file: FolderFile; from: string });

export default function YourBooks() {
  const router = useRouter();
  const st = useMyBooks();
  const servers = useServers();
  const [busy, setBusy] = useState(false);
  const [scans, setScans] = useState<Record<string, FolderFile[] | null>>({});
  // How many audiobooks each folder holds (those already copied in are listed once, above).
  const [audioIn, setAudioIn] = useState<Record<string, number>>({});
  const all = Object.values(st.books).sort((a, b) => b.at - a.at);
  const allAudio = Object.values(st.audio).sort((a, b) => b.at - a.at);
  const [shelf, setShelf] = useState<Shelf>('all');
  const counts: Record<Shelf, number> = { all: all.length + allAudio.length, ebooks: all.filter((m) => !isComic(m)).length, audio: allAudio.length, comics: all.filter(isComic).length };
  // The kinds there are: chips only when there's more than one.
  const kinds = SHELF.filter((k) => k.id !== 'all' && counts[k.id]);
  const books = shelf === 'audio' ? [] : shelf === 'all' ? all : all.filter((m) => isComic(m) === (shelf === 'comics'));
  const audio = shelf === 'all' || shelf === 'audio' ? allAudio : [];
  const phone = Platform.OS !== 'web';

  // The folders are looked through each time the page comes into view (a file added to one shows up).
  useFocusEffect(
    useCallback(() => {
      const next: Record<string, FolderFile[] | null> = {};
      const heard: Record<string, number> = {};
      for (const f of st.folders) {
        next[f.uri] = scanFolder(f.uri);
        heard[f.uri] = scanAudio(f.uri, f.name)?.length ?? 0;
      }
      setScans(next);
      setAudioIn(heard);
    }, [st.folders]),
  );

  const open = (id: string) => {
    const a = myAudio(id);
    if (a) {
      play(audioPlayable(a));
      return router.push('/player');
    }
    router.push(`/read/${id}`);
  };
  const add = async () => {
    tick();
    setBusy(true);
    try {
      const { added, skipped, already } = await pickFiles();
      const again = already.length === 1 ? 'One was already here, so it wasn’t added twice.' : already.length ? `${already.length} were already here, so they weren’t added twice.` : '';
      if (skipped.length) toast(skipped[0]!, undefined, 'info');
      else if (added.length === 1 && !already.length) open(added[0]!);
      else if (added.length) toast(`Added ${added.length === 1 ? 'one book' : `${added.length} books`}. ${again}`.trim(), undefined, 'library-add');
      else if (already.length === 1) {
        toast('You already have this book. Here it is.', undefined, 'library-books');
        open(already[0]!);
      } else if (already.length) toast(`You already have these ${already.length} books.`, undefined, 'library-books');
    } finally {
      setBusy(false);
    }
  };
  // Books and audiobooks with no cover: the reader can have them looked up (by title and author, only when asked).
  const bare = all.filter((m) => !m.cover).length + allAudio.filter((a) => !a.cover).length;
  const [finding, setFinding] = useState(false);
  const covers = async () => {
    tick();
    setFinding(true);
    const n = await findCovers().catch(() => 0);
    setFinding(false);
    toast(n ? `Found ${n === 1 ? 'a cover' : `${n} covers`}.` : 'No covers found for these. Check the connection, or the books’ titles.', undefined, 'image');
  };

  const folder = async () => {
    tick();
    if (!(await addFolder())) return;
    toast('Its books are below. New ones show up as you add them to it.', undefined, 'folder');
  };
  const fromFolder = async (f: FolderFile, name: string) => {
    tick();
    if (f.id) return open(f.id);
    setBusy(true);
    const r = await addFolderFile(f, name);
    setBusy(false);
    if (r.already) toast('You already have this book, so your copy opens.', undefined, 'library-books');
    if (r.id) open(r.id);
    else toast(r.why ?? 'That file couldn’t be read.', undefined, 'info');
  };
  const remove = (m: Mine) => {
    tick();
    removeMine(m.id);
    toast(m.server ? 'Removed from this phone. It’s still on your server.' : 'Removed. The original file stays where it was.', undefined, 'delete-outline');
  };

  // The page's long part, a line at a time: the books, then each folder with the files in it not opened yet. A shelf can
  // run to hundreds, and only the lines near the screen are drawn.
  const lines: Line[] = [
    ...audio.map((a) => ({ key: `a${a.id}`, audio: a })),
    ...books.map((m) => ({ key: `b${m.id}`, book: m })),
    ...st.folders.flatMap((f): Line[] => {
      const files = scans[f.uri];
      // Of the kind chosen above (a folder's audiobooks are listed with the others).
      const fresh = files?.filter((x) => !x.id && (shelf === 'all' || (shelf === 'comics' ? comicFile(x.name) : shelf === 'ebooks' && !comicFile(x.name)))) ?? [];
      const note =
        files === null
          ? 'This folder can’t be opened now. It may have moved. Add it again to see its books.'
          : fresh.length
            ? undefined
            : files?.length || audioIn[f.uri]
              ? 'Every book in it is above.'
              : 'No books in it yet.';
      return [{ key: f.uri, folder: f, note }, ...(files ? fresh : []).map((x) => ({ key: `${f.uri}|${x.uri}`, file: x, from: f.name }))];
    }),
  ];
  const row = (l: Line) => {
    if ('audio' in l) {
      const a = l.audio;
      return (
        <AudioRow
          a={a}
          onOpen={() => open(a.id)}
          onRemove={() => {
            tick();
            removeAudio(a.id);
            toast(a.folder ? 'Removed from Story Heart. The files stay in your folder.' : 'Removed from this phone.', undefined, 'delete-outline');
          }}
        />
      );
    }
    if ('book' in l) return <MineRow m={l.book} onOpen={() => open(l.book.id)} onRemove={() => remove(l.book)} />;
    if ('file' in l) return <FileRow x={l.file} onOpen={() => fromFolder(l.file, folderTitle(l.from))} />;
    return (
      <FolderHead
        name={folderTitle(l.folder.name)}
        note={l.note}
        onRemove={() => {
          tick();
          removeFolder(l.folder.uri);
          toast('Folder taken off. Books you opened from it stay.', undefined, 'folder-off');
        }}
      />
    );
  };

  return (
    <Page title="Your books" list={{ data: lines, keyOf: (l) => l.key, row }}>
      {phone ? (
        <Rise i={1} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, marginTop: 4 }}>
          <Button label={busy ? 'Adding…' : 'Add files'} icon="note-add" style={{ flex: 1 }} onPress={add} busy={busy} />
          <Button kind="outline" label="Add a folder" icon="create-new-folder" style={{ flex: 1 }} onPress={folder} />
        </Rise>
      ) : null}
      {phone ? (
        <Rise i={1} style={{ paddingHorizontal: GUTTER, marginTop: 12 }}>
          <T v="meta" color={C.ink2}>
            For books in Google Drive, tap Add files, open the menu at the top left and choose Drive.
          </T>
        </Rise>
      ) : null}

      <Rise i={2} style={{ marginTop: 22 }}>
        {/* Your servers and catalogues have their own page, the Net Library (in Library too); here, a way there. */}
        <Row
          icon="dns"
          title="Net Library"
          sub={servers.length ? `${servers.length === 1 ? 'One library' : `${servers.length} libraries`}: ${servers.map(nameOf).join(', ')}` : 'Your Calibre, Kavita, Komga or Audiobookshelf, and free catalogues'}
          onPress={() => router.push('/sources')}
          divider={false}
        />
      </Rise>

      <View style={{ marginTop: 28 }}>
        <SectionHead title="On this phone" sub={counts.all ? kinds.map((k) => `${counts[k.id]} ${counts[k.id] === 1 ? k.label.toLowerCase().replace(/s$/, '') : k.label.toLowerCase()}`).join(' · ') : undefined} />
        {kinds.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingTop: 12 }}>
            {SHELF.filter((k) => k.id === 'all' || counts[k.id]).map((k) => (
              <Chip key={k.id} label={`${k.label} ${counts[k.id]}`} icon={k.icon} on={shelf === k.id} onPress={() => (tick(), setShelf(k.id))} />
            ))}
          </ScrollView>
        ) : null}
        {phone && bare ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: GUTTER, marginTop: 12, padding: 14, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
            <Icon name="image" size={22} color={C.ink2} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="label">{bare === 1 ? 'One has no cover' : `${bare} have no cover`}</T>
            </View>
            <Button small kind="outline" label={finding ? 'Finding…' : 'Find covers'} onPress={covers} disabled={finding} />
          </View>
        ) : null}
        {books.length || audio.length ? (
          <View style={{ height: 6 }} />
        ) : (
          <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 8 }}>
            {phone ? 'No books of your own yet. EPUB, PDF, Kindle without DRM, comics, Word and text files read here; MP3, M4B and other audio play as audiobooks. For an audiobook, pick its files together, or add its folder.' : 'On your phone, your own files are added here.'}
          </T>
        )}
      </View>

    </Page>
  );
}

function FolderHead({ name, note, onRemove }: { name: string; note?: string; onRemove: () => void }) {
  return (
    <View style={{ marginTop: 28 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: GUTTER, paddingRight: 8 }}>
        <Icon name="folder" size={20} color={C.ink2} filled />
        <T v="section" numberOfLines={1} style={{ flex: 1, marginLeft: 8 }}>
          {name}
        </T>
        <Tap onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Stop showing ${name}`} scale={0.9} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" size={20} color={C.ink2} />
        </Tap>
      </View>
      {note ? (
        <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          {note}
        </T>
      ) : null}
    </View>
  );
}

/** A file in a folder the reader chose, not opened yet. */
function FileRow({ x, onOpen }: { x: FolderFile; onOpen: () => void }) {
  return (
    <Tap onPress={onOpen} accessibilityRole="button" scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, minHeight: 52, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <Icon name={comicFile(x.name) ? 'collections' : 'menu-book'} size={20} color={C.ink2} />
      <T v="body" numberOfLines={1} style={{ flex: 1 }}>
        {x.name}
      </T>
      <T v="small" color={C.mute}>
        {sizeLabel(x.size)}
      </T>
    </Tap>
  );
}

function AudioRow({ a, onOpen, onRemove }: { a: MyAudio; onOpen: () => void; onRemove: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: GUTTER, paddingRight: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <Tap onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Play ${a.title}`} scale={0.98} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minWidth: 0 }}>
        <Cover width={44} title={a.title} author={a.author} uri={a.cover} art={artFor(a.title)} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T v="label" numberOfLines={2}>
            {a.title}
          </T>
          {a.author ? (
            <T v="meta" color={C.ink2} numberOfLines={1}>
              {a.author}
            </T>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="headphones" size={13} color={C.mute} />
            <T v="small" color={C.mute} numberOfLines={1} style={{ flexShrink: 1 }}>
              {`Audiobook${a.tracks.length > 1 ? ` · ${a.tracks.length} parts` : ''} · ${sizeLabel(a.size)} · ${fromOf(a)}`}
            </T>
          </View>
        </View>
      </Tap>
      <Tap onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${a.title}`} scale={0.9} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="delete-outline" size={22} color={C.ink2} />
      </Tap>
    </View>
  );
}

function MineRow({ m, onOpen, onRemove }: { m: Mine; onOpen: () => void; onRemove: () => void }) {
  const b = bookOf(m);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: GUTTER, paddingRight: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <Tap onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Read ${m.title}`} scale={0.98} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minWidth: 0 }}>
        <BookCover b={b} width={44} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T v="label" numberOfLines={2}>
            {m.title}
          </T>
          {m.author ? (
            <T v="meta" color={C.ink2} numberOfLines={1}>
              {m.author}
            </T>
          ) : null}
          <T v="small" color={C.mute} numberOfLines={1}>
            {`${isComic(m) ? 'Comic' : KIND[m.format]} · ${sizeLabel(m.size)} · ${fromOf(m)}`}
          </T>
        </View>
      </Tap>
      <Tap onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${m.title} from this phone`} scale={0.9} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="delete-outline" size={22} color={C.ink2} />
      </Tap>
    </View>
  );
}
