import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, AppState, Linking, PermissionsAndroid, Platform, View, useWindowDimensions } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { isBookCode, lookUp, type Scanned } from '@/lib/bookScan';
import { canScan } from '@/lib/canScan';
import { remember, useDiary } from '@/lib/diary';
import { RefCover, SHELF_ICON, ShelfButton, chooseShelf, choosingShelf, shelfName } from '@/ui/diary';
import { EASE_OUT, TapCard, tick } from '@/ui/motion';
import { Button, Icon, Page, RoundButton, T } from '@/ui/parts';
import { ScanView } from '@/ui/scanView';
import { C, GUTTER, R } from '@/ui/theme';

// Scan a paper book: the camera reads the barcode on its back, and the book comes up below, ready for a shelf. The
// camera stays on, so a whole bookshelf can be gone through, one book after another. The camera is asked for here and
// nowhere else; its pictures are never kept (lib/bookScan.ts).

type Allowed = 'looking' | 'yes' | 'no' | 'never';

/** May the camera be used? Android's own question speaks of pictures and video, so the page says what it's for first,
 * and asks on the reader's tap. Looked at again on coming back from the phone's settings. */
function useCamera(): [Allowed, () => void] {
  const [allowed, setAllowed] = useState<Allowed>(Platform.OS === 'web' ? 'yes' : 'looking');
  const ask = useCallback(() => {
    if (Platform.OS !== 'android') return;
    const asked = Date.now();
    PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA)
      .then((r) => {
        setAllowed(r === 'granted' ? 'yes' : r === 'never_ask_again' ? 'never' : 'no');
        // Refused for good earlier: Android answers at once and shows nothing, so the tap goes on to the settings.
        if (r === 'never_ask_again' && Date.now() - asked < 400) void Linking.openSettings();
      })
      .catch(() => setAllowed('no'));
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const look = () => PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA).then((ok) => setAllowed((was) => (ok ? 'yes' : was === 'never' ? was : 'no')));
    look();
    const back = AppState.addEventListener('change', (s) => {
      if (s === 'active') look();
    });
    return () => back.remove();
  }, []);
  return [allowed, ask];
}

/** Four corners round where the barcode goes. They close in and turn to the flame as a number is read. */
function Corners({ hits }: { hits: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!hits) return;
    p.set(withSequence(withTiming(1, { duration: 120, easing: EASE_OUT, reduceMotion: ReduceMotion.System }), withSpring(0, { duration: 700, dampingRatio: 0.8, reduceMotion: ReduceMotion.System })));
  }, [hits, p]);
  const box = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.06 * p.get() }] }));
  const lit = useAnimatedStyle(() => ({ opacity: p.get() }));
  const four = (color: string) =>
    [
      { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: R.md },
      { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: R.md },
      { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: R.md },
      { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: R.md },
    ].map((s, i) => <View key={i} style={[{ position: 'absolute', width: 30, height: 30, borderColor: color }, s]} />);
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: '14%', right: '14%', top: '26%', bottom: '26%' }, box]}>
      {four(C.white)}
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, lit]}>{four(C.flame)}</Animated.View>
    </Animated.View>
  );
}

export default function Scan() {
  const router = useRouter();
  const here = useIsFocused();
  const { width, height } = useWindowDimensions();
  const [allowed, ask] = useCamera();
  const [awake, setAwake] = useState(true);
  const [light, setLight] = useState(false);
  const [torch, setTorch] = useState(false);
  const [trouble, setTrouble] = useState(false);
  const [hits, setHits] = useState(0);
  const [wrong, setWrong] = useState(false);
  // The books scanned since the page opened, the newest first.
  const [books, setBooks] = useState<Scanned[]>([]);
  const lastCode = useRef('');
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    const s = AppState.addEventListener('change', (a) => setAwake(a === 'active'));
    return () => {
      live.current = false;
      s.remove();
    };
  }, []);

  const find = useCallback((isbn: string) => {
    setBooks((all) => [{ isbn, state: 'looking' }, ...all.filter((b) => b.isbn !== isbn)]);
    lookUp(isbn).then((got) => {
      if (!live.current) return;
      setBooks((all) => all.map((b) => (b.isbn === isbn ? got : b)));
      if (got.state === 'found') remember(got.book);
      AccessibilityInfo.announceForAccessibility(got.state === 'found' ? `${got.book.title}, ${got.book.authors}` : got.state === 'unknown' ? 'No list has this book' : 'No connection');
    });
  }, []);
  const onCode = useCallback(
    (code: string) => {
      // The same barcode still in view is one scan, and a book going on a shelf is left in peace.
      if (code === lastCode.current || choosingShelf()) return;
      lastCode.current = code;
      const book = isBookCode(code);
      setWrong(!book);
      if (!book) return;
      tick();
      setHits((n) => n + 1);
      find(code);
    },
    [find],
  );

  // Development only: a number given in the address, where there's no camera to read one.
  const { isbn } = useLocalSearchParams<{ isbn?: string }>();
  useEffect(() => {
    if (!__DEV__ || !isbn) return;
    const all = isbn.split(',').map((c, i) => setTimeout(() => onCode(c), 600 + i * 1500));
    return () => all.forEach(clearTimeout);
  }, [isbn, onCode]);

  const [now, ...before] = books;
  const window_ = Math.round(Math.min((width - GUTTER * 2) * 0.8, height * 0.38, 420));
  // Words in the window may need more room than the camera: large text on a small phone.
  const showing = canScan && allowed === 'yes' && !trouble;
  return (
    <Page title="Scan a book">
      <View style={{ marginHorizontal: GUTTER, marginTop: 4, ...(showing ? { height: window_ } : { minHeight: window_ }), borderRadius: R.card, overflow: 'hidden', backgroundColor: C.deep }}>
        {!canScan ? (
          <Shut line="This phone has no camera to scan with." />
        ) : allowed === 'no' || allowed === 'never' ? (
          <Shut
            line="The camera is used here only, to read the barcode. No picture is kept or sent."
            action={allowed === 'never' ? { label: 'Open settings', go: () => void Linking.openSettings() } : { label: 'Allow the camera', go: ask }}
          />
        ) : trouble ? (
          <Shut line="The camera didn’t start. Another app may be using it." action={{ label: 'Try again', go: () => setTrouble(false) }} />
        ) : allowed === 'yes' ? (
          <>
            <ScanView
              style={{ flex: 1 }}
              active={here && awake}
              torch={torch}
              onCode={(e) => onCode(e.nativeEvent.code)}
              onLight={(e) => setLight(e.nativeEvent.has)}
              onTrouble={() => setTrouble(true)}
              accessible
              accessibilityLabel="Camera, looking for a book’s barcode"
            />
            <Corners hits={hits} />
            {light ? (
              <View style={{ position: 'absolute', right: 12, bottom: 12 }}>
                <RoundButton name="flashlight-on" label={torch ? 'Turn the light off' : 'Turn the light on'} filled={torch} onPress={() => setTorch(!torch)} tone={torch ? { bg: C.flame, fg: C.onFlame, line: C.flame } : { bg: C.deep, fg: C.white, line: C.deep }} />
              </View>
            ) : null}
          </>
        ) : null}
      </View>

      {wrong ? (
        <Note icon="info" title="That isn’t a book’s barcode" line="A book’s begins with 978 or 979. On some paperbacks it’s inside the front cover." />
      ) : now ? (
        <Latest key={now.isbn} s={now} again={() => find(now.isbn)} />
      ) : (
        <Note icon="barcode-scan" title="Turn the book over" line="Hold its barcode in the frame, about a hand’s length from the phone." />
      )}

      {before.some((b) => b.state === 'found') || (wrong && now) ? (
        <View style={{ marginTop: 26 }}>
          <T v="label" accessibilityRole="header" style={{ paddingHorizontal: GUTTER, paddingBottom: 6 }}>
            Also scanned
          </T>
          {(wrong ? books : before).map((b) => (b.state === 'found' ? <Earlier key={b.isbn} s={b} /> : null))}
        </View>
      ) : null}

      <Button label="Search instead" kind="outline" small icon="search" style={{ alignSelf: 'center', marginTop: 28 }} onPress={() => (router.canGoBack() ? router.back() : router.replace('/search'))} />
    </Page>
  );
}

/** The window with no camera in it: why, and the way on. */
function Shut({ line, action }: { line: string; action?: { label: string; go: () => void } }) {
  return (
    <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
      <Icon name="photo-camera" size={34} color={C.white} />
      <T v="body" color={C.white} style={{ textAlign: 'center' }}>
        {line}
      </T>
      {action ? <Button label={action.label} small onPress={action.go} /> : null}
    </View>
  );
}

function Note({ icon, title, line, children }: { icon: 'info' | 'barcode-scan' | 'search-off' | 'wifi-off'; title: string; line: string; children?: React.ReactNode }) {
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 14, marginHorizontal: GUTTER, marginTop: 20 }}>
      <View style={{ width: 44, height: 44, borderRadius: R.pill, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={22} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="label">{title}</T>
        <T v="meta" color={C.ink2}>
          {line}
        </T>
        {children}
      </View>
    </View>
  );
}

/** The book just scanned, with the way onto a shelf. */
function Latest({ s, again }: { s: Scanned; again: () => void }) {
  const router = useRouter();
  const { get } = useDiary();
  if (s.state === 'looking')
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: GUTTER, marginTop: 20, minHeight: 44 }}>
        <ActivityIndicator color={C.ink2} />
        <T v="label">Looking for this book</T>
      </View>
    );
  if (s.state === 'offline')
    return (
      <Note icon="wifi-off" title="No connection" line="The barcode was read. Check your internet to find its book.">
        <Button label="Try again" small icon="refresh" style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={again} />
      </Note>
    );
  if (s.state !== 'found')
    return (
      <Note icon="search-off" title="No list has this book yet" line={`Its number is ${s.isbn}. You can still keep it in your diary.`}>
        <Button label="Add it by hand" small icon="edit" style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={() => router.push('/add')} />
      </Note>
    );
  const { book, free } = s;
  const on = get(book.key)?.shelf;
  return (
    <View style={{ marginHorizontal: GUTTER, marginTop: 18, padding: 16, borderRadius: R.card, borderWidth: 1, borderColor: C.line, backgroundColor: C.card }}>
      <TapCard onPress={() => router.push({ pathname: '/entry/[id]', params: { id: book.key } })} accessibilityLabel={`${book.title}, ${book.authors}`} style={{ flexDirection: 'row', gap: 16 }}>
        <View pointerEvents="none">
          <RefCover b={book} width={76} />
        </View>
        <View pointerEvents="none" style={{ flex: 1, justifyContent: 'center', gap: 3 }}>
          <T v="cardTitle" numberOfLines={3}>
            {book.title}
          </T>
          <T v="meta" color={C.ink2} numberOfLines={2}>
            {[book.authors, book.year].filter(Boolean).join(' · ')}
          </T>
        </View>
      </TapCard>
      <Button label={on ? `On ${shelfName(on)}` : 'Put it on a shelf'} icon={on ? SHELF_ICON[on] : 'add'} kind={on ? 'outline' : 'fill'} style={{ marginTop: 16 }} onPress={() => chooseShelf(book)} />
      {free ? <Button label="Read it here, free" icon="menu-book" kind="outline" style={{ marginTop: 10 }} onPress={() => router.push(`/book/${free.id}`)} /> : null}
    </View>
  );
}

/** A book scanned before the newest one. */
function Earlier({ s }: { s: Extract<Scanned, { state: 'found' }> }) {
  const router = useRouter();
  const b = s.book;
  return (
    <TapCard onPress={() => router.push({ pathname: '/entry/[id]', params: { id: b.key } })} accessibilityLabel={`${b.title}, ${b.authors}`} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 10 }}>
      <View pointerEvents="none">
        <RefCover b={b} width={52} flat />
      </View>
      <View pointerEvents="none" style={{ flex: 1 }}>
        <T v="label" numberOfLines={2}>
          {b.title}
        </T>
        <T v="meta" color={C.ink2} numberOfLines={1}>
          {[b.authors, b.year].filter(Boolean).join(' · ')}
        </T>
      </View>
      <ShelfButton b={b} />
    </TapCard>
  );
}
