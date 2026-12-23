import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { useExtraAccess } from '@/lib/extras';
import { SupportScreen, usePremiumState } from '@/lib/premium';
import { saveShowBadge } from '@/lib/premiumAccount';
import { BADGE_PLACES, PREMIUM_UI } from '@/lib/premiumSetup';
import { Page } from '@/ui/parts';
import { celebratePurchase } from '@/ui/purchase';

// Support Heart Apps: the badges and the chai, the shared page in this app's look. Nothing here unlocks a feature
// except Grand Patron, which includes Premium.

export default function Support() {
  const { ready } = usePremiumState();
  const access = useExtraAccess();
  if (ready && access === 'hidden') return <Redirect href="/" />;
  return (
    <Page barTitle="Support Heart Apps">
      <View style={{ marginTop: -6 }}>
        <SupportScreen ui={PREMIUM_UI} appName="Story Heart" badgePlaces={BADGE_PLACES} countsChais onBought={celebratePurchase} onShowBadge={(show) => void saveShowBadge(show).catch(() => {})} />
      </View>
    </Page>
  );
}
