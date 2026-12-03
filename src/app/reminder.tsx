import { useState } from 'react';
import { Platform, ScrollView, Switch, View } from 'react-native';

import { allowReminders, openPhoneSettings, syncReminder } from '@/lib/reminder';
import { setSettings, useSettings } from '@/lib/settings';
import { timeLabel } from '@/lib/stats';
import { Rise, tick } from '@/ui/motion';
import { Button, Chip, Group, Page, RoundButton, T } from '@/ui/parts';
import { C, F, GUTTER } from '@/ui/theme';

// The reading reminder: off until the reader turns it on, once a day at their time. Turning it on asks Android's
// notification permission then, never before. It never names a book.

const TIMES = [7 * 60, 13 * 60, 20 * 60, 21 * 60, 22 * 60];

export default function Reminder() {
  const s = useSettings();
  const [blocked, setBlocked] = useState(false);
  const phone = Platform.OS !== 'web';

  const turn = async (on: boolean) => {
    tick();
    if (on) {
      const ok = await allowReminders();
      if (ok !== 'yes') return setBlocked(true);
    }
    setBlocked(false);
    setSettings({ reminderOn: on });
    syncReminder();
  };
  const at = (m: number) => {
    tick();
    setSettings({ reminderMinutes: ((m % 1440) + 1440) % 1440 });
    syncReminder();
  };

  return (
    <Page title="Reading reminder">
      <Rise i={0}>
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          One gentle note a day, at the time you choose. It never names a book, so the lock screen stays yours.
        </T>
      </Rise>

      <Rise i={1} style={{ marginTop: 20 }}>
        <Group>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 16, gap: 12 }}>
            <T v="bodyM" style={{ flex: 1 }}>
              Remind me to read
            </T>
            <Switch
              value={s.reminderOn}
              onValueChange={turn}
              disabled={!phone}
              accessibilityLabel="Remind me to read"
              trackColor={{ false: C.outline, true: C.ink }}
              thumbColor={C.white}
              ios_backgroundColor={C.outline}
            />
          </View>
        </Group>
        {!phone ? (
          <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 10 }}>
            Reminders are set in the app on your phone.
          </T>
        ) : null}
        {blocked ? (
          <View style={{ paddingHorizontal: GUTTER, marginTop: 14, gap: 10 }}>
            <T v="body">Your phone isn’t letting Story Heart show notifications. Allow them in its settings, then turn this on again.</T>
            <Button small kind="outline" label="Open the phone’s settings" icon="settings" style={{ alignSelf: 'flex-start' }} onPress={openPhoneSettings} />
          </View>
        ) : null}
      </Rise>

      <Rise i={2} style={{ marginTop: 28 }}>
        <View style={{ opacity: s.reminderOn ? 1 : 0.45 }} pointerEvents={s.reminderOn ? 'auto' : 'none'}>
          <T v="section" style={{ paddingHorizontal: GUTTER }}>
            When
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, marginTop: 16 }}>
            <RoundButton name="remove" label="Fifteen minutes earlier" onPress={() => at(s.reminderMinutes - 15)} />
            <T style={{ fontFamily: F.display, fontSize: 40, lineHeight: 46, color: C.ink, minWidth: 150, textAlign: 'center' }}>{timeLabel(s.reminderMinutes)}</T>
            <RoundButton name="add" label="Fifteen minutes later" onPress={() => at(s.reminderMinutes + 15)} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: GUTTER, marginTop: 18 }}>
            {TIMES.map((m) => (
              <Chip key={m} label={timeLabel(m)} on={s.reminderMinutes === m} onPress={() => at(m)} />
            ))}
          </ScrollView>
        </View>
      </Rise>
    </Page>
  );
}
