import { Pressable, View } from 'react-native';

import { Rise, Tap } from '@/ui/motion';
import { Icon, RoundButton, SectionHead, T, TabPage } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Podcasts (milestone 6): followed shows, new episodes, search through the Podcast Index, any RSS link (private feeds
// too), and the reader's Audiobookshelf podcasts, all in the same player as audiobooks.

const KINDS: { label: string; icon: IconName; bg: string }[] = [
  { label: 'Books & authors', icon: 'auto-stories', bg: '#E9EEF8' },
  { label: 'Stories', icon: 'nights-stay', bg: '#EEF3E6' },
  { label: 'History', icon: 'account-balance', bg: '#F8EFE2' },
  { label: 'Science', icon: 'science', bg: '#F3E9F4' },
  { label: 'Self-help', icon: 'self-improvement', bg: '#FCEDE6' },
  { label: 'Business', icon: 'trending-up', bg: '#E6F2EF' },
  { label: 'True crime', icon: 'gavel', bg: '#EDEDEF' },
  { label: 'In Tamil', icon: 'translate', bg: '#FFF1E6' },
];

export default function Podcasts() {
  const soon = () => toast('Podcasts come in a later update', undefined, 'podcasts');
  return (
    <TabPage title="Podcasts" actions={<RoundButton name="add-link" label="Add a show by its link" onPress={soon} />}>
      <Rise i={0}>
        <Pressable
          onPress={soon}
          accessibilityRole="search"
          accessibilityLabel="Search podcasts"
          style={({ pressed }) => ({ marginHorizontal: GUTTER, height: 50, borderRadius: 14, backgroundColor: pressed ? C.press : C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 })}>
          <Icon name="search" size={21} color={C.ink2} />
          <T v="body" color={C.mute}>
            Search shows, or paste an RSS link
          </T>
        </Pressable>
      </Rise>

      <Rise i={1}>
        <View style={{ marginHorizontal: GUTTER, marginTop: 18, borderRadius: R.hero, backgroundColor: '#1B2B5E', padding: 22, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 46 }} importantForAccessibility="no-hide-descendants">
            {[16, 30, 44, 24, 38, 18, 32, 42, 22, 34, 14, 28, 40, 20].map((h, i) => (
              <View key={i} style={{ width: 6, height: h, borderRadius: 3, backgroundColor: i % 4 === 1 ? '#F7C843' : 'rgba(255,255,255,0.28)' }} />
            ))}
          </View>
          <T v="title" color={C.white} style={{ marginTop: 18, fontSize: 25, lineHeight: 30 }}>
            Your shows, new episodes first
          </T>
          <T v="body" color="rgba(255,255,255,0.78)" style={{ marginTop: 8 }}>
            Follow any show, stream or download its episodes, and listen at any speed with a sleep timer. Minutes count
            towards your day.
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
            {['Podcast Index', 'RSS links', 'Audiobookshelf'].map((x) => (
              <View key={x} style={{ height: 28, paddingHorizontal: 11, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.14)', justifyContent: 'center' }}>
                <T v="small" color={C.white}>
                  {x}
                </T>
              </View>
            ))}
          </View>
        </View>
      </Rise>

      <Rise i={2} style={{ marginTop: 28 }}>
        <SectionHead title="Browse" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: GUTTER, marginTop: 14 }}>
          {KINDS.map((k) => (
            <Tap key={k.label} onPress={soon} accessibilityRole="button" scale={0.96} style={{ width: '48.4%', height: 86, borderRadius: R.card, backgroundColor: k.bg, padding: 14, justifyContent: 'space-between' }}>
              <Icon name={k.icon} size={24} color={C.ink} />
              <T v="label" style={{ fontSize: 14.5 }}>
                {k.label}
              </T>
            </Tap>
          ))}
        </View>
      </Rise>
    </TabPage>
  );
}
