import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, T } from './parts';
import type { IconName } from './parts';
import { K } from './theme';

// A quiet message at the foot of the screen, with an optional action (Undo), as on the reader's "Saved to Quotes".

type Toast = { id: number; text: string; icon?: IconName; action?: { label: string; run: () => void } };

let current: Toast | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(text: string, action?: Toast['action'], icon?: IconName) {
  current = { id: nextId++, text, action, icon };
  emit();
}

function clear(id: number) {
  if (current?.id !== id) return;
  current = null;
  emit();
}

export function ToastHost({ lift = 0 }: { lift?: number }) {
  const t = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!t) return;
    const timer = setTimeout(() => clear(t.id), t.action ? 6000 : 2800);
    return () => clearTimeout(timer);
  }, [t]);
  if (!t) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 16 + lift }}>
      <View
        accessibilityLiveRegion="polite"
        style={{
          backgroundColor: K.ink,
          borderRadius: 12,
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
        {t.icon ? <Icon name={t.icon} size={20} color={K.turmeric} /> : null}
        <T v="body" color="#FFFFFF" style={{ flex: 1, fontSize: 14 }}>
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
            <T v="label" color="#C9CEF5" style={{ fontSize: 14 }}>
              {t.action.label}
            </T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
