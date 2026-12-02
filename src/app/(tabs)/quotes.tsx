import { View } from 'react-native';

import { Empty, Icon, TabPage } from '@/ui/parts';
import { K } from '@/ui/theme';

// Quotes (milestone 2): every saved line and highlight, searchable, grouped by book.

export default function Quotes() {
  return (
    <TabPage title="Quotes">
      <Empty
        tint={K.turmericSoft}
        art={
          <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: K.card, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="format-quote" size={30} color={K.turmeric} />
          </View>
        }
        title="The lines that stayed with you"
        line="Save a line from any book, with its page and a note. Highlights you make while reading land here too."
      />
    </TabPage>
  );
}
