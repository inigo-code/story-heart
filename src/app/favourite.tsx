import { useLocalSearchParams, useRouter } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, TextInput, View } from 'react-native';

import { faceKey, readRank, searchKnown, whoIs } from '@/lib/authorFaces';
import { photoFor, usePhotos, wantPhotos } from '@/lib/authorPhotos';
import { authorNamed, diaryAuthors, findAuthors, norm, type FoundAuthor } from '@/lib/authors';
import { findBooks } from '@/lib/booksearch';
import { fromCatalog, useDiary, type BookRef } from '@/lib/diary';
import { searchBooks, searchWriters } from '@/lib/freeSearch';
import { MOST, addFav, setFavLine, useFavs, type FavAuthor, type FavKind } from '@/lib/favs';
import { friendById } from '@/lib/friends';
import { LIST_BOOKS, putOnList, takeOffList, useLists } from '@/lib/lists';
import { firstOf } from '@/lib/names';
import { following, knownShow, searchShows, type Show } from '@/lib/podcasts';
import { useSettings } from '@/lib/settings';
import { Avatar } from '@/ui/avatar';
import { LineSlip, slim } from '@/ui/favs';
import { sendTo } from '@/ui/friends';
import { countOf } from '@/ui/lists';
import { Tap, tick } from '@/ui/motion';
import { Button, Icon, Page, T } from '@/ui/parts';
import { Artwork } from '@/ui/podcast';
import { RefCover } from '@/ui/refCover';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Choosing a favourite: the reader's own books, authors, podcasts or kept lines first, and any other by its name. The
// same page chooses a book to send to a friend (`kind=send`, `to`) and the books of a list (`kind=list`, `to`), many at a time. `at`: the favourite it takes the place of.

type Kind = FavKind | 'line' | 'send' | 'list';

const WORDS: Record<Kind, { title: string; ask: string; mine: string; none: string }> = {
  books: { title: 'A favourite book', ask: 'Any book or author', mine: 'From your shelves', none: 'Search for a book you love. Your own books will be here too, once they’re on your shelves.' },
  authors: { title: 'A favourite author', ask: 'Any author', mine: 'From your shelves', none: 'Search for an author you love. The authors of your books will be here too.' },
  shows: { title: 'A favourite podcast', ask: 'Any podcast', mine: 'The ones you follow', none: 'Search for a podcast you love. The ones you follow will be here too.' },
  line: { title: 'A favourite line', ask: 'Search your quotes', mine: 'From your quotes', none: 'Keep a line in Quotes first, then choose it here.' },
  list: { title: 'Add books', ask: 'Any book or author', mine: 'From your shelves', none: 'Search for any book by its name. Your own books will be here too, once they’re on your shelves.' },
  send: { title: 'Send a book', ask: 'Any book or author', mine: 'From your shelves', none: 'Search for the book you have in mind.' },
};

const has = (t: string, q: string) => t.toLowerCase().includes(q);

export default function Favourite() {
  const p = useLocalSearchParams<{ kind?: string; at?: string; to?: string }>();
  const kind: Kind = p.kind && p.kind in WORDS ? (p.kind as Kind) : 'books';
  const w = WORDS[kind];
  const router = useRouter();
  const { all, quotes } = useDiary();
  const f = useFavs();
  const list = useLists().find((l) => kind === 'list' && l.id === p.to);
  const friend = p.to && !list ? friendById(p.to) : undefined;
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ q: string; books?: BookRef[]; authors?: FoundAuthor[]; shows?: Show[]; failed?: boolean } | null>(null);
  const term = q.trim();
  const low = term.toLowerCase();
  const settled = useDeferredValue(term);
  const { langs } = useSettings();
  const isBook = kind === 'books' || kind === 'send' || kind === 'list';

  useEffect(() => {
    if (term.length < 2 || kind === 'line') return;
    let live = true;
    const t = setTimeout(() => {
      const ask = isBook ? findBooks(term).then((books) => ({ books })) : kind === 'authors' ? findAuthors(term).then((authors) => ({ authors })) : searchShows(term).then((shows) => ({ shows }));
      ask.then(
        (r) => live && setFound({ q: term, ...r }),
        () => live && setFound({ q: term, failed: true }),
      );
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term, kind, isBook]);

  // The reader's own first, the best loved at the top.
  const books = useMemo(
    () => (isBook ? [...all].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.finishedAt ?? b.updatedAt) - (a.finishedAt ?? a.updatedAt)).map((e) => ({ b: e.book, stars: e.shelf === 'read' ? e.rating : undefined })) : []),
    [all, isBook],
  );
  const authors = useMemo(() => (kind === 'authors' ? diaryAuthors(all) : []), [all, kind]);
  const shows = useMemo(() => (kind === 'shows' ? following().map((id) => knownShow(id)).filter((s): s is Show => !!s) : []), [kind]);

  const done = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const put = (k: FavKind, x: BookRef | FavAuthor | { id: string; title: string; author?: string; image?: string }) => {
    tick();
    if (!addFav(k, x as never, p.at)) return toast(`Your ${MOST[k]} places are full. Take one off first.`, undefined, 'castle');
    done();
  };
  const putAuthor = (a: FoundAuthor) => {
    // The photo and its credit follow on the profile when they aren't here yet (MyFavourites).
    put('authors', { key: a.key, name: a.name, photo: photoFor(a.name) ?? a.photo });
  };
  const chooseBook = (b: BookRef) => {
    if (kind === 'books') return put('books', slim(b));
    if (list) {
      tick();
      // A second tap takes it off again: the page stays, so several can be chosen.
      if (list.books.some((x) => x.key === b.key)) return void takeOffList(list.id, b.key);
      if (!putOnList(list.id, b)) toast(`${list.name} is full, with ${LIST_BOOKS} books.`, undefined, 'info');
      return;
    }
    if (friend) sendTo(friend, b, done);
  };

  const isOn = (b: BookRef) => (list ? list.books : kind === 'books' ? f.books : []).some((x) => x.key === b.key);
  const mineBooks = books.filter(({ b }) => !low || has(`${b.title} ${b.authors}`, low)).slice(0, low ? 8 : 60);
  usePhotos();
  const mineAuthors = authors.filter((a) => !low || has(a.name, low)).slice(0, low ? 8 : 60);
  const mineShows = shows.filter((s) => !low || has(`${s.title} ${s.author}`, low)).slice(0, low ? 8 : 60);
  const mineLines = kind === 'line' ? quotes.filter((x) => !low || has(`${x.text} ${x.book.title}`, low)).slice(0, 60) : [];
  const now = found?.q === term && term.length >= 2 ? found : null;
  // The library's own answers, from the phone: here before a connection has been asked for anything.
  const freeBooks = useMemo(() => (isBook && settled.length >= 2 ? searchBooks(langs, settled).slice(0, 12).map(fromCatalog) : []), [isBook, settled, langs]);
  // The best-read writers and the library's own; Open Library's word on the same one, once it's here, says what they wrote.
  const freeWriters = useMemo(
    (): FoundAuthor[] => (kind === 'authors' && settled.length >= 2 ? onlyOnce([...searchKnown(settled), ...searchWriters(settled).map((w) => w.name)].map((n) => now?.authors?.find((a) => whoIs(a.name) === whoIs(n)) ?? authorNamed(n))) : []),
    [kind, settled, now],
  );
  const titled = (b: BookRef) => `${norm(b.title)}|${norm(b.authors.split(/[,(]/)[0] ?? '')}`;
  const here = new Set([...mineBooks.map((m) => titled(m.b)), ...freeBooks.map(titled)]);
  const theirs = new Set([...mineAuthors, ...freeWriters].map((a) => whoIs(a.name)));
  const others = {
    books: [...freeBooks.filter((b) => !mineBooks.some((m) => m.b.key === b.key)), ...(now?.books ?? []).filter((b) => !here.has(titled(b)))],
    authors: byRead([...freeWriters.filter((a) => !mineAuthors.some((m) => whoIs(m.name) === whoIs(a.name))), ...(now?.authors ?? []).filter((a) => !theirs.has(whoIs(a.name)))], settled),
    shows: (now?.shows ?? []).filter((s) => !mineShows.some((m) => m.id === s.id)),
  };
  const faces = [...mineAuthors, ...others.authors].map((a) => a.name).join('|');
  // What each is known to have written, so the right one of two people with a name is found.
  const wrote = kind === 'authors' ? JSON.stringify(Object.fromEntries([...others.authors.map((a) => [a.name, a.known ? [a.known] : []]), ...mineAuthors.map((a) => [a.name, all.filter((e) => norm(e.book.authors.split(',')[0] ?? '') === norm(a.name)).map((e) => e.book.title)])])) : '{}';
  useEffect(() => {
    if (faces) wantPhotos(faces.split('|'), JSON.parse(wrote) as Record<string, string[]>);
  }, [faces, wrote]);
  const mine = mineBooks.length + mineAuthors.length + mineShows.length + mineLines.length;
  const more = others.books.length + others.authors.length + others.shows.length;
  const looking = term.length >= 2 && kind !== 'line' && !now;

  return (
    <Page title={friend ? `A book for ${firstOf(friend.name)}` : w.title} sub={list ? `${list.name} · ${countOf(list.books.length)}` : undefined}>
      <View style={{ marginHorizontal: GUTTER, minHeight: 52, borderRadius: R.pill, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
        <Icon name="search" size={21} color={C.ink2} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={w.ask}
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={w.ask}
          style={[{ flex: 1, ...inputFont(F.sans, 16, q), color: C.ink, paddingVertical: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
        />
        {looking ? <ActivityIndicator size="small" color={C.ink2} /> : null}
      </View>

      {mine ? <Head label={w.mine} /> : null}
      <View style={{ paddingHorizontal: GUTTER, gap: kind === 'line' ? 12 : 4 }}>
        {mineBooks.map(({ b, stars }) => (
          <BookLine key={b.key} b={b} on={isOn(b)} list={!!list} stars={stars} onPress={() => chooseBook(b)} />
        ))}
        {mineAuthors.map((a) => (
          <Line
            key={a.name}
            face={<Avatar portrait uri={photoFor(a.name)} name={a.name} size={48} />}
            title={a.name}
            sub={a.books === 1 ? 'One book on your shelves' : `${a.books} books on your shelves`}
            on={f.authors.some((x) => x.name.toLowerCase() === a.name.toLowerCase())}
            onPress={() => putAuthor(authorNamed(a.name))}
          />
        ))}
        {mineShows.map((s) => (
          <ShowLine key={s.id} s={s} on={f.shows.some((x) => x.id === s.id)} onPress={() => put('shows', { id: s.id, title: s.title, author: s.author, image: s.image })} />
        ))}
        {mineLines.map((x) => (
          <Tap
            key={x.id}
            onPress={() => {
              tick();
              setFavLine({ id: x.id, text: x.text.slice(0, 600), title: x.book.title, authors: x.book.authors });
              done();
            }}
            accessibilityRole="button"
            accessibilityLabel={`“${x.text}”, ${x.book.title}`}
            scale={0.99}>
            <LineSlip line={{ id: x.id, text: x.text, title: x.book.title, authors: x.book.authors }} />
          </Tap>
        ))}
      </View>

      {more ? <Head label={mine ? 'Everywhere else' : 'Found'} /> : null}
      <View style={{ paddingHorizontal: GUTTER, gap: 4 }}>
        {others.books.map((b) => (
          <BookLine key={b.key} b={b} on={isOn(b)} list={!!list} onPress={() => chooseBook(b)} />
        ))}
        {others.authors.map((a) => (
          <Line key={norm(a.name)} face={<Avatar portrait uri={faceOf(a)} name={a.name} size={48} />} title={a.name} sub={a.known ? `Wrote ${a.known}` : 'Author'} on={f.authors.some((x) => x.key === a.key || norm(x.name) === norm(a.name))} onPress={() => putAuthor(a)} />
        ))}
        {others.shows.map((s) => (
          <ShowLine key={s.id} s={s} on={f.shows.some((x) => x.id === s.id)} onPress={() => put('shows', { id: s.id, title: s.title, author: s.author, image: s.image })} />
        ))}
      </View>

      {!mine && !more && !looking ? (
        <View style={{ paddingHorizontal: GUTTER, marginTop: 20, gap: 16, alignItems: 'flex-start' }}>
          <T v="body" color={C.ink2}>
            {now?.failed ? 'That couldn’t be looked up just now. Check your connection and try again.' : term && (now || kind === 'line') ? 'Nothing by that name.' : w.none}
          </T>
          {kind === 'line' && !term ? <Button small kind="outline" label="Open Quotes" onPress={() => router.navigate('/quotes')} /> : null}
        </View>
      ) : null}
      {kind === 'line' && mineLines.length ? (
        <T v="small" color={C.mute} style={{ paddingHorizontal: GUTTER, marginTop: 16 }}>
          Friends see the line you choose here, never its note, when your favourites are shared.
        </T>
      ) : null}
    </Page>
  );
}

const onlyOnce = (list: FoundAuthor[]) => list.filter((a, i) => list.findIndex((b) => whoIs(b.name) === whoIs(a.name)) === i);

/** The very name typed first, then the best read, then the rest as they came. */
function byRead(list: FoundAuthor[], q: string): FoundAuthor[] {
  // One word is still being typed: "robert" isn't somebody called Robert.
  const k = /\s/.test(q.trim()) ? faceKey(q) : '';
  const at = new Map(list.map((a, i) => [a, faceKey(a.name) === k ? -1 : Math.min(readRank(a.name), 1e6 + i)]));
  return [...list].sort((a, b) => at.get(a)! - at.get(b)!);
}

/** Wikipedia's photo, or Open Library's once Wikipedia is known to have none. */
const faceOf = (a: FoundAuthor) => photoFor(a.name) ?? (photoFor(a.name) === null ? a.photo : undefined);

const Head = ({ label }: { label: string }) => (
  <T v="label" style={{ paddingHorizontal: GUTTER, marginTop: 24, marginBottom: 8 }}>
    {label}
  </T>
);

/** `list`: a book of a list, ticked, and taken off by a second tap. */
function Line({ face, title, sub, on, list, onPress }: { face: React.ReactNode; title: string; sub: string; on: boolean; list?: boolean; onPress: () => void }) {
  return (
    <Tap onPress={onPress} disabled={on && !list} accessibilityRole={list ? 'checkbox' : 'button'} accessibilityLabel={`${title}. ${sub}`} accessibilityState={list ? { checked: on } : { selected: on, disabled: on }} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, minHeight: 64 }}>
      {face}
      <View style={{ flex: 1, gap: 2 }}>
        <T v="bodyM" numberOfLines={2}>
          {title}
        </T>
        <T v="meta" color={C.ink2} numberOfLines={1}>
          {sub}
        </T>
      </View>
      {list ? <Icon name={on ? 'check-circle' : 'add-circle-outline'} size={24} color={on ? C.flame : C.mute} filled={on} /> : on ? <Icon name="castle" size={22} color={C.flame} filled /> : null}
    </Tap>
  );
}

const BookLine = ({ b, on, list, stars, onPress }: { b: BookRef; on: boolean; list?: boolean; stars?: number; onPress: () => void }) => (
  <Line face={<RefCover b={b} width={44} flat />} title={b.title} sub={[b.authors.split(',')[0], stars ? `${stars}★` : b.year].filter(Boolean).join(' · ')} on={on} list={list} onPress={onPress} />
);

const ShowLine = ({ s, on, onPress }: { s: Show; on: boolean; onPress: () => void }) => <Line face={<Artwork show={s} size={48} />} title={s.title} sub={s.author || 'Podcast'} on={on} onPress={onPress} />;
