import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, View } from 'react-native';

import { sizeLabel } from '@/lib/downloads';
import { addFolder, addFolderFile, audioPlayable, findCovers, folderTitle, myAudio, bookOf, isComic, pickFiles, removeAudio, removeFolder, removeMine, scanAudio, scanFolder, useMyBooks, type FolderFile, type Mine, type MyAudio } from '@/lib/mybooks';
import { play } from '@/lib/player';
import { hostOf, nameOf, useServers } from '@/lib/servers';
import { BookCover } from '@/ui/books';
import { Cover, artFor } from '@/ui/cover';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Icon, Page, SectionHead, T } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Your books: the reader's own files (picked, or in folders they chose, looked through each time this opens) and their
// own libraries (OPDS catalogues, Audiobookshelf). Every book reads in the same reader as the free library's. Nothing
// here leaves the phone, except to the reader's own servers.

const KIND: Record<Mine['format'], string> = { epub: 'EPUB', pdf: 'PDF', mobi: 'Kindle', fb2: 'FB2', fbz: 'FB2', cbz: 'Comic', cbt: 'Comic', txt: 'Text', md: 'Markdown', html: 'Web page', docx: 'Word', odt: 'OpenDocument', rtf: 'RTF' };

export default function YourBooks() {
  const router = useRouter();
  const st = useMyBooks();
  const servers = useServers();
  const [busy, setBusy] = useState(false);
  const [scans, setScans] = useState<Record<string, FolderFile[] | null>>({});
  // How many audiobooks each folder holds (those already copied in are listed once, above).
  const [audioIn, setAudioIn] = useState<Record<string, number>>({});
  const books = Object.values(st.books).sort((a, b) => b.at - a.at);
  const audio = Object.values(st.audio).sort((a, b) => b.at - a.at);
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
  const bare = books.filter((m) => !m.cover).length + audio.filter((a) => !a.cover).length;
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

  return (
    <Page title="Your books">
      <Rise i={0}>
        <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          Your own books and audiobooks from this phone. For an audiobook, pick all its files together, or add its folder.
        </T>
      </Rise>

      {phone ? (
        <Rise i={1} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, marginTop: 16 }}>
          <Button label={busy ? 'Adding…' : 'Add files'} icon="note-add" style={{ flex: 1 }} onPress={add} disabled={busy} />
          <Button kind="outline" label="Add a folder" icon="create-new-folder" style={{ flex: 1 }} onPress={folder} />
        </Rise>
      ) : null}
      {phone ? (
        <T v="small" color={C.mute} style={{ paddingHorizontal: GUTTER, marginTop: 10 }}>
          Books: EPUB, PDF, Kindle without DRM, FB2, comics, Word, OpenDocument, RTF, text, Markdown, web pages. Audiobooks: MP3, M4B, M4A, AAC, Ogg, Opus, FLAC.
        </T>
      ) : null}

      <Rise i={2} style={{ marginTop: 28 }}>
        <SectionHead title="Net Library" sub="Your own servers and catalogues" />
        <View style={{ paddingHorizontal: GUTTER, marginTop: 6 }}>
          {servers.map((s) => (
            <Tap key={s.id} onPress={() => router.push({ pathname: '/server/[id]', params: { id: s.id } })} accessibilityRole="button" scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, borderBottomWidth: 1, borderBottomColor: C.line }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={s.kind === 'abs' ? 'headphones' : 'dns'} size={20} filled />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="label" numberOfLines={1}>
                  {nameOf(s)}
                </T>
                <T v="meta" color={C.ink2} numberOfLines={1}>
                  {hostOf(s.url)}
                </T>
              </View>
              <Icon name="chevron-right" color={C.ink2} />
            </Tap>
          ))}
          <Button small kind="outline" icon="add" label="Add a library" style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={() => router.push('/server-add')} />
          <T v="small" color={C.mute} style={{ marginTop: 8 }}>
            Kavita, Calibre-Web, Calibre, Komga, COPS and Ubooquity by their catalogue (OPDS) address; Audiobookshelf by its own.
          </T>
        </View>
      </Rise>

      <View style={{ marginTop: 28 }}>
        <SectionHead title="On this phone" />
        {phone && bare ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: GUTTER, marginTop: 12, padding: 14, borderRadius: R.card, backgroundColor: C.band }}>
            <Icon name="image" size={22} color={C.ink2} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="label">{bare === 1 ? 'One has no cover' : `${bare} have no cover`}</T>
              <T v="small" color={C.ink2}>
                Looked up by title and author on Open Library and Google Books.
              </T>
            </View>
            <Button small kind="outline" label={finding ? 'Finding…' : 'Find covers'} onPress={covers} disabled={finding} />
          </View>
        ) : null}
        {books.length || audio.length ? (
          <View style={{ marginTop: 6 }}>
            {audio.map((a) => (
              <AudioRow
                key={a.id}
                a={a}
                onOpen={() => open(a.id)}
                onRemove={() => {
                  tick();
                  removeAudio(a.id);
                  toast(a.folder ? 'Removed from Story Heart. The files stay in your folder.' : 'Removed from this phone.', undefined, 'delete-outline');
                }}
              />
            ))}
            {books.map((m) => (
              <MineRow key={m.id} m={m} onOpen={() => open(m.id)} onRemove={() => remove(m)} />
            ))}
          </View>
        ) : (
          <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 8 }}>
            {phone ? 'No books of your own yet. Add files, a folder, or a library.' : 'On your phone, your own files are added here.'}
          </T>
        )}
      </View>

      {st.folders.map((f) => {
        const files = scans[f.uri];
        const fresh = files?.filter((x) => !x.id) ?? [];
        return (
          <View key={f.uri} style={{ marginTop: 28 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: GUTTER, paddingRight: 8 }}>
              <Icon name="folder" size={20} color={C.ink2} filled />
              <T v="section" numberOfLines={1} style={{ flex: 1, marginLeft: 8 }}>
                {folderTitle(f.name)}
              </T>
              <Tap
                onPress={() => {
                  tick();
                  removeFolder(f.uri);
                  toast('Folder taken off. Its books you opened stay.', undefined, 'folder-off');
                }}
                accessibilityRole="button"
                accessibilityLabel={`Stop showing ${folderTitle(f.name)}`}
                scale={0.9}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={20} color={C.ink2} />
              </Tap>
            </View>
            {files === null ? (
              <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
                This folder can’t be opened now. It may have moved. Add it again to see its books.
              </T>
            ) : !fresh.length ? (
              <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
                {files?.length || audioIn[f.uri] ? 'Every book in it is above.' : 'No books in it yet.'}
              </T>
            ) : (
              fresh.map((x) => (
                <Tap key={x.uri} onPress={() => fromFolder(x, folderTitle(f.name))} accessibilityRole="button" scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, minHeight: 52, borderBottomWidth: 1, borderBottomColor: C.line }}>
                  <Icon name={/\.(cbz|cbt)$/i.test(x.name) ? 'collections' : 'description'} size={20} color={C.ink2} />
                  <T v="body" numberOfLines={1} style={{ flex: 1 }}>
                    {x.name}
                  </T>
                  <T v="small" color={C.mute}>
                    {sizeLabel(x.size)}
                  </T>
                </Tap>
              ))
            )}
          </View>
        );
      })}
    </Page>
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
              {`Audiobook${a.tracks.length > 1 ? ` · ${a.tracks.length} parts` : ''} · ${sizeLabel(a.size)} · ${a.from}`}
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
            {`${isComic(m) ? 'Comic' : KIND[m.format]} · ${sizeLabel(m.size)} · ${m.from}`}
          </T>
        </View>
      </Tap>
      <Tap onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${m.title} from this phone`} scale={0.9} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="delete-outline" size={22} color={C.ink2} />
      </Tap>
    </View>
  );
}
