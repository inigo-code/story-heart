import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button, Empty, Page } from '@/ui/parts';

// A link to a page Story Heart doesn't have (a mistyped or old one), in its own words instead of the router's.
export default function NotFound() {
  const router = useRouter();
  return (
    <Page title="Not here">
      <View style={{ marginTop: 8 }}>
        <Empty title="This link leads nowhere" line="The page may have moved, or the link lost a letter on its way to you." actions={<Button label="Go to Home" onPress={() => router.replace('/')} />} />
      </View>
    </Page>
  );
}
