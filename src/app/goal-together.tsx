import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';

import { createCircle, useFriends } from '@/lib/friends';
import { FriendFace } from '@/ui/friends';
import { Tap, tick } from '@/ui/motion';
import { Button, Chip, Icon, Page, T } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { GOAL_CHOICES, goalLabel } from '@/ui/together';

// A goal together: a name, minutes a week, and the friends to ask (up to seven). Each friend says yes before they join,
// and everyone's reading that week adds up on one bar.

export default function GoalTogether() {
  const router = useRouter();
  const { friends } = useFriends();
  const [name, setName] = useState('Our reading week');
  const [weekly, setWeekly] = useState(600);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const toggle = (id: string) => {
    tick();
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 7 ? c : [...c, id]));
  };
  const start = async () => {
    if (!chosen.length || busy) return;
    tick();
    setBusy(true);
    try {
      await createCircle(name.trim() || 'Our reading week', weekly, chosen);
      toast(chosen.length === 1 ? 'Asked. It starts as soon as they say yes.' : 'Asked. Each friend joins when they say yes.', undefined, 'flag');
      router.back();
    } catch {
      setBusy(false);
      toast('That didn’t go through. Check your connection and try again.', undefined, 'cloud-off');
    }
  };

  return (
    <Page title="A goal together">
      <View style={{ paddingHorizontal: GUTTER }}>
        <T v="body" color={C.ink2}>
          Pick a few friends and the minutes you’ll read and listen to this week, all together. Every week starts again on Monday.
        </T>
      </View>

      <View style={{ paddingHorizontal: GUTTER, marginTop: 24, gap: 10 }}>
        <T v="label">Its name</T>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={40}
          placeholder="Our reading week"
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          accessibilityLabel="The goal's name"
          style={[{ minHeight: 52, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, color: C.ink }, inputFont(F.sans, 16, name), Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
        />
      </View>

      <View style={{ paddingHorizontal: GUTTER, marginTop: 24, gap: 10 }}>
        <T v="label">Hours a week, all together</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {GOAL_CHOICES.map((m) => (
            <Chip key={m} label={goalLabel(m)} on={weekly === m} onPress={() => (tick(), setWeekly(m))} />
          ))}
        </View>
      </View>

      <View style={{ paddingHorizontal: GUTTER, marginTop: 24, gap: 10 }}>
        <T v="label">{chosen.length ? `Friends to ask · ${chosen.length}` : 'Friends to ask'}</T>
        {friends.length ? (
          <View style={{ borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
            {friends.map((f, i) => {
              const on = chosen.includes(f.id);
              return (
                <Tap key={f.id} onPress={() => toggle(f.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={f.name} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <FriendFace f={f} size={38} />
                  <T v="label" numberOfLines={1} style={{ flex: 1 }}>
                    {f.name}
                  </T>
                  <Icon name={on ? 'check-circle' : 'radio-button-unchecked'} size={24} color={on ? C.ink : C.mute} />
                </Tap>
              );
            })}
          </View>
        ) : (
          <T v="body" color={C.ink2}>
            Add a friend first, then start a goal with them.
          </T>
        )}
        <T v="small" color={C.mute}>
          Everyone in it sees each other’s name and minutes in it, and nothing more. Up to eight of you.
        </T>
      </View>

      <View style={{ paddingHorizontal: GUTTER, marginTop: 28 }}>
        <Button label={busy ? 'Asking…' : 'Ask them'} icon="flag" busy={busy} disabled={!chosen.length} onPress={start} />
      </View>
    </Page>
  );
}
