import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useSettings } from '@/lib/settings';
import { Cover } from '@/ui/cover';
import { Button, IconButton, T, TabPage } from '@/ui/parts';
import { K, R, TONES } from '@/ui/theme';
import { toast } from '@/ui/toast';

// The Shelf: the reader's own books, never a feed. Milestone 0 shows the empty shelf; milestone 1 fills it (reading
// and listening at the top with Continue, then Want to read, then Read, and the year's goal).

const YEAR = new Date().getFullYear();
const MONTHS = 'JFMAMJJASOND'.split('');

export default function Shelf() {
  const router = useRouter();
  const s = useSettings();
  const soon = () => toast('Coming in the next update', undefined, 'auto-stories');
  return (
    <TabPage
      title="Shelf"
      actions={
        <>
          <IconButton name="search" label="Find a book" onPress={soon} />
          <IconButton name="account-circle" label="You" color={K.indigo} size={30} onPress={() => router.navigate('/you')} />
        </>
      }>
      {/* The empty shelf invites the first book: search for one, or take a free one from the library. */}
      <View style={{ backgroundColor: TONES.madder.soft, borderRadius: R.panel, padding: 16, flexDirection: 'row', gap: 16 }}>
        <Cover width={100} height={150} title="பொன்னியின் செல்வன்" author="கல்கி" tone={TONES.madder} />
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <T v="cardTitle">Your shelf starts here</T>
          <T v="meta" color={K.ink2}>
            Add a book you&apos;re reading, or open a free one. Ponniyin Selvan is waiting in Tamil.
          </T>
          <View style={{ marginTop: 'auto', gap: 8, paddingTop: 8 }}>
            <Button small label="Find a book" icon="search" onPress={soon} />
            <Button small kind="tonal" label="Free books" icon="local-library" onPress={() => router.navigate('/library')} />
          </View>
        </View>
      </View>

      <View style={{ backgroundColor: K.indigoSoft, borderRadius: 20, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, marginTop: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          {s.goal ? (
            <T v="numeral" color={K.indigo}>
              0<T v="bodyM" color={K.ink2}>{` of ${s.goal} books in ${YEAR}`}</T>
            </T>
          ) : (
            <T v="cardTitle" color={K.indigo}>{`Your ${YEAR} in books`}</T>
          )}
          <T v="metaM" color={K.ink2}>
            {s.goal ? `${s.goal} to go` : 'No goal yet'}
          </T>
        </View>
        {/* A dot per month, sized by minutes read and listened; empty months are a soft ring, never a zero. */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }} accessible accessibilityLabel="Minutes read each month: none yet">
          {MONTHS.map((m, i) => (
            <View key={i} style={{ width: 16, alignItems: 'center', gap: 7 }}>
              <View style={{ height: 22, justifyContent: 'center' }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, borderWidth: 1.5, borderColor: K.ring }} />
              </View>
              <T v="small" color={K.mute} allowFontScaling={false} style={{ fontSize: 10, lineHeight: 12 }}>
                {m}
              </T>
            </View>
          ))}
        </View>
      </View>
    </TabPage>
  );
}
