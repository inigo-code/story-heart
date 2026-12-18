// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { freeSpace } from '@/lib/bookFiles';
import { book as findBook, type Book } from '@/lib/catalog';
import { fromCatalog, percentOf, useDiary } from '@/lib/diary';
import { removeDownload, removeLater, sizeLabel, useDownloads, type Download } from '@/lib/downloads';
import { heardOf, removeEpisode, useEpisodes } from '@/lib/episodes';
import { keptCount, tidyKept } from '@/lib/tidy';
import { BookCover } from '@/ui/books';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Chip, Icon, Page, T } from '@/ui/parts';
import { AutoEpisodes } from '@/ui/autoEpisodes';
import { EpisodeRow } from '@/ui/podcast';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Downloads and storage (from You): the free books and podcast episodes on this phone, how much room they take and how much is left, newest
// or largest first. A book can be removed (a moment for Undo before its file goes), or every finished one at once; its
// place, progress and quotes stay in the diary, and it downloads again when it's next opened.

type Sort = 'newest' | 'largest';

const dayOf = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: new Date(at).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });

export default function Downloads() {
  const router = useRouter();
  const { done, busyAll } = useDownloads();
  const diary = useDiary();
  const [sort, setSort] = useState<Sort>('newest');
  const [kept, setKept] = useState<number | null>(null);
  useEffect(() => {
    keptCount()
      .then(setKept)
      .catch(() => setKept(0));
  }, []);
  const free = freeSpace();
  const episodes = useEpisodes();
  const eps = Object.values(episodes.done).sort((x, y) => (sort === 'largest' ? y.size - x.size : y.at - x.at));
  const heard = eps.filter((d) => heardOf(d.ep).done);

  // Saved articles live in Articles (Read later), not here: they're pages, not downloads.
  const all = Object.values(done)
    .filter((d) => !d.id.startsWith('ar-'))
    .map((d) => ({ d, b: findBook(d.id) }));
  // A file whose book is gone (taken off Your books, or left by an older version) opens nothing: it goes, quietly.
  const orphans = all.filter((r) => !r.b).map((r) => r.d.id);
  useEffect(() => {
    orphans.forEach(removeDownload);
  }, [orphans.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = all.filter((r) => r.b).sort((x, y) => (sort === 'largest' ? y.d.size - x.d.size : y.d.at - x.d.at));
  const stateOf = (b?: Book) => (b ? diary.get(fromCatalog(b).key) : undefined);
  const finished = rows.filter((r) => stateOf(r.b)?.shelf === 'read');
  const finishedSize = finished.reduce((a, r) => a + r.d.size, 0);
  const coming = Object.entries(busyAll).map(([id, part]) => ({ id, part, b: findBook(id) }));

  const remove = (ids: string[], what: string) => {
    tick();
    const undo = removeLater(ids);
    toast(what, { label: 'Undo', run: undo }, 'delete-outline');
  };

  const count = rows.length;
  return (
    <Page title="Downloads">
      <Rise i={0} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER, marginTop: 6 }}>
        <View style={{ flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, paddingVertical: 16, paddingHorizontal: 16 }}>
          <T v="numeral">{count || eps.length ? sizeLabel(all.reduce((a, r) => a + r.d.size, 0) + episodes.total) : '0 MB'}</T>
          <T v="small" color={C.ink2}>
            {[count === 1 ? '1 book' : `${count} books`, eps.length ? (eps.length === 1 ? '1 episode' : `${eps.length} episodes`) : null].filter(Boolean).join(' and ')}
          </T>
        </View>
        {free != null ? (
          <View style={{ flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, paddingVertical: 16, paddingHorizontal: 16 }}>
            <T v="numeral">{spaceLabel(free)}</T>
            <T v="small" color={C.ink2}>
              free on the phone
            </T>
          </View>
        ) : null}
      </Rise>


      {coming.length ? (
        <View style={{ marginTop: 18 }}>
          {coming.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 10 }}>
              {c.b ? <BookCover b={c.b} width={44} /> : <View style={{ width: 44 }} />}
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="label" numberOfLines={1}>
                  {c.b?.title ?? 'A book'}
                </T>
                <T v="meta" color={C.ink2}>{`Downloading, ${Math.round(c.part * 100)}%`}</T>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {count ? (
        <>
          <Rise i={2} style={{ flexDirection: 'row', gap: 8, paddingHorizontal: GUTTER, marginTop: 20 }}>
            <Chip label="Newest" on={sort === 'newest'} onPress={() => setSort('newest')} />
            <Chip label="Largest" on={sort === 'largest'} onPress={() => setSort('largest')} />
          </Rise>

          <View style={{ marginTop: 8 }}>
            {rows.map(({ d, b }) => (
              <DownloadRow key={d.id} d={d} b={b} percent={stateOf(b)?.shelf === 'read' ? 1 : stateOf(b)?.percent} onOpen={() => b && router.push(`/book/${b.id}`)} onRemove={() => remove([d.id], 'Removed from this phone')} />
            ))}
          </View>

          {finished.length ? (
            <Button
              kind="outline"
              icon="delete-outline"
              label={finished.length === 1 ? `Remove the finished book, ${sizeLabel(finishedSize)}` : `Remove ${finished.length} finished books, ${sizeLabel(finishedSize)}`}
              onPress={() => remove(finished.map((r) => r.d.id), finished.length === 1 ? 'Removed the finished book' : `Removed ${finished.length} finished books`)}
              style={{ marginHorizontal: GUTTER, marginTop: 22 }}
            />
          ) : null}
        </>
      ) : !coming.length && !eps.length ? (
        <Rise i={2} style={{ alignItems: 'flex-start', paddingHorizontal: GUTTER, marginTop: 28, gap: 14 }}>
          <T v="body" color={C.ink2}>
            No books on this phone yet.
          </T>
          <Button small label="Browse the library" onPress={() => router.navigate('/library')} />
        </Rise>
      ) : null}

      {eps.length ? (
        <View style={{ marginTop: 28, paddingHorizontal: GUTTER }}>
          <T v="section" accessibilityRole="header">
            Episodes
          </T>
          <T v="meta" color={C.ink2} style={{ marginTop: 2 }}>
            {`${sizeLabel(episodes.total)}. They play with no connection.`}
          </T>
          <View style={{ marginTop: 6 }}>
            {eps.map((d) => (
              <EpisodeRow key={d.key} ep={d.ep} />
            ))}
          </View>
          {heard.length ? (
            <Button
              kind="outline"
              icon="delete-outline"
              label={heard.length === 1 ? 'Remove the episode you’ve heard' : `Remove ${heard.length} episodes you’ve heard`}
              onPress={() => {
                tick();
                heard.forEach((d) => removeEpisode(d.key));
                toast(heard.length === 1 ? 'Removed the heard episode' : `Removed ${heard.length} heard episodes`, undefined, 'delete-outline');
              }}
              style={{ marginTop: 18 }}
            />
          ) : null}
        </View>
      ) : null}

      {/* The settings for new episodes after the episodes themselves, so the two lists of what's on the phone come
          together (Inigo: the order of some pages felt illogical). */}
      {Platform.OS === 'web' ? null : <AutoEpisodes />}

      {kept ? (
        <View style={{ marginHorizontal: GUTTER, marginTop: 30, padding: 16, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, gap: 10 }}>
          <T v="label">Kept from the web</T>
          <T v="meta" color={C.ink2}>
            {`Book details, summaries, podcast lists and feeds (${kept}), kept so pages open at once. Old ones go by themselves; clearing them only means they load again.`}
          </T>
          <Button
            small
            kind="outline"
            icon="cleaning-services"
            label="Clear them now"
            style={{ alignSelf: 'flex-start' }}
            onPress={async () => {
              tick();
              const n = await tidyKept(true).catch(() => 0);
              setKept(0);
              toast(n ? 'Cleared. Pages load fresh next time.' : 'Nothing to clear.', undefined, 'cleaning-services');
            }}
          />
        </View>
      ) : null}
    </Page>
  );
}

function DownloadRow({ d, b, percent, onOpen, onRemove }: { d: Download; b?: Book; percent?: number; onOpen: () => void; onRemove: () => void }) {
  const title = b ? (b.roman ?? b.title) : 'A book no longer in the library';
  const read = percent == null ? '' : percent >= 1 ? ' · Finished' : percent > 0 ? ` · ${percentOf(percent)}% read` : '';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: GUTTER, paddingRight: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <Tap onPress={onOpen} disabled={!b} accessibilityRole="button" accessibilityLabel={`${title}, ${sizeLabel(d.size)}${read}`} scale={0.98} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minWidth: 0 }}>
        {b ? <BookCover b={b} width={44} /> : <View style={{ width: 44, height: 66, borderRadius: R.sm, backgroundColor: C.band }} />}
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T v="label" numberOfLines={2}>
            {title}
          </T>
          {b ? (
            <T v="meta" color={C.ink2} numberOfLines={1}>
              {b.authorRoman ?? b.author}
            </T>
          ) : null}
          <T v="small" color={C.mute} numberOfLines={1}>
            {`${sizeLabel(d.size)} · ${dayOf(d.at)}${read}`}
          </T>
        </View>
      </Tap>
      <Tap onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${title} from this phone`} scale={0.9} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="delete-outline" size={22} color={C.ink2} />
      </Tap>
    </View>
  );
}

/** "38 GB", "4.2 GB", "820 MB". */
function spaceLabel(bytes: number) {
  const gb = bytes / 1024 ** 3;
  if (gb >= 10) return `${Math.round(gb)} GB`;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return sizeLabel(bytes);
}
