import { useEffect } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { setSettings, useSettings } from '@/lib/settings';
import { WHATS_NEW } from '@/lib/whatsNew';

import { Button, T } from './parts';
import { C, R } from './theme';

// What's new, once after each update (never on a fresh install: everything is new then).

export function WhatsNew() {
  const s = useSettings();
  useEffect(() => {
    if (!s.opened) setSettings({ opened: true, seenWhatsNew: WHATS_NEW.id });
  }, [s.opened]);
  const show = s.opened && s.seenWhatsNew < WHATS_NEW.id;
  const done = () => setSettings({ seenWhatsNew: WHATS_NEW.id });
  return (
    <Modal visible={show} transparent animationType="fade" onRequestClose={done} statusBarTranslucent navigationBarTranslucent>
      <Pressable onPress={done} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(23,25,43,0.45)', justifyContent: 'flex-end' }}>
        <Pressable style={{ backgroundColor: C.page, borderTopLeftRadius: R.hero, borderTopRightRadius: R.hero, padding: 24, paddingBottom: 40, gap: 14 }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: C.line, marginBottom: 6 }} />
          <T v="title" accessibilityRole="header">
            What&apos;s new
          </T>
          {WHATS_NEW.lines.map((l) => (
            <View key={l} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.flame, marginTop: 8 }} />
              <T v="body" color={C.ink2} style={{ flex: 1 }}>
                {l}
              </T>
            </View>
          ))}
          <Button label="Got it" onPress={done} style={{ marginTop: 6 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
