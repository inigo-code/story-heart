import Constants from 'expo-constants';
import { useState } from 'react';
import { View } from 'react-native';

import { WHATS_NEW } from '@/lib/whatsNew';
import { Rise, tick } from '@/ui/motion';
import { Button, Page, T } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';

// What's new in this version (from About), newest first: the lines are written in the order they were made, so the
// latest are last in the list. The first few show; the rest open with Show all.

const FIRST = 10;

export default function WhatsNew() {
  const lines = [...WHATS_NEW.lines].reverse();
  const [all, setAll] = useState(lines.length <= FIRST + 2);
  const shown = all ? lines : lines.slice(0, FIRST);
  return (
    <Page title="What’s new" sub={`Version ${Constants.expoConfig?.version ?? ''} · ${lines.length === 1 ? 'one change' : `${lines.length} changes`}`}>
      <Rise i={0} style={{ paddingHorizontal: GUTTER, gap: 12, marginTop: 6 }}>
        {shown.map((l) => (
          <View key={l} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ width: 7, height: 7, borderRadius: R.pill, backgroundColor: C.flame, marginTop: 9 }} />
            <T v="body" color={C.ink2} style={{ flex: 1 }}>
              {l}
            </T>
          </View>
        ))}
        {all ? null : (
          <Button
            kind="outline"
            small
            label={`Show all ${lines.length}`}
            icon="expand-more"
            style={{ alignSelf: 'flex-start', marginTop: 6 }}
            onPress={() => {
              tick();
              setAll(true);
            }}
          />
        )}
      </Rise>
    </Page>
  );
}
