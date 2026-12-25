// Plain React in this file: it reads the friends' store while drawing (friendById, cheered, commentCount and the like),
// and the React Compiler would keep the first answers, so a cheer or a count would change and the page wouldn't.
'use no memo';

import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useBadges } from '@/lib/badges';
import { friendById, profileOf, useFriends } from '@/lib/friends';
import { BADGE_COUNT, FAMILY_IDS, FAMILY_NAME, badgeOf, nextTitle, titleFor } from '@/lib/growth';
import { NAMELESS, firstOf } from '@/lib/names';
import { Badge, openBadge } from '@/ui/badge3d';
import { BadgeShelf, NextBadge } from '@/ui/badges';
import { Rise, Tap, tick } from '@/ui/motion';
import { Later, Page, SectionHead, T } from '@/ui/parts';
import { C, F, GUTTER, R } from '@/ui/theme';

// Badges: what the reader is called for them and the last one won, the three closest to being won, then every badge on
// its family's shelves, won or still in clay. A tap holds one up.

export default function Badges() {
  const { of } = useLocalSearchParams<{ of?: string }>();
  return of ? <Theirs id={of} /> : <Mine />;
}

/** A friend's badges: the ones they've won, on the same shelves. */
function Theirs({ id }: { id: string }) {
  useFriends();
  const f = friendById(id);
  const short = f ? firstOf(f.name) : NAMELESS;
  const won = Object.keys(profileOf(id).badges?.won ?? {}).map(badgeOf).filter((b) => !!b);
  return (
    <Page title={`${short}’s badges`} sub={`${won.length} of ${BADGE_COUNT}`}>
      {won.length ? null : (
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          {`${short} keeps these to themselves.`}
        </T>
      )}
      {FAMILY_IDS.map((family) => {
        const all = won.filter((b) => b.family === family).sort((a, b) => a.n - b.n);
        if (!all.length) return null;
        return (
          <View key={family} style={{ marginTop: 14, marginBottom: 18 }}>
            <SectionHead title={FAMILY_NAME[family]} />
            <View style={{ marginTop: 14, gap: 18 }}>
              {Array.from({ length: Math.ceil(all.length / 3) }, (_, k) => (
                <BadgeShelf key={k} badges={all.slice(k * 3, k * 3 + 3)} whose={short} friend={id} />
              ))}
            </View>
          </View>
        );
      })}
    </Page>
  );
}

function Mine() {
  const { list, latest, next, count } = useBadges();
  const last = latest[0];
  const step = nextTitle(count);
  return (
    <Page title="Badges">
      <Rise i={0} style={{ marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: C.stage, paddingVertical: 20, paddingLeft: 14, paddingRight: 20, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Tap onPress={() => (tick(), openBadge(last ?? list.books[0]!))} accessibilityRole="button" accessibilityLabel={last ? `Your latest badge, ${last.name}` : 'Your first badge'} scale={0.95}>
          <Badge family={last?.family ?? 'books'} n={last?.n ?? 1} earned={!!last} size={124} />
        </Tap>
        <View style={{ flex: 1, gap: 4 }}>
          <T style={{ fontFamily: F.italic, fontSize: 23, lineHeight: 28, color: C.flame }}>{titleFor(count) || 'Your first is near'}</T>
          <T v="bodyM" color={C.cream}>{`${count} of ${BADGE_COUNT} badges`}</T>
          <View style={{ height: 6, borderRadius: R.pill, backgroundColor: C.stage2, overflow: 'hidden', marginVertical: 6 }}>
            <View style={{ width: `${Math.max(2, Math.round((count / BADGE_COUNT) * 100))}%`, height: 6, borderRadius: R.pill, backgroundColor: C.flame }} />
          </View>
          <T v="small" color={C.cream2}>
            {step ? `${step.left} more and you’re a ${step.title.toLowerCase()}.` : 'Every title is yours.'}
          </T>
        </View>
      </Rise>

      {next.length ? (
        <Rise i={1} style={{ marginTop: 28 }}>
          <SectionHead title="Closest to you" />
          <View style={{ paddingHorizontal: GUTTER, marginTop: 12, gap: 10 }}>
            {next.slice(0, 3).map((s) => (
              <NextBadge key={s.family} s={s} />
            ))}
          </View>
        </Rise>
      ) : null}

      {FAMILY_IDS.map((f, i) => {
        const all = list[f];
        const won = all.filter((s) => s.at !== undefined).length;
        const shelves = Array.from({ length: Math.ceil(all.length / 3) }, (_, k) => all.slice(k * 3, k * 3 + 3));
        const body = (
          <View style={{ marginTop: 32 }}>
            <SectionHead title={FAMILY_NAME[f]} sub={f === 'special' ? `${won} of ${all.length}. Tap one to see how it’s won.` : `${won} of ${all.length}`} />
            <View style={{ marginTop: 14, gap: 18 }}>
              {shelves.map((row) => (
                <BadgeShelf key={row[0]!.n} badges={row} />
              ))}
            </View>
          </View>
        );
        return i < 1 ? (
          <Rise key={f} i={2}>
            {body}
          </Rise>
        ) : (
          <Later key={f} height={60 + shelves.length * 152}>
            {body}
          </Later>
        );
      })}
    </Page>
  );
}
