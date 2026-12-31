// Story Heart's New Year greeting and free month (newYear.ts is the shared part, supabase/new-year.sql the server's).
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { createNewYear, useSeason, type Who } from './newYear';
import { setServerEntitlements, usePremiumState } from './premium';
import { myEntitlements } from './premiumAccount';
import { storage } from './storage';
import { supabase } from './supabase';
import { accountsOn, keptUserId, useSync } from './sync';

const KEY = 'new-year-2027';
let owner: string | null = null;

export const newYear = createNewYear({
  read: () => storage.getItemSync(KEY),
  write: (value) => storage.setItemSync(KEY, value),
  ask: async (claim) => {
    if (!supabase) return null;
    const { data, error } = await supabase.rpc('new_year_gift', { claim });
    return error ? null : data;
  },
  // The month has begun: Premium opens now, not at the next sync.
  began: () => {
    const who = owner;
    if (who) void myEntitlements(who).then((row) => row !== undefined && owner === who && setServerEntitlements(row), () => {});
  },
});

/** The reader, for the greeting. */
export function useWho(): Who & { member: string } {
  useSync();
  const p = usePremiumState();
  const forever = p.premium && p.premiumUntil === null;
  return { userId: keptUserId(), accounts: accountsOn, forever, paying: p.premium && !forever, member: p.patron === 'grand_patron' ? 'Grand Patron' : 'Lifetime Member' };
}

/** Asks where the reader's month stands on opening, on signing in, at midnight, and on coming back. Renders nothing. */
export function NewYearAccount() {
  const { state } = useSync();
  const user = keptUserId();
  const on = useSeason();
  const ready = state === 'synced';
  useEffect(() => {
    owner = user;
    void newYear.account(user);
    if (!user) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void newYear.account(user);
    });
    return () => sub.remove();
  }, [user, ready, on]);
  return null;
}
