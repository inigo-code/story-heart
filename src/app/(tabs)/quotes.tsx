import { View } from 'react-native';

import { book } from '@/lib/catalog';
import { BookCover } from '@/ui/books';
import { Rise } from '@/ui/motion';
import { Icon, T, TabPage } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, F, GUTTER, R, lift } from '@/ui/theme';

// Quotes (milestone 2): every saved line and highlight, searchable, grouped by book. Until the first is saved, the
// page shows what one looks like, with a line from a public-domain book.

export default function Quotes() {
  const g = book('gitanjali')!;
  const steps: { icon: IconName; line: string }[] = [
    { icon: 'touch-app', line: 'Hold a line while reading to save it' },
    { icon: 'edit-note', line: 'Or type one from a paper book' },
    { icon: 'ios-share', line: 'Share it as a card' },
  ];
  return (
    <TabPage title="Quotes">
      <Rise i={0}>
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          The lines that stayed with you, with their page and your note.
        </T>
      </Rise>
      <Rise i={1}>
        <View style={[{ marginHorizontal: GUTTER, marginTop: 18, borderRadius: R.hero, backgroundColor: '#FBF4E6', padding: 24, gap: 18 }, lift]}>
          <Icon name="format-quote" size={40} color="#B23A1E" filled />
          <T style={{ fontFamily: F.serif, fontSize: 24, lineHeight: 34, color: C.ink, letterSpacing: -0.2 }}>
            Where the mind is without fear and the head is held high; where knowledge is free.
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.08)', paddingTop: 16 }}>
            <BookCover b={g} width={34} flat />
            <View style={{ flex: 1 }}>
              <T v="label" style={{ fontSize: 14 }}>
                Gitanjali
              </T>
              <T v="meta" color={C.ink2}>
                Rabindranath Tagore · poem 35
              </T>
            </View>
            <View style={{ height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.06)', justifyContent: 'center' }}>
              <T v="small" color={C.ink2}>
                Example
              </T>
            </View>
          </View>
        </View>
      </Rise>
      <Rise i={2} style={{ marginHorizontal: GUTTER, marginTop: 22, borderRadius: R.card, borderWidth: 1, borderColor: C.line }}>
        {steps.map((s, i) => (
          <View key={s.icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={s.icon} size={20} />
            </View>
            <T v="bodyM" style={{ flex: 1 }}>
              {s.line}
            </T>
          </View>
        ))}
      </Rise>
    </TabPage>
  );
}
