import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';

import type { BookRef } from '@/lib/diary';
import { photoCredit, photoFor, usePhotos, wantPhotos } from '@/lib/authorPhotos';
import { MOST, addFav, anyFavs, favs, firstFav, removeFav, setAuthorPhoto, setFavLine, useFavs, type FavKind, type FavLine, type Favs } from '@/lib/favs';

import { Avatar } from './avatar';
import { openMenu, type MenuItem } from './menu';
import { Tap, tick } from './motion';
import { Button, Chip, Icon, SectionHead, T } from './parts';
import { Artwork } from './podcast';
import { RefCover } from './refCover';
import { C, F, GUTTER, PLANK, R, fontFor, hasTamil } from './theme';
import { toast } from './toast';
import { openRef } from './together';

// Favourites on a profile: four books on a shelf, authors as faces, podcasts, and a line. The reader's own have a place
// for each one still to choose, and a hold (or a tap) offers what can be done with it; a friend's are only to look at
// and open.

const GAP = 14;
const LESS = 64;

/** Favourites wear the crown (`castle` in the icon set); the heart is a like (likes.tsx).
 * The book's More: put it among the favourites, or take it off. */
export function favItem(b: BookRef): MenuItem {
  const on = favs().books.some((x) => x.key === b.key);
  return on
    ? { icon: 'castle', label: 'Take off your favourites', onPress: () => (removeFav('books', b.key), toast('Off your favourites.', { label: 'Undo', run: () => addFav('books', b) }, 'castle')) }
    : {
        icon: 'castle',
        label: 'Make it a favourite',
        onPress: () => {
          if (addFav('books', slim(b))) return toast('Among your favourites, on your profile.', undefined, 'castle');
          openMenu(`${MOST.books} favourites already. Replace which?`, favs().books.map((x) => ({ icon: 'castle' as const, label: x.title, onPress: () => (addFav('books', slim(b), x.key), toast('Among your favourites.', undefined, 'castle')) })));
        },
      };
}

/** On a book's page in the diary, over its colour: a favourite, or not. */
export function FavButton({ b }: { b: BookRef }) {
  const on = useFavs().books.some((x) => x.key === b.key);
  return <Button kind={on ? 'light' : 'glass'} small icon="castle" label={on ? 'A favourite' : 'Favourite'} onPress={() => (tick(), favItem(b).onPress())} />;
}

/** A book as a favourite keeps it. */
export const slim = (b: BookRef): BookRef => ({ key: b.key, title: b.title, authors: b.authors, cover: b.cover, year: b.year, pages: b.pages, lang: b.lang, source: b.source, freeId: b.freeId });

/** `of`: whose, by first name, when they're a friend's. */
export function Favourites({ f, of, style }: { f: Favs; of?: string; style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const mine = !of;
  if (!mine && !anyFavs(f)) return null;
  const cover = Math.floor((Math.min(width, 640) - GUTTER * 2 - GAP * 3) / 4);
  const pick = (kind: FavKind, at?: string) => router.push({ pathname: '/favourite', params: at ? { kind, at } : { kind } });
  const manage = (kind: FavKind, id: string, name: string, open: () => void, openLabel: string, sub?: string) => {
    if (!mine) return open();
    tick();
    const first = (kind === 'books' ? f.books[0]?.key : kind === 'authors' ? f.authors[0]?.key : f.shows[0]?.id) === id;
    openMenu(name, [
      { icon: 'arrow-forward', label: openLabel, onPress: open },
      ...(first ? [] : [{ icon: 'keyboard-arrow-up' as const, label: 'Put it first', onPress: () => firstFav(kind, id) }]),
      { icon: 'swap-horiz', label: 'Choose another', onPress: () => pick(kind, id) },
      { icon: 'castle', label: 'Take it off', onPress: () => removeFav(kind, id) },
    ], sub);
  };
  const missing: { kind: FavKind | 'line'; label: string }[] = mine
    ? [
        ...(f.authors.length ? [] : [{ kind: 'authors' as const, label: 'Authors' }]),
        ...(f.shows.length ? [] : [{ kind: 'shows' as const, label: 'Podcasts' }]),
        ...(f.line ? [] : [{ kind: 'line' as const, label: 'A line' }]),
      ]
    : [];
  return (
    <View style={style}>
      <SectionHead title="Favourites" sub={mine && !anyFavs(f) ? 'The four books you’d hand to anyone' : undefined} />
      {mine || f.books.length ? (
        <View style={{ paddingHorizontal: GUTTER, marginTop: 14 }}>
          <View style={{ flexDirection: 'row', gap: GAP, alignItems: 'flex-end', minHeight: cover * 1.5 }}>
            {Array.from({ length: MOST.books }, (_, i) => {
              const b = f.books[i];
              if (b)
                return (
                  <Tap key={b.key} onPress={() => manage('books', b.key, b.title, () => openRef(router, b), 'Open the book')} accessibilityRole="button" accessibilityLabel={`${b.title}, by ${b.authors}`} scale={0.95}>
                    <RefCover b={b} width={cover} />
                  </Tap>
                );
              // The next place is a book-shaped gap to fill; the ones after it only stand there.
              return mine ? (
                <Tap
                  key={i}
                  onPress={() => (tick(), pick('books'))}
                  accessibilityRole="button"
                  accessibilityLabel="Add a favourite book"
                  scale={0.95}
                  style={{ width: cover, height: cover * 1.5, borderRadius: 5, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.outline, alignItems: 'center', justifyContent: 'center', opacity: i === f.books.length ? 1 : 0.45 }}>
                  {i === f.books.length ? <Icon name="add" size={24} color={C.ink2} /> : null}
                </Tap>
              ) : (
                <View key={i} style={{ width: cover }} />
              );
            })}
          </View>
          <View style={PLANK} />
        </View>
      ) : null}

      {f.authors.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 20, gap: 14 }}>
          {f.authors.map((a) => (
            <Tap key={a.key} onPress={() => manage('authors', a.key, a.name, () => router.push({ pathname: '/search', params: { q: a.name } }), 'See their books', a.credit && (a.credit === 'Open Library' ? 'Photo: Open Library' : `Photo: ${a.credit}, Wikimedia Commons`))} accessibilityRole="button" accessibilityLabel={`${a.name}, author`} scale={0.95} style={{ width: LESS + 12, alignItems: 'center', gap: 6 }}>
              <Avatar portrait uri={a.photo} name={a.name} size={LESS} />
              <T v="small" color={C.ink2} numberOfLines={2} style={{ textAlign: 'center' }}>
                {a.name}
              </T>
            </Tap>
          ))}
          {mine && f.authors.length < MOST.authors ? <More round label="Add a favourite author" onPress={() => pick('authors')} /> : null}
        </ScrollView>
      ) : null}

      {f.shows.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 18, gap: 14 }}>
          {f.shows.map((s) => (
            <Tap key={s.id} onPress={() => manage('shows', s.id, s.title, () => router.push({ pathname: '/show/[id]', params: { id: s.id } }), 'Open the podcast')} accessibilityRole="button" accessibilityLabel={`${s.title}, podcast`} scale={0.95} style={{ width: LESS + 12, alignItems: 'center', gap: 6 }}>
              <Artwork show={s} size={LESS} />
              <T v="small" color={C.ink2} numberOfLines={2} style={{ textAlign: 'center' }}>
                {s.title}
              </T>
            </Tap>
          ))}
          {mine && f.shows.length < MOST.shows ? <More label="Add a favourite podcast" onPress={() => pick('shows')} /> : null}
        </ScrollView>
      ) : null}

      {f.line ? (
        <Tap
          onPress={() =>
            mine
              ? (tick(),
                openMenu('Your favourite line', [
                  { icon: 'swap-horiz', label: 'Choose another', onPress: () => router.push({ pathname: '/favourite', params: { kind: 'line' } }) },
                  { icon: 'castle', label: 'Take it off', onPress: () => setFavLine(null) },
                ]))
              : undefined
          }
          disabled={!mine}
          accessibilityRole="button"
          scale={0.99}
          style={{ marginHorizontal: GUTTER, marginTop: 18 }}>
          <LineSlip line={f.line} />
        </Tap>
      ) : null}

      {missing.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER, marginTop: 16 }}>
          {missing.map((m) => (
            <Chip key={m.kind} icon="add" label={m.label} onPress={() => (tick(), router.push({ pathname: '/favourite', params: { kind: m.kind } }))} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function More({ label, round, onPress }: { label: string; round?: boolean; onPress: () => void }) {
  return (
    <Tap onPress={() => (tick(), onPress())} accessibilityRole="button" accessibilityLabel={label} scale={0.95} style={{ width: LESS, height: LESS, borderRadius: round ? R.pill : 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.outline, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="add" size={24} color={C.ink2} />
    </Tap>
  );
}

/** A favourite line on its slip of paper, with the book it's from. */
export function LineSlip({ line }: { line: FavLine }) {
  const tamil = hasTamil(line.text);
  const size = tamil || line.text.length > 160 ? 18 : 20;
  return (
    <View style={{ borderRadius: R.card, backgroundColor: C.paper, borderWidth: 1, borderColor: C.line, paddingHorizontal: 20, paddingVertical: 18, gap: 10 }}>
      <T style={{ fontFamily: fontFor(F.italic, line.text), fontSize: size, lineHeight: Math.round(size * (tamil ? 1.7 : 1.4)), color: C.ink }} numberOfLines={10}>
        {`“${line.text}”`}
      </T>
      <T v="meta" color={C.ink2} numberOfLines={2}>
        {[line.title, line.authors?.split(',')[0]].filter(Boolean).join(' · ')}
      </T>
    </View>
  );
}

/** The reader's own favourites, on You. */
export function MyFavourites({ style }: { style?: StyleProp<ViewStyle> }) {
  const f = useFavs();
  const found = usePhotos();
  const names = f.authors.map((a) => a.name).join('|');
  // Photos for favourites chosen before they could be found, and who took each.
  useEffect(() => {
    if (names) wantPhotos(names.split('|'));
  }, [names]);
  useEffect(() => {
    for (const a of favs().authors) {
      const photo = photoFor(a.name);
      if (!photo || (a.photo === photo && a.credit)) continue;
      photoCredit(a.name).then(
        (credit) => (a.photo !== photo || credit) && setAuthorPhoto(a.key, photo, credit),
        () => {},
      );
    }
  }, [found, names]);
  return <Favourites f={f} style={style} />;
}

