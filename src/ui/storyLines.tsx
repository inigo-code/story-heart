import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ComponentRef, RefObject } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { removeQuote, saveQuote, useDiary } from '@/lib/diary';
import { useProgress } from '@/lib/progress';
import { lineLangs, useSettings } from '@/lib/settings';
import { shareView } from '@/lib/shareImage';
import { whenShown } from '@/lib/start';
import { storage } from '@/lib/storage';
import { asQuote, keptId, lineBook, lineMood, lineOfTheDay, lineSource, pickLine, readerLines, storyLines } from '@/lib/storyLines';
import type { LineMood, StoryLine } from '@/lib/storyLines';
import { inSeason } from '@/lib/newYear';
import { newYear } from '@/lib/newYearGift';
import { WHATS_NEW } from '@/lib/whatsNew';

import { Mark } from './mark';
import { SHEET_OUT, SheetBackdrop, SheetModal, SheetPressable, Tap, TapCard, tick } from './motion';
import { Button, Chip, Icon, SectionHead, T } from './parts';
import type { IconName } from './parts';
import { blockOf } from './quote';
import { RefCover } from './refCover';
import { Sudar } from './sudar';
import type { Mood } from './sudar';
import { BLOCKS, C, DARK, F, GUTTER, LOOKS, R, fontFor, hasTamil, plankOf } from './theme';
import type { LookName } from './theme';
import { toast } from './toast';

// StoryLines in the app: a line as a colour block (the same block it keeps once it's in Quotes), the sheet a line opens
// in (keep it, share it as a picture, read its book), Line of the day on Home, the door from Quotes, and a line as the
// app opens (Watch Heart's opening quote, for books).

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** A line's words at a size its length allows: Tamil and long lines a step smaller, with Tamil's taller lines. */
function lineType(text: string, big: boolean) {
  const tamil = hasTamil(text);
  const n = text.length;
  const size = big ? (tamil ? (n > 140 ? 18 : 21) : n > 200 ? 20 : n > 110 ? 23 : 26) : tamil || n > 200 ? 18 : 20;
  return { fontFamily: fontFor(F.title, text), fontSize: size, lineHeight: Math.round(size * (tamil ? 1.7 : 1.28)), letterSpacing: tamil ? 0 : -0.2 };
}

/** Is this line kept in the reader's quotes? */
export function useKept(l: StoryLine | null): boolean {
  const { quote } = useDiary();
  return !!l && !!quote(keptId(l));
}

function toggleKeep(l: StoryLine, kept: boolean) {
  tick();
  if (kept) {
    const undo = removeQuote(keptId(l));
    toast('Taken out of your quotes', { label: 'Undo', run: undo }, 'bookmark-remove');
    return;
  }
  const q = asQuote(l);
  saveQuote({ id: q.id, bookKey: q.bookKey, book: q.book, text: q.text, note: q.note, bank: l.id });
  toast('Kept in your quotes', undefined, 'bookmark');
}

/** A line as a card in StoryLines: its colour block, the line, and who wrote it in what. */
export function LineCard({ l, onPress }: { l: StoryLine; onPress: () => void }) {
  const kept = useKept(l);
  const { k, n } = blockOf({ id: keptId(l) });
  return (
    <TapCard
      onPress={onPress}
      accessibilityLabel={`“${l.line}” ${lineSource(l)}${kept ? '. Kept' : ''}. Opens it to keep or share`}
      style={{ borderRadius: R.hero, backgroundColor: k.bg, overflow: 'hidden', transform: [{ rotate: `${n % 2 ? 0.6 : -0.6}deg` }] }}>
      <View pointerEvents="none" style={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 16 }}>
        <T style={{ ...lineType(l.line, false), color: k.fg }} numberOfLines={10}>
          {`“${l.line}”`}
        </T>
        {l.gloss ? (
          <T style={{ fontFamily: fontFor(F.italic, l.gloss), fontSize: 15, lineHeight: hasTamil(l.gloss) ? 25 : 21, color: k.fg, opacity: 0.78, marginTop: 8 }} numberOfLines={3}>
            {l.gloss}
          </T>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
          <T v="metaM" color={k.fg} numberOfLines={2} style={{ flex: 1, fontFamily: fontFor(F.sansBold, lineSource(l)) }}>
            {lineSource(l)}
          </T>
          {kept ? <Icon name="bookmark" size={18} color={k.fg} filled /> : null}
        </View>
      </View>
    </TapCard>
  );
}

// ---------- The sheet a line opens in ----------

/** Over the line that greets the reader as the app opens. */
const BEGIN = 'A line to begin';

type Open = { l: StoryLine; head?: string; close?: string; key: number };
// The sheet's state: the line open, and whether it's sliding away (it stays mounted for SHEET_OUT, then goes).
let state: { open: Open | null; leaving: boolean } = { open: null, leaving: false };
let gone: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const set = (next: typeof state) => {
  state = next;
  listeners.forEach((f) => f());
};

/** Open a line to keep, share or read. `head` names why it shows ("A line to begin"); `close` is the quiet way out. */
export function openLine(l: StoryLine, head?: string, close?: string) {
  if (gone) clearTimeout(gone);
  set({ open: { l, head, close, key: Date.now() }, leaving: false });
}

function closeLine() {
  if (!state.open || state.leaving) return;
  set({ ...state, leaving: true });
  gone = setTimeout(() => set({ open: null, leaving: false }), SHEET_OUT);
}

/** Mounted once at the root, with the other sheets. */
const useLineSheet = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => state,
    () => state,
  );

/** Whether a line's sheet is up: another sheet waits for it. */
export const useLineOpen = () => !!useLineSheet().open;

export function LineSheetHost() {
  const { open: o, leaving } = useLineSheet();
  return (
    <SheetModal visible={!!o} onRequestClose={closeLine}>
      <SheetBackdrop onPress={closeLine} accessibilityLabel="Close" leaving={leaving} pointerEvents={leaving ? 'none' : 'auto'}>
        {o ? <LineSheet key={o.key} o={o} leaving={leaving} /> : null}
      </SheetBackdrop>
    </SheetModal>
  );
}

function LineSheet({ o, leaving }: { o: Open; leaving: boolean }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { l } = o;
  const kept = useKept(l);
  const story = useRef<ComponentRef<typeof View>>(null);
  const { k, n } = blockOf({ id: keptId(l) });
  const canRead = !!l.freeId && lineBook(l).source === 'free';
  // Share first shows the picture with its looks: the line's own colour and the app's look, changed before it goes.
  const [step, setStep] = useState<'line' | 'share'>('line');
  const [look, setLook] = useState<Look>(() => ({ block: n % BLOCKS.length, stage: lastStage ?? (DARK ? 'night' : 'paper') }));
  const share = async () => {
    tick();
    lastStage = look.stage;
    try {
      if (!(await shareView(story, 'Share this line'))) toast(Platform.OS === 'web' ? 'Share lines from the app on your phone' : 'This phone can’t share pictures', undefined, 'info');
    } catch {
      toast('That didn’t share. Try again?', undefined, 'info');
    }
  };
  const read = () => {
    tick();
    closeLine();
    setTimeout(() => router.push({ pathname: '/book/[id]', params: { id: l.freeId! } }), 180);
  };
  return (
    <SheetPressable leaving={leaving} style={{ backgroundColor: C.page, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, paddingTop: 10, paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 12 }}>
      {/* The picture (a cover and Sudar's painted layers) is drawn only once Share is chosen: drawn as the sheet opened,
          it cost the slide its frames, most of all as the app starts. */}
      {step === 'share' ? <LineStory l={l} view={story} look={look} /> : null}
      <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 14 }} />
      {step === 'share' ? (
        <ShareStep l={l} look={look} setLook={setLook} onShare={share} onBack={() => setStep('line')} />
      ) : (
        <>
      {o.head ? (
        <T v="label" color={C.ink2} style={{ marginBottom: 10 }}>
          {o.head}
        </T>
      ) : null}
      <View style={{ borderRadius: R.hero, backgroundColor: k.bg, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 20 }}>
        <T allowFontScaling={false} style={{ fontFamily: F.display, fontSize: 56, lineHeight: 56, height: 36, color: k.fg, marginLeft: -4 }}>
          “
        </T>
        <T style={{ ...lineType(l.line, true), color: k.fg }} accessibilityRole="text">
          {l.line}
        </T>
        {l.gloss ? (
          <T style={{ fontFamily: fontFor(F.italic, l.gloss), fontSize: 16, lineHeight: hasTamil(l.gloss) ? 27 : 23, color: k.fg, opacity: 0.8, marginTop: 10 }}>
            {l.gloss}
          </T>
        ) : null}
        <View style={{ width: 36, height: 3, borderRadius: R.pill, backgroundColor: k.fg, opacity: 0.6, marginTop: 16, marginBottom: 10 }} />
        <T v="metaM" color={k.fg} style={{ fontFamily: fontFor(F.sansBold, lineSource(l)) }}>
          {lineSource(l)}
        </T>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
        <SheetAction icon={kept ? 'bookmark' : 'bookmark-add'} filled={kept} label={kept ? 'Kept' : 'Keep'} on={kept} onPress={() => toggleKeep(l, kept)} />
        <SheetAction
          icon="ios-share"
          label="Share"
          onPress={() => {
            tick();
            setStep('share');
          }}
        />
        {canRead ? <SheetAction icon="menu-book" label="Read it" onPress={read} /> : null}
      </View>
      <Pressable
        onPress={() => {
          tick();
          closeLine();
        }}
        accessibilityRole="button"
        hitSlop={6}
        style={({ pressed }) => ({ alignSelf: 'center', minHeight: 48, paddingHorizontal: 20, justifyContent: 'center', marginTop: 6, opacity: pressed ? 0.6 : 1 })}>
        <T v="control" color={C.ink2}>
          {o.close ?? 'Close'}
        </T>
      </Pressable>
        </>
      )}
    </SheetPressable>
  );
}

const STAGES: { key: LookName; label: string }[] = [
  { key: 'paper', label: 'Paper' },
  { key: 'night', label: 'Night' },
];
const PREVIEW = 0.56;

/** Share's step in the sheet: the picture as it will go, its colour (the six quote blocks) and paper or night. */
function ShareStep({ l, look, setLook, onShare, onBack }: { l: StoryLine; look: Look; setLook: (k: Look) => void; onShare: () => void; onBack: () => void }) {
  return (
    <View>
      <T v="label" color={C.ink2} style={{ marginBottom: 12 }}>
        Share this line
      </T>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`The picture: ${l.line}`}
        style={{ alignSelf: 'center', width: 360 * PREVIEW, height: 640 * PREVIEW, borderRadius: R.md, overflow: 'hidden', borderWidth: 1, borderColor: C.outline }}>
        <View style={{ transform: [{ scale: PREVIEW }], transformOrigin: 'top left' }}>
          <LineStory l={l} look={look} shown />
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 18 }}>
        {BLOCKS.map((b, i) => {
          const on = look.block === i;
          return (
            <Tap
              key={b.bg}
              onPress={() => {
                tick();
                setLook({ ...look, block: i });
              }}
              accessibilityRole="radio"
              accessibilityLabel={`Colour ${i + 1} of ${BLOCKS.length}`}
              accessibilityState={{ selected: on }}
              hitSlop={4}
              scale={0.9}
              style={{ width: 44, height: 44, borderRadius: R.pill, borderWidth: 2, borderColor: on ? C.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 34, height: 34, borderRadius: R.pill, backgroundColor: b.bg }} />
            </Tap>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 12 }}>
        {STAGES.map((st) => (
          <Chip
            key={st.key}
            label={st.label}
            icon={st.key === 'paper' ? 'light-mode' : 'dark-mode'}
            on={look.stage === st.key}
            onPress={() => {
              tick();
              setLook({ ...look, stage: st.key });
            }}
          />
        ))}
      </View>
      <Button label="Share the picture" icon="ios-share" onPress={onShare} style={{ marginTop: 18 }} />
      <Pressable
        onPress={() => {
          tick();
          onBack();
        }}
        accessibilityRole="button"
        hitSlop={6}
        style={({ pressed }) => ({ alignSelf: 'center', minHeight: 48, paddingHorizontal: 20, justifyContent: 'center', marginTop: 6, opacity: pressed ? 0.6 : 1 })}>
        <T v="control" color={C.ink2}>
          Back to the line
        </T>
      </Pressable>
    </View>
  );
}

/** One of the sheet's three: a round icon over its word. The one that's on (Kept) is the flame's. */
function SheetAction({ icon, label, onPress, on, filled }: { icon: IconName; label: string; onPress: () => void; on?: boolean; filled?: boolean }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={on === undefined ? undefined : { selected: on }} scale={0.95} style={{ flex: 1, minHeight: 64, borderRadius: R.md, backgroundColor: on ? C.flame : C.card, borderWidth: on ? 0 : 1, borderColor: C.outline, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10 }}>
      <Icon name={icon} size={22} color={on ? C.onFlame : C.ink} filled={filled} />
      <T v="control" color={on ? C.onFlame : C.ink}>
        {label}
      </T>
    </Tap>
  );
}

// ---------- The line as a picture to share ----------

/** How a line's picture looks: one of the quote blocks' colours, on paper or at night. */
export type Look = { block: number; stage: LookName };

/** The look the reader last shared in, for this run (each line still starts in its own colour). */
let lastStage: LookName | null = null;

/** Sudar's face for a line, by its shelf: fond of a love line, proud of a brave one, and curious about the rest. */
const SUDAR_FOR: Partial<Record<StoryLine['shelf'], Mood>> = { love: 'love', family: 'love', courage: 'proud', dreams: 'glad', tamil: 'glad', books: 'listen' };

/** The words at the size their length allows on a 360 by 640 story; short lines go big, in the display serif. */
function storyType(text: string) {
  const tamil = hasTamil(text);
  const n = text.length;
  const size = tamil ? (n > 160 ? 18 : n > 90 ? 20 : n > 40 ? 23 : 27) : n > 280 ? 18 : n > 200 ? 20 : n > 130 ? 23 : n > 70 ? 27 : n > 40 ? 32 : 40;
  const display = !tamil && n <= 130;
  return {
    fontFamily: fontFor(display ? F.display : F.serif, text),
    fontSize: size,
    lineHeight: Math.round(size * (tamil ? 1.7 : display ? (size >= 40 ? 1.08 : 1.16) : 1.32)),
    letterSpacing: tamil ? 0 : display ? -0.5 : -0.15,
  };
}

/**
 * A line as a story picture (360 by 640, saved at the phone's density): the line in its colour block, as the sheet shows
 * it, over a shelf where the book's own cover stands on the app's plank with Sudar sitting beside it. Drawn out of
 * sight (`shown` puts it on screen, for a preview) and taken as a picture by `shareView`.
 */
export function LineStory({ l, view, shown, look }: { l: StoryLine; view?: RefObject<ComponentRef<typeof View> | null>; shown?: boolean; look?: Look }) {
  const { k: own } = blockOf({ id: keptId(l) });
  const k = look ? BLOCKS[look.block]! : own;
  const t = LOOKS[look?.stage ?? (DARK ? 'night' : 'paper')];
  const b = lineBook(l);
  const words = storyType(l.line);
  const by = [b.authors.split(',')[0], l.year ? String(l.year) : ''].filter(Boolean).join(' · ');
  const card = (
    <View ref={view} collapsable={false} style={{ width: 360, height: 640, backgroundColor: t.page, paddingHorizontal: 18, paddingTop: 18 }}>
      <View style={{ flex: 1, borderRadius: R.hero, backgroundColor: k.bg, paddingHorizontal: 26, paddingVertical: 24, justifyContent: 'center' }}>
        <T allowFontScaling={false} style={{ fontFamily: F.display, fontSize: 104, lineHeight: 104, height: 60, color: k.fg, marginLeft: -5 }}>
          “
        </T>
        <T allowFontScaling={false} numberOfLines={14} style={{ ...words, color: k.fg }}>
          {l.line}
        </T>
        {l.gloss ? (
          <T allowFontScaling={false} numberOfLines={5} style={{ fontFamily: fontFor(F.italic, l.gloss), fontSize: 15, lineHeight: hasTamil(l.gloss) ? 25 : 21, color: k.fg, opacity: 0.78, marginTop: 12 }}>
            {l.gloss}
          </T>
        ) : null}
        <View style={{ width: 40, height: 3, borderRadius: R.pill, backgroundColor: k.fg, opacity: 0.55, marginTop: 22, marginBottom: 12 }} />
        <T allowFontScaling={false} numberOfLines={2} style={{ fontFamily: fontFor(F.title, b.title), fontSize: 18, lineHeight: hasTamil(b.title) ? 28 : 22, color: k.fg }}>
          {b.title}
        </T>
        {by && by !== b.title ? (
          <T v="meta" allowFontScaling={false} numberOfLines={1} color={k.fg} style={{ opacity: 0.75, marginTop: 2 }}>
            {by}
          </T>
        ) : null}
      </View>
      <View style={{ height: 192, justifyContent: 'flex-end' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' }}>
          <View style={{ transform: [{ rotate: '-3deg' }], shadowColor: t.deep, shadowOpacity: 0.28, shadowRadius: 7, shadowOffset: { width: 0, height: 4 }, elevation: 7 }}>
            <RefCover b={b} width={80} flat />
          </View>
          <View style={{ marginLeft: -2, marginBottom: -5 }}>
            <Sudar size={108} mood={SUDAR_FOR[l.shelf] ?? 'curious'} lit={false} still />
          </View>
        </View>
        <View style={{ ...plankOf(t), marginHorizontal: -18 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingTop: 12, paddingBottom: 16 }}>
          <Mark size={18} />
          <T v="small" allowFontScaling={false} color={t.ink2} style={{ fontFamily: F.sansBold }}>
            StoryLines, in Story Heart
          </T>
        </View>
      </View>
    </View>
  );
  if (shown) return card;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -10000, top: 0 }}>
      {card}
    </View>
  );
}


// ---------- Lines for this reader ----------

/** The reader's own lines (from their books and writers) and the mood of their reading, kept current. */
export function useReaderLines(): { mine: StoryLine[]; mood: LineMood } {
  const { all } = useDiary();
  const s = useSettings();
  const { streak, done, daysRead } = useProgress();
  return { mine: readerLines(all, lineLangs(s)), mood: lineMood({ streak, done, daysRead }) };
}

/** Every line in the reader's languages (Tamil lines can be turned off in You). */
export function useLines(): StoryLine[] {
  const langs = lineLangs(useSettings());
  const all = storyLines();
  return langs.includes('ta') ? all : all.filter((l) => langs.includes(l.lang));
}

/** "999 lines from books, in English and Tamil" or, with Tamil lines off, "913 lines from books". */
export const linesAbout = (n: number, langs: readonly string[]) => `${n} lines from books${langs.includes('ta') ? ', in English and Tamil' : ''}`;

// ---------- Line of the day, at the top of StoryLines ----------

/** Today's line for this reader (the same all day). */
export function useLineOfTheDay(): StoryLine | null {
  const langs = lineLangs(useSettings());
  const { mine, mood } = useReaderLines();
  return lineOfTheDay(today(), langs, mine, mood);
}

/** Line of the day, at the head of StoryLines. Home keeps Today's first line instead (Inigo, 2026-12-18: two quote
 * cards on Home, with a line as the app opens as well, was one too many). */
export function LineOfTheDay({ l }: { l: StoryLine }) {
  return (
    <View style={{ marginTop: 6, marginBottom: 18 }}>
      <SectionHead title="Line of the day" sub="Chosen for you, for today" />
      <View style={{ paddingHorizontal: GUTTER, marginTop: 14 }}>
        <LineCard l={l} onPress={() => openLine(l, 'Line of the day')} />
      </View>
    </View>
  );
}

// ---------- The door from Quotes ----------

/** StoryLines from the Quotes tab: three of its blocks fanned out beside its name. */
export function StoryLinesDoor({ style }: { style?: object }) {
  const router = useRouter();
  const count = useLines().length;
  const about = linesAbout(count, lineLangs(useSettings()));
  // Three of the quote blocks, the warm ones, fanned like cards in a hand.
  const fan = [BLOCKS[4], BLOCKS[1], BLOCKS[0]];
  return (
    <Tap
      onPress={() => router.push('/story-lines')}
      accessibilityRole="button"
      accessibilityLabel={`StoryLines: ${about}, to keep and share`}
      scale={0.98}
      style={[{ marginHorizontal: GUTTER, minHeight: 84, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.outline, flexDirection: 'row', alignItems: 'center', gap: 16, paddingLeft: 18, paddingRight: 14, paddingVertical: 14 }, style]}>
      <View style={{ width: 52, height: 52 }}>
        {fan.map((b, i) => (
          <View
            key={i}
            style={{ position: 'absolute', left: i * 7, top: 6 - i * 3, width: 36, height: 44, borderRadius: R.xs, backgroundColor: b.bg, transform: [{ rotate: `${(i - 1) * 8}deg` }], alignItems: 'center', justifyContent: 'center' }}>
            {i === 2 ? (
              <T allowFontScaling={false} style={{ fontFamily: F.display, fontSize: 32, lineHeight: 38, height: 24, color: b.fg }}>
                “
              </T>
            ) : null}
          </View>
        ))}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="cardTitle">StoryLines</T>
        <T v="meta" color={C.ink2} numberOfLines={2}>
          {about}, to keep and share
        </T>
      </View>
      <Icon name="chevron-right" size={22} color={C.ink2} />
    </Tap>
  );
}

// ---------- A line as the app opens ----------

const SHOWN = 'storylines-shown';
/** This launch already had its line (or decided not to). */
let decided = false;

function shownIds(): string[] {
  try {
    const raw = storage.getItemSync(SHOWN);
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Mounted at the root: once a launch, on Home, after the splash, never over What's new or a page opened by a link. */
export function OpeningLine() {
  const s = useSettings();
  const path = usePathname();
  const [ready, setReady] = useState(false);
  // Read when the line is chosen, not a reason to choose again.
  const now = useReaderLines();
  const reader = useRef(now);
  useEffect(() => {
    reader.current = now;
  });
  // Well after Home has drawn and its numbers have rolled in, so the sheet's slide has the phone to itself.
  useEffect(() => whenShown(() => setReady(true), 1200), []);
  useEffect(() => {
    if (decided || !ready) return;
    decided = true;
    const newsWaiting = s.opened && s.seenWhatsNew < WHATS_NEW.id;
    // The New Year greeting has this opening to itself.
    if (inSeason() && !newYear.get().seen) return;
    if (!s.openingLine || newsWaiting || path !== '/') return;
    const seen = shownIds();
    const l = pickLine(`open:${Date.now()}`, { langs: lineLangs({ tamilLines: s.tamilLines }), mine: reader.current.mine, mood: reader.current.mood, avoid: new Set(seen) });
    if (!l) return;
    try {
      storage.setItemSync(SHOWN, JSON.stringify([...seen, l.id].slice(-400)));
    } catch {}
    openLine(l, BEGIN, 'On to your books');
  }, [ready, s.openingLine, s.opened, s.seenWhatsNew, s.tamilLines, path]);
  // A tapped note, the widget or a link opens its page under the line: the line makes way.
  useEffect(() => {
    if (path !== '/' && state.open?.head === BEGIN) closeLine();
  }, [path]);
  return null;
}
