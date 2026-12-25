import { View } from 'react-native';

import { sharesOf, useFriends } from '@/lib/friends';
import { setProfile, useProfile } from '@/lib/profile';
import { touchedNow } from '@/lib/sync';
import { tick } from '@/ui/motion';
import { Group, Page, SwitchRow, T } from '@/ui/parts';
import { C, GUTTER } from '@/ui/theme';

// What friends see: a switch for each thing friends can look at, from the foot of Friends (Inigo, 2026-12-24; it was in
// Your profile). Set at once; nothing to save.

export default function FriendsSee() {
  const { more } = useFriends();
  const { sharing } = useProfile();
  return (
    <Page title="What friends see">
      <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 4 }}>
        {`${more ? 'Each one only while it’s on.' : 'Only the friends you add, never anyone else.'} They always see your name, photo and line about you. A quote goes only when you share it.`}
      </T>
      <Group style={{ marginTop: 18 }}>
        {sharesOf(more).map((s, i) => (
          <SwitchRow key={s.id} value={sharing[s.id]} onChange={(on) => (tick(), setProfile({ sharing: { ...sharing, [s.id]: on } }), touchedNow())} label={s.title} style={{ gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodyM">{s.title}</T>
              <T v="meta" color={C.ink2}>
                {s.sub}
              </T>
            </View>
          </SwitchRow>
        ))}
      </Group>
    </Page>
  );
}
