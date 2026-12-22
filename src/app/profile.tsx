import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useBadges } from '@/lib/badges';
import { useDiary } from '@/lib/diary';
import { sizeLabel, useDownloads } from '@/lib/downloads';
import { useEpisodes } from '@/lib/episodes';
import { unseen, useFriends } from '@/lib/friends';
import { badgeId } from '@/lib/growth';
import { useProfile } from '@/lib/profile';
import { useProgress } from '@/lib/progress';
import { accountsOn, useSync } from '@/lib/sync';
import { Avatar } from '@/ui/avatar';
import { BadgeCase } from '@/ui/badges';
import { MyFavourites } from '@/ui/favs';
import { Rise, Tap } from '@/ui/motion';
import { Group, Icon, Page, RoundButton, Row, SectionHead, T } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';

// You: the reader's name, numbers, badges and favourites, then Statistics, Recap, Friends and their books. What can be
// changed is on a page of its own, Settings, behind the gear (Inigo, 2026-12-22: it was all on this one long page).

export default function Profile() {
  const router = useRouter();
  const sync = useSync();
  const diary = useDiary();
  const downloads = useDownloads();
  const me = useProfile();
  const friendState = useFriends();
  const fresh = sync.email ? unseen(friendState) : 0;
  const episodes = useEpisodes();
  // Books and episodes, as the Downloads page adds them up.
  const downloaded = downloads.total + episodes.total;
  const { total, streak } = useProgress();
  const read = diary.on('read').length;
  const minutes = Math.round(total);
  const stats = [
    { n: read.toLocaleString('en-IN'), label: read === 1 ? 'book read' : 'books read' },
    { n: minutes.toLocaleString('en-IN'), label: minutes === 1 ? 'minute' : 'minutes' },
    { n: String(streak), label: 'day streak' },
  ];
  // The badges worn on the profile, then the latest ones; places still empty show, in clay, what's closest to being won.
  const badges = useBadges();
  const standing = Object.values(badges.list).flat();
  const worn = badges.worn.map((id) => standing.find((b) => badgeId(b.family, b.n) === id)).filter((b) => !!b);
  const showing = [...new Set([...worn, ...badges.latest, ...badges.next.slice(1)])].slice(0, 3);
  return (
    <Page title="You" actions={<RoundButton name="settings" label="Settings" onPress={() => router.push('/settings')} />}>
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
        <BadgeCase badges={showing} count={badges.count} next={badges.next[0]} onAll={() => router.push('/badges')} />
      </Rise>

      <Rise i={2} style={{ marginTop: 26 }}>
        <MyFavourites />
      </Rise>

      <Rise i={2} style={{ marginTop: 26 }}>
        <SectionHead title="Reading" />
        <Group style={{ marginTop: 12 }}>
          <Row icon="bar-chart" title="Statistics" sub="Books, pages, minutes and streaks" onPress={() => router.push('/stats')} divider={false} />
          <Row icon="auto-awesome" title="Recap" sub="Your month or year, as a picture to share" onPress={() => router.push('/recap')} />
          {accountsOn ? <Row icon="group" title="Friends" sub={fresh ? `${fresh} new for you` : 'Read along with the people you add'} onPress={() => router.push('/friends')} /> : null}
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
        <Group>
          <Row icon="settings" title="Settings" sub={accountsOn ? 'Account, goals, reminder, look, languages, app lock' : 'Goals, reminder, look, languages, app lock'} onPress={() => router.push('/settings')} divider={false} />
          <Row icon="info" title="About Story Heart" sub="What’s new, credits, Report a problem" onPress={() => router.push('/about')} />
        </Group>
      </Rise>
    </Page>
  );
}
