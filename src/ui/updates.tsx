import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { AppState, DevSettings, View } from 'react-native';

import { flushSaves } from '@/lib/saveSoon';
import { isQuietUpdate } from '@/lib/quietUpdate';
import { useSettings } from '@/lib/settings';
import { WHATS_NEW, whatsNewWaits } from '@/lib/whatsNew';

import { SheetBackdrop, SheetModal, SheetPressable } from './motion';
import { Button, T } from './parts';
import { useLineOpen } from './storyLines';
import { C, R } from './theme';

// Over-the-air updates (eas update), as in the other Heart Apps. Only real builds receive them. expo-updates never
// checks by itself (checkAutomatically is NEVER in app.json): the app checks at launch and on each return, only while
// "Updates" is on in You, then offers a restart once the new version has downloaded. What's new follows the restart.
export const updatesOn = Updates.isEnabled && !__DEV__;

/** Start the app again at once (a new look). Without expo-updates (a development build) React Native reloads it. */
export function restartApp() {
  flushSaves();
  Updates.reloadAsync().catch(() => {
    try {
      DevSettings.reload();
    } catch {
      // Applies next time the app opens.
    }
  });
}

/** How long after an update that didn't all come it's asked for again. */
const AGAIN = [5000, 20000, 60000];

export function UpdatePrompt() {
  const s = useSettings();
  const u = Updates.useUpdates();
  // A small correction with nothing to announce doesn't ask: it starts the next time the app is opened.
  const asks = u.isUpdatePending && !isQuietUpdate(u.downloadedUpdate?.manifest, WHATS_NEW.id);
  const lineOpen = useLineOpen();
  // Later is for this update: coming back to the app doesn't ask again, only a newer one does.
  const ready = u.downloadedUpdate?.updateId ?? '';
  const [later, setLater] = useState<string | null>(null);
  const [restarting, setRestarting] = useState(false);

  useEffect(() => {
    if (!updatesOn || !s.updateCheck) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A first update is some two hundred small files, and a slow connection drops a few. What came is kept, so asking
    // again brings only the rest: it's asked for a few times more by itself, further apart each time.
    const check = (again = 0) => {
      clearTimeout(timer);
      let found = false;
      Updates.checkForUpdateAsync()
        .then((r) => {
          found = r.isAvailable;
          return found ? Updates.fetchUpdateAsync() : undefined;
        })
        .catch(() => {
          if (found && again < AGAIN.length && AppState.currentState === 'active') timer = setTimeout(() => check(again + 1), AGAIN[again]);
        });
    };
    check();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') check();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [s.updateCheck]);

  if (!updatesOn) return null;
  const close = () => setLater(ready);
  return (
    // Never over What's new or the opening line while it's being read.
    <SheetModal visible={asks && later !== ready && !lineOpen && !whatsNewWaits(s)} onRequestClose={close}>
      <SheetBackdrop onPress={close} accessibilityLabel="Later">
        <SheetPressable style={{ backgroundColor: C.page, borderTopLeftRadius: R.hero, borderTopRightRadius: R.hero, padding: 24, paddingBottom: 40, gap: 14 }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 6 }} />
          <T v="title" accessibilityRole="header">
            A new version is ready
          </T>
          <T v="body" color={C.ink2}>
            Restart Story Heart to use it. Your diary and your places are safe.
          </T>
          <Button
            label={restarting ? 'Restarting…' : 'Restart now'}
            disabled={restarting}
            onPress={() => {
              setRestarting(true);
              flushSaves();
              Updates.reloadAsync().catch(() => setRestarting(false));
            }}
            style={{ marginTop: 6 }}
          />
          <Button label="Later" kind="quiet" onPress={close} />
        </SheetPressable>
      </SheetBackdrop>
    </SheetModal>
  );
}
