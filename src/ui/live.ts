import { useIsFocused } from 'expo-router';
import { NavigationContext } from 'expo-router/react-navigation';
import { use, useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';

/** Ask as a page opens, on coming back to it or to the app, and every few seconds while it's being looked at: a
 * conversation where the other person's words appear by themselves. `key`: what it's about; a new one asks afresh. */
export function useLive(ask: () => void, key: string, every = 12_000) {
  const focused = useIsFocused();
  const run = useEffectEvent(ask);
  useEffect(() => {
    if (!focused) return;
    run();
    const t = setInterval(() => {
      if (AppState.currentState === 'active') run();
    }, every);
    const back = AppState.addEventListener('change', (s) => {
      if (s === 'active') run();
    });
    return () => {
      clearInterval(t);
      back.remove();
    };
  }, [key, focused, every]);
}

/** A movement that never ends (`start` begins it and gives back its end) runs only while its page is on top: covered, it
 * would go on drawing every frame out of sight. It listens rather than draws, as a covered page is frozen. Outside the
 * pages (a sheet, a celebration) it runs for as long as it's there. Keep `start` the same between draws. */
export function useWhileSeen(start: (() => () => void) | null) {
  const page = use(NavigationContext);
  useEffect(() => {
    if (!start) return;
    let end: (() => void) | null = null;
    const go = () => (end ??= start());
    const rest = () => {
      end?.();
      end = null;
    };
    if (!page || page.isFocused()) go();
    const offs = page ? [page.addListener('focus', go), page.addListener('blur', rest)] : [];
    return () => {
      offs.forEach((off) => off());
      rest();
    };
  }, [page, start]);
}
