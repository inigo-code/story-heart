import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';

import { useDiary } from '@/lib/diary';
import { allowReminders, openPhoneSettings, syncReminder } from '@/lib/reminder';
import { nextNote } from '@/lib/reminderNotes';
import { setSettings, useSettings } from '@/lib/settings';
import { timeLabel } from '@/lib/stats';
import { Rise, tick } from '@/ui/motion';
import { Button, Chip, Group, Page, RoundButton, T, Toggle } from '@/ui/parts';
import { Sudar } from '@/ui/sudar';
import { C, F, GUTTER, R } from '@/ui/theme';

// The reading reminder: off until the reader turns it on, once a day at their time, about the book being read (or
// plain, if the reader would rather the lock screen didn't name it). Turning it on asks Android's notification
// permission then, never before. Tonight's note shows as it will look.

const TIMES = [7 * 60, 13 * 60, 20 * 60, 21 * 60, 22 * 60];

export default function Reminder() {
  const s = useSettings();
  // Redrawn as the diary moves, so the preview names the book being read now.
  useDiary();
  const note = nextNote(s.reminderMinutes);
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
  const naming = (on: boolean) => {
    tick();
    setSettings({ reminderBook: on });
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
          One note a day at your time, about the book you’re reading, to help you finish it. None on a day you’ve already read, and fewer if you’re away for a while.
        </T>
      </Rise>

      <Rise i={1} style={{ marginTop: 20 }}>
        <Group>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 16, gap: 12 }}>
            <T v="bodyM" style={{ flex: 1 }}>
              Remind me to read
            </T>
            <Toggle value={s.reminderOn} onChange={turn} disabled={!phone} label="Remind me to read" />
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

      <Rise i={2} style={{ marginTop: 24, paddingHorizontal: GUTTER, opacity: s.reminderOn ? 1 : 0.45 }}>
        {/* The next note, drawn as the phone shows one. */}
        <View accessible accessibilityLabel={`${note.tomorrow ? 'Tomorrow' : 'Tonight'}’s note: ${note.title}. ${note.body}`} style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
          <View style={{ width: 36, alignItems: 'center' }}>
            <Sudar size={36} mood="curious" still />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="small" color={C.ink2}>{`Story Heart · ${note.tomorrow ? 'Tomorrow' : 'Today'}, ${timeLabel(s.reminderMinutes)}`}</T>
            <T v="label" numberOfLines={2}>
              {note.title}
            </T>
            <T v="meta" color={C.ink2}>
              {note.body}
            </T>
          </View>
        </View>
      </Rise>

      <Rise i={2} style={{ marginTop: 16 }}>
        <View style={{ opacity: s.reminderOn ? 1 : 0.45 }} pointerEvents={s.reminderOn ? 'auto' : 'none'}>
          <Group>
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T v="bodyM">Name the book</T>
                <T v="meta" color={C.ink2}>
                  {s.lockOn ? 'Not while App lock is on.' : 'Off, the note just says it’s time to read.'}
                </T>
              </View>
              <Toggle value={s.reminderBook && !s.lockOn} onChange={naming} disabled={s.lockOn} label="Name the book" />
            </View>
          </Group>
        </View>
      </Rise>

      <Rise i={3} style={{ marginTop: 28 }}>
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
