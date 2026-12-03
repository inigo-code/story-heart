// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { startAbsSync } from '@/lib/abs';
import { syncReminder } from '@/lib/reminder';
import { startSync } from '@/lib/sync';
import { warmLibrary } from '@/lib/catalog';
import { entry, setProgress } from '@/lib/diary';
import { onFinished } from '@/lib/player';
import { startProblemLog } from '@/lib/problemReport';
import { useSettings } from '@/lib/settings';
import { CelebrationHost } from '@/ui/celebrate';
import { ShelfSheetHost } from '@/ui/diary';
import { LogSheetHost, openLog } from '@/ui/log';
import { Outlined, Rounded } from '@/ui/icons';
import { UpdatePrompt } from '@/ui/updates';
import { WhatsNew } from '@/ui/whatsNew';
import { LockGate } from '@/ui/lockGate';
import { MenuHost } from '@/ui/menu';
import { PageMini } from '@/ui/miniPlayer';
import { ToastHost } from '@/ui/toast';
import { C } from '@/ui/theme';
import { Welcome } from '@/ui/welcome';

// Notes errors and crashes for "Report a problem" (About), from the first moment.
startProblemLog();

SplashScreen.preventAutoHideAsync().catch(() => {});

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

export default function RootLayout() {
  const [loaded, failed] = useFonts({ ...Rounded.font, ...Outlined.font, ...WEB_FONTS });
  const s = useSettings();
  const ready = loaded || !!failed;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  useEffect(() => warmLibrary(), []);
  useEffect(() => startAbsSync(), []);
  // The reading reminder is set again each time the app opens, so a changed time or a restored phone always holds.
  useEffect(() => {
    syncReminder();
    startSync();
  }, []);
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
      <View style={{ flex: 1, backgroundColor: C.page }}>
        <StatusBar style="dark" />
        {/* The system's buttons sit on the page, with no grey scrim (enforceContrast is off in app.json). */}
        <NavigationBar style="dark" />
        {!s.onboarded ? (
          <Welcome />
        ) : (
          <LockGate>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.page }, animation: 'ios_from_right' }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="book/[id]" options={{ animation: 'fade_from_bottom' }} />
              <Stack.Screen name="search" options={{ animation: 'fade' }} />
              <Stack.Screen name="kind/[tag]" options={{ animation: 'fade_from_bottom' }} />
              <Stack.Screen name="streak" options={{ animation: 'fade_from_bottom' }} />
              <Stack.Screen name="recap" options={{ animation: 'fade_from_bottom' }} />
              <Stack.Screen name="show/[id]" options={{ animation: 'fade_from_bottom' }} />
              <Stack.Screen name="podcast-search" options={{ animation: 'fade' }} />
              <Stack.Screen name="entry/[id]" options={{ animation: 'fade_from_bottom' }} />
              <Stack.Screen name="quote" options={{ animation: 'fade_from_bottom' }} />
              <Stack.Screen name="read/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="player" options={{ animation: 'slide_from_bottom' }} />
              <Stack.Screen name="server-add" options={{ animation: 'fade_from_bottom' }} />
            </Stack>
            <PageMini />
            <ShelfSheetHost />
            <MenuHost />
            <LogSheetHost />
            <WhatsNew />
            <UpdatePrompt />
            <CelebrationHost />
          </LockGate>
        )}
        <ToastHost />
      </View>
    </SafeAreaProvider>
  );
}
