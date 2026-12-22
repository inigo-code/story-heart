import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { DARK } from './theme';

// The clock and battery at the top of the phone: dark on the app's pale pages, light on its dark ones. A page with its
// own colour up there (a diary entry, a show, the player, the reader) asks for what it needs with `PageStatus`, and
// only while it is the page on screen. Each page used to set it for good, so a pale page opened over a dark one kept
// white digits nobody could see.

type Look = 'light' | 'dark';
const usual: Look = DARK ? 'light' : 'dark';
let asked: { look: Look }[] = [];
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
const store = {
  sub: (f: () => void) => {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  get: (): Look => asked[asked.length - 1]?.look ?? usual,
};

/** The app's one status bar, at its root. */
export function RootStatus() {
  return <StatusBar style={useSyncExternalStore(store.sub, store.get, store.get)} />;
}

/** The digits a full-screen layer over the pages needs while it is up (the celebration's night). */
export function LayerStatus({ look }: { look: Look }) {
  useEffect(() => {
    const me = { look };
    asked = [...asked, me];
    changed();
    return () => {
      asked = asked.filter((a) => a !== me);
      changed();
    };
  }, [look]);
  return null;
}

/** The digits this page needs while it is on screen; the last one asked for holds (a layer over its page). */
export function PageStatus({ look }: { look: Look }) {
  useFocusEffect(
    useCallback(() => {
      const me = { look };
      asked = [...asked, me];
      changed();
      return () => {
        asked = asked.filter((a) => a !== me);
        changed();
      };
    }, [look]),
  );
  return null;
}
