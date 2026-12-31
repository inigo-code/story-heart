// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GOOGLE_DONE, lateGoogle } from '@/lib/google';
import { startAbsSync } from '@/lib/abs';
import { pileRouter } from '@/lib/pile';
import { startReminder } from '@/lib/reminder';
import { startSync, useSync } from '@/lib/sync';
import { syncFriendNotes } from '@/lib/friendNotes';
import { warmLibrary } from '@/lib/catalog';
import { entry, setProgress } from '@/lib/diary';
import { onFinished } from '@/lib/player';
// Podcasts' sync sources, registered before the first sync.
import '@/lib/podSync';
import { startFollowedCheck } from '@/lib/podcasts';
import { startRating } from '@/lib/askRating';
import { startProblemLog } from '@/lib/problemReport';
import { retryWaiting } from '@/lib/articles';
import { startShareIntake } from '@/lib/shareIntake';
import { startAutoDownload } from '@/lib/autoDownload';
import { RootStatus } from '@/ui/statusBar';
import { noteMove, settled } from '@/lib/settle';
import { markShown, noteTouch, whenShown } from '@/lib/start';
import { startTidy } from '@/lib/tidy';
import { useSettings } from '@/lib/settings';
import { CelebrationHost } from '@/ui/celebrate';
import { PurchaseHost } from '@/ui/purchase';
import { ShelfSheetHost } from '@/ui/diary';
import { LogSheetHost, openLog } from '@/ui/log';
import { ICON_FONTS } from '@/ui/icons';
import { UpdatePrompt } from '@/ui/updates';
import { WhatsNew } from '@/ui/whatsNew';
import { LockGate } from '@/ui/lockGate';
import { AskHost, MenuHost } from '@/ui/menu';
import { BadgeHost } from '@/ui/badge3d';
import { BadgeWatch } from '@/ui/badgeWatch';
import { PageMini } from '@/ui/miniPlayer';
import { ToastHost, toast } from '@/ui/toast';
import { NewYearAccount } from '@/lib/newYearGift';
import { PremiumAccount } from '@/lib/premiumSetup';
import { C, DARK } from '@/ui/theme';
import { Welcome } from '@/ui/welcome';
import { NewYearGreeting } from '@/ui/newYear';
import { LineSheetHost, OpeningLine } from '@/ui/storyLines';
import { WidgetSync } from '@/widget/WidgetSync';

// Notes errors and crashes for "Report a problem" (About), from the first moment.
startProblemLog();
// Counts what decides if and when Google's rating card is asked for (lib/ratingPlan.ts).
startRating({ deeds: 5 });

SplashScreen.preventAutoHideAsync().catch(() => {});
// A quick fade from the splash into Home: the default lingers.
SplashScreen.setOptions({ duration: 250, fade: true });

/** The splash goes once the first page is drawn under it and the screen's thread is free again (two frames on), so its
 * fade runs smoothly instead of beside the first page's drawing; then the work that waits for it starts (start.ts).
 * If the page never says so, it goes after 3 s anyway. */
let hidden = false;
function hideSplash() {
  if (hidden) return;
  hidden = true;
  SplashScreen.hideAsync().catch(() => {});
  setTimeout(markShown, 300);
}
const firstDrawn = () => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(hideSplash, 30)));

// On Android the fonts are built into the app (expo-font in app.json). The web preview loads them here instead.
const WEB_FONTS: Record<string, number> =
  Platform.OS === 'web'
    ? {
        'Bricolage-Cover': require('../../assets/fonts/Bricolage-Cover.ttf'),
        'DMSans-Cover': require('../../assets/fonts/DMSans-Cover.ttf'),
        'Inter-Bold': require('../../assets/fonts/Inter-Bold.ttf'),
        'Inter-Display': require('../../assets/fonts/Inter-Display.ttf'),
        'Inter-Medium': require('../../assets/fonts/Inter-Medium.ttf'),
        'Inter-Regular': require('../../assets/fonts/Inter-Regular.ttf'),
        'Inter-SemiBold': require('../../assets/fonts/Inter-SemiBold.ttf'),
        'Newsreader-Display': require('../../assets/fonts/Newsreader-Display.ttf'),
        'Newsreader-Italic': require('../../assets/fonts/Newsreader-Italic.ttf'),
        'Newsreader-Regular': require('../../assets/fonts/Newsreader-Regular.ttf'),
        'Newsreader-Title': require('../../assets/fonts/Newsreader-Title.ttf'),
        'NotoSansTamil-Bold': require('../../assets/fonts/NotoSansTamil-Bold.ttf'),
        'NotoSansTamil-ExtraBold': require('../../assets/fonts/NotoSansTamil-ExtraBold.ttf'),
        'NotoSansTamil-Medium': require('../../assets/fonts/NotoSansTamil-Medium.ttf'),
        'NotoSansTamil-Regular': require('../../assets/fonts/NotoSansTamil-Regular.ttf'),
        'NotoSansTamil-SemiBold': require('../../assets/fonts/NotoSansTamil-SemiBold.ttf'),
        'NotoSerifTamil-Bold': require('../../assets/fonts/NotoSerifTamil-Bold.ttf'),
        'NotoSerifTamil-Regular': require('../../assets/fonts/NotoSerifTamil-Regular.ttf'),
      }
    : {};

/** A page shared to Story Heart (the share sheet's "Story Heart"): saved to Read later, and Articles opens. */
function ShareHost() {
  const router = useRouter();
  // Pages saved with no connection are fetched when the app next opens.
  useEffect(() => {
    const t = setTimeout(retryWaiting, 4000);
    return () => clearTimeout(t);
  }, []);
  useEffect(
    () =>
      startShareIntake((url, saving) => {
        if (!url || !saving) return toast('There was no web address in what was shared.', undefined, 'link-off');
        toast('Saving to Read later…', undefined, 'bookmark');
        setTimeout(() => void settled().then(() => router.navigate({ pathname: '/articles', params: { tab: 'later', at: String(Date.now()) } })), 250);
        void saving.then((a) => {
          if (!a) return;
          toast(a.state === 'failed' ? 'The link is saved, but the site didn’t let Story Heart keep its page.' : a.state === 'waiting' ? 'Saved. Its page comes when you’re online.' : 'Saved to Read later', undefined, 'bookmark');
        });
      }),
    [router],
  );
  return null;
}

/** Google's answer, when Android had closed the app behind Google's page: on to Account, where it's told. */
function LateGoogle() {
  const router = useRouter();
  useEffect(() => {
    const answer = lateGoogle();
    if (!answer) return;
    void answer.then((ok) => ok && toast(GOOGLE_DONE, undefined, 'cloud-done'));
    void settled().then(() => router.navigate('/account'));
  }, [router]);
  return null;
}

/** Tells settle.ts each time a page opens or closes. */
function Moves() {
  const path = usePathname();
  useEffect(noteMove, [path]);
  return null;
}

/** A page opened again with the same book or shelf, by a second tap before the first had slid in, is the one page:
 * tapping fast never stacks copies of it. One lower in the pile is pile.ts's to answer. */
const once = (name: string, params: object) => `${name}:${JSON.stringify(params)}`;

export default function RootLayout() {
  const [loaded, failed] = useFonts({ ...ICON_FONTS, ...WEB_FONTS });
  const s = useSettings();
  const reduced = useReducedMotion();
  const ready = loaded || !!failed;

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(hideSplash, 3000);
    return () => clearTimeout(t);
  }, [ready]);
  useEffect(() => warmLibrary(), []);
  useEffect(() => startTidy(), []);
  useEffect(() => startAbsSync(), []);
  useEffect(() => startFollowedCheck(), []);
  useEffect(() => startAutoDownload(), []);
  // The reading reminder is set again each time the app opens, so a changed time or a restored phone always holds.
  // Both after the splash has gone, so they don't share its fade.
  useEffect(
    () =>
      whenShown(() => {
        startReminder();
        startSync();
      }, 600),
    [],
  );
  // An audiobook heard to its end finishes the book, and asks how it was (as the reader's last page does).
  useEffect(
    () =>
      onFinished((item) => {
        const key = item.book?.key;
        if (!key || entry(key)?.shelf !== 'reading') return;
        setProgress(key, { percent: 1 });
        setTimeout(() => openLog(key, true), 400);
      }),
    [],
  );

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: C.page }} onLayout={firstDrawn} onTouchStart={noteTouch}>
        <RootStatus />
        <Moves />
        {/* The system's buttons sit on the page, with no grey scrim (enforceContrast is off in app.json). */}
        <NavigationBar style={DARK ? 'light' : 'dark'} />
        {!s.onboarded ? (
          <Welcome />
        ) : (
          <LockGate>
            {/* One way of opening a page, so every page arrives alike: it slides in whole over the one you were on, and
                Back slides it away (Android's own crossfade shows both pages at once, half see-through). Only the
                reader (which fades in over its book), searches (a layer over what you were on) and the player (rising
                from the mini player) differ. Reduce motion makes them all a fade. */}
            <Stack UNSTABLE_router={pileRouter} screenOptions={{ headerShown: false, freezeOnBlur: true, contentStyle: { backgroundColor: C.page }, animation: reduced ? 'fade' : 'ios_from_right' }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="search" options={{ animation: 'fade' }} />
              <Stack.Screen name="podcast-search" options={{ animation: 'fade' }} />
              <Stack.Screen name="read/[id]" dangerouslySingular={once} options={{ animation: 'fade', gestureEnabled: false }} />
              {/* A book's page fades in, so its cover is seen growing into place (Grow) rather than sliding with the page. */}
              <Stack.Screen name="book/[id]" dangerouslySingular={once} options={{ animation: 'fade', animationDuration: 220 }} />
              <Stack.Screen name="entry/[id]" dangerouslySingular={once} />
              <Stack.Screen name="kind/[tag]" dangerouslySingular={once} />
              <Stack.Screen name="list/[id]" dangerouslySingular={once} />
              <Stack.Screen name="player" dangerouslySingular options={{ animation: reduced ? 'fade' : 'slide_from_bottom', presentation: 'transparentModal', contentStyle: { backgroundColor: 'transparent' } }} />
            </Stack>
            <PageMini />
            <ShareHost />
            <LateGoogle />
            <ShelfSheetHost />
            <MenuHost />
            <AskHost />
            <BadgeHost />
            <LineSheetHost />
            <OpeningLine />
            <BadgeWatch />
            <FriendNotesKeeper />
            <WidgetSync />
            <PremiumAccount />
            <NewYearAccount />
            <LogSheetHost />
            <WhatsNew />
            <UpdatePrompt />
            <CelebrationHost />
            <PurchaseHost />
            <NewYearGreeting />
          </LockGate>
        )}
        <ToastHost />
      </View>
    </SafeAreaProvider>
  );
}

/** Notes from friends' background check runs only while they're on and the reader is signed in. Its own component, so
 * the sign-in's changes redraw nothing else. */
function FriendNotesKeeper() {
  const signedIn = !!useSync().email;
  // The lock screen's choices too: a phone that keeps names off it is sent none (push.ts).
  const { reminderBook, lockOn } = useSettings();
  useEffect(() => whenShown(() => void syncFriendNotes(signedIn), 1500), [signedIn, reminderBook, lockOn]);
  return null;
}
