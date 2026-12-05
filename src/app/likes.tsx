import { View } from 'react-native';

import { INTEREST_GROUPS } from '@/lib/catalog';
import { setSettings, useSettings } from '@/lib/settings';
import { Rise, tick } from '@/ui/motion';
import { Chip, Page, T } from '@/ui/parts';
import { C, GUTTER } from '@/ui/theme';
import { ICONS } from '@/ui/welcome';

// What you like (from You): the kinds of book chosen at the welcome, changed here at any time. Home's picks, Today's
// first line and Chosen for you follow them at once.

export default function Likes() {
  const { interests } = useSettings();
  return (
    <Page title="What you like" sub={interests.length ? `${interests.length} chosen` : 'Pick a few'}>
      {INTEREST_GROUPS.map((g, gi) => (
        <Rise key={g.title} i={gi} style={{ marginTop: gi ? 22 : 6, paddingHorizontal: GUTTER }}>
          <T v="metaM" color={C.mute} accessibilityRole="header">
            {g.title}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {g.items.map((x) => {
              const on = interests.includes(x);
              return (
                <Chip
                  key={x}
                  label={x}
                  icon={ICONS[x]}
                  on={on}
                  onPress={() => {
                    tick();
                    setSettings({ interests: on ? interests.filter((y) => y !== x) : [...interests, x] });
                  }}
                />
              );
            })}
          </View>
        </Rise>
      ))}
    </Page>
  );
}
