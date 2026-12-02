import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useSettings } from '@/lib/settings';
import { Group, Icon, Row, SectionHead, T, TabPage } from '@/ui/parts';
import { K, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// You: the account (optional), the reading goal, the reminder and the rest of the settings, then About.

export default function You() {
  const router = useRouter();
  const s = useSettings();
  const soon = () => toast('Coming in a later update');
  return (
    <TabPage title="You">
      <View style={{ backgroundColor: K.indigoSoft, borderRadius: R.panel, padding: 18, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <Icon name="account-circle" size={48} color={K.indigo} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="cardTitle">Your diary stays on this phone</T>
          <T v="meta" color={K.ink2}>
            Sign in only if you want it on your other phones too. Nothing leaves this phone until then.
          </T>
        </View>
      </View>
      <Group>
        <Row icon="flag" title="Reading goal" value={s.goal ? `${s.goal} books` : 'Not set'} onPress={soon} divider={false} />
        <Row icon="notifications-none" title="Reading reminder" value={s.reminderOn ? 'On' : 'Off'} onPress={soon} />
        <Row icon="lock-outline" title="App lock" value={s.lockOn ? 'On' : 'Off'} onPress={soon} />
        <Row icon="backup" title="Backup" sub="Save your diary to a file, or open one" onPress={soon} />
      </Group>
      <SectionHead title="Story Heart" />
      <Group>
        <Row icon="new-releases" title="What's new" onPress={() => router.push('/about')} divider={false} />
        <Row icon="info-outline" title="About" sub="Sources, Heart Apps and Report a problem" onPress={() => router.push('/about')} />
      </Group>
    </TabPage>
  );
}
