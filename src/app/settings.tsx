import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useExtraAccess } from '@/lib/extras';
import { setSettings, useSettings } from '@/lib/settings';
import { timeLabel } from '@/lib/stats';
import { accountsOn, useSync } from '@/lib/sync';
import { openMenu } from '@/ui/menu';
import { Rise } from '@/ui/motion';
import { toast } from '@/ui/toast';
import { addWidget, hasWidget } from '@/widget/widgets';
import { Button, Group, Icon, Page, Row, SectionHead, T } from '@/ui/parts';
import { C, DARK, followPhone, GUTTER, R } from '@/ui/theme';
import { restartApp, updatesOn } from '@/ui/updates';

// Settings, from the gear on You: the account, Premium, then what can be changed, the most used first. What there is to look at
// (numbers, badges, friends, the reader's books) stays on You.

const APPEARANCES = [
  { id: 'system', label: 'Same as phone', icon: 'brightness-auto' },
  { id: 'light', label: 'Light', icon: 'light-mode' },
  { id: 'dark', label: 'Dark', icon: 'dark-mode' },
] as const;

export default function Settings() {
  const router = useRouter();
  const s = useSettings();
  const sync = useSync();
  const access = useExtraAccess();
  // The day's reading goal, chosen here (it once sent the reader back through the welcome to change it).
  const chooseDaily = () =>
    openMenu('Daily reading', [
      ...[5, 10, 15, 20, 30, 45, 60].map((m) => ({ icon: (m === s.dailyMinutes ? 'check' : 'schedule') as 'check' | 'schedule', label: `${m} minutes a day`, onPress: () => setSettings({ dailyMinutes: m }) })),
      { icon: s.dailyMinutes ? 'all-inclusive' : 'check', label: 'Any reading counts', onPress: () => setSettings({ dailyMinutes: 0 }) },
    ]);
  // A new look restarts the app (its colours are set as it starts), once the menu has gone.
  const chooseLook = () =>
    openMenu(
      'Appearance',
      APPEARANCES.map((a) => ({
        icon: a.id === s.appearance ? 'check' : a.icon,
        label: a.label,
        onPress: () => {
          if (a.id === s.appearance) return;
          setSettings({ appearance: a.id });
          if (a.id === 'system') followPhone();
          setTimeout(restartApp, 350);
        },
      })),
    );
  const putWidget = () =>
    void addWidget().then((asked) => {
      if (!asked) toast('Hold a finger on your home screen, then choose Widgets and Story Heart.', undefined, 'info');
    });
  return (
    <Page title="Settings">
      <Rise i={0} style={{ marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: C.deep, padding: 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <View style={{ width: 48, height: 48, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={sync.email ? 'cloud-done' : 'lock'} size={22} color={C.white} filled />
          </View>
          <View style={{ flex: 1 }}>
            <T v="label" color={C.white} numberOfLines={2}>
              {sync.email ?? 'Your diary stays on this phone'}
            </T>
            <T v="meta" color="rgba(255,255,255,0.7)">
              {sync.email ? (sync.state === 'error' ? 'Not synced just now. It tries again soon.' : 'Your diary syncs with your other phones.') : accountsOn ? 'Sign in only to have it on your other phones too.' : 'Nothing leaves it. Sign-in for your other phones comes later.'}
            </T>
          </View>
        </View>
        {accountsOn ? <Button small kind="light" label={sync.email ? 'Account' : 'Sign in'} onPress={() => router.push('/account')} style={{ alignSelf: 'flex-start' }} /> : null}
      </Rise>

      {/* Only where it can be bought, or is already the reader's (lib/extras.ts). At the top, where Inigo
          asked for it (2026-12-24). */}
      {access !== 'hidden' ? (
        <Rise i={1} style={{ marginTop: 14 }}>
          <Group>
            <Row icon="auto-awesome" title="Story Heart Premium" sub={access === 'open' ? 'Yours. Thank you.' : 'A few extras, and it keeps the app going'} onPress={() => router.push('/premium')} divider={false} />
            <Row icon="favorite-border" title="Support Heart Apps" sub="A badge beside your name, or a chai" onPress={() => router.push('/support')} />
          </Group>
        </Rise>
      ) : null}

      <Rise i={1} style={{ marginTop: 26 }}>
        <SectionHead title="Reading" />
        <Group style={{ marginTop: 12 }}>
          <Row icon="local-fire-department" title="Daily reading" value={s.dailyMinutes ? `${s.dailyMinutes} min` : 'Off'} onPress={chooseDaily} divider={false} />
          <Row icon="flag" title="Yearly goal" value={s.goal ? `${s.goal} books` : 'Not set'} onPress={() => router.push('/goal')} />
          <Row icon="notifications-none" title="Reading reminder" value={s.reminderOn ? timeLabel(s.reminderMinutes) : 'Off'} onPress={() => router.push('/reminder')} />
          <Row icon="favorite-border" title="What you like" value={s.interests.length ? `${s.interests.length} kinds` : 'None yet'} onPress={() => router.push('/likes')} />
        </Group>
      </Rise>

      <Rise i={2} style={{ marginTop: 26 }}>
        {/* For readers who don't read Tamil: the library and StoryLines can each be English only. */}
        <SectionHead title="Languages" />
        <Group style={{ marginTop: 12 }}>
          <Row
            icon="library-books"
            title="Tamil books"
            sub="In Library, Search and your picks"
            on={s.langs.includes('ta')}
            onPress={() => setSettings({ langs: s.langs.includes('ta') ? ['en'] : ['en', 'ta'] })}
            divider={false}
          />
          <Row icon="format-quote" title="Tamil lines" sub="In StoryLines and when you open" on={s.tamilLines} onPress={() => setSettings({ tamilLines: !s.tamilLines })} />
        </Group>
      </Rise>

      <Rise i={2} style={{ marginTop: 26 }}>
        <SectionHead title="Look" />
        <Group style={{ marginTop: 12 }}>
          <Row icon={DARK ? 'dark-mode' : 'light-mode'} title="Appearance" value={APPEARANCES.find((a) => a.id === s.appearance)?.label ?? 'Same as phone'} onPress={chooseLook} divider={false} />
          <Row icon="format-quote" title="A line as you open" sub="From StoryLines, each time the app starts" on={s.openingLine} onPress={() => setSettings({ openingLine: !s.openingLine })} />
          {hasWidget() ? <Row icon="smartphone" title="Home-screen widget" sub="Your book and Sudar, a tap from the page" onPress={putWidget} /> : null}
        </Group>
      </Rise>

      <Rise i={3} style={{ marginTop: 26 }}>
        <SectionHead title="Privacy" />
        <Group style={{ marginTop: 12 }}>
          <Row icon="lock" title="App lock" value={s.lockOn ? 'On' : 'Off'} onPress={() => router.push('/lock')} divider={false} />
          <Row icon="backup" title="Backup" sub="Save your diary to a file, or open one" onPress={() => router.push('/backup')} />
        </Group>
      </Rise>

      <Rise i={3} style={{ marginTop: 26 }}>
        <Group>
          {updatesOn ? <Row icon="system-update" title="Updates" sub="Small fixes arrive by themselves, with What’s new" on={s.updateCheck} onPress={() => setSettings({ updateCheck: !s.updateCheck })} /> : null}
        </Group>
      </Rise>
    </Page>
  );
}
