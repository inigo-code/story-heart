import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { allBooks } from '@/lib/catalog';
import { KEY_IDEAS, findKeyIdeas, inProgress, minutesOf, useKeyProgress } from '@/lib/keyIdeas';
import type { KeyIdeas } from '@/lib/keyIdeas';
import { useSettings } from '@/lib/settings';

import { Cover, artFor } from './cover';
import { Rise, Tap, tick } from './motion';
import { Icon, SectionHead, T } from './parts';
import { C, GUTTER, R } from './theme';

// The Summary card on a book's page (a free one's, or one found in search), as Headway puts it beside a book: the book's
// key ideas, when Story Heart has them. (Wikipedia's retellings were taken out: a summary is Story Heart's own, or none.)

export function SummaryCard(props: { title: string; author: string; i?: number }) {
  const k = findKeyIdeas(props.title, props.author);
  return k ? <KeyIdeasCard k={k} i={props.i} /> : null;
}

function KeyIdeasCard({ k, i = 3 }: { k: KeyIdeas; i?: number }) {
  const router = useRouter();
  return (
    <Rise i={i}>
      <Tap
        onPress={() => (tick(), router.push({ pathname: '/ideas/[id]', params: { id: k.id } }))}
        accessibilityRole="button"
        accessibilityLabel={`Summary. ${k.ideas.length} key ideas in ${minutesOf(k)} minutes`}
        scale={0.985}
        style={{ marginHorizontal: 18, marginTop: 10, backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: R.card, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 46, height: 46, borderRadius: R.sm, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="lightbulb" color={C.white} filled />
        </View>
        <View style={{ flex: 1 }}>
          <T v="label" color={C.white}>
            Summary
          </T>
          <T v="meta" color="rgba(255,255,255,0.75)">
            {`${k.ideas.length} key ideas in ${minutesOf(k)} minutes, to read or hear`}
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
    // “Walden, and On The Duty Of Civil Disobedience” is Walden, and the Analects have their series in brackets.
    .split(/[:,(]| by means of /)[0]!
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** The free library's own copy of a summed-up book, so its summary can offer it to read. */
function freeCopy(s: { title: string; author: string }): string | undefined {
  const t = normTitle(s.title);
  const who = s.author.toLowerCase().split(' ').pop() ?? '';
  const first = t.split(' ')[0]!;
  return allBooks().find((b) => (b.roman ?? b.title).toLowerCase().includes(first) && normTitle(b.roman ?? b.title) === t && (b.authorRoman ?? b.author).toLowerCase().includes(who))?.id;
}

/** The Summaries shelf: popular books' key ideas in a few minutes each, the ones begun first (Headway's library). */
export function SummaryShelf({ i = 3, limit = 16 }: { i?: number; limit?: number }) {
  const router = useRouter();
  const s = useSettings();
  const progress = useKeyProgress();
  const begun = inProgress(progress);
  const rest = KEY_IDEAS.filter((k) => !begun.includes(k) && s.langs.includes(k.lang ?? 'en'));
  return (
    <Rise i={i} style={{ marginTop: 26 }}>
      <SectionHead title="Summaries" sub="Popular books’ key ideas, in a few minutes each" onPress={() => router.push('/summaries')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 14, paddingTop: 14 }}>
        {[...begun, ...rest].slice(0, limit).map((k) => (
          <KeyTile key={k.id} k={k} width={108} part={progress[k.id] && !progress[k.id]!.finishedAt ? (progress[k.id]!.most ?? 0) / (k.ideas.length + 1) : undefined} />
        ))}
      </ScrollView>
    </Rise>
  );
}

/** A summary's cover with how long it takes, and how far the reader got. */
export function KeyTile({ k, width, part }: { k: KeyIdeas; width: number; part?: number }) {
  const router = useRouter();
  return (
    <Tap onPress={() => (tick(), router.push({ pathname: '/ideas/[id]', params: { id: k.id } }))} accessibilityRole="button" accessibilityLabel={`${k.title}, ${k.author}. Key ideas in ${minutesOf(k)} minutes`} scale={0.97} style={{ width }}>
      <Cover width={width} title={k.title} author={k.author} art={artFor(k.title)} />
      {part ? (
        <View style={{ height: 3, borderRadius: R.pill, backgroundColor: C.band, marginTop: 8, overflow: 'hidden' }}>
          <View style={{ width: `${Math.max(6, Math.round(part * 100))}%`, height: 3, backgroundColor: C.flame }} />
        </View>
      ) : null}
      {/* Wraps within the tile at larger text sizes; on one line it ran into the next tile. */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4, marginTop: part ? 6 : 8 }}>
        <View style={{ marginTop: 1 }}>
          <Icon name="schedule" size={13} color={C.ink2} />
        </View>
        <T v="small" color={C.ink2} style={{ flex: 1 }}>
          {`${minutesOf(k)} min · ${k.ideas.length} ideas`}
        </T>
      </View>
    </Tap>
  );
}

export { freeCopy as summaryFreeCopy };
