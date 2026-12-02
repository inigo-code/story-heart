import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOOKS, COLLECTIONS } from '@/lib/catalog';
import type { Book } from '@/lib/catalog';
import { useSettings } from '@/lib/settings';
import { BookCover, BookRow, CollectionCard } from '@/ui/books';
import { Ring, Week } from '@/ui/goal';
import { Rise, Tap } from '@/ui/motion';
import { Button, Icon, IconButton, SectionHead, T } from '@/ui/parts';
import { GUTTER, K, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// The Shelf: the reader's own books first, never a feed. Until the diary holds books (milestone 1) it opens on today's
// reading, a free book to start with, picks from the free library in the reader's languages, and collections.

const YEAR = new Date().getFullYear();

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function today() {
  return new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function Shelf() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const s = useSettings();
  const mine = BOOKS.filter((b) => s.langs.includes(b.lang));
  // Tamil first when the reader reads Tamil: the free Tamil library is what no other app has.
  const start = mine.find((b) => b.id === 'ponniyin-selvan') ?? mine[0] ?? BOOKS[0];
  const picks = mine.filter((b) => b.id !== start.id);
  const soon = () => toast('Search comes in the next update', undefined, 'search');

  return (
    <View style={{ flex: 1, backgroundColor: K.ground, paddingTop: insets.top }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 36, gap: 16 }}>
        <Rise i={0} style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 12, paddingLeft: 4 }}>
          <View style={{ flex: 1 }}>
            <T v="meta" color={K.mute}>
              {today()}
            </T>
            <T v="display" accessibilityRole="header">
              {greeting()}
            </T>
          </View>
          <IconButton name="search" label="Find a book" onPress={soon} />
          <IconButton name="account-circle" label="You" color={K.indigo} size={30} onPress={() => router.navigate('/you')} />
        </Rise>

        {s.dailyMinutes ? (
          <Rise i={1}>
            <View style={{ backgroundColor: K.indigoSoft, borderRadius: R.panel, padding: 16, gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Ring done={0} goal={s.dailyMinutes} />
                <View style={{ flex: 1, gap: 3 }}>
                  <T v="cardTitle">Today&apos;s reading</T>
                  <T v="meta" color={K.ink2}>
                    {`${s.dailyMinutes} minutes fills the ring. Reading and listening both count.`}
                  </T>
                </View>
              </View>
              <Week />
            </View>
          </Rise>
        ) : null}

        <Rise i={2}>
          <StartCard b={start} />
        </Rise>

        <Rise i={3}>
          <SectionHead title="Picked for you" action="Library" onAction={() => router.navigate('/library')} />
          <BookRow books={picks} />
        </Rise>

        <Rise i={4}>
          <SectionHead title="Collections" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -GUTTER }} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 10, gap: 12 }}>
            {COLLECTIONS.map((c) => (
              <CollectionCard key={c.id} c={c} />
            ))}
          </ScrollView>
        </Rise>

        <Rise i={5}>
          <Tap
            onPress={() => toast('Goals come with the diary, in the next update', undefined, 'flag')}
            accessibilityRole="button"
            style={{ backgroundColor: K.card, borderRadius: R.card, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderColor: K.hair, marginTop: 6 }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: K.turmericSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="emoji-events" size={24} color={K.turmeric} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="label">{`Set a goal for ${YEAR}`}</T>
              <T v="meta" color={K.ink2}>
                How many books this year? Story Heart counts them for you.
              </T>
            </View>
            <Icon name="chevron-right" color={K.mute} />
          </Tap>
        </Rise>
      </ScrollView>
    </View>
  );
}

/** The first free book to open, tinted by its own colour, as the board's Continue card. */
function StartCard({ b }: { b: Book }) {
  const router = useRouter();
  const open = () => router.push(`/book/${b.id}`);
  return (
    <Tap scale={0.985} onPress={open} accessibilityRole="button" accessibilityLabel={`Start ${b.roman ?? b.title}`} style={{ backgroundColor: b.tone.soft, borderRadius: R.panel, padding: 16, flexDirection: 'row', gap: 16 }}>
      <BookCover b={b} width={104} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="cardTitle" numberOfLines={2}>
          {b.title}
        </T>
        <T v="meta" color={K.ink2} style={{ marginTop: 2 }}>
          {`${b.authorRoman ?? b.author} · ${b.parts}`}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 }}>
          <Icon name="lock-open" size={14} color={K.leaf} />
          <T v="small" color={K.leaf}>
            Free to read and keep
          </T>
        </View>
        <View style={{ flex: 1, minHeight: 12 }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button small label="Read" icon="menu-book" onPress={open} />
          <IconButton name="headphones" label="Listen" color={K.indigo} filled={K.card} onPress={open} />
        </View>
      </View>
    </Tap>
  );
}
