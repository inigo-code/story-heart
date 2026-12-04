import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { allBooks } from '@/lib/catalog';
import { SUMMARIES, type Summed } from '@/lib/summaries';
import { useSummary } from '@/lib/summary';

import { Cover, artFor } from './cover';
import { Rise, Tap, tick } from './motion';
import { Icon, SectionHead, T } from './parts';
import { C, GUTTER, R } from './theme';

// The Summary card on a book's page (a free one's, or one found in search), as Headway puts it beside a book: shown
// only once Wikipedia is found to have a summary of the book, and opening it in the app.

export function SummaryCard({ title, author, lang, cover, free, i = 3 }: { title: string; author: string; lang: 'en' | 'ta'; cover?: string; free?: string; i?: number }) {
  const router = useRouter();
  const ref = useSummary(title, author, lang);
  if (!ref) return null;
  const plot = ref.kind === 'plot';
  return (
    <Rise i={i}>
      <Tap
        onPress={() => {
          tick();
          router.push({ pathname: '/summary', params: { title, author, lang, ...(cover ? { cover } : {}), ...(free ? { free } : {}) } });
        }}
        accessibilityRole="button"
        accessibilityLabel={`Summary. ${plot ? 'The story in a few minutes' : 'Its key ideas in a few minutes'}`}
        scale={0.985}
        style={{ marginHorizontal: 18, marginTop: 10, backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: R.card, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="summarize" color={C.white} filled />
        </View>
        <View style={{ flex: 1 }}>
          <T v="label" color={C.white}>
            Summary
          </T>
          <T v="meta" color="rgba(255,255,255,0.75)">
            {plot ? 'The story in a few minutes, from Wikipedia' : 'Its key ideas in a few minutes, from Wikipedia'}
          </T>
        </View>
        <Icon name="chevron-right" size={22} color="rgba(255,255,255,0.75)" />
      </Tap>
    </Rise>
  );
}

const normTitle = (s: string) =>
  s
    .toLowerCase()
    .split(':')[0]!
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** The free library's own copy of a summed-up book, so its summary can offer it to read. */
function freeCopy(s: Summed): string | undefined {
  const t = normTitle(s.title);
  const who = s.author.toLowerCase().split(' ').pop() ?? '';
  return allBooks().find((b) => normTitle(b.roman ?? b.title) === t && (b.authorRoman ?? b.author).toLowerCase().includes(who))?.id;
}

/** The Summaries shelf: popular books in a few minutes each, ideas first (Headway's library, from Wikipedia). */
export function SummaryShelf({ i = 3, limit = 16 }: { i?: number; limit?: number }) {
  const router = useRouter();
  const open = (s: Summed) => {
    tick();
    const free = freeCopy(s);
    router.push({ pathname: '/summary', params: { title: s.title, author: s.author, lang: 'en', ...(free ? { free } : {}) } });
  };
  return (
    <Rise i={i} style={{ marginTop: 26 }}>
      <SectionHead title="Summaries" sub="Popular books in a few minutes each, from Wikipedia" onPress={() => router.push('/summaries')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 14, paddingTop: 14 }}>
        {SUMMARIES.slice(0, limit).map((s) => (
          <SummaryTile key={s.title} s={s} width={108} onPress={() => open(s)} />
        ))}
      </ScrollView>
    </Rise>
  );
}

export function SummaryTile({ s, width, onPress }: { s: Summed; width: number; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={`${s.title}, ${s.author}. ${s.kind === 'plot' ? 'The story' : 'Key ideas'} in a few minutes`} scale={0.97} style={{ width }}>
      <Cover width={width} title={s.title.split(':')[0]!} author={s.author} art={artFor(s.title)} />
      <View style={{ alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 8, minHeight: 22, borderRadius: R.pill, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon name="summarize" size={13} color={C.ink2} />
        <T v="meta" color={C.ink2} style={{ fontSize: 12 }}>
          {s.kind === 'plot' ? 'The story' : 'Key ideas'}
        </T>
      </View>
    </Tap>
  );
}

export { freeCopy as summaryFreeCopy };
