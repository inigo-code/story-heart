import * as Updates from 'expo-updates';
import { NativeModules, Platform } from 'react-native';

import { getPremiumState, usePremiumState, type PremiumState } from './premium';

// Who may use a Premium extra (..\Premium plan.md, section 1). Reading, listening, the diary and everything that was
// free before Premium stay free; these are only ever new things.
//   open    Premium is on.
//   locked  The Play build, without Premium: the extra shows as a preview with Premium's mark, which opens its page.
//   hidden  Anywhere Premium can't be bought (GitHub, F-Droid, the preview, and Play too until it's on sale): not a word.

export type ExtraAccess = 'open' | 'locked' | 'hidden';

/** This copy sells Premium: from Play, with the shop's key and its native half. Known at once, for What's new. */
export const sellsPremium = () => Updates.channel === 'production' && !!process.env.EXPO_PUBLIC_REVENUECAT_KEY && !!NativeModules.RNPurchases;

/** The preview only: `localStorage.premiumPreview = 'open'` or `'locked'` shows the extras as they'd look. */
function previewing(): ExtraAccess | null {
  if (!__DEV__ || Platform.OS !== 'web') return null;
  const v = globalThis.localStorage?.getItem('premiumPreview');
  return v === 'open' || v === 'locked' ? v : null;
}

const accessOf = (s: PremiumState): ExtraAccess => previewing() ?? (s.premium ? 'open' : s.available ? 'locked' : 'hidden');

export const extraAccess = () => accessOf(getPremiumState());
export const useExtraAccess = () => accessOf(usePremiumState());
