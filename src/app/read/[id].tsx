// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useFonts } from 'expo-font';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { AppState, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, SlideInDown, SlideInUp, SlideOutDown, SlideOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { noteProgress } from '@/lib/articles';
import { comicPageData, findComicPages, isZipBook, onComicPage, readBookBytes, readBookParts } from '@/lib/bookFiles';
import { addBookmark, removeBookmark, useBookmarks, type Bookmark } from '@/lib/bookmarks';
import { book as findBook, canRead, comicSeries, type Book } from '@/lib/catalog';
import { entry, fromCatalog, removeQuote, saveQuote, setProgress, shelve, useDiary, type Quote } from '@/lib/diary';
import { canLookUp, lookUp, SOURCES, type Answer } from '@/lib/dictionary';
import { download, isDownloaded, removeDownload, useDownloads, whyFailed, type Failure } from '@/lib/downloads';
import { useExtraAccess } from '@/lib/extras';
import { mine, noteOpened, saveCover } from '@/lib/mybooks';
import { reportPlace } from '@/lib/serverSync';
import { notePage, readerMinutes } from '@/lib/pace';
import { positionOf, savePosition, type ComicHow } from '@/lib/positions';
import { isPlaying } from '@/lib/player';
import { sharePicture } from '@/lib/shareImage';
import { addMinutes } from '@/lib/progress';
import { setSettings, useSettings } from '@/lib/settings';
import { useMediaVolume, useVolumeKeys } from '@/lib/volumeKeys';
import { cleanWord } from '@/lib/wiktionary';
import { compareCfi, type Place, type ReaderHandle, type ReaderMessage, type TocItem } from '@/reader/bridge';
import { AloudBar, useAloud } from '@/reader/aloud';
import { ComicSheet, MarkPicture, NextIssue, PageGrid, ScrubPicture, comicPageOf, comicPlaceOf, makeThumbs, type Thumbs } from '@/reader/comic';
import { READER_FACES, readerFontCSS } from '@/reader/fonts';
import { PdfReader } from '@/reader/pdf';
import { ALL_THEMES, COMIC_LOOK, FAMILIES, HIGHLIGHTS, LEADINGS, SIZES, THEMES, chapterName, familyOf, highlightColor, pageLook, themeIdOf, themeOf, type ComicLook, type FamilyId, type HighlightId, type ReaderFace, type ThemeId, type ReaderLook, type ReaderTheme } from '@/reader/look';
import { ReaderView } from '@/reader/ReaderView';
import { SearchBar, SearchPanel, type BookSearch } from '@/reader/search';
import { BookCover } from '@/ui/books';
import { openLog } from '@/ui/log';
import { openMenu } from '@/ui/menu';
import { SheetBackdrop, SheetModal, SheetPressable, Tap, tick } from '@/ui/motion';
import { Button, Icon, RoundButton, T } from '@/ui/parts';
import { PremiumMark } from '@/ui/premium';
import { Track } from '@/ui/track';
import { PageStatus } from '@/ui/statusBar';
import { C, F, GUTTER, R, TAMIL_LEADING, fontFor, hasTamil } from '@/ui/theme';
import { toast } from '@/ui/toast';

// The reader (milestone 3): a free book, downloaded to the phone, read in pages or one long scroll. The page is quiet,
// with only the chapter at the top and the place at the foot; a tap in the middle brings the controls, taps at the
// sides turn the page (and the volume keys, on Android). Reading moves the book to Reading, keeps its place and
// progress, counts the minutes for the day and the streak, and at the end asks how it was, once. A line held down can be
// highlighted (kept in Quotes, in one of five colours, with a note) or looked up; a page can be bookmarked. The screen stays on while the reader is turning pages, and
// "min left" follows the reader's own pace.

const MARGIN = 44;
const RM = ReduceMotion.System;
/** Reading counts while the reader turned a page in the last few minutes, and the app is in front. */
const IDLE = 3 * 60_000;
/** The screen stays on this long after the last page turned, then may sleep as usual. */
const AWAKE_FOR = 5 * 60_000;
const AWAKE = 'reader';
let carrySeconds = 0;

/** A comic this large (in KB) is read while it comes, and so is one that comes page by page (its size isn't known): a small file is
 * here before its first page could be shown. */
const LARGE = 4000;

type Phase = 'getting' | 'opening' | 'reading' | 'offline' | 'failed' | 'unavailable';

export default function ReadPage() {
  const { id, at, aloud } = useLocalSearchParams<{ id: string; at?: string; aloud?: string }>();
  const b = findBook(id ?? '');
  if (!b) return <Redirect href="/" />;
  // PDFs have their own page viewer; every other kind of book opens in the reading engine.
  if (b.mine && /\.pdf$/i.test(b.file ?? '')) return <PdfReader b={b} />;
  // A key for each book: the next issue of a comic opens in the same place on the stack.
  return <Reader key={b.id} b={b} at={at} startAloud={aloud === '1'} />;
}

/** `at`: a place to open at (a highlight's CFI, from Quotes) instead of where the reader left off. `startAloud`: read it
 * aloud from the start (the book page's Listen). */
function Reader({ b, at, startAloud }: { b: Book; at?: string; startAloud?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const saved = useSettings().reader;
  // Each kind reads its own way by default: a book in pages turned sideways, an article or a web page scrolled down (as
  // Pocket and the browsers' reading views have them), a webtoon as one long strip (reader/comic.js).
  const flowing = b.kind === 'Article' || /\.(x?html?|mhtml|md|markdown)$/i.test(b.file ?? '');
  // A picture book always turns its pages: each fits the screen, so there's nothing to scroll to the next one.
  const pictures = b.kind === 'Picture book';
  const look = useMemo(() => (pictures ? { ...saved, flow: 'paginated' as const } : flowing ? { ...saved, flow: saved.articleFlow ?? ('scrolled' as const) } : saved), [saved, flowing, pictures]);
  const theme = themeOf(themeIdOf(look));
  const view = useRef<ReaderHandle>(null);
  const [phase, setPhase] = useState<Phase>(() => (isDownloaded(b.id) ? 'opening' : canRead(b) ? 'getting' : 'unavailable'));
  const [fileReady, setFileReady] = useState(() => isDownloaded(b.id));
  const [pageReady, setPageReady] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const [toc, setToc] = useState<TocItem[]>([]);
  const [chrome, setChrome] = useState(false);
  const [sheet, setSheet] = useState<null | 'contents' | 'look' | 'comic' | 'define' | 'next'>(null);
  const [answer, setAnswer] = useState<{ word: string; found: Answer | null } | null>(null);
  const [picked, setPicked] = useState<{ text: string; cfi: string } | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  /** The bookmark on the page in view, as the page reports it. */
  const [marked, setMarked] = useState<string | null>(null);
  const marks = useBookmarks(b.id);
  const ref = fromCatalog(b);
  /** A page saved from the web (Articles): read like a book, kept out of the diary. */
  const article = b.kind === 'Article';
  const highlights = useDiary()
    .quotesOf(ref.key)
    .filter((q) => !!q.cfi);
  /** The highlight whose bar is open (a quote's id): just made, or tapped on the page. */
  const [shown, setShown] = useState<string | null>(null);
  const shownQuote = highlights.find((q) => q.id === shown);
  /** The search in the book, its list open or not, and the place picked from it (stepped through from the page). */
  const [search, setSearch] = useState<BookSearch | null>(null);
  const [finding, setFinding] = useState(false);
  const [hitAt, setHitAt] = useState<number | null>(null);
  const searchId = useRef(0);
  const [comic, setComic] = useState(false);
  /** How a comic reads: pages left to right or right to left, or one long strip (webtoons). */
  const [comicHow, setComicHow] = useState<ComicHow | null>(null);
  const comicLook: ComicLook = { ...COMIC_LOOK, ...look.comic };
  /** A comic's picture reaches over the lines at the top and the foot (it's zoomed in, or tall): they step aside. */
  const [covered, setCovered] = useState(false);
  /** A comic is being read while the rest of it comes; and the page in view is one still on its way. */
  const live = useRef(false);
  /** The book's first page is on screen. */
  const drawn = useRef(false);
  const [waitingPage, setWaitingPage] = useState(false);
  const [thumbs] = useState<Thumbs>(makeThumbs);
  useEffect(() => thumbs.from((pages) => view.current?.send({ cmd: 'thumbs', pages })), [thumbs]);
  /** The issue after this one in its series. */
  const series = b.series ? comicSeries([b.lang]).find((s) => s.id === b.series) : undefined;
  const nextIssue = series?.issues[series.issues.findIndex((x) => x.id === b.id) + 1];
  /** Where the reader's pace was last measured from: foliate's minutes left, and when. */
  const anchor = useRef<{ total: number; at: number } | null>(null);
  // A pinch on the page: the type size it began at, and the size shown while the fingers move.
  const pinchFrom = useRef<number | null>(null);
  const [pinching, setPinching] = useState<number | null>(null);
  const busy = useDownloads().busy(b.id);
  const active = useRef(0);
  const started = useRef(false);
  /** Which opening is on: one overtaken by a fresh page stops, so its book never pours into the new page. */
  const run = useRef(0);
  /** A book that won't open is tried once more on a fresh page before anything is said. */
  const triedAgain = useRef(false);
  /** Pages turned since the last jump, or since the book opened. */
  const turned = useRef(0);
  // Read aloud keeps the reader awake and counting minutes, like turning pages does.
  const aloud = useAloud(view, b.lang, () => {
    active.current = Date.now();
  });

  const close = () => (router.canGoBack() ? router.back() : router.replace(`/book/${b.id}`));
  const toAsk = () => entry(ref.key)?.shelf === 'read' && !positionOf(b.id)?.askedEnd && (place?.fraction ?? 0) >= 0.985;
  const ask = () => {
    savePosition(b.id, { askedEnd: true });
    openLog(ref.key, true);
  };
  // A comic left on its last page (its own Close, or the phone's Back) is asked about then: asking the moment that page
  // came would cover it.
  const leave = useEffectEvent(() => {
    if (comic && toAsk()) setTimeout(ask, 500);
  });
  useEffect(() => () => leave(), []);

  // Get the book onto the phone first, if it isn't yet.
  const askedAgain = useRef(false);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => void (gone.current = true);
  }, []);
  const settle = (ok: boolean) => {
    if (!ok) {
      // Read this far already: the rest is asked for once more by itself before anything is said.
      if (live.current && !askedAgain.current) {
        askedAgain.current = true;
        setTimeout(() => void (gone.current || download(b).then(settle)), 3000);
        return;
      }
      return setPhase('offline');
    }
    setFileReady(true);
    if (!live.current) setPhase('opening');
  };
  const settleLater = useEffectEvent(settle);
  useEffect(() => {
    if (!isDownloaded(b.id) && canRead(b)) download(b).then((ok) => settleLater(ok));
  }, [b]);
  // A fresh page opens the book again, at the reader's place.
  const reopen = () => {
    run.current++;
    started.current = false;
    live.current = false;
    drawn.current = false;
    setWaitingPage(false);
    setPageReady(false);
    setPhase('opening');
  };
  const failed = () => {
    if (triedAgain.current) return setPhase('failed');
    triedAgain.current = true;
    reopen();
    view.current?.reload();
  };
  const retry = () => {
    // The reader's own file is the only copy: never removed to try again, only opened again on a fresh page.
    if (b.mine) {
      reopen();
      view.current?.reload();
      return;
    }
    if (!canRead(b)) return;
    // A book that came down but wouldn't open is fetched again.
    if (phase === 'failed') {
      removeDownload(b.id);
      setFileReady(false);
      reopen();
      view.current?.reload();
    }
    // Its first pages are here to go on with while the rest is asked for.
    setPhase(live.current ? 'reading' : 'getting');
    askedAgain.current = false;
    download(b).then(settle);
  };

  /** Where to open: the place asked for, or the reader's own. A book read again ("Read it again" put it back at the start)
   * opens at the beginning, and may ask again at the end. */
  const startAt = () => {
    const e = entry(ref.key);
    const pos = positionOf(b.id);
    const again = e?.shelf === 'reading' && e.percent === 0 && (pos?.fraction ?? 0) > 0.9;
    if (again) savePosition(b.id, { cfi: '', fraction: 0, askedEnd: false });
    return { cfi: at || (again ? '' : pos?.cfi || ''), how: pos?.comic };
  };

  // A large comic opens as soon as the page it opens at is here, with the one after it; the rest follow while it's read.
  // One already on the phone opens the same way (on its second try, whole).
  useEffect(() => {
    const h = view.current;
    const count = b.pageCount ?? 0;
    if (!pageReady || !h || started.current || !b.series || !count || (b.epub && (b.size ?? 0) < LARGE)) return;
    if (fileReady && (triedAgain.current || !findComicPages(b.id, count))) return;
    const turn = ++run.current;
    const on = () => run.current === turn;
    const { cfi, how } = startAt();
    const first = Math.min(cfi ? comicPageOf(cfi) : 0, count - 1);
    const here = new Set<number | 'panels'>();
    const sent = new Set<number | 'panels'>();
    let busySending = false;
    const send = async () => {
      if (busySending) return;
      busySending = true;
      try {
        if (!started.current) {
          if (!here.has(first) || !here.has(Math.min(first + 1, count - 1))) return;
          started.current = true;
          live.current = true;
          h.send({ cmd: 'look', look: pageLook(look, MARGIN) });
          h.send({ cmd: 'open', name: `${b.id}.cbz`, count, cfi, comic: how, comicLook });
        }
        // The page being read and the one after it, then the rest once that page is on screen (they'd hold it up): the
        // pages ahead before those behind, with a breath between two so a turn stays smooth.
        const turnOf = (p: number | 'panels') => (p === 'panels' ? 1.5 : p >= first ? p - first : p + count);
        for (;;) {
          const next = [...here].filter((p) => !sent.has(p)).sort((p, q) => turnOf(p) - turnOf(q))[0];
          if (next === undefined || !on()) return;
          if (turnOf(next) > 1) {
            for (let i = 0; i < 40 && !drawn.current && on(); i++) await new Promise((r) => setTimeout(r, 100));
            if (!on()) return;
          }
          sent.add(next);
          const data = comicPageData(b.id, next);
          // Not to be read just now: it lands again from its other home.
          if (!data) {
            sent.delete(next);
            here.delete(next);
          } else h.send(next === 'panels' ? { cmd: 'panels', data } : { cmd: 'page', page: next, data });
          await new Promise((r) => setTimeout(r, 16));
        }
      } finally {
        busySending = false;
      }
    };
    const stop = onComicPage(b.id, (p) => {
      here.add(p);
      void send();
    });
    // Once the whole file is here this ends; what had landed and wasn't handed over yet still is.
    return stop;
    // Begun once a page is ready for it, like the opening below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageReady, fileReady, b.id]);

  // Hand the page its fonts, look and the book, once both are ready.
  useEffect(() => {
    const h = view.current;
    if (!pageReady || !fileReady || !h || started.current) return;
    started.current = true;
    const turn = ++run.current;
    const on = () => run.current === turn;
    (async () => {
      if (!(await sendFonts(h, familyOf(look), on))) return;
      h.send({ cmd: 'look', look: pageLook(look, MARGIN) });
      const { cfi, how } = startAt();
      // A Tamil Wikisource book put together on the phone is a page of HTML, kept under the same name as an EPUB.
      const kind = (zip: boolean) => b.file ?? `${b.id}.${zip ? 'epub' : 'html'}`;
      const meta = !!b.mine && !article && !mine(b.id)?.known;
      if (Platform.OS === 'web') {
        const bytes = await readBookBytes(b.id);
        if (!bytes) return setPhase('failed');
        const head = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
        const name = kind(head[0] === 0x50 && head[1] === 0x4b);
        h.send({ cmd: 'open', name, bytes, cfi, meta, comic: how, comicLook });
      } else {
        const name = kind(isZipBook(b.id));
        await readBookParts(b.id, (p) => on() && h.part(p));
        if (!on()) return;
        h.send({ cmd: 'open', name, cfi, meta, comic: how, comicLook });
      }
    })().catch(() => on() && failed());
    // The look is sent again whenever it changes (below); this runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageReady, fileReady, b.id]);

  // A typeface's files go to the page the first time it's chosen, before the look that asks for it. `access`: Reader+'s
  // pages and typefaces come and go with Premium.
  const access = useExtraAccess();
  const family = useRef(familyOf(look));
  useEffect(() => {
    const h = view.current;
    if (phase !== 'reading' || !h) return;
    let live = true;
    const next = familyOf(look);
    const show = () => h.send({ cmd: 'look', look: pageLook(look, MARGIN) });
    if (next === family.current) show();
    else
      void sendFonts(h, next, () => live).then((sent) => {
        if (!sent) return;
        family.current = next;
        show();
      });
    return () => {
      live = false;
    };
  }, [look, phase, access]);

  // The page knows the book's bookmarks, to say whether the page in view holds one.
  useEffect(() => {
    if (phase === 'reading') view.current?.send({ cmd: 'marks', marks: marks.map((m) => m.cfi) });
  }, [marks, phase]);

  // The page draws the book's highlights in their colours; sent again whenever one is made, recoloured or removed.
  const hlKey = highlights.map((q) => `${q.cfi}=${q.color ?? ''}`).join('|');
  useEffect(() => {
    if (phase === 'reading') view.current?.send({ cmd: 'highlights', list: highlights.map((q) => ({ cfi: q.cfi, color: highlightColor(q.color) })) });
    // hlKey stands for the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hlKey, phase]);

  // The screen stays on while the reader is reading, and may sleep a few minutes after the last page turned.
  useEffect(() => {
    if (phase !== 'reading') return;
    let awake = false;
    const set = (on: boolean) => {
      if (on === awake) return;
      awake = on;
      (on ? activateKeepAwakeAsync(AWAKE) : deactivateKeepAwake(AWAKE)).catch(() => {});
    };
    set(true);
    const t = setInterval(() => set(Date.now() - active.current < AWAKE_FOR), 5000);
    return () => {
      clearInterval(t);
      set(false);
    };
  }, [phase]);

  // Volume down turns forward and volume up back, while no sheet is open (there the keys change the volume). While the
  // book is read aloud they are the voice's volume, as in any player.
  useVolumeKeys(phase === 'reading' && !sheet && !finding && !aloud.on && look.volumeKeys, (key) => {
    active.current = Date.now();
    view.current?.send({ cmd: key });
  });
  useMediaVolume(aloud.on);

  // Minutes read: counted in five-second steps while the reader is turning pages, added to the day a minute at a time.
  useEffect(() => {
    const t = setInterval(() => {
      if (phase !== 'reading' || AppState.currentState !== 'active' || Date.now() - active.current > IDLE) return;
      // Something playing counts the same minutes itself: reading along to an audiobook is one minute, not two.
      if (isPlaying()) return;
      carrySeconds += 5;
      if (carrySeconds >= 60) {
        const m = Math.floor(carrySeconds / 60);
        carrySeconds -= m * 60;
        addMinutes(m);
      }
    }, 5000);
    return () => clearInterval(t);
  }, [phase]);

  /** `page`: a comic's page held, which two side by side or a strip may show beside the one in view. */
  const toggleMark = (page?: number) => {
    if (!place) return;
    tick();
    active.current = Date.now();
    if (marked) {
      removeBookmark(b.id, marked);
      setMarked(null);
      return toast('Bookmark removed', undefined, 'bookmark');
    }
    const cfi = page == null ? place.cfi : comicPlaceOf(page);
    addBookmark(b.id, { cfi, fraction: page == null || !place.section ? place.fraction : (page + 1) / place.section.total, chapter: place.chapter || undefined, excerpt: place.excerpt || undefined });
    setMarked(cfi);
    toast('Bookmarked', undefined, 'bookmark');
  };

  /** Read the comic another way, from the page it's on; kept for this book (and synced with its place). */
  const readAs = (how: ComicHow) => {
    tick();
    setComicHow(how);
    savePosition(b.id, { comic: how });
    if (how.strip) setCovered(false);
    view.current?.send({ cmd: 'comic', dir: how.dir, strip: how.strip, look: comicLook });
  };
  /** Show every comic another way (its panels, margins, width, picture), kept for the next one too. */
  const setComicLook = (patch: Partial<ComicLook>) => {
    const next = { ...comicLook, ...patch };
    setLook({ comic: next });
    if (comicHow) view.current?.send({ cmd: 'comic', dir: comicHow.dir, strip: comicHow.strip, look: next });
  };

  const setLook = (patch: Partial<ReaderLook>) => {
    tick();
    // An article's pages-or-scroll is kept apart from books'.
    const { flow, ...rest } = patch;
    setSettings({ reader: { ...saved, ...rest, ...(flow ? (flowing ? { articleFlow: flow } : { flow }) : {}) } });
  };

  const onMessage = (m: ReaderMessage) => {
    switch (m.type) {
      case 'ready':
        return setPageReady(true);
      case 'gone':
        return reopen();
      case 'opened': {
        triedAgain.current = false;
        setToc(m.toc);
        setComic(!!m.comic);
        setComicHow(m.comicDir ? { dir: m.comicDir === 'rtl' ? 'rtl' : 'ltr', strip: !!m.comicStrip } : null);
        setPhase('reading');
        active.current = Date.now();
        const e = entry(ref.key);
        // A saved article isn't a book of the diary: it keeps its own place in Articles.
        if (!article && (!e || e.shelf === 'want')) shelve(ref, 'reading');
        if (startAloud) setTimeout(() => void aloud.start(), 600);
        return;
      }
      case 'relocate': {
        drawn.current = true;
        const p = { ...m, chapter: chapterName(m.chapter) };
        // A turned page closes an open highlight; Android's WebView also reports the same place again after a tap
        // (it nudges the scroll), which must not.
        if (p.cfi !== place?.cfi) setShown(null);
        setPlace(p);
        setScrub(null);
        // Pages turned since the last jump (the same place told again is neither).
        if (m.jumped) turned.current = 0;
        else if (p.cfi !== place?.cfi) turned.current += 1;
        setMarked(m.marked ?? null);
        active.current = Date.now();
        // The reader's pace: how far foliate's estimate of time left moved down while they read. Steps under two
        // seconds (a scroll) are added up until there's enough to measure; going back starts afresh.
        // A comic's pictures say nothing of how fast the reader reads.
        if (m.left && !comic) {
          const now = Date.now();
          const a = anchor.current;
          if (!a || m.left.total > a.total) anchor.current = { total: m.left.total, at: now };
          else if (now - a.at >= 2000) {
            notePage(a.total - m.left.total, now - a.at);
            anchor.current = { total: m.left.total, at: now };
          }
        }
        savePosition(b.id, { cfi: p.cfi, fraction: p.fraction, chapter: p.chapter });
        if (article) return noteProgress(b.id, p.fraction);
        if (b.mine) reportPlace(b.id, p.section?.current);
        const e = entry(ref.key);
        if (!e || e.shelf !== 'reading') return;
        // The last page, or the last pages of notes and colophon after the story, finish the book. A short document is
        // only a few locations long, so there only its real last page counts (`fraction` is where the page ends).
        const atEnd = p.fraction >= 0.985 || (!!p.location && p.location.total >= 40 && p.location.next >= p.location.total - 1);
        // Jumped to the back (a note's link, the last line of Contents) isn't reading to the end: that takes the book's
        // very last page, or a few pages turned from where the jump landed.
        const readThere = turned.current >= 3 || (turned.current > 0 && p.fraction >= 0.999);
        // Far from the end again, a book once asked about may ask when it's really finished.
        if (p.fraction < 0.9 && positionOf(b.id)?.askedEnd) savePosition(b.id, { askedEnd: false });
        if (!atEnd || !readThere) return setProgress(ref.key, { percent: Math.min(0.99, p.fraction) });
        if (positionOf(b.id)?.askedEnd) return;
        // A comic's last page is there to be read first: it asks on the turn past it, or as the book closes.
        if (comic) return setProgress(ref.key, { percent: 1 });
        savePosition(b.id, { askedEnd: true });
        setProgress(ref.key, { percent: 1 });
        setTimeout(() => openLog(ref.key, true), 400);
        return;
      }
      case 'pinch': {
        active.current = Date.now();
        const from = pinchFrom.current ?? look.size;
        pinchFrom.current = from;
        const wanted = from * m.scale;
        const size = SIZES.reduce((a, s) => (Math.abs(s - wanted) < Math.abs(a - wanted) ? s : a), SIZES[0]!);
        if (m.done) {
          pinchFrom.current = null;
          setPinching(null);
          if (size !== look.size) setSettings({ reader: { ...look, size } });
          return;
        }
        // A light tick at each size passed, as a dial has.
        if (size !== (pinching ?? from)) tick();
        return setPinching(size);
      }
      case 'marked':
        return setMarked(m.cfi);
      case 'comic':
        return setComicHow({ dir: m.dir, strip: m.strip });
      case 'thumb':
        return thumbs.got(m.page, m);
      case 'coming':
        return setWaitingPage(m.on);
      case 'covered':
        return setCovered(m.on);
      case 'hold': {
        tick();
        active.current = Date.now();
        return openMenu(`Page ${m.page + 1}`, [
          { icon: 'ios-share', label: 'Share this page', onPress: () => view.current?.send({ cmd: 'picture', page: m.page, credit: [b.title, b.author].filter(Boolean).join(' · ') }) },
          { icon: marked ? 'bookmark-remove' : 'bookmark-add', label: marked ? 'Remove the bookmark' : 'Bookmark this page', onPress: () => toggleMark(m.page) },
          ...(comicHow?.strip ? [] : [{ icon: comicLook.panels ? ('auto-stories' as const) : ('apps' as const), label: comicLook.panels ? 'Read whole pages' : 'Read panel by panel', onPress: () => setComicLook({ panels: !comicLook.panels }) }]),
        ]);
      }
      case 'picture':
        return void sharePicture(m.uri, b.title).then((ok) => (ok ? null : toast('This phone can’t share pictures', undefined, 'image-not-supported')));
      case 'end':
        tick();
        active.current = Date.now();
        if (nextIssue) return setSheet('next');
        if (toAsk()) return ask();
        return setChrome(true);
      case 'tap':
        tick();
        active.current = Date.now();
        // A tap away from an open highlight closes it first.
        if (shown) return setShown(null);
        // The place bar shows a comic's pages as it moves: made ready as the controls come.
        if (comic && !chrome && place?.section) thumbs.want([place.section.current], place.section.total);
        return setChrome((c) => !c);
      case 'selection':
        if (m.text) setShown(null);
        return setPicked(m.text ? { text: m.text, cfi: m.cfi } : null);
      case 'highlight': {
        const q = highlights.find((h) => h.cfi === m.cfi);
        if (!q) return;
        tick();
        active.current = Date.now();
        setChrome(false);
        return setShown(q.id);
      }
      case 'searching':
        return setSearch((s) => (s && s.id === m.id ? { ...s, progress: m.progress } : s));
      case 'found':
        return setSearch((s) => (s && s.id === m.id ? { ...s, hits: [...s.hits, ...m.items.map((h) => ({ ...h, chapter: chapterName(m.label) }))] } : s));
      case 'searched':
        return setSearch((s) => (s && s.id === m.id ? { ...s, progress: 1, done: true, more: m.more } : s));
      case 'meta': {
        noteOpened(b.id, { title: m.title, author: m.author, lang: m.lang, cover: m.cover ? saveCover(b.id, m.cover) : undefined });
        // The diary takes the book's own title and author in place of the file's name.
        const now = findBook(b.id);
        const e = entry(ref.key);
        if (now && e) shelve(fromCatalog(now), e.shelf);
        return;
      }
      case 'aloud':
      case 'aloud-end':
        return aloud.onPage(m);
      case 'error':
        if (m.what === 'open') failed();
        if (m.what.startsWith('aloud')) aloud.stop();
        if (m.what === 'search') setSearch((s) => (s ? { ...s, done: true } : s));
        return;
    }
  };

  // Highlighting keeps the line in Quotes, in the colour used last, and opens its bar to change the colour or add a note.
  const keep = () => {
    if (!picked) return;
    tick();
    const q = saveQuote({ bookKey: ref.key, book: ref, text: picked.text, page: place?.chapter || undefined, cfi: picked.cfi || undefined, color: look.highlight });
    view.current?.send({ cmd: 'deselect' });
    setPicked(null);
    // The bar that opens on a new highlight shows it was kept; a line with no place (rare) says so in a toast.
    if (q.cfi) setShown(q.id);
    else toast('Kept in Quotes', undefined, 'format-quote');
  };

  const recolour = (q: Quote, color: HighlightId) => {
    tick();
    saveQuote({ ...q, color });
    if (look.highlight !== color) setSettings({ reader: { ...look, highlight: color } });
  };

  const unhighlight = (q: Quote) => {
    tick();
    setShown(null);
    const undo = removeQuote(q.id);
    toast('Highlight removed', { label: 'Undo', run: undo }, 'delete');
  };

  const noteOn = (q: Quote) => {
    tick();
    setShown(null);
    router.push({ pathname: '/quote', params: { id: q.id, focus: 'note', from: 'reader' } });
  };

  const define = () => {
    if (!picked) return;
    tick();
    const word = picked.text;
    setAnswer({ word, found: null });
    setSheet('define');
    lookUp(word).then((found) => setAnswer((a) => (a?.word === word ? { word, found } : a)));
  };

  const go = (target: string) => {
    setSheet(null);
    setChrome(false);
    active.current = Date.now();
    view.current?.send({ cmd: 'go', target });
  };

  // Search: each new query replaces the last (the page stops the old pass); a picked place goes there and leaves the
  // bar to step through the rest.
  const find = (query: string) => {
    setHitAt(null);
    if (!query) {
      setSearch(null);
      return view.current?.send({ cmd: 'clear-search' });
    }
    const id = ++searchId.current;
    setSearch({ id, query, hits: [], progress: 0, done: false, more: false });
    view.current?.send({ cmd: 'search', id, query });
  };
  const goHit = (i: number) => {
    const h = search?.hits[i];
    if (!h) return;
    tick();
    setHitAt(i);
    setFinding(false);
    setChrome(false);
    setShown(null);
    active.current = Date.now();
    view.current?.send({ cmd: 'go', target: h.cfi });
  };
  const endSearch = () => {
    tick();
    setHitAt(null);
    setSearch(null);
    view.current?.send({ cmd: 'clear-search' });
  };
  const openSearch = () => {
    tick();
    setChrome(false);
    setFinding(true);
  };

  // A comic goes by pages: its "chapters" are image files, whose names mean nothing to the reader.
  const page = comic && place?.section ? place.section : null;
  // Two pages side by side count to the second.
  const upTo = page && place ? Math.max(page.current + 1, comicHow?.strip ? 0 : Math.round(place.fraction * page.total)) : 0;
  const pageLine = page ? (upTo > page.current + 1 ? `Pages ${page.current + 1} and ${upTo} of ${page.total}` : `Page ${page.current + 1} of ${page.total}`) : '';
  /** The comic's page under the finger on the place bar. */
  const scrubPage = page && scrub != null ? Math.max(0, Math.min(page.total - 1, Math.ceil(scrub * page.total - 0.001) - 1)) : null;
  const toGo = page ? page.total - (scrubPage != null ? scrubPage + 1 : upTo) : 0;
  // Counted down, as Home and the shelves do (`percentOf`), and whole on the last page.
  const through = scrub ?? place?.fraction ?? positionOf(b.id)?.fraction ?? 0;
  const pct = page && scrub == null ? Math.round((upTo / Math.max(1, page.total)) * 100) : through > 0.995 ? 100 : Math.floor(through * 100);
  const chapterShown = comic ? '' : place?.chapter;
  // Under half a minute left, the chapter is ending: say nothing rather than "1 min".
  const ahead = article ? place?.left?.total : place?.left?.section;
  const inChapter = ahead ? readerMinutes(ahead) : 0;
  const left = inChapter >= 0.5 ? Math.max(1, Math.round(inChapter)) : null;
  const reading = phase === 'reading';

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <PageStatus look={theme.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, marginTop: insets.top, marginBottom: insets.bottom }}>
        <ReaderView ref={view} onMessage={onMessage} background={theme.bg} />
        {/* A strip fills the screen, as webtoon apps have it: its page and place show with the controls. */}
        {reading && !comicHow?.strip && !(comic && covered) ? (
          <>
            {/* Solid, so text scrolled under them (Scroll) never shows through the chapter's name or the time left. */}
            <View pointerEvents="none" style={[styles.quiet, { top: 0, height: MARGIN, backgroundColor: theme.bg }]}>
              <T v="small" color={theme.mute} numberOfLines={1} style={{ maxWidth: '70%' }}>
                {chapterShown || b.title}
              </T>
              {marked ? (
                <View style={{ position: 'absolute', right: GUTTER, top: 0, height: MARGIN, justifyContent: 'center' }} accessibilityLabel="This page is bookmarked">
                  <Icon name="bookmark" size={18} color={theme.fg} filled />
                </View>
              ) : null}
            </View>
            <View pointerEvents="none" style={[styles.quiet, { bottom: 0, height: MARGIN, backgroundColor: theme.bg, justifyContent: 'space-between', flexDirection: 'row', paddingHorizontal: GUTTER + 2 }]}>
              <T v="small" color={theme.mute}>
                {page ? pageLine : left ? (article ? `${left} min left` : `${left} min left in chapter`) : ''}
              </T>
              <T v="small" color={theme.mute}>
                {`${pct}%`}
              </T>
            </View>
          </>
        ) : null}
        {reading && waitingPage ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingHorizontal: GUTTER * 2 }]}>
            <T v="body" color={theme.mute} style={{ textAlign: 'center', alignSelf: 'stretch' }} accessibilityLiveRegion="polite">
              This page is on its way
            </T>
            <GettingBar part={busy} theme={theme} />
          </View>
        ) : null}
      </View>

      {!reading ? <Waiting b={b} theme={theme} phase={phase} part={busy} onRetry={retry} onClose={close} /> : null}

      {reading && chrome ? (
        <>
          <Animated.View entering={SlideInUp.duration(220).reduceMotion(RM)} exiting={SlideOutUp.duration(180).reduceMotion(RM)} style={[styles.top, { paddingTop: insets.top + 8, backgroundColor: theme.bar, borderBottomColor: theme.line }]}>
            <RoundButton name="close" label="Close the book" tone={{ bg: theme.bar, fg: theme.fg, line: theme.line }} onPress={close} />
            <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }}>
              <T v="label" color={theme.fg} numberOfLines={1}>
                {b.roman ?? b.title}
              </T>
              {(b.authorRoman ?? b.author) ? (
                <T v="meta" color={theme.mute} numberOfLines={1}>
                  {b.authorRoman ?? b.author}
                </T>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {comic ? null : <RoundButton name="search" label="Search in this book" tone={{ bg: theme.bar, fg: theme.fg, line: theme.line }} onPress={openSearch} />}
              <RoundButton name={marked ? 'bookmark' : 'bookmark-border'} filled={!!marked} label={marked ? 'Remove the bookmark' : 'Bookmark this page'} tone={{ bg: theme.bar, fg: theme.fg, line: theme.line }} onPress={() => toggleMark()} />
              <RoundButton name="format-list-bulleted" label={comic ? 'Pages and bookmarks' : 'Contents and bookmarks'} tone={{ bg: theme.bar, fg: theme.fg, line: theme.line }} onPress={() => setSheet('contents')} />
              {comicHow ? (
                <RoundButton name="view-day" label="How it reads" tone={{ bg: theme.bar, fg: theme.fg, line: theme.line }} onPress={() => setSheet('comic')} />
              ) : (
                <RoundButton name="text-fields" label="Type and page" tone={{ bg: theme.bar, fg: theme.fg, line: theme.line }} onPress={() => setSheet('look')} />
              )}
            </View>
          </Animated.View>
          <Animated.View entering={SlideInDown.duration(220).reduceMotion(RM)} exiting={SlideOutDown.duration(180).reduceMotion(RM)} style={[styles.bottom, { paddingBottom: insets.bottom + 14, backgroundColor: theme.bar, borderTopColor: theme.line }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <T v="metaM" color={theme.fg} numberOfLines={1} style={{ flex: 1 }}>
                {(page ? (scrubPage != null ? `Page ${scrubPage + 1} of ${page.total}` : pageLine) : chapterShown) || ' '}
              </T>
              <T color={theme.fg} style={{ fontFamily: F.display, fontSize: 27, lineHeight: 30, letterSpacing: -0.5, marginLeft: 12 }}>
                {`${pct}%`}
              </T>
            </View>
            <Track
              value={scrub ?? place?.fraction ?? 0}
              label="Place in the book"
              step={0.02}
              look={{ rail: theme.line, fill: C.flame, ring: theme.bar, thick: 4, knob: 20 }}
              onMove={(v) => {
                setScrub(v);
                if (!page) return;
                thumbs.want([Math.max(0, Math.min(page.total - 1, Math.ceil(v * page.total - 0.001) - 1))], page.total);
              }}
              onDone={(v) => {
                // The jump is shown at once; the page's own report of where it landed clears it.
                setScrub(v);
                active.current = Date.now();
                view.current?.send({ cmd: 'fraction', value: v });
              }}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <T v="meta" color={theme.mute} style={{ flex: 1 }}>
                {page ? (toGo > 0 ? `${toGo} ${toGo === 1 ? 'page' : 'pages'} to go` : 'The last page') : (place?.fraction ?? 0) > 0.995 ? 'The last page' : place?.left?.total ? `About ${hours(readerMinutes(place.left.total))} left${article ? '' : ' in the book'}` : ' '}
              </T>
              {!aloud.on && !comic && !b.wordless ? (
                <Tap
                  onPress={() => {
                    tick();
                    setChrome(false);
                    void aloud.start();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Read aloud from this page"
                  scale={0.95}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 16, borderRadius: R.pill, backgroundColor: C.flame }}>
                  <Icon name="record-voice-over" size={18} color={C.onFlame} />
                  <T v="control" color={C.onFlame}>
                    Read aloud
                  </T>
                </Tap>
              ) : null}
              {comicHow && !comicHow.strip ? (
                <Tap
                  onPress={() => {
                    setChrome(false);
                    setComicLook({ panels: !comicLook.panels });
                  }}
                  accessibilityRole="button"
                  scale={0.95}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 16, borderRadius: R.pill, backgroundColor: C.flame }}>
                  <Icon name={comicLook.panels ? 'auto-stories' : 'apps'} size={18} color={C.onFlame} />
                  <T v="control" color={C.onFlame}>
                    {comicLook.panels ? 'Whole pages' : 'Panel by panel'}
                  </T>
                </Tap>
              ) : null}
            </View>
          </Animated.View>
        </>
      ) : null}

      {reading && chrome && scrubPage != null ? (
        <Animated.View pointerEvents="none" entering={FadeIn.duration(120).reduceMotion(RM)} exiting={FadeOut.duration(160).reduceMotion(RM)} style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 168, alignItems: 'center' }}>
          <ScrubPicture thumbs={thumbs} page={scrubPage} theme={theme} />
        </Animated.View>
      ) : null}

      {pinching != null ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 56, left: 0, right: 0, alignItems: 'center' }}>
          <View accessibilityLiveRegion="polite" style={{ minHeight: 48, borderRadius: R.pill, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.fg }}>
            <T style={{ fontFamily: F.serif, fontSize: Math.min(34, pinching * 1.1), lineHeight: Math.min(40, pinching * 1.3), color: theme.bg }}>Aa</T>
            <T v="label" color={theme.bg}>
              {`Type size ${SIZES.indexOf(pinching) + 1} of ${SIZES.length}`}
            </T>
          </View>
        </View>
      ) : null}

      {/* While it reads aloud its bar stays: a highlight's or a pick's buttons sit above it. */}
      {reading && aloud.on ? (
        <Animated.View entering={FadeIn.duration(160).reduceMotion(RM)} exiting={FadeOut.duration(120).reduceMotion(RM)} style={[styles.keep, { bottom: insets.bottom + (chrome ? 150 : 56) }]}>
          <AloudBar aloud={aloud} theme={theme} />
        </Animated.View>
      ) : null}

      {reading && !aloud.on && search && hitAt != null && search.hits.length > 0 && !shownQuote && !picked && !chrome ? (
        <Animated.View entering={FadeIn.duration(160).reduceMotion(RM)} exiting={FadeOut.duration(120).reduceMotion(RM)} style={[styles.keep, { bottom: insets.bottom + 56 }]}>
          <SearchBar theme={theme} at={hitAt} count={search.hits.length} onStep={(by) => goHit(hitAt + by)} onList={openSearch} onDone={endSearch} />
        </Animated.View>
      ) : null}

      {reading && shownQuote && !picked ? (
        <Animated.View entering={FadeIn.duration(160).reduceMotion(RM)} exiting={FadeOut.duration(120).reduceMotion(RM)} style={[styles.keep, { bottom: insets.bottom + (aloud.on ? (chrome ? 150 : 56) + 66 : 56) }]}>
          <HighlightBar q={shownQuote} theme={theme} onColour={(c) => recolour(shownQuote, c)} onNote={() => noteOn(shownQuote)} onRemove={() => unhighlight(shownQuote)} />
        </Animated.View>
      ) : null}

      {reading && picked ? (
        <Animated.View entering={FadeIn.duration(160).reduceMotion(RM)} exiting={FadeOut.duration(120).reduceMotion(RM)} style={[styles.keep, { bottom: insets.bottom + (chrome ? 150 : 56) + (aloud.on ? 66 : 0) }]}>
          {canLookUp(picked.text) ? (
            <Tap onPress={define} accessibilityRole="button" accessibilityLabel="Look up this word" scale={0.96} style={[styles.keepButton, { backgroundColor: theme.bar, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.line }]}>
              <Icon name="menu-book" color={theme.fg} size={20} />
              <T v="label" color={theme.fg}>
                Look up
              </T>
            </Tap>
          ) : null}
          <Tap onPress={keep} accessibilityRole="button" accessibilityLabel="Highlight this line and keep it in Quotes" scale={0.96} style={styles.keepButton}>
            <View style={{ width: 14, height: 14, borderRadius: R.pill, backgroundColor: highlightColor(look.highlight) }} />
            <T v="label" color={C.onFlame}>
              Highlight
            </T>
          </Tap>
        </Animated.View>
      ) : null}

      <Modal visible={finding} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setFinding(false)}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <SearchPanel theme={theme} search={search} onQuery={find} onPick={goHit} onClose={() => setFinding(false)} />
      </Modal>

      <SheetModal visible={!!sheet} onRequestClose={() => setSheet(null)}>
        <SheetBackdrop onPress={() => setSheet(null)} accessibilityLabel="Close">
          <SheetPressable style={{ backgroundColor: theme.bar, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, maxHeight: '82%', paddingBottom: insets.bottom + 16 }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: R.pill, backgroundColor: theme.line, marginTop: 10, marginBottom: 14 }} />
            {sheet === 'contents' ? (
              <Contents toc={toc} marks={marks} highlights={highlights} theme={theme} current={place?.chapter} comic={page ? { total: page.total, current: page.current, thumbs } : undefined} name={chapterName} onPick={go} onRemove={(cfi) => removeBookmark(b.id, cfi)} />
            ) : sheet === 'look' ? (
              <LookSheet look={look} theme={theme} setLook={setLook} turns={!pictures} />
            ) : sheet === 'comic' && comicHow ? (
              <ComicSheet how={comicHow} look={look} theme={theme} setLook={setLook} onPick={readAs} onComic={setComicLook} Switch={PageSwitch} />
            ) : sheet === 'next' && nextIssue && series ? (
              <NextIssue
                series={series}
                next={nextIssue}
                theme={theme}
                onRead={() => {
                  savePosition(b.id, { askedEnd: true });
                  setSheet(null);
                  router.replace(`/read/${nextIssue.id}`);
                }}
                onLog={
                  toAsk()
                    ? () => {
                        setSheet(null);
                        setTimeout(ask, 300);
                      }
                    : undefined
                }
              />
            ) : sheet === 'define' && answer ? (
              <DefineSheet word={answer.word} found={answer.found} theme={theme} />
            ) : null}
          </SheetPressable>
        </SheetBackdrop>
      </SheetModal>
    </View>
  );
}

const hours = (min: number) => (min < 60 ? `${Math.max(1, Math.round(min))} min` : `${Math.round((min / 60) * 2) / 2} hours`.replace('.5 hours', '½ hours').replace(/^1 hours/, '1 hour'));

const FAILED: Record<Failure, string> = {
  offline: 'The book didn’t download. Check your connection and try again.',
  source: 'The library that keeps this book didn’t send it just now. Try again in a while.',
  room: 'There isn’t room on the phone for this book. Free some space and try again.',
};

/** How much of a book has come. */
function GettingBar({ part, theme }: { part?: number; theme: ReaderTheme }) {
  return (
    <View style={{ marginTop: 18, width: 160, height: 4, borderRadius: R.pill, backgroundColor: theme.line, overflow: 'hidden' }}>
      <View style={{ width: `${Math.round((part ?? 0.04) * 100)}%`, height: 4, backgroundColor: theme.fg }} />
    </View>
  );
}

/** While the book comes down or opens: its cover on the page, and a plain line about what's happening. */
function Waiting({ b, theme, phase, part, onRetry, onClose }: { b: Book; theme: ReaderTheme; phase: Phase; part?: number; onRetry: () => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const line =
    phase === 'getting'
      ? part !== undefined && part > 0
        ? `Getting the book · ${Math.round(part * 100)}%`
        : 'Getting the book'
      : phase === 'opening'
        ? 'Opening'
        : phase === 'offline'
          ? FAILED[whyFailed(b.id)]
          : phase === 'failed'
            ? 'This book didn’t open. Try downloading it again.'
            : 'This book comes to the library in a later update.';
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: GUTTER * 2 }]}>
      <View style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
        <RoundButton name="close" label="Close" tone={{ bg: theme.bar, fg: theme.fg, line: theme.line }} onPress={onClose} />
      </View>
      <BookCover b={b} width={150} />
      <T v="section" color={theme.fg} style={{ marginTop: 28, textAlign: 'center', alignSelf: 'stretch' }} numberOfLines={2}>
        {b.title}
      </T>
      <T v="body" color={theme.mute} style={{ marginTop: 8, textAlign: 'center', alignSelf: 'stretch' }} accessibilityLiveRegion="polite">
        {line}
      </T>
      {phase === 'getting' ? <GettingBar part={part} theme={theme} /> : null}
      {phase === 'offline' || phase === 'failed' ? <Button label="Try again" style={{ marginTop: 22, paddingHorizontal: 28 }} onPress={onRetry} /> : null}
    </View>
  );
}

/** An open highlight: its five colours, a note, and remove. In the page's colours, like the rest of the reader. */
function HighlightBar({ q, theme, onColour, onNote, onRemove }: { q: Quote; theme: ReaderTheme; onColour: (c: HighlightId) => void; onNote: () => void; onRemove: () => void }) {
  const on = (q.color ?? 'yellow') as HighlightId;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 52, paddingHorizontal: 6, borderRadius: R.pill, backgroundColor: theme.bar, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.line }}>
      <View style={{ flexDirection: 'row' }} accessibilityRole="radiogroup" accessibilityLabel="Highlight colour">
        {HIGHLIGHTS.map((h) => (
          <Tap key={h.id} onPress={() => onColour(h.id)} accessibilityRole="radio" accessibilityState={{ checked: on === h.id }} accessibilityLabel={h.name} scale={0.9} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 28, height: 28, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: on === h.id ? theme.fg : 'transparent' }}>
              <View style={{ width: 20, height: 20, borderRadius: R.pill, backgroundColor: h.color }} />
            </View>
          </Tap>
        ))}
      </View>
      <View style={{ width: StyleSheet.hairlineWidth * 2, height: 26, backgroundColor: theme.line, marginHorizontal: 4 }} />
      <Tap onPress={onNote} accessibilityRole="button" accessibilityLabel={q.note ? 'Edit your note' : 'Add a note'} scale={0.9} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={q.note ? 'edit-note' : 'note-add'} size={22} color={theme.fg} />
      </Tap>
      <Tap onPress={onRemove} accessibilityRole="button" accessibilityLabel="Remove the highlight" scale={0.9} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="delete" size={22} color={theme.fg} />
      </Tap>
    </View>
  );
}

function Contents({
  toc,
  marks,
  highlights,
  theme,
  current,
  comic,
  name,
  onPick,
  onRemove,
}: {
  toc: TocItem[];
  marks: Bookmark[];
  highlights: Quote[];
  theme: ReaderTheme;
  current?: string;
  /** A comic: its pages stand where a book's contents do, and nothing in it can be highlighted. */
  comic?: { total: number; current: number; thumbs: Thumbs };
  name: (label: string) => string;
  onPick: (target: string) => void;
  onRemove: (cfi: string) => void;
}) {
  const [tab, setTab] = useState<'contents' | 'marks' | 'highlights'>('contents');
  const row = { paddingVertical: 13, paddingRight: GUTTER, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.line };
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 18, paddingHorizontal: GUTTER, marginBottom: 6 }} accessibilityRole="tablist">
        {(
          [
            ['contents', comic ? 'Pages' : 'Contents'],
            ['marks', marks.length ? `Bookmarks ${marks.length}` : 'Bookmarks'],
            ['highlights', highlights.length ? `Highlights ${highlights.length}` : 'Highlights'],
          ] as const
        )
          .filter(([id]) => !comic || id !== 'highlights')
          .map(([id, label]) => (
          <Tap key={id} onPress={() => setTab(id)} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} scale={0.97} style={{ paddingVertical: 4 }}>
            <T v="section" color={tab === id ? theme.fg : theme.mute} style={{ fontSize: 20, lineHeight: 24 }}>
              {label}
            </T>
          </Tap>
        ))}
      </ScrollView>
      {comic && tab === 'contents' ? <PageGrid thumbs={comic.thumbs} total={comic.total} current={comic.current} marked={new Set(marks.map((m) => comicPageOf(m.cfi)))} theme={theme} onPick={(p) => onPick(comicPlaceOf(p))} /> : null}
      <ScrollView style={comic && tab === 'contents' ? { display: 'none' } : undefined} contentContainerStyle={{ paddingBottom: 8 }}>
        {tab === 'highlights' ? (
          highlights.length ? (
            [...highlights]
              .sort((a, c) => compareCfi(a.cfi!, c.cfi!))
              .map((q) => (
                <Tap key={q.id} onPress={() => onPick(q.cfi!)} accessibilityRole="button" accessibilityLabel={`Go to “${q.text.slice(0, 80)}”`} scale={0.99} style={[row, { paddingLeft: GUTTER, alignItems: 'stretch', gap: 12 }]}>
                  <View style={{ width: 4, borderRadius: R.pill, backgroundColor: highlightColor(q.color) }} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <T color={theme.fg} numberOfLines={3} style={{ fontFamily: fontFor(F.serif, q.text), fontSize: 16, lineHeight: Math.round(23 * (hasTamil(q.text) ? TAMIL_LEADING : 1)) }}>
                      {q.text}
                    </T>
                    {q.note ? (
                      <T color={theme.mute} numberOfLines={2} style={{ fontFamily: fontFor(F.italic, q.note), fontSize: 15, lineHeight: Math.round(21 * (hasTamil(q.note) ? TAMIL_LEADING : 1)) }}>
                        {q.note}
                      </T>
                    ) : null}
                    {q.page ? (
                      <T v="small" color={theme.mute} numberOfLines={1}>
                        {q.page}
                      </T>
                    ) : null}
                  </View>
                </Tap>
              ))
          ) : (
            <T v="body" color={theme.mute} style={{ paddingHorizontal: GUTTER, paddingVertical: 12 }}>
              No highlights yet. Hold a word, drag to take in the line, then Highlight.
            </T>
          )
        ) : tab === 'contents' ? (
          toc.length ? (
            toc.map((t, i) => {
              const label = name(t.label);
              const on = !!current && (t.full ?? label) === current;
              return (
                <Tap key={`${t.href}#${i}`} onPress={() => onPick(t.href)} accessibilityRole="button" accessibilityState={{ selected: on }} scale={0.99} style={[row, { paddingLeft: GUTTER + t.depth * 16 }]}>
                  <T v={on ? 'label' : 'body'} color={theme.fg} style={{ flex: 1, fontSize: t.depth ? 15 : 16 }} numberOfLines={2}>
                    {label}
                  </T>
                  {on ? <View style={{ width: 8, height: 8, borderRadius: R.pill, backgroundColor: theme.fg }} /> : null}
                </Tap>
              );
            })
          ) : (
            <T v="body" color={theme.mute} style={{ paddingHorizontal: GUTTER, paddingVertical: 12 }}>
              This book has no contents page.
            </T>
          )
        ) : marks.length ? (
          marks.map((m) => (
            <View key={m.cfi} style={[row, { paddingLeft: GUTTER, paddingRight: 8 }]}>
              <Tap onPress={() => onPick(m.cfi)} accessibilityRole="button" accessibilityLabel={`Go to the bookmark${m.chapter ? ` in ${m.chapter}` : ''}`} scale={0.99} style={comic ? { flex: 1, gap: 14, flexDirection: 'row', alignItems: 'center' } : { flex: 1, gap: 4 }}>
                {comic ? <MarkPicture thumbs={comic.thumbs} page={comicPageOf(m.cfi)} theme={theme} /> : null}
                <T v="label" color={theme.fg} numberOfLines={1}>
                  {comic ? `Page ${comicPageOf(m.cfi) + 1}` : `${m.chapter ? `${m.chapter} · ` : ''}${Math.floor(m.fraction * 100)}%`}
                </T>
                {m.excerpt ? (
                  <T color={theme.mute} numberOfLines={2} style={{ fontFamily: fontFor(F.serif, m.excerpt), fontSize: 15, lineHeight: Math.round(21 * (hasTamil(m.excerpt) ? TAMIL_LEADING : 1)) }}>
                    {m.excerpt}
                  </T>
                ) : null}
              </Tap>
              <Tap onPress={() => onRemove(m.cfi)} accessibilityRole="button" accessibilityLabel="Remove this bookmark" scale={0.9} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={20} color={theme.mute} />
              </Tap>
            </View>
          ))
        ) : (
          <T v="body" color={theme.mute} style={{ paddingHorizontal: GUTTER, paddingVertical: 12 }}>
            No bookmarks yet. The bookmark button at the top marks the page you’re on.
          </T>
        )}
      </ScrollView>
    </>
  );
}

/** A word's meanings, in the page's colours, with where they come from. */
function DefineSheet({ word, found, theme }: { word: string; found: Answer | null; theme: ReaderTheme }) {
  const head = (w: string) => (
    <T color={theme.fg} accessibilityRole="header" style={{ fontFamily: fontFor(F.serif, w), fontSize: 27, lineHeight: Math.round(34 * (hasTamil(w) ? TAMIL_LEADING : 1)) }}>
      {w}
    </T>
  );
  if (!found || !found.defs.length)
    return (
      <View style={{ paddingHorizontal: GUTTER, paddingBottom: 12, gap: 8 }}>
        {head(cleanWord(word))}
        <T v="body" color={theme.mute} accessibilityLiveRegion="polite">
          {!found ? 'Looking it up' : found.offline ? 'Looking up this word needs the internet.' : 'This word isn’t in the dictionary.'}
        </T>
      </View>
    );
  const sources = [...new Set(found.defs.map((d) => d.source))].filter((s) => s !== 'own').map((s) => `${SOURCES[s].name}, ${SOURCES[s].licence}`);
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: 8, gap: 22 }}>
      {found.defs.map((d, i) => (
        <View key={`${d.word}#${i}`} style={{ gap: 12 }}>
          <View>
            {head(d.word)}
            {d.say ? (
              <T v="meta" color={theme.mute}>
                {`/${d.say}/`}
              </T>
            ) : null}
          </View>
          {d.meanings.map((m) => (
            <View key={m.pos} style={{ gap: 8 }}>
              {m.pos ? (
                <T v="metaM" color={theme.mute}>
                  {m.pos}
                </T>
              ) : null}
              {m.senses.map((s, n) => (
                <View key={n} style={{ flexDirection: 'row', gap: 10 }}>
                  {m.senses.length > 1 ? (
                    <T v="body" color={theme.mute} style={{ minWidth: 14 }}>
                      {`${n + 1}`}
                    </T>
                  ) : null}
                  <View style={{ flex: 1, gap: 3 }}>
                    <T v="body" color={theme.fg}>
                      {s.def}
                    </T>
                    {s.ex ? (
                      <T color={theme.mute} style={{ fontFamily: fontFor(F.italic, s.ex), fontSize: 16, lineHeight: 23 }}>
                        {s.ex}
                      </T>
                    ) : null}
                    {s.also?.length ? (
                      <T v="meta" color={theme.mute}>
                        {`Also ${s.also.join(', ')}`}
                      </T>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ))}
        </View>
      ))}
      {sources.length ? (
        <T v="small" color={theme.mute}>
          {`From ${sources.join(' and ')}`}
        </T>
      ) : null}
    </ScrollView>
  );
}

/** A small heading over each group of the sheet, quiet, in the page's own ink. */
function LookLabel({ theme, children }: { theme: ReaderTheme; children: string }) {
  return (
    <T v="metaM" color={theme.mute} style={{ marginBottom: 8 }}>
      {children}
    </T>
  );
}

/** A switch drawn in the page's ink, so it belongs to whichever page is open. */
function PageSwitch({ on, theme }: { on: boolean; theme: ReaderTheme }) {
  return (
    <View style={{ width: 46, height: 28, borderRadius: R.pill, padding: 3, backgroundColor: on ? theme.fg : theme.line, alignItems: on ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: 22, height: 22, borderRadius: R.pill, backgroundColor: on ? theme.bg : theme.bar }} />
    </View>
  );
}

/** Three lines with the chosen space between them: how the spacing looks, not a word for it. */
function Spacing({ gap, color }: { gap: number; color: string }) {
  return (
    <View style={{ gap, alignItems: 'flex-start' }}>
      {[22, 22, 14].map((w, k) => (
        <View key={k} style={{ width: w, height: 2.5, borderRadius: R.pill, backgroundColor: color }} />
      ))}
    </View>
  );
}

// Type and page, after Apple Books' Themes & Settings: a page that shows the choices as they're made, then the pages
// to read on, the size, the face, the spacing and the layout, and the two switches together.
function LookSheet({ look, theme, setLook, turns }: { look: ReaderLook; theme: ReaderTheme; setLook: (p: Partial<ReaderLook>) => void; turns: boolean }) {
  const i = SIZES.indexOf(look.size);
  const at = i < 0 ? 4 : i;
  const step = (d: number) => setLook({ size: SIZES[Math.max(0, Math.min(SIZES.length - 1, at + d))] });
  // Reader+'s pages and typefaces, for a reader who can have them: open with Premium, else tried on the page above.
  const access = useExtraAccess();
  const router = useRouter();
  const [trying, setTrying] = useState<{ theme?: ThemeId; family?: FamilyId }>({});
  useFonts(READER_FACES);
  const now = trying.theme ? themeOf(trying.theme) : themeOf(themeIdOf(look));
  const family = trying.family ?? familyOf(look);
  const pageTo = (t: ReaderTheme) => (t.plus && access !== 'open' ? setTrying((was) => ({ ...was, theme: t.id })) : (setTrying((was) => ({ ...was, theme: undefined })), setLook({ theme: t.id, themeSet: true })));
  const faceTo = (f: ReaderFace) => (f.plus && access !== 'open' ? setTrying((was) => ({ ...was, family: f.id })) : (setTrying((was) => ({ ...was, family: undefined })), setLook({ family: f.id })));
  const tried = [trying.theme && themeOf(trying.theme).name, trying.family && FAMILIES.find((f) => f.id === trying.family)?.name].filter(Boolean).join(' and ');
  const card = { borderRadius: R.card, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.line } as const;
  const choice = (on: boolean) => ({ flex: 1, minHeight: 64, borderRadius: R.md, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, borderWidth: on ? 2 : StyleSheet.hairlineWidth * 2, borderColor: on ? theme.fg : theme.line, backgroundColor: on ? theme.bg : 'transparent' });
  const faceFont = (id: FamilyId) => FAMILIES.find((f) => f.id === id)?.face ?? (id === 'sans' ? F.sans : F.serif);
  const face = faceFont(family);
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 22, paddingBottom: 8 }}>
      <T v="section" color={theme.fg} accessibilityRole="header">
        Type and page
      </T>

      {/* The page as it will read. */}
      <View style={[card, { backgroundColor: now.bg, borderColor: now.line, paddingHorizontal: 18, paddingVertical: 16, marginTop: -6 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <T color={now.mute} style={{ fontFamily: F.sans, fontSize: 13, marginBottom: 6 }}>
          Chapter 1
        </T>
        <T color={now.fg} numberOfLines={3} style={{ fontFamily: face, fontSize: Math.min(look.size, 26), lineHeight: Math.min(look.size, 26) * look.leading, textAlign: look.justify ? 'justify' : 'left' }}>
          {family === 'malar' ? 'யாதும் ஊரே யாவரும் கேளிர்; தீதும் நன்றும் பிறர்தர வாரா.' : 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.'}
        </T>
      </View>
      {tried ? (
        <Tap onPress={() => (tick(), router.push('/premium'))} accessibilityRole="button" accessibilityLabel={`${tried}: part of Premium. See what it adds`} scale={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -10 }}>
          <T v="metaM" color={theme.fg} style={{ flex: 1 }}>
            {`${tried} ${trying.theme && trying.family ? 'come' : 'comes'} with Reader+`}
          </T>
          <PremiumMark still />
        </Tap>
      ) : null}

      <View>
        <LookLabel theme={theme}>Page</LookLabel>
        {(access === 'hidden' ? [THEMES] : [ALL_THEMES.slice(0, 5), ALL_THEMES.slice(5)]).map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: row.length > 4 ? 8 : 10, marginTop: r ? 8 : 0 }}>
            {row.map((t) => {
              const on = t.id === now.id;
              return (
                <Tap key={t.id} onPress={() => pageTo(t)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${t.name}${t.plus && access !== 'open' ? ', with Premium' : ''}`} scale={0.94} style={{ flex: 1 }}>
                  <View style={{ height: 72, borderRadius: R.md, backgroundColor: t.bg, borderWidth: on ? 2.5 : StyleSheet.hairlineWidth * 2, borderColor: on ? theme.fg : theme.line, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                    <T color={t.fg} style={{ fontFamily: F.serif, fontSize: row.length > 4 ? 20 : 23, lineHeight: 26 }}>
                      Aa
                    </T>
                    <T color={t.mute} style={{ fontFamily: F.sans, fontSize: 11.5 }}>
                      {t.name}
                    </T>
                    {on ? (
                      <View style={{ position: 'absolute', top: 4, right: 4 }}>
                        <Icon name="check-circle" size={row.length > 4 ? 14 : 16} color={t.fg} filled />
                      </View>
                    ) : null}
                    {t.plus && access !== 'open' && !on ? <View style={{ position: 'absolute', top: 7, right: 7, width: 8, height: 8, borderRadius: R.pill, backgroundColor: C.premium }} /> : null}
                  </View>
                </Tap>
              );
            })}
          </View>
        ))}
      </View>

      <View>
        <LookLabel theme={theme}>{`Size · ${Math.round((look.size / 18) * 100)}%`}</LookLabel>
        <View style={[card, { flexDirection: 'row', alignItems: 'center', minHeight: 56 }]} accessibilityLiveRegion="polite">
          <Tap onPress={() => step(-1)} disabled={at === 0} accessibilityRole="button" accessibilityLabel="Smaller type" scale={0.9} style={{ width: 60, height: 56, alignItems: 'center', justifyContent: 'center', opacity: at === 0 ? 0.35 : 1 }}>
            <T color={theme.fg} style={{ fontFamily: face, fontSize: 15 }}>
              A
            </T>
          </Tap>
          {/* One dot a size, the chosen one larger and dark: where the size sits between the smallest and largest. */}
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
            {SIZES.map((z, k) => (
              <View key={z} style={{ width: k === at ? 10 : 5, height: k === at ? 10 : 5, borderRadius: R.pill, backgroundColor: k <= at ? theme.fg : theme.line }} />
            ))}
          </View>
          <Tap onPress={() => step(1)} disabled={at === SIZES.length - 1} accessibilityRole="button" accessibilityLabel="Larger type" scale={0.9} style={{ width: 60, height: 56, alignItems: 'center', justifyContent: 'center', opacity: at === SIZES.length - 1 ? 0.35 : 1 }}>
            <T color={theme.fg} style={{ fontFamily: face, fontSize: 27, lineHeight: 32 }}>
              A
            </T>
          </Tap>
        </View>
      </View>

      <View>
        <LookLabel theme={theme}>Typeface</LookLabel>
        {[FAMILIES.filter((f) => !f.plus), ...(access === 'hidden' ? [] : [FAMILIES.filter((f) => f.plus)])].map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: 8, marginTop: r ? 8 : 0 }}>
            {row.map((f) => {
              const on = f.id === family;
              return (
                <Tap key={f.id} onPress={() => faceTo(f)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${f.name}. ${f.says}${f.plus && access !== 'open' ? '. With Premium' : ''}`} scale={0.97} style={choice(on)}>
                  <View style={{ height: 28, justifyContent: 'center' }}>
                    <T color={theme.fg} style={{ fontFamily: faceFont(f.id), fontSize: f.sample ? 20 : 23, lineHeight: 28 }}>
                      {f.sample ?? 'Aa'}
                    </T>
                  </View>
                  <T v="small" color={on ? theme.fg : theme.mute}>
                    {f.name}
                  </T>
                  {f.plus && access !== 'open' && !on ? <View style={{ position: 'absolute', top: 7, right: 7, width: 8, height: 8, borderRadius: R.pill, backgroundColor: C.premium }} /> : null}
                </Tap>
              );
            })}
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 18 }}>
        <View style={{ flex: 3 }}>
          <LookLabel theme={theme}>Line spacing</LookLabel>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {LEADINGS.map((l, k) => (
              <Tap key={l.id} onPress={() => setLook({ leading: l.id })} accessibilityRole="radio" accessibilityState={{ checked: look.leading === l.id }} accessibilityLabel={`${l.name} lines`} scale={0.95} style={choice(look.leading === l.id)}>
                <Spacing gap={3 + k * 3} color={look.leading === l.id ? theme.fg : theme.mute} />
                <T v="small" color={look.leading === l.id ? theme.fg : theme.mute}>
                  {l.name}
                </T>
              </Tap>
            ))}
          </View>
        </View>
        {turns ? (
          <View style={{ flex: 2 }}>
            <LookLabel theme={theme}>Turn by</LookLabel>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  ['paginated', 'Pages', 'auto-stories'],
                  ['scrolled', 'Scroll', 'swap-vert'],
                ] as const
              ).map(([f, name, icon]) => (
                <Tap key={f} onPress={() => setLook({ flow: f })} accessibilityRole="radio" accessibilityState={{ checked: look.flow === f }} accessibilityLabel={f === 'paginated' ? 'Turn pages' : 'Scroll down'} scale={0.95} style={choice(look.flow === f)}>
                  <Icon name={icon} size={20} color={look.flow === f ? theme.fg : theme.mute} />
                  <T v="small" color={look.flow === f ? theme.fg : theme.mute}>
                    {name}
                  </T>
                </Tap>
              ))}
            </View>
          </View>
        ) : null}
      </View>

      <View style={card}>
        <Tap onPress={() => setLook({ justify: !look.justify })} accessibilityRole="switch" accessibilityState={{ checked: look.justify }} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16 }}>
          <Icon name="format-align-justify" size={20} color={theme.fg} />
          <T v="bodyM" color={theme.fg} style={{ flex: 1 }}>
            Even edges
          </T>
          <PageSwitch on={look.justify} theme={theme} />
        </Tap>
        {Platform.OS === 'android' ? (
          <Tap onPress={() => setLook({ volumeKeys: !look.volumeKeys })} accessibilityRole="switch" accessibilityState={{ checked: look.volumeKeys }} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: theme.line }}>
            <Icon name="volume-up" size={20} color={theme.fg} />
            <T v="bodyM" color={theme.fg} style={{ flex: 1 }}>
              Volume keys turn pages
            </T>
            <PageSwitch on={look.volumeKeys} theme={theme} />
          </Tap>
        ) : null}
      </View>
    </ScrollView>
  );
}

/** Hand the page a typeface's files. False when it's no longer wanted (`on`): the page has moved on. */
async function sendFonts(h: ReaderHandle, family: FamilyId, on: () => boolean): Promise<boolean> {
  const css = await readerFontCSS(family);
  if (!on()) return false;
  if (Platform.OS === 'web') h.send({ cmd: 'fonts', css });
  else {
    for (let i = 0; i < css.length; i += 512 * 1024) h.part(css.slice(i, i + 512 * 1024));
    h.send({ cmd: 'fonts' });
  }
  return true;
}

const styles = StyleSheet.create({
  quiet: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: GUTTER, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  keep: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', gap: 10 },
  keepButton: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 20, borderRadius: R.pill, backgroundColor: C.flame },
});
