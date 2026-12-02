import { View } from 'react-native';

import { Button, Empty, Icon, IconButton, TabPage } from '@/ui/parts';
import { K } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Podcasts (milestone 6): followed shows, new episodes, search through the Podcast Index, and the same player as
// audiobooks.

export default function Podcasts() {
  const soon = () => toast('Coming in a later update', undefined, 'podcasts');
  return (
    <TabPage title="Podcasts" actions={<IconButton name="search" label="Find a show" onPress={soon} />}>
      <Empty
        art={
          <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: K.card, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="podcasts" size={30} color={K.indigo} />
          </View>
        }
        title="Shows you follow"
        line="Follow a show, in Tamil or any language, and its new episodes wait on your shelf. Download one to listen with no connection."
        actions={<Button small label="Find a show" icon="search" onPress={soon} />}
      />
    </TabPage>
  );
}
