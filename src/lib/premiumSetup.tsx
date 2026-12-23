// Story Heart's side of Premium: the shared module (src/lib/premium, master copy in Tools\expo\premium, brought over by
// sync_premium.py; never edit it here) gets this app's key, storage, look, extras and account. Without the shop's key
// in the build (EXPO_PUBLIC_REVENUECAT_KEY) nothing is on sale and nothing about it shows.
import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';

import { Icon, T } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, F, R } from '@/ui/theme';

import { identifyPremium, setServerEntitlements, startPremium, type PremiumExtra, type PremiumIcon, type PremiumUi } from './premium';
import { myEntitlements } from './premiumAccount';
import { storage } from './storage';
import { keptUserId, useSync } from './sync';

const PACKAGE = 'com.inigocode.storyheart';

const ICONS: Record<PremiumIcon, IconName> = { check: 'check', star: 'auto-awesome', heart: 'favorite', cup: 'coffee', restore: 'refresh', open: 'open-in-new', close: 'close', warning: 'info' };

/** The app's look for the shared pages. */
export const PREMIUM_UI: PremiumUi = {
  Text: T,
  colors: { bg: C.page, card: C.card, line: C.line, text: C.ink, muted: C.ink2, accent: C.flame, accentInk: C.onFlame, premium: C.premium, premiumInk: C.onPremium, premiumSoft: C.premiumSoft, danger: C.danger },
  fonts: { title: F.display, body: F.sans, bodyStrong: F.sansBold, signature: F.italic },
  radius: R.card,
  icon: (name, color, size) => <Icon name={ICONS[name]} color={color} size={size} filled={name === 'heart'} />,
};

/** What Premium adds, level with every place that asks `extraAccess`. Only new things: all that was free stays free. */
export const PREMIUM_EXTRAS: PremiumExtra[] = [
  { key: 'stats', title: 'Statistics in full', body: 'This year beside the last, your reading speed book by book, the kinds and writers you read most, your days of the week and how you rate.' },
  { key: 'recap', title: 'More Recap looks', body: 'Five more pictures for your month or year: Bookshelf, Calendar, Ticket, Poster and Night sky.' },
  { key: 'reader', title: 'Reader+', body: 'Four more typefaces, one of them drawn for Tamil, and six more pages to read on.' },
  { key: 'lists', title: 'As many lists as you like', body: 'Three are free, and yours to keep. Premium has no limit.' },
  { key: 'export', title: 'Your quotes as a book', body: 'Every line you kept, with its note, as a PDF to print or a Markdown file for your notes app.' },
];

export const BADGE_PLACES = ['On your own page', 'On the page your friends see'];

/** Starts Premium once the saved sign-in is known, follows the account, and reads its row after each sync. */
export function PremiumAccount() {
  const { state, at } = useSync();
  const user = keptUserId();
  const started = useRef(false);
  const known = useRef<string | null>(null);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      known.current = user;
      void startPremium({ apiKey: process.env.EXPO_PUBLIC_REVENUECAT_KEY, isPlayBuild: Updates.channel === 'production', packageName: PACKAGE, storage, userId: user, countChais: true });
    } else if (known.current !== user) {
      known.current = user;
      void identifyPremium(user);
    }
  }, [user]);
  useEffect(() => {
    if (!user || state !== 'synced') return;
    let live = true;
    myEntitlements(user).then(
      (row) => live && row !== undefined && setServerEntitlements(row),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [user, state, at]);
  return null;
}
