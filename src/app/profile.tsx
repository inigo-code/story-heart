import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useBadges } from '@/lib/badges';
import { useDiary } from '@/lib/diary';
import { sizeLabel, useDownloads } from '@/lib/downloads';
import { useEpisodes } from '@/lib/episodes';
import { unseen, useFriends } from '@/lib/friends';
import { badgeId } from '@/lib/growth';
import { useLikes } from '@/lib/likes';
import { useLists } from '@/lib/lists';
import { useProfile } from '@/lib/profile';
import { dayKey, useProgress } from '@/lib/progress';
import { useSettings } from '@/lib/settings';
import { finishedIn, hoursLabel, periodOf } from '@/lib/stats';
import { accountsOn, useSync } from '@/lib/sync';
import { BadgeCase } from '@/ui/badges';
import { MyFavourites } from '@/ui/favs';
import { Rise } from '@/ui/motion';
import { DoorTile, ReaderCard, RecapMini, TileFan, WeekBars } from '@/ui/readerCard';
import { FriendFace } from '@/ui/friends';
import { Sudar } from '@/ui/sudar';
import { Group, Icon, Page, RoundButton, Row, SectionHead } from '@/ui/parts';
import { BLOCKS, C, GUTTER, R } from '@/ui/theme';

// You: the reader's card (name, numbers and the year's goal), badges and favourites, then tiles for Statistics, Recap,
// their lists and Friends, and their books. What can be
// changed is on a page of its own, Settings, behind the gear (Inigo, 2026-12-22: it was all on this one long page).

export default function Profile() {
  const router = useRouter();
  const sync = useSync();
  const diary = useDiary();
  const downloads = useDownloads();
  const lists = useLists();
  const liked = useLikes().length;
  const me = useProfile();
  const friendState = useFriends();
  const fresh = sync.email ? unseen(friendState) : 0;
  const episodes = useEpisodes();
  // Books and episodes, as the Downloads page adds them up.
  const downloaded = downloads.total + episodes.total;
  const { total, streak, days } = useProgress();
  const { goal } = useSettings();
  const read = diary.on('read').length;
  const minutes = Math.round(total);
  const hours = Math.floor(minutes / 60);
  const now = new Date();
  const year = periodOf('year');
  const done = finishedIn(diary.all, year.start, year.end).length;
  const first = Math.min(...diary.all.map((e) => e.addedAt));
  // The books at the card's corner: those being read, then the last ones finished.
  const last = [...diary.on('reading'), ...diary.on('read')].sort((a, b) => Number(b.shelf === 'reading') - Number(a.shelf === 'reading') || b.updatedAt - a.updatedAt).map((e) => e.book);
  const week = Array.from({ length: 7 }, (_, k) => days[dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + k))] ?? 0);
  const month = periodOf('month');
  const monthMinutes = Object.entries(days).reduce((sum, [d, m]) => sum + (d.startsWith(dayKey(now).slice(0, 7)) ? m : 0), 0);
  const numbers = [
    { n: read.toLocaleString('en-IN'), label: read === 1 ? 'book read' : 'books read', onPress: () => router.push({ pathname: '/shelf', params: { s: 'read' } }) },
    hours >= 10 ? { n: hours.toLocaleString('en-IN'), label: 'hours', onPress: () => router.push('/stats') } : { n: minutes.toLocaleString('en-IN'), label: minutes === 1 ? 'minute' : 'minutes', onPress: () => router.push('/stats') },
    { n: String(streak), label: 'day streak', onPress: () => router.push('/streak') },
  ];
  // The badges worn on the profile, then the latest ones; places still empty show, in clay, what's closest to being won.
  const badges = useBadges();
  const standing = Object.values(badges.list).flat();
  const worn = badges.worn.map((id) => standing.find((b) => badgeId(b.family, b.n) === id)).filter((b) => !!b);
  const showing = [...new Set([...worn, ...badges.latest, ...badges.next.slice(1)])].slice(0, 3);
  return (
    <Page barTitle="You" actions={<RoundButton name="settings" label="Settings" onPress={() => router.push('/settings')} />}>
      <Rise i={0} style={{ marginTop: 4 }}>
        <ReaderCard
          name={me.name}
          bio={me.bio}
          photo={me.photo}
          since={Number.isFinite(first) ? new Date(first).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : undefined}
          books={last}
          numbers={numbers}
          goal={goal ? { done, of: goal, year: now.getFullYear() } : undefined}
        />
      </Rise>

      <Rise i={1} style={{ marginTop: 12 }}>
        <BadgeCase badges={showing} count={badges.count} next={badges.next[0]} onAll={() => router.push('/badges')} />
      </Rise>

      <Rise i={2} style={{ marginTop: 26 }}>
        <MyFavourites />
      </Rise>

      <Rise i={2} style={{ marginTop: 30, flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: GUTTER }}>
        <DoorTile title="Statistics" line={week.some(Boolean) ? `${hoursLabel(week.reduce((a, b) => a + b, 0))} in seven days` : 'Books, pages, minutes and streaks'} onPress={() => router.push('/stats')}>
          <WeekBars days={week} />
        </DoorTile>
        <DoorTile title="Recap" line="A picture of your month to share" block={0} onPress={() => router.push('/recap')}>
          <RecapMini month={month.start.toLocaleDateString('en-IN', { month: 'long' })} hours={monthMinutes >= 90 ? `${Math.round(monthMinutes / 60)} hours` : monthMinutes >= 1 ? `${Math.round(monthMinutes)} min` : 'So far'} color={BLOCKS[0].fg} />
        </DoorTile>
        <DoorTile title="Your lists" line={lists.length ? lists.map((l) => l.name).join(', ') : 'Books that belong together'} block={3} onPress={() => router.push('/lists')}>
          {lists[0]?.books.length ? <TileFan books={lists[0].books} /> : <Icon name="format-list-bulleted" size={40} color={BLOCKS[3].fg} />}
        </DoorTile>
        {accountsOn ? (
          <DoorTile title="Friends" line={fresh ? `${fresh} new for you` : 'Read along with people you know'} onPress={() => router.push('/friends')}>
            {friendState.friends.length ? (
              <View style={{ flexDirection: 'row' }}>
                {friendState.friends.slice(0, 4).map((f, k) => (
                  <View key={f.id} style={{ marginLeft: k ? -14 : 0, borderRadius: R.pill, borderWidth: 2, borderColor: C.card }}>
                    <FriendFace f={f} size={46} />
                  </View>
                ))}
              </View>
            ) : (
              <Sudar size={72} mood="glad" />
            )}
          </DoorTile>
        ) : null}
      </Rise>

      <Rise i={3} style={{ marginTop: 26 }}>
        <SectionHead title="Library" />
        <Group style={{ marginTop: 12 }}>
          <Row icon="favorite-border" title="Liked books" sub={liked ? undefined : 'A heart on any book’s page'} value={liked ? liked.toLocaleString('en-IN') : undefined} onPress={() => router.push('/liked')} divider={false} />
          <Row icon="library-add" title="Bring your books" sub="From Goodreads or StoryGraph" onPress={() => router.push('/import')} />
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
