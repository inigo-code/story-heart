// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { useState } from 'react';
import { Platform, View } from 'react-native';

import { lockSupport } from '@/lib/lock';
import { syncReminder } from '@/lib/reminder';
import { setSettings, useSettings } from '@/lib/settings';
import { confirmLock } from '@/ui/lockGate';
import { Rise, tick } from '@/ui/motion';
import { Chip, Group, Page, T, Toggle } from '@/ui/parts';
import { C, GUTTER } from '@/ui/theme';

// App lock: Story Heart opens behind the phone's own fingerprint, face or screen lock, and locks again after a while
// away. Turning it on or off asks for the lock first, so only the phone's owner can.

const AFTER = [
  { s: 0, label: 'At once' },
  { s: 60, label: 'After 1 minute' },
  { s: 300, label: 'After 5 minutes' },
  { s: 1800, label: 'After 30 minutes' },
];

export default function Lock() {
  const s = useSettings();
  const [problem, setProblem] = useState('');
  const phone = Platform.OS !== 'web';

  const turn = async (on: boolean) => {
    tick();
    setProblem('');
    const support = await lockSupport();
    if (on && support !== 'ok') {
      setProblem(support === 'no-screen-lock' ? 'Set a screen lock on your phone first (a PIN, pattern, password or fingerprint), then turn this on.' : 'This phone can’t lock apps this way.');
      return;
    }
    const r = await confirmLock(on ? 'Turn on App lock' : 'Turn off App lock');
    if (r === 'ok') {
      setSettings({ lockOn: on });
      // The reminder stops naming the book while the app is locked.
      syncReminder();
    } else if (r === 'locked-out') setProblem('Too many tries. Wait a moment, then try again.');
  };

  return (
    <Page title="App lock">
      <Rise i={0}>
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          Story Heart opens with your fingerprint, face or screen lock, so your diary stays yours on a shared phone. While
          it’s on, reminders and notes don’t name your books.
        </T>
      </Rise>
      <Rise i={1} style={{ marginTop: 20 }}>
        <Group>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 16, gap: 12 }}>
            <T v="bodyM" style={{ flex: 1 }}>
              Lock Story Heart
            </T>
            <Toggle value={s.lockOn} onChange={turn} disabled={!phone} label="Lock Story Heart" />
          </View>
        </Group>
        {problem ? (
          <T v="body" style={{ paddingHorizontal: GUTTER, marginTop: 12 }}>
            {problem}
          </T>
        ) : null}
        {!phone ? (
          <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 10 }}>
            App lock is set in the app on your phone.
          </T>
        ) : null}
      </Rise>
      {s.lockOn ? (
        <Rise i={2} style={{ marginTop: 28 }}>
          <T v="section" style={{ paddingHorizontal: GUTTER }}>
            Lock again
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER, marginTop: 14 }}>
            {AFTER.map((a) => (
              <Chip key={a.s} label={a.label} on={s.lockAfter === a.s} onPress={() => (tick(), setSettings({ lockAfter: a.s }))} />
            ))}
          </View>
        </Rise>
      ) : null}
    </Page>
  );
}
