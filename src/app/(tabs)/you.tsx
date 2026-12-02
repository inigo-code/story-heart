import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { setSettings, useSettings } from '@/lib/settings';
import { Rise } from '@/ui/motion';
import { Group, Icon, Row, SectionHead, T, TabPage } from '@/ui/parts';
import { K, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// You: the reader's numbers, the account (optional), the goals and settings, then About.

export default function You() {
  const router = useRouter();
  const s = useSettings();
  const soon = () => toast('Coming in a later update');
  const stats = [
    { n: '0', label: 'books read' },
    { n: '0', label: 'minutes' },
    { n: '0', label: 'quotes' },
  ];
  return (
    <TabPage title="You">
      <Rise i={0} style={{ flexDirection: 'row', gap: 10 }}>
        {stats.map((x) => (
          <View key={x.label} style={{ flex: 1, backgroundColor: K.card, borderRadius: R.card, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: K.hair }}>
            <T v="numeral" color={K.indigo}>
              {x.n}
            </T>
            <T v="small" color={K.mute}>
              {x.label}
            </T>
          </View>
        ))}
      </Rise>
      <Rise i={1} style={{ backgroundColor: K.indigoSoft, borderRadius: R.panel, padding: 18, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: K.card, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="phone-android" size={24} color={K.indigo} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="label">Your diary stays on this phone</T>
          <T v="meta" color={K.ink2}>
            Sign in only to have it on your other phones too.
          </T>
        </View>
      </Rise>
      <Rise i={2}>
        <Group>
          <Row icon="timer" title="Daily reading" value={s.dailyMinutes ? `${s.dailyMinutes} min` : 'Off'} onPress={() => setSettings({ onboarded: false })} divider={false} />
          <Row icon="flag" title="Yearly goal" value={s.goal ? `${s.goal} books` : 'Not set'} onPress={soon} />
          <Row icon="notifications-none" title="Reading reminder" value={s.reminderOn ? 'On' : 'Off'} onPress={soon} />
          <Row icon="lock" title="App lock" value={s.lockOn ? 'On' : 'Off'} onPress={soon} />
          <Row icon="backup" title="Backup" sub="Save your diary to a file, or open one" onPress={soon} />
        </Group>
      </Rise>
      <Rise i={3}>
        <SectionHead title="Story Heart" />
        <Group style={{ marginTop: 10 }}>
          <Row icon="info" title="About" sub="What's new, sources, Heart Apps and Report a problem" onPress={() => router.push('/about')} divider={false} />
        </Group>
      </Rise>
    </TabPage>
  );
}
