import { useEffect } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { setSettings, useSettings } from '@/lib/settings';
import { WHATS_NEW } from '@/lib/whatsNew';

import { Button, T } from './parts';
import { C, R } from './theme';

// What's new, once after each update (never on a fresh install: everything is new then).

export function WhatsNew() {
  const s = useSettings();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  useEffect(() => {
    if (!s.opened) setSettings({ opened: true, seenWhatsNew: WHATS_NEW.id });
  }, [s.opened]);
  const show = s.opened && s.seenWhatsNew < WHATS_NEW.id;
  const done = () => setSettings({ seenWhatsNew: WHATS_NEW.id });
  return (
    <Modal visible={show} transparent animationType="fade" onRequestClose={done} statusBarTranslucent navigationBarTranslucent>
      <Pressable onPress={done} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(23,25,43,0.45)', justifyContent: 'flex-end' }}>
        {/* Below the status bar however long it is: the lines scroll and Got it stays in reach. */}
        <Pressable
          style={{
            maxHeight: height - insets.top - 24,
            backgroundColor: C.page,
            borderTopLeftRadius: R.hero,
            borderTopRightRadius: R.hero,
            paddingTop: 24,
            paddingBottom: insets.bottom + 24,
          }}>
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: R.pill, backgroundColor: C.line, marginBottom: 20 }} />
          <T v="title" accessibilityRole="header" style={{ paddingHorizontal: 24, marginBottom: 14 }}>
            What&apos;s new
          </T>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 24, gap: 14 }}>
            {WHATS_NEW.lines.map((l) => (
              <View key={l} style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ width: 6, height: 6, borderRadius: R.pill, backgroundColor: C.flame, marginTop: 8 }} />
                <T v="body" color={C.ink2} style={{ flex: 1 }}>
                  {l}
                </T>
              </View>
            ))}
          </ScrollView>
          <Button label="Got it" onPress={done} style={{ marginTop: 20, marginHorizontal: 24 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
