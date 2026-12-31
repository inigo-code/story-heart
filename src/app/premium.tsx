import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { quietRating } from '@/lib/askRating';
import { useExtraAccess } from '@/lib/extras';
import { PremiumScreen, usePremiumState } from '@/lib/premium';
import { PREMIUM_EXTRAS, PREMIUM_UI } from '@/lib/premiumSetup';
import { NewYearCard } from '@/ui/newYear';
import { Page } from '@/ui/parts';
import { celebratePurchase } from '@/ui/purchase';
import { GUTTER } from '@/ui/theme';

// Story Heart Premium: the Heart Apps' shared page in this app's look. It draws its own title. Where nothing is on sale
// there is no way here, and a link that comes anyway goes Home.

export default function Premium() {
  const { ready } = usePremiumState();
  const access = useExtraAccess();
  useEffect(() => quietRating(), []);
  if (ready && access === 'hidden') return <Redirect href="/" />;
  return (
    <Page barTitle="Premium">
      <View style={{ marginHorizontal: GUTTER }}>
        <NewYearCard stay />
      </View>
      <View style={{ marginTop: -6 }}>
        <PremiumScreen ui={PREMIUM_UI} appName="Story Heart" extras={PREMIUM_EXTRAS} onBought={celebratePurchase} />
      </View>
    </Page>
  );
}
