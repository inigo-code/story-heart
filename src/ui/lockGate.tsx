// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Modal, Platform, View } from 'react-native';

import { authenticate, lockSupport, type AuthResult } from '@/lib/lock';
import { settings, useSettings } from '@/lib/settings';

import { Flame } from './flame';
import { Button, T } from './parts';
import { LayerStatus } from './statusBar';
import { C, DARK, GUTTER } from './theme';

// App lock's screen: when it's on, Story Heart opens behind it and locks again after the chosen time away. Everything
// keeps running underneath (a book being read aloud, an episode playing), so unlocking picks up where the reader was.

/** The lock screen asks Android for the reader's fingerprint, face or screen lock; asking briefly backgrounds the app,
 * which mustn't count as leaving. */
const SETTLE = 1500;
let asking = false;

export async function confirmLock(reason: string): Promise<AuthResult> {
  asking = true;
  try {
    return await authenticate(reason);
  } finally {
    setTimeout(() => {
      asking = false;
    }, SETTLE);
  }
}

export function LockGate({ children }: { children: ReactNode }) {
  const s = useSettings();
  // Locked at launch when App lock is on; turning it on while using the app doesn't lock it there and then.
  const [locked, setLocked] = useState(() => settings().lockOn);
  const away = useRef<number | null>(null);

  useEffect(() => {
    if (!s.lockOn) return;
    const sub = AppState.addEventListener('change', (st) => {
      if (asking) return;
      if (st === 'background') away.current = Date.now();
      else if (st === 'active') {
        if (away.current !== null && Date.now() - away.current >= s.lockAfter * 1000) setLocked(true);
        away.current = null;
      }
    });
    return () => sub.remove();
  }, [s.lockOn, s.lockAfter]);

  return (
    <>
      {children}
      <Modal visible={s.lockOn && locked} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
        <LayerStatus look={DARK ? 'light' : 'dark'} />
        <LockScreen onUnlocked={() => setLocked(false)} />
      </Modal>
    </>
  );
}

function LockScreen({ onUnlocked }: { onUnlocked: () => void }) {
  const [message, setMessage] = useState<string | null>(null);

  const unlock = useCallback(async () => {
    // With no screen lock on the phone there's nothing to check against; never lock the reader out.
    if ((await lockSupport()) !== 'ok') return onUnlocked();
    const r = await confirmLock('Unlock Story Heart');
    if (r === 'ok') onUnlocked();
    else if (r === 'locked-out') setMessage('Too many tries. Wait a moment, then try again.');
    else if (r === 'failed') setMessage('That didn’t work. Try again.');
    else setMessage(null);
  }, [onUnlocked]);

  // Ask at once when the lock appears, once the app is on screen (a prompt asked for while it's coming back is lost).
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || Platform.OS === 'web') return;
    const go = () => {
      asked.current = true;
      void unlock();
    };
    if (AppState.currentState === 'active') return go();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active' && !asked.current) go();
    });
    return () => sub.remove();
  }, [unlock]);

  return (
    <View style={{ flex: 1, backgroundColor: C.page, alignItems: 'center', justifyContent: 'center', paddingHorizontal: GUTTER, gap: 18 }}>
      <Flame size={96} />
      <View style={{ alignItems: 'center', gap: 6 }}>
        <T v="title" accessibilityRole="header">
          Story Heart is locked
        </T>
        <T v="body" color={C.ink2} style={{ textAlign: 'center' }}>
          Unlock with your fingerprint, face or screen lock.
        </T>
        {message ? (
          <T v="body" style={{ textAlign: 'center' }}>
            {message}
          </T>
        ) : null}
      </View>
      <Button label="Unlock" icon="lock-open" onPress={() => void unlock()} style={{ alignSelf: 'stretch', marginTop: 8 }} />
    </View>
  );
}
