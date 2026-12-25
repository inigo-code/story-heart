import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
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
