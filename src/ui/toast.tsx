import { useSegments } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, T, useMiniRoom } from './parts';
import type { IconName } from './parts';
import { C, R, TAB_BAR } from './theme';

// A quiet message at the foot of the screen, with an optional action (Undo), as on the reader's "Saved to Quotes".

type Toast = { id: number; text: string; icon?: IconName; action?: { label: string; run: () => void }; busy?: boolean };

let current: Toast | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(text: string, action?: Toast['action'], icon?: IconName) {
  current = { id: nextId++, text, action, icon };
  emit();
}

/** A message with a spinner that stays until the work is done: call what it returns (or show another toast). */
export function working(text: string): () => void {
  const id = nextId++;
  current = { id, text, busy: true };
  emit();
  return () => clear(id);
}

function clear(id: number) {
  if (current?.id !== id) return;
  current = null;
  emit();
}

export function ToastHost({ lift = TAB_BAR.height + TAB_BAR.gap }: { lift?: number }) {
  const t = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
  const insets = useSafeAreaInsets();
  // On the tabs the mini player stands on the tab bar: the message goes above it, not half over it.
  const mini = useMiniRoom();
  const onTabs = (useSegments() as string[])[0] === '(tabs)';
  useEffect(() => {
    if (!t || t.busy) return;
    const timer = setTimeout(() => clear(t.id), t.action ? 6000 : 2800);
    return () => clearTimeout(timer);
  }, [t]);
  if (!t) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 16 + lift + (onTabs ? mini : 0) }}>
      <View
        accessibilityLiveRegion="polite"
        style={{
          backgroundColor: C.deep,
          borderRadius: R.card,
          paddingLeft: 16,
          paddingRight: 14,
          paddingVertical: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          shadowColor: '#000',
          shadowOpacity: 0.3,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 10 },
          elevation: 8,
        }}>
        {t.busy ? <ActivityIndicator size="small" color={C.white} /> : t.icon ? <Icon name={t.icon} size={20} color={C.white} /> : null}
        <T v="bodyM" color={C.white} style={{ flex: 1, fontSize: 14 }}>
          {t.text}
        </T>
        {t.action ? (
          <Pressable
            hitSlop={12}
            accessibilityRole="button"
            onPress={() => {
              t.action?.run();
              clear(t.id);
            }}>
            <T v="label" color={C.white} style={{ fontSize: 14, textDecorationLine: 'underline' }}>
              {t.action.label}
            </T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
