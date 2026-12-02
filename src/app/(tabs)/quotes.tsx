import { View } from 'react-native';

import { Rise } from '@/ui/motion';
import { Icon, T, TabPage } from '@/ui/parts';
import { F, K, R, lift } from '@/ui/theme';

// Quotes (milestone 2): every saved line and highlight, searchable, grouped by book. Until the first is saved, the
// page shows what one looks like, with a line from a public-domain book.

export default function Quotes() {
  return (
    <TabPage title="Quotes">
      <Rise i={0}>
        <T v="body" color={K.ink2}>
          The lines that stayed with you, with their page and your note. Highlights you make while reading land here too.
        </T>
      </Rise>
      <Rise i={1}>
        <View style={[{ backgroundColor: K.card, borderRadius: R.panel, padding: 22, gap: 14, marginTop: 4 }, lift]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Icon name="format-quote" size={34} color={K.turmeric} filled />
            <View style={{ paddingHorizontal: 10, height: 24, borderRadius: R.pill, backgroundColor: K.turmericSoft, justifyContent: 'center' }}>
              <T v="small" color="#8A5E05">
                How a saved line looks
              </T>
            </View>
          </View>
          <T v="read" style={{ fontFamily: F.serif, fontSize: 19, lineHeight: 30 }}>
            Where the mind is without fear and the head is held high; where knowledge is free.
          </T>
          <View style={{ height: 1, backgroundColor: K.hair }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: K.turmeric }} />
            <View style={{ flex: 1 }}>
              <T v="label" style={{ fontSize: 14 }}>
                Gitanjali
              </T>
              <T v="meta" color={K.mute}>
                Rabindranath Tagore · poem 35
              </T>
            </View>
            <Icon name="ios-share" size={20} color={K.mute} />
          </View>
        </View>
      </Rise>
      <Rise i={2} style={{ flexDirection: 'row', gap: 12, marginTop: 6 }}>
        {[
          { icon: 'border-color' as const, line: 'Long-press a line while reading' },
          { icon: 'edit-note' as const, line: 'Or type one from a paper book' },
        ].map((x) => (
          <View key={x.icon} style={{ flex: 1, backgroundColor: K.turmericSoft, borderRadius: R.card, padding: 14, gap: 10 }}>
            <Icon name={x.icon} size={22} color="#8A5E05" />
            <T v="metaM" color={K.ink}>
              {x.line}
            </T>
          </View>
        ))}
      </Rise>
    </TabPage>
  );
}
