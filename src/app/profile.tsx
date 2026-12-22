import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useBadges } from '@/lib/badges';
import { useDiary } from '@/lib/diary';
import { sizeLabel, useDownloads } from '@/lib/downloads';
import { useEpisodes } from '@/lib/episodes';
import { unseen, useFriends } from '@/lib/friends';
import { BADGE_COUNT, badgeId, badgeOf, titleFor } from '@/lib/growth';
import { useProfile } from '@/lib/profile';
import { useProgress } from '@/lib/progress';
import { setSettings, useSettings } from '@/lib/settings';
import { timeLabel } from '@/lib/stats';
import { accountsOn, useSync } from '@/lib/sync';
import { Avatar } from '@/ui/avatar';
import { Badge } from '@/ui/badge3d';
import { MyFavourites } from '@/ui/favs';
import { Rise, Tap } from '@/ui/motion';
import { openMenu } from '@/ui/menu';
import { restartApp, updatesOn } from '@/ui/updates';
import { Button, Group, Icon, Page, Row, SectionHead, T } from '@/ui/parts';
import { C, DARK, followPhone, GUTTER, R } from '@/ui/theme';

// You: the reader's numbers, badges and favourites, the account (optional), reading goals, downloads and settings, then About.

const APPEARANCES = [
  { id: 'system', label: 'Same as phone', icon: 'brightness-auto' },
  { id: 'light', label: 'Light', icon: 'light-mode' },
  { id: 'dark', label: 'Dark', icon: 'dark-mode' },
] as const;

export default function Profile() {
  const router = useRouter();
  const s = useSettings();
  // The day's reading goal, chosen here (it once sent the reader back through the welcome to change it).
  const chooseDaily = () =>
    openMenu('Daily reading', [
      ...[5, 10, 15, 20, 30, 45, 60].map((m) => ({ icon: (m === s.dailyMinutes ? 'check' : 'schedule') as 'check' | 'schedule', label: `${m} minutes a day`, onPress: () => setSettings({ dailyMinutes: m }) })),
      { icon: s.dailyMinutes ? 'all-inclusive' : 'check', label: 'Any reading counts', onPress: () => setSettings({ dailyMinutes: 0 }) },
    ]);
  const sync = useSync();
  const diary = useDiary();
  const downloads = useDownloads();
  const me = useProfile();
  const friendState = useFriends();
  const fresh = sync.email ? unseen(friendState) : 0;
  const episodes = useEpisodes();
  // Books and episodes, as the Downloads page adds them up.
  const downloaded = downloads.total + episodes.total;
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
  const { total, streak } = useProgress();
  const read = diary.on('read').length;
  const minutes = Math.round(total);
  const stats = [
    { n: read.toLocaleString('en-IN'), label: read === 1 ? 'book read' : 'books read' },
    { n: minutes.toLocaleString('en-IN'), label: minutes === 1 ? 'minute' : 'minutes' },
    { n: String(streak), label: 'day streak' },
  ];
  // The badges worn on the profile, else the latest ones; before any is won, the first to win, in clay.
  const badges = useBadges();
  const worn = badges.worn.map((id) => badgeOf(id)!);
  const showing = (worn.length ? worn : badges.latest.length ? badges.latest : [badges.list.books[0]!]).slice(0, 3);
  return (
    <Page title="You">
      <Rise i={0}>
        <Tap
          onPress={() => router.push('/profile-edit')}
          accessibilityRole="button"
          accessibilityLabel="Edit your profile"
          scale={0.98}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: GUTTER, paddingVertical: 4, marginBottom: 16 }}>
          <Avatar uri={me.photo} name={me.name} size={72} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="title" numberOfLines={2}>
              {me.name || 'Add your name'}
            </T>
            <T v="meta" color={C.ink2} numberOfLines={2}>
              {me.bio || (me.name ? 'Add a line about what you love to read' : 'And a photo, for Home and your friends')}
            </T>
          </View>
          <Icon name="edit" size={20} color={C.mute} />
        </Tap>
      </Rise>
      <Rise i={1} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: GUTTER }}>
        {stats.map((x) => (
          <View key={x.label} style={{ flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, paddingVertical: 16, alignItems: 'center' }}>
            <T v="numeral">{x.n}</T>
            <T v="small" color={C.ink2} style={{ textAlign: 'center', paddingHorizontal: 6 }}>
              {x.label}
            </T>
          </View>
        ))}
      </Rise>

      <Rise i={1} style={{ marginTop: 12 }}>
        <Tap
          onPress={() => router.push('/badges')}
          accessibilityRole="button"
          accessibilityLabel={`Badges, ${badges.count} of ${BADGE_COUNT}`}
          scale={0.98}
          style={{ marginHorizontal: GUTTER, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, paddingVertical: 12, paddingLeft: 12, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flexDirection: 'row' }}>
            {showing.map((b, i) => (
              <View key={badgeId(b.family, b.n)} style={{ marginLeft: i ? -14 : 0 }}>
                <Badge family={b.family} n={b.n} earned={badges.count > 0} size={56} />
              </View>
            ))}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="label">{titleFor(badges.count) || 'Badges'}</T>
            <T v="meta" color={C.ink2}>
              {badges.count ? `${badges.count} of ${BADGE_COUNT} badges` : 'Your first is one book away'}
            </T>
          </View>
          <Icon name="chevron-right" size={22} color={C.mute} />
        </Tap>
      </Rise>

      <Rise i={2} style={{ marginTop: 26 }}>
        <MyFavourites />
      </Rise>

      <Rise i={2} style={{ marginHorizontal: GUTTER, marginTop: 28, borderRadius: R.hero, backgroundColor: C.deep, padding: 20, gap: 14 }}>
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

      <Rise i={2} style={{ marginTop: 26 }}>
        <SectionHead title="Reading" />
        <Group style={{ marginTop: 12 }}>
          {/* What to look at first (your numbers, Recap, friends), then the settings (Inigo: the order felt illogical). */}
          <Row icon="bar-chart" title="Statistics" sub="Books, pages, minutes and streaks" onPress={() => router.push('/stats')} divider={false} />
          <Row icon="auto-awesome" title="Recap" sub="Your month or year, as a picture to share" onPress={() => router.push('/recap')} />
          {accountsOn ? <Row icon="group" title="Friends" sub={fresh ? `${fresh} new for you` : 'Read along with the people you add'} onPress={() => router.push('/friends')} /> : null}
          <Row icon="local-fire-department" title="Daily reading" value={s.dailyMinutes ? `${s.dailyMinutes} min` : 'Off'} onPress={chooseDaily} />
          <Row icon="flag" title="Yearly goal" value={s.goal ? `${s.goal} books` : 'Not set'} onPress={() => router.push('/goal')} />
          <Row icon="notifications-none" title="Reading reminder" value={s.reminderOn ? timeLabel(s.reminderMinutes) : 'Off'} onPress={() => router.push('/reminder')} />
          <Row icon="favorite-border" title="What you like" value={s.interests.length ? `${s.interests.length} kinds` : 'None yet'} onPress={() => router.push('/likes')} />
        </Group>
      </Rise>

      <Rise i={3} style={{ marginTop: 26 }}>
        <SectionHead title="Library" />
        <Group style={{ marginTop: 12 }}>
          <Row icon="library-add" title="Bring your books" sub="From Goodreads or StoryGraph" onPress={() => router.push('/import')} divider={false} />
          <Row icon="phone-android" title="Your books" sub="Books and audiobooks from this phone" onPress={() => router.push('/mine')} />
          <Row icon="dns" title="Net Library" sub="Your servers and catalogues" onPress={() => router.push('/sources')} />
          <Row icon="download" title="Downloads and storage" value={downloaded ? sizeLabel(downloaded) : undefined} onPress={() => router.push('/downloads')} />
        </Group>
      </Rise>

      <Rise i={4} style={{ marginTop: 26 }}>
        {/* For readers who don't read Tamil: the library and StoryLines can each be English only. */}
        <SectionHead title="Languages" />
        <Group style={{ marginTop: 12 }}>
          <Row
            icon="library-books"
            title="Tamil books"
            sub="In Library, Search and your picks"
            value={s.langs.includes('ta') ? 'On' : 'Off'}
            onPress={() => setSettings({ langs: s.langs.includes('ta') ? ['en'] : ['en', 'ta'] })}
            divider={false}
          />
          <Row icon="format-quote" title="Tamil lines" sub="In StoryLines and when you open" value={s.tamilLines ? 'On' : 'Off'} onPress={() => setSettings({ tamilLines: !s.tamilLines })} />
        </Group>
      </Rise>

      <Rise i={4} style={{ marginTop: 26 }}>
        <SectionHead title="Look" />
        <Group style={{ marginTop: 12 }}>
          <Row icon={DARK ? 'dark-mode' : 'light-mode'} title="Appearance" value={APPEARANCES.find((a) => a.id === s.appearance)?.label ?? 'Same as phone'} onPress={chooseLook} divider={false} />
          <Row icon="format-quote" title="A line as you open" sub="From StoryLines, each time the app starts" value={s.openingLine ? 'On' : 'Off'} onPress={() => setSettings({ openingLine: !s.openingLine })} />
        </Group>
      </Rise>

      <Rise i={5} style={{ marginTop: 26 }}>
        <SectionHead title="Privacy" />
        <Group style={{ marginTop: 12 }}>
          <Row icon="lock" title="App lock" value={s.lockOn ? 'On' : 'Off'} onPress={() => router.push('/lock')} divider={false} />
          <Row icon="backup" title="Backup" sub="Save your diary to a file, or open one" onPress={() => router.push('/backup')} />
        </Group>
      </Rise>

      <Rise i={6} style={{ marginTop: 26 }}>
        <Group>
          <Row icon="info" title="About Story Heart" sub="What’s new, credits, Report a problem" onPress={() => router.push('/about')} divider={false} />
          {updatesOn ? <Row icon="system-update" title="Updates" sub="Small fixes arrive by themselves, with What’s new" value={s.updateCheck ? 'On' : 'Off'} onPress={() => setSettings({ updateCheck: !s.updateCheck })} /> : null}
        </Group>
      </Rise>
    </Page>
  );
}
