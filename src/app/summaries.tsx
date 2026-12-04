import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';

import { CATS, KEY_IDEAS, finishedToday, inProgress, minutesOf, ofTheDay, useKeyProgress } from '@/lib/keyIdeas';
import type { CatId } from '@/lib/keyIdeas';
import { useSettings } from '@/lib/settings';
import { SUMMARIES } from '@/lib/summaries';
import { Cover, artFor, tintOf } from '@/ui/cover';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Chip, Icon, Later, Page, SectionHead, T } from '@/ui/parts';
import { KeyTile, SummaryTile, summaryFreeCopy } from '@/ui/summary';
import { C, F, GUTTER, R, fontFor } from '@/ui/theme';

// Summaries, as Headway lays out its library: the summary of the day, those you've begun, your saved ones, then every
// summary by topic. Each is a book's key ideas in about ten minutes (keyIdeas.ts). Below, novels' stories from Wikipedia.

export default function Summaries() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const s = useSettings();
  const progress = useKeyProgress();
  const [cat, setCat] = useState<CatId | 'all' | 'saved' | 'done'>('all');
  const day = ofTheDay(s.langs);
  const begun = inProgress(progress);
  const today = finishedToday(progress);
  const tile = Math.floor((width - GUTTER * 2 - 24) / 3);
  const saved = KEY_IDEAS.filter((k) => progress[k.id]?.saved);
  const done = KEY_IDEAS.filter((k) => progress[k.id]?.finishedAt);
  const list = cat === 'all' ? KEY_IDEAS : cat === 'saved' ? saved : cat === 'done' ? done : KEY_IDEAS.filter((k) => k.cat === cat);
  const stories = SUMMARIES.filter((x) => x.kind === 'plot');
  const tint = tintOf(artFor(day.title));
  const dayTa = day.lang === 'ta';
  const cats = CATS.filter((c) => KEY_IDEAS.some((k) => k.cat === c.id));

  return (
    <Page title="Summaries" sub="Popular books’ key ideas, in a few minutes each">
      <Rise i={0} style={{ marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: tint, padding: 18, gap: 14, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="wb-sunny" size={16} color="rgba(255,255,255,0.85)" />
          <T v="metaM" color="rgba(255,255,255,0.85)">
            {progress[day.id]?.finishedAt ? 'Today’s summary, read' : 'Summary of the day'}
          </T>
        </View>
        <Tap onPress={() => (tick(), router.push({ pathname: '/ideas/[id]', params: { id: day.id } }))} accessibilityRole="button" accessibilityLabel={`Summary of the day: ${day.title}, by ${day.author}`} scale={0.98} style={{ flexDirection: 'row', gap: 16 }}>
          <Cover width={96} title={day.title} author={day.author} art={artFor(day.title)} />
          <View style={{ flex: 1, gap: 6, justifyContent: 'center' }}>
            <T v="section" color={C.white} numberOfLines={3}>
              {day.title}
            </T>
            <T v="meta" color="rgba(255,255,255,0.8)">
              {day.author}
            </T>
            <T color={C.white} numberOfLines={3} style={{ fontFamily: fontFor(F.italic, day.hook), fontSize: dayTa ? 14 : 16, lineHeight: dayTa ? 26 : 22, marginTop: 2 }}>
              {day.hook}
            </T>
          </View>
        </Tap>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Button small kind="light" icon="auto-stories" label={progress[day.id]?.most ? 'Continue' : 'Read now'} onPress={() => (tick(), router.push({ pathname: '/ideas/[id]', params: { id: day.id } }))} />
          <T v="small" color="rgba(255,255,255,0.8)">{`${minutesOf(day)} min · ${day.ideas.length} ideas`}</T>
        </View>
      </Rise>

      {today ? (
        <Rise i={1} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: GUTTER, marginTop: 12, padding: 12, borderRadius: R.card, backgroundColor: C.flameSoft }}>
          <Icon name="local-fire-department" size={20} color={C.flame} filled />
          <T v="metaM" style={{ flex: 1 }}>
            {today === 1 ? 'One summary read today. It counts towards your reading.' : `${today} summaries read today. They count towards your reading.`}
          </T>
        </Rise>
      ) : null}

      {begun.length ? (
        <Rise i={1} style={{ marginTop: 26 }}>
          <SectionHead title="Continue" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 14, paddingTop: 12 }}>
            {begun.map((k) => (
              <KeyTile key={k.id} k={k} width={108} part={(progress[k.id]?.most ?? 0) / (k.ideas.length + 1)} />
            ))}
          </ScrollView>
        </Rise>
      ) : null}

      <Later height={600}>
      <Rise i={2} style={{ marginTop: 26 }}>
        <SectionHead title="Browse" sub={`${KEY_IDEAS.length} books, and more to come`} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingTop: 12, paddingBottom: 4 }}>
          <Chip label="All" on={cat === 'all'} onPress={() => (tick(), setCat('all'))} />
          {cats.map((c) => (
            <Chip key={c.id} label={c.label} on={cat === c.id} onPress={() => (tick(), setCat(c.id))} />
          ))}
          {saved.length ? <Chip label={`Saved · ${saved.length}`} icon="bookmark" on={cat === 'saved'} onPress={() => (tick(), setCat('saved'))} /> : null}
          {done.length ? <Chip label={`Read · ${done.length}`} icon="done-all" on={cat === 'done'} onPress={() => (tick(), setCat('done'))} /> : null}
        </ScrollView>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 20, paddingHorizontal: GUTTER, marginTop: 14 }}>
          {list.map((k) => (
            <KeyTile key={k.id} k={k} width={tile} part={progress[k.id] && !progress[k.id]!.finishedAt ? (progress[k.id]!.most ?? 0) / (k.ideas.length + 1) : undefined} />
          ))}
        </View>
      </Rise>

      </Later>

      <Later height={600}>
      <Rise i={3} style={{ marginTop: 32 }}>
        <SectionHead title="Stories, from Wikipedia" sub="Novels told in a few minutes. Their endings included." />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 20, paddingHorizontal: GUTTER, marginTop: 14 }}>
          {stories.map((x) => (
            <SummaryTile
              key={x.title}
              s={x}
              width={tile}
              onPress={() => {
                tick();
                const free = summaryFreeCopy(x);
                router.push({ pathname: '/summary', params: { title: x.title, author: x.author, lang: 'en', ...(free ? { free } : {}) } });
              }}
            />
          ))}
        </View>
      </Rise>
      </Later>
    </Page>
  );
}
