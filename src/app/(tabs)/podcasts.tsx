import { Pressable, View } from 'react-native';

import { Rise, Tap } from '@/ui/motion';
import { Icon, T, TabPage } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { K, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Podcasts (milestone 6): followed shows, new episodes, search through the Podcast Index, and the same player as
// audiobooks. Until then, the search and the kinds of shows a reader can look for.

const KINDS: { label: string; icon: IconName; bg: string; fg: string }[] = [
  { label: 'Books and authors', icon: 'auto-stories', bg: K.indigoSoft, fg: K.indigo },
  { label: 'Stories', icon: 'nights-stay', bg: K.leafSoft, fg: K.leaf },
  { label: 'History', icon: 'account-balance', bg: K.turmericSoft, fg: '#8A5E05' },
  { label: 'Science', icon: 'science', bg: K.madderSoft, fg: K.madder },
  { label: 'Learning', icon: 'school', bg: K.leafSoft, fg: K.leaf },
  { label: 'In Tamil', icon: 'translate', bg: K.indigoSoft, fg: K.indigo },
];

export default function Podcasts() {
  const soon = () => toast('Podcasts come in a later update', undefined, 'podcasts');
  return (
    <TabPage title="Podcasts">
      <Rise i={0}>
        <Pressable
          onPress={soon}
          accessibilityRole="search"
          accessibilityLabel="Find a show"
          style={({ pressed }) => ({ height: 50, borderRadius: R.pill, backgroundColor: pressed ? K.indigoSoft : K.card, borderWidth: 1, borderColor: K.hair, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 10 })}>
          <Icon name="search" size={22} color={K.ink2} />
          <T v="body" color={K.mute}>
            Find a show, in any language
          </T>
        </Pressable>
      </Rise>
      <Rise i={1}>
        <View style={{ backgroundColor: K.ink, borderRadius: R.panel, padding: 20, gap: 14, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end', height: 40 }} importantForAccessibility="no-hide-descendants">
            {[14, 26, 38, 22, 32, 16, 28, 36, 20, 30, 12, 24].map((h, i) => (
              <View key={i} style={{ width: 5, height: h, borderRadius: 3, backgroundColor: i % 3 === 0 ? K.turmeric : 'rgba(255,255,255,0.28)' }} />
            ))}
          </View>
          <T v="cardTitle" color="#FFFFFF">
            Follow a show, and its new episodes wait on your shelf
          </T>
          <T v="meta" color="rgba(255,255,255,0.75)">
            Stream or download, at any speed, with a sleep timer. Minutes listened count towards your day.
          </T>
        </View>
      </Rise>
      <Rise i={2} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {KINDS.map((k) => (
          <Tap key={k.label} onPress={soon} accessibilityRole="button" style={{ width: '47.5%', height: 92, borderRadius: R.card, backgroundColor: k.bg, padding: 14, justifyContent: 'space-between' }}>
            <Icon name={k.icon} size={24} color={k.fg} />
            <T v="label" style={{ fontSize: 14.5 }}>
              {k.label}
            </T>
          </Tap>
        ))}
      </Rise>
    </TabPage>
  );
}
