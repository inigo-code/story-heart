import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, FlatList, ScrollView, View, useWindowDimensions } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import Animated, { FadeIn, ReduceMotion, ZoomIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { saveQuote } from '@/lib/diary';
import type { BookRef } from '@/lib/diary';
import { CATS, finishKeyIdeas, keyIdeas, minutesOf, reachPage, toggleSaved, useKeyProgress } from '@/lib/keyIdeas';
import type { KeyIdeas } from '@/lib/keyIdeas';
import { addMinutes } from '@/lib/progress';
import { Cover, artFor, markOf, tintOf } from '@/ui/cover';
import { chooseShelf } from '@/ui/diary';
import { openMenu } from '@/ui/menu';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Empty, Icon, RoundButton, T } from '@/ui/parts';
import { summaryFreeCopy } from '@/ui/summary';
import { C, F, GUTTER, R, fontFor } from '@/ui/theme';
import { toast } from '@/ui/toast';

// A book's key ideas, as Headway sets them out: first the book (its cover, how long, what's inside, who it's for and the
// ideas listed), then the summary page by page, swiped or tapped through, with a bar of segments for where you are, to
// read or hear in the phone's voice. A line held down is kept as a quote. The last page is what to take away. Time spent
// counts towards the day's reading.

const RATES = [1, 1.25, 1.5, 0.85];
const IDLE = 3 * 60_000;

const GLASS = 'rgba(0,0,0,0.18)';

export default function KeyIdeasPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const k = keyIdeas(id ?? '');
  const router = useRouter();
  const [reading, setReading] = useState(false);
  if (!k) {
    return (
      <View style={{ flex: 1, backgroundColor: C.page, justifyContent: 'center' }}>
        <Empty art={<Icon name="summarize" size={44} color={C.ink2} />} title="Not found" line="This summary isn’t here any more." actions={<Button label="Back" onPress={() => router.back()} />} />
      </View>
    );
  }
  return reading ? <Reader k={k} onClose={() => setReading(false)} /> : <Overview k={k} onRead={() => setReading(true)} />;
}

/** The book behind a summary, for its quotes and shelf. */
function refOf(k: KeyIdeas): BookRef {
  const free = k.free ? summaryFreeCopy({ title: k.title, author: k.author, kind: 'ideas' }) : undefined;
  return free ? { key: `free:${free}`, title: k.title, authors: k.author, lang: k.lang ?? 'en', source: 'free', freeId: free } : { key: `ki:${k.id}`, title: k.title, authors: k.author, lang: k.lang ?? 'en', source: 'hand' };
}

function Overview({ k, onRead }: { k: KeyIdeas; onRead: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const progress = useKeyProgress()[k.id];
  const art = artFor(k.title);
  const bg = tintOf(art);
  const minutes = minutesOf(k);
  const cat = CATS.find((c) => c.id === k.cat);
  const free = k.free ? summaryFreeCopy({ title: k.title, author: k.author, kind: 'ideas' }) : undefined;
  const ta = k.lang === 'ta';
  const started = (progress?.most ?? 0) > 0 && !progress?.finishedAt;
  const done = (n: number) => (progress?.finishedAt ? true : (progress?.most ?? 0) > n);
  const save = () => {
    tick();
    toast(toggleSaved(k.id) ? 'Saved to your summaries.' : 'Taken out of your saved summaries.', undefined, 'bookmark');
  };
  const more = () =>
    openMenu(k.title, [
      { icon: progress?.saved ? 'bookmark-remove' : 'bookmark-add', label: progress?.saved ? 'Unsave' : 'Save for later', onPress: save },
      { icon: 'add', label: 'Put the book on a shelf', onPress: () => chooseShelf(refOf(k)) },
      ...(free ? [{ icon: 'menu-book' as const, label: 'Read the full book, free', onPress: () => router.push(`/book/${free}`) }] : []),
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style="light" />
      <ScrollView style={{ marginTop: insets.top + 56 }} contentContainerStyle={{ paddingTop: 4 }} showsVerticalScrollIndicator={false}>
        <Rise i={0} style={{ alignItems: 'center' }}>
          <Cover width={150} title={k.title} author={k.author} art={art} />
        </Rise>
        <Rise i={1} style={{ alignItems: 'center', paddingHorizontal: GUTTER + 6, paddingTop: 22 }}>
          <T v="title" color={C.white} accessibilityRole="header" style={{ textAlign: 'center' }}>
            {k.title}
          </T>
          <T v="bodyM" color="rgba(255,255,255,0.88)" style={{ marginTop: 4, textAlign: 'center' }}>
            {k.author}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 14 }}>
            {[
              { icon: 'schedule' as const, label: ta ? `${minutes} நிமிடம்` : `${minutes} min` },
              { icon: 'lightbulb' as const, label: ta ? `${k.ideas.length} முக்கியக் கருத்துகள்` : `${k.ideas.length} key ideas` },
              ...(cat ? [{ icon: cat.icon as 'bolt', label: cat.label }] : []),
            ].map((x) => (
              <View key={x.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: GLASS }}>
                <Icon name={x.icon} size={14} color="rgba(255,255,255,0.85)" />
                <T v="small" color={C.white}>
                  {x.label}
                </T>
              </View>
            ))}
          </View>
        </Rise>

        <Rise i={2} style={{ marginHorizontal: 18, marginTop: 22, backgroundColor: GLASS, borderRadius: R.card, padding: 16, gap: 12 }}>
          <T color={C.white} style={{ fontFamily: fontFor(F.italic, k.hook), fontSize: ta ? 16 : 19, lineHeight: ta ? 30 : 26 }}>
            {k.hook}
          </T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button kind="light" label={progress?.finishedAt ? 'Read again' : started ? 'Continue' : 'Read'} icon="auto-stories" style={{ flex: 1.4 }} onPress={() => (tick(), onRead())} />
            <Button kind="glass" label={progress?.saved ? 'Saved' : 'Save'} icon={progress?.saved ? 'bookmark' : 'bookmark-border'} style={{ flex: 1 }} onPress={save} />
          </View>
          {started ? (
            <View style={{ height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
              <View style={{ width: `${Math.round(((progress?.most ?? 0) / (k.ideas.length + 1)) * 100)}%`, height: 4, backgroundColor: C.white }} />
            </View>
          ) : null}
        </Rise>

        <View style={{ backgroundColor: C.page, marginTop: 26, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 26, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 48, gap: 28 }}>
          <View style={{ gap: 10 }}>
            <T v="section">{ta ? 'இதில் என்ன' : 'What’s inside'}</T>
            <T v="read" style={{ fontSize: 17, lineHeight: ta ? 32 : 27 }}>
              {k.about}
            </T>
          </View>
          <View style={{ gap: 12 }}>
            <T v="section">{ta ? 'யாருக்கு' : 'Who it’s for'}</T>
            {k.forWho.map((w) => (
              <View key={w} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                  <Icon name="person" size={15} color={C.ink2} />
                </View>
                <T v="body" style={{ flex: 1 }}>
                  {w}
                </T>
              </View>
            ))}
          </View>
          <View style={{ gap: 2 }}>
            <T v="section" style={{ marginBottom: 8 }}>
              {ta ? 'முக்கியக் கருத்துகள்' : 'Key ideas'}
            </T>
            {k.ideas.map((x, i) => (
              <Tap
                key={x.t}
                onPress={() => {
                  tick();
                  reachPage(k.id, i + 1);
                  onRead();
                }}
                accessibilityRole="button"
                accessibilityLabel={`${i + 1}. ${x.t}${done(i + 1) ? ', read' : ''}`}
                scale={0.99}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: done(i + 1) ? C.ink : C.band }}>
                  {done(i + 1) ? (
                    <Icon name="check" size={17} color={C.onInk} />
                  ) : (
                    <T v="small" color={C.ink2} allowFontScaling={false}>
                      {String(i + 1)}
                    </T>
                  )}
                </View>
                <T v="bodyM" style={{ flex: 1 }}>
                  {x.t}
                </T>
                <Icon name="chevron-right" size={20} color={C.mute} />
              </Tap>
            ))}
          </View>
          {free ? <Button kind="outline" icon="menu-book" label={ta ? 'முழு நூலையும் இலவசமாகப் படியுங்கள்' : 'Read the full book, free'} onPress={() => router.push(`/book/${free}`)} /> : null}
          <T v="small" color={C.mute}>
            {ta
              ? 'Story Heart-க்காக எங்கள் சொற்களில் எழுதப்பட்ட சுருக்கம். நூலாசிரியருக்கோ பதிப்பாளருக்கோ தொடர்பில்லை.'
              : `Key ideas written for Story Heart, in our own words${k.free ? '. The book itself is in the public domain' : ''}. Not connected with the author or publisher.`}
          </T>
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 56, backgroundColor: bg }} />
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page }} />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <RoundButton name="close" label="Close" glass onPress={() => (router.canGoBack() ? router.back() : router.replace('/summaries'))} />
        <RoundButton name="more-horiz" label="More" glass onPress={more} />
      </View>
    </View>
  );
}

type PageItem = { kind: 'intro' } | { kind: 'idea'; n: number } | { kind: 'end' };

function Reader({ k, onClose }: { k: KeyIdeas; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const pages: PageItem[] = [{ kind: 'intro' }, ...k.ideas.map((_, n) => ({ kind: 'idea' as const, n })), { kind: 'end' }];
  const startAt = Math.min(useKeyProgress()[k.id]?.at ?? 0, pages.length - 1);
  const [at, setAt] = useState(startAt);
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState(1);
  const list = useRef<FlatList<PageItem>>(null);
  const touched = useRef(0);
  const turn = useRef(0);
  const tint = tintOf(artFor(k.title));
  const mark = markOf(artFor(k.title));
  const ta = k.lang === 'ta';
  const book = refOf(k);

  const speakingRef = useRef(false);
  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);
  // Minutes count while the summary is open and read (or heard), as in the reader.
  useEffect(() => {
    touched.current = Date.now();
    const t = setInterval(() => {
      if (AppState.currentState === 'active' && (speakingRef.current || Date.now() - touched.current < IDLE)) addMinutes(5 / 60, 'read');
    }, 5000);
    return () => clearInterval(t);
  }, []);

  useEffect(
    () => () => {
      turn.current++;
      Speech.stop().catch(() => {});
    },
    [],
  );

  const go = (n: number, animated = true) => {
    const to = Math.max(0, Math.min(pages.length - 1, n));
    list.current?.scrollToIndex({ index: to, animated });
    land(to);
  };
  const land = (to: number) => {
    touched.current = Date.now();
    if (to === at) return;
    setAt(to);
    if (to === pages.length - 1) {
      reachPage(k.id, to);
      if (finishKeyIdeas(k.id)) tick();
    } else reachPage(k.id, to);
  };
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => land(Math.round(e.nativeEvent.contentOffset.x / width));

  const textOf = (p: PageItem): string[] =>
    p.kind === 'intro' ? [k.title, k.about] : p.kind === 'idea' ? [k.ideas[p.n]!.t, ...k.ideas[p.n]!.p, ...(k.ideas[p.n]!.key ? [k.ideas[p.n]!.key!] : []), ...(k.ideas[p.n]!.try ? [k.ideas[p.n]!.try!] : [])] : [ta ? 'முக்கியமானவை' : 'What to take away', ...k.takeaways];

  const speakFrom = (n: number, r = rate) => {
    const mine = ++turn.current;
    Speech.stop().catch(() => {});
    const lines = textOf(pages[n]!);
    setSpeaking(true);
    lines.forEach((text, i) =>
      Speech.speak(text, {
        language: ta ? 'ta-IN' : 'en',
        rate: r,
        onDone:
          i === lines.length - 1
            ? () => {
                if (mine !== turn.current) return;
                // On to the next page, until the end.
                if (n + 1 < pages.length) {
                  go(n + 1);
                  speakFrom(n + 1, r);
                } else setSpeaking(false);
              }
            : undefined,
        onError: () => {
          if (mine !== turn.current) return;
          setSpeaking(false);
          toast('Your phone’s voice stopped. Try again in a moment.', undefined, 'record-voice-over');
        },
      }),
    );
  };
  const listen = () => {
    tick();
    if (speaking) {
      turn.current++;
      Speech.stop().catch(() => {});
      setSpeaking(false);
    } else speakFrom(at);
  };
  const nextRate = () => {
    tick();
    const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length]!;
    setRate(r);
    if (speaking) speakFrom(at, r);
  };
  const keep = (text: string) =>
    openMenu(ta ? 'இந்த வரி' : 'This line', [
      {
        icon: 'format-quote',
        label: 'Keep as a quote',
        onPress: () => {
          saveQuote({ bookKey: book.key, book, text });
          toast('Kept in your quotes.', undefined, 'format-quote');
        },
      },
    ]);

  const last = at === pages.length - 1;

  return (
    <View style={{ flex: 1, backgroundColor: C.page, paddingTop: insets.top }}>
      <StatusBar style="auto" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, height: 56 }}>
        <RoundButton name="close" label="Close" onPress={() => (turn.current++, Speech.stop().catch(() => {}), onClose())} />
        <View style={{ flex: 1, flexDirection: 'row', gap: 4 }} accessibilityLabel={`Page ${at + 1} of ${pages.length}`}>
          {pages.map((_, i) => (
            <Segment key={i} on={i <= at} current={i === at} />
          ))}
        </View>
        <RoundButton name={speaking ? 'pause' : 'headphones'} label={speaking ? 'Pause' : 'Listen'} onPress={listen} />
      </View>

      <FlatList
        ref={list}
        data={pages}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={startAt}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        keyExtractor={(_, i) => String(i)}
        onMomentumScrollEnd={onEnd}
        windowSize={3}
        initialNumToRender={2}
        renderItem={({ item }) => (
          <ScrollView style={{ width }} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 18, paddingBottom: 40 }} showsVerticalScrollIndicator={false} onScrollBeginDrag={() => (touched.current = Date.now())}>
            {item.kind === 'intro' ? (
              <Animated.View entering={FadeIn.duration(260).reduceMotion(ReduceMotion.System)} style={{ gap: 18 }}>
                <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
                  <Cover width={74} title={k.title} author={k.author} art={artFor(k.title)} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <T v="metaM" color={C.ink2}>
                      {ta ? 'அறிமுகம்' : 'Introduction'}
                    </T>
                    <T v="title">{k.title}</T>
                    <T v="meta" color={C.ink2}>
                      {k.author}
                    </T>
                  </View>
                </View>
                <Para text={k.about} ta={ta} onHold={keep} />
                <View style={{ gap: 12, marginTop: 4 }}>
                  <T v="section">{ta ? 'யாருக்கு' : 'Who it’s for'}</T>
                  {k.forWho.map((w) => (
                    <View key={w} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: mark, marginTop: ta ? 12 : 9 }} />
                      <T v="body" style={{ flex: 1, fontSize: 17, lineHeight: ta ? 32 : 26 }}>
                        {w}
                      </T>
                    </View>
                  ))}
                </View>
                <T v="meta" color={C.mute} style={{ marginTop: 6 }}>
                  {ta ? 'அடுத்ததுக்கு வலப்புறம் தள்ளுங்கள், அல்லது கீழே "அடுத்து".' : 'Swipe for the next idea, or tap Next. Hold a line to keep it as a quote.'}
                </T>
              </Animated.View>
            ) : item.kind === 'idea' ? (
              <View style={{ gap: 16 }}>
                <T v="metaM" color={C.ink2}>
                  {ta ? `கருத்து ${item.n + 1} / ${k.ideas.length}` : `Key idea ${item.n + 1} of ${k.ideas.length}`}
                </T>
                <T v="display" style={{ fontFamily: fontFor(F.display, k.ideas[item.n]!.t), fontSize: ta ? 26 : 32, lineHeight: ta ? 40 : 37 }}>
                  {k.ideas[item.n]!.t}
                </T>
                {k.ideas[item.n]!.p.map((p) => (
                  <Para key={p} text={p} ta={ta} onHold={keep} />
                ))}
                {k.ideas[item.n]!.key ? <InOneLine text={k.ideas[item.n]!.key!} tint={mark} ta={ta} onHold={keep} /> : null}
                {k.ideas[item.n]!.try ? <TryThis text={k.ideas[item.n]!.try!} ta={ta} /> : null}
              </View>
            ) : (
              <End k={k} tint={tint} at={at} pages={pages.length} onFree={(free) => router.push(`/book/${free}`)} onShelf={() => chooseShelf(book)} onDone={onClose} />
            )}
          </ScrollView>
        )}
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.page }}>
        <RoundButton name="chevron-left" label="Back" onPress={() => (tick(), go(at - 1))} />
        <Tap onPress={nextRate} accessibilityRole="button" accessibilityLabel={`Voice speed ${rate} times`} scale={0.94} style={{ minWidth: 52, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.band }}>
          <T v="metaM">{`${rate}×`}</T>
        </Tap>
        <View style={{ flex: 1 }} />
        {last ? (
          <Button label={ta ? 'முடிந்தது' : 'Done'} icon="check" onPress={() => (tick(), onClose())} style={{ minWidth: 140 }} />
        ) : (
          <Button label={at === pages.length - 2 ? (ta ? 'முடிக்க' : 'Finish') : ta ? 'அடுத்து' : 'Next'} icon="arrow-forward" onPress={() => (tick(), go(at + 1))} style={{ minWidth: 140 }} />
        )}
      </View>
    </View>
  );
}

function Para({ text, ta, onHold }: { text: string; ta: boolean; onHold: (text: string) => void }) {
  return (
    <T v="read" onLongPress={() => (tick(), onHold(text))} suppressHighlighting style={{ fontSize: ta ? 17 : 19, lineHeight: ta ? 34 : 31 }}>
      {text}
    </T>
  );
}

/** The idea in one line, set apart at the foot of its page in the book's colour, as Headway marks a key line. */
function InOneLine({ text, tint, ta, onHold }: { text: string; tint: string; ta: boolean; onHold: (text: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 14, marginTop: 8, paddingVertical: 4 }}>
      <View style={{ width: 4, borderRadius: 2, backgroundColor: tint }} />
      <View style={{ flex: 1, gap: 6 }}>
        <T v="metaM" color={C.ink2}>
          {ta ? 'ஒரு வரியில்' : 'In one line'}
        </T>
        <T onLongPress={() => (tick(), onHold(text))} suppressHighlighting style={{ fontFamily: fontFor(F.italic, text), fontSize: ta ? 18 : 22, lineHeight: ta ? 34 : 30, color: C.ink }}>
          {text}
        </T>
      </View>
    </View>
  );
}

/** Something to do with the idea, today: as Headway's action points close a chapter. */
function TryThis({ text, ta }: { text: string; ta: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, marginTop: 4, padding: 14, borderRadius: R.card, backgroundColor: C.band }}>
      <Icon name="task-alt" size={20} color={C.ink} />
      <View style={{ flex: 1, gap: 4 }}>
        <T v="metaM" color={C.ink2}>
          {ta ? 'செய்து பாருங்கள்' : 'Try this'}
        </T>
        <T v="body" style={{ fontFamily: fontFor(F.sans, text) }}>
          {text}
        </T>
      </View>
    </View>
  );
}

/** One segment of the progress bar: filled once reached, the current one easing in. */
function Segment({ on, current }: { on: boolean; current: boolean }) {
  const fill = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    fill.set(withTiming(on ? 1 : 0, { duration: 320, reduceMotion: ReduceMotion.System }));
  }, [on, fill]);
  const a = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  return (
    <View style={{ flex: 1, height: current ? 5 : 4, borderRadius: 3, backgroundColor: C.band, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', backgroundColor: C.ink, borderRadius: 3 }, a]} />
    </View>
  );
}

function End({ k, tint, at, pages, onFree, onShelf, onDone }: { k: KeyIdeas; tint: string; at: number; pages: number; onFree: (id: string) => void; onShelf: () => void; onDone: () => void }) {
  const ta = k.lang === 'ta';
  const free = k.free ? summaryFreeCopy({ title: k.title, author: k.author, kind: 'ideas' }) : undefined;
  const shown = at === pages - 1;
  return (
    <View style={{ gap: 18 }}>
      {shown ? (
        <Animated.View entering={ZoomIn.springify().damping(12).reduceMotion(ReduceMotion.System)} style={{ alignSelf: 'center', width: 84, height: 84, borderRadius: 42, backgroundColor: tint, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
          <Icon name="done-all" size={42} color={C.white} />
        </Animated.View>
      ) : (
        <View style={{ height: 90 }} />
      )}
      <T v="title" style={{ textAlign: 'center' }}>
        {ta ? 'படித்து முடித்தீர்கள்!' : 'You’ve got the key ideas'}
      </T>
      <T v="body" color={C.ink2} style={{ textAlign: 'center', marginTop: -8 }}>
        {ta ? `${k.title}: நினைவில் வைக்க வேண்டியவை` : `${k.title}, in ${k.takeaways.length} lines to remember`}
      </T>
      <View style={{ backgroundColor: C.band, borderRadius: R.card, padding: 18, gap: 14 }}>
        {k.takeaways.map((t, i) => (
          <View key={t} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
              <T v="small" color={C.onInk} allowFontScaling={false}>
                {String(i + 1)}
              </T>
            </View>
            <T v="bodyM" style={{ flex: 1, fontSize: 16, lineHeight: ta ? 30 : 23 }}>
              {t}
            </T>
          </View>
        ))}
      </View>
      <View style={{ gap: 10 }}>
        {free ? <Button icon="menu-book" label={ta ? 'முழு நூலையும் இலவசமாகப் படியுங்கள்' : 'Read the full book, free'} onPress={() => onFree(free)} /> : null}
        <Button kind={free ? 'outline' : 'fill'} icon="add" label="Put the book on a shelf" onPress={onShelf} />
        <Button kind="quiet" label={ta ? 'சுருக்கங்களுக்குத் திரும்பு' : 'Back to the book'} onPress={onDone} />
      </View>
    </View>
  );
}
