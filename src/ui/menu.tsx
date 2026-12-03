import { useSyncExternalStore } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tick } from './motion';
import { Icon, T } from './parts';
import type { IconName } from './parts';
import { C, GUTTER } from './theme';

// A page's More: a short sheet of what can be done with the thing on screen (a book, a show), opened from anywhere with
// `openMenu`. Every line does something; a line that would only say "later" isn't added.

export type MenuItem = { icon: IconName; label: string; onPress: () => void };

let open: { title: string; items: MenuItem[] } | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function openMenu(title: string, items: MenuItem[]) {
  open = { title, items };
  notify();
}

function close() {
  open = null;
  notify();
}

/** Mounted once at the root. */
export function MenuHost() {
  const insets = useSafeAreaInsets();
  const m = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
    () => open,
  );
  return (
    <Modal visible={!!m} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <Pressable onPress={close} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.38)', justifyContent: 'flex-end' }}>
        {m ? (
          <Pressable style={{ backgroundColor: C.page, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingBottom: insets.bottom + 14 }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 12 }} />
            <T v="label" color={C.ink2} numberOfLines={1} style={{ paddingHorizontal: GUTTER, marginBottom: 6 }}>
              {m.title}
            </T>
            {m.items.map((it) => (
              <Pressable
                key={it.label}
                onPress={() => {
                  tick();
                  close();
                  // After the sheet has gone, so a page it opens or a sheet it asks for isn't under this one.
                  setTimeout(it.onPress, 180);
                }}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56, paddingHorizontal: GUTTER, backgroundColor: pressed ? C.press : 'transparent' })}>
                <Icon name={it.icon} size={24} color={C.ink} />
                <T v="bodyM" style={{ flex: 1 }}>
                  {it.label}
                </T>
              </Pressable>
            ))}
          </Pressable>
        ) : null}
      </Pressable>
    </Modal>
  );
}
