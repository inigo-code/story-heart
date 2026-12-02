import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { startProblemLog } from '@/lib/problemReport';
import { useSettings } from '@/lib/settings';
import { Outlined, Rounded } from '@/ui/icons';
import { WhatsNew } from '@/ui/whatsNew';
import { ToastHost } from '@/ui/toast';
import { K } from '@/ui/theme';
import { Welcome } from '@/ui/welcome';

// Notes errors and crashes for "Report a problem" (About), from the first moment.
startProblemLog();

SplashScreen.preventAutoHideAsync().catch(() => {});

// On Android the fonts are built into the app (expo-font in app.json). The web preview loads them here instead.
const WEB_FONTS: Record<string, number> =
  Platform.OS === 'web'
    ? {
        'SourceSerif-Display': require('../../assets/fonts/SourceSerif-Display.ttf'),
        'SourceSerif-Heading': require('../../assets/fonts/SourceSerif-Heading.ttf'),
        'SourceSerif-Regular': require('../../assets/fonts/SourceSerif-Regular.ttf'),
        'SourceSerif-Medium': require('../../assets/fonts/SourceSerif-Medium.ttf'),
        'SourceSerif-Italic': require('../../assets/fonts/SourceSerif-Italic.ttf'),
        'Figtree-Regular': require('../../assets/fonts/Figtree-Regular.ttf'),
        'Figtree-Medium': require('../../assets/fonts/Figtree-Medium.ttf'),
        'Figtree-SemiBold': require('../../assets/fonts/Figtree-SemiBold.ttf'),
        'Figtree-Bold': require('../../assets/fonts/Figtree-Bold.ttf'),
        'NotoSansTamil-Regular': require('../../assets/fonts/NotoSansTamil-Regular.ttf'),
        'NotoSansTamil-Medium': require('../../assets/fonts/NotoSansTamil-Medium.ttf'),
        'NotoSansTamil-SemiBold': require('../../assets/fonts/NotoSansTamil-SemiBold.ttf'),
        'NotoSansTamil-Bold': require('../../assets/fonts/NotoSansTamil-Bold.ttf'),
        'NotoSerifTamil-Regular': require('../../assets/fonts/NotoSerifTamil-Regular.ttf'),
        'NotoSerifTamil-Medium': require('../../assets/fonts/NotoSerifTamil-Medium.ttf'),
        'NotoSerifTamil-SemiBold': require('../../assets/fonts/NotoSerifTamil-SemiBold.ttf'),
      }
    : {};

export default function RootLayout() {
  const [loaded, failed] = useFonts({ ...Rounded.font, ...Outlined.font, ...WEB_FONTS });
  const s = useSettings();
  const ready = loaded || !!failed;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: K.ground }}>
        <StatusBar style="dark" />
        {/* The system's buttons sit on the page, with no grey scrim (enforceContrast is off in app.json). */}
        <NavigationBar style="dark" />
        {!s.onboarded ? (
          <Welcome />
        ) : (
          <>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: K.ground }, animation: 'ios_from_right' }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="book/[id]" options={{ animation: 'fade_from_bottom' }} />
            </Stack>
            <WhatsNew />
          </>
        )}
        <ToastHost lift={80} />
      </View>
    </SafeAreaProvider>
  );
}
