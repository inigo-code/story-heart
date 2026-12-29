import { getLinkingURL } from 'expo-linking';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { GOOGLE_FAILED, GOOGLE_LATE, GOOGLE_UNFINISHED, cutShort, googleAnswer, googleTry, googleUrl, isGoogleLink, matchGoogle } from './googleAuth';
import type { GoogleTry } from './googleAuth';
import { secret } from './random';
import { storage } from './storage';
import { signInGoogle } from './sync';

// Continue with Google on the account page: how it works is in googleAuth.ts.

/** The public ID of Story Heart's web client in Google Cloud (supabase/SETUP.md). Not a secret. While it's empty, the
 * app doesn't show the button. */
export const GOOGLE_CLIENT_ID: string = '878153310891-5s0mo9uu0hqcdneiitou020ilg59b8oj.apps.googleusercontent.com';

// Kept on the phone, since Android may close the app while Google's page is open.
const TRY = 'google';

type GoogleState = { busy: boolean; problem: string | null };
let state: GoogleState = { busy: false, problem: null };
const listeners = new Set<() => void>();
const set = (next: GoogleState) => {
  state = next;
  listeners.forEach((l) => l());
};

/** Whether Google's answer is being checked, and what went wrong with the last one. */
export function useGoogle(): GoogleState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
export const clearGoogle = () => void (state.problem && set({ busy: false, problem: null }));
export const googleFailed = () => set({ busy: false, problem: GOOGLE_FAILED });

export const GOOGLE_DONE = 'Signed in. Your diary is syncing.';

/** Google's page for a new try. */
export function startGoogle(): string {
  set({ busy: false, problem: null });
  const t = googleTry(secret);
  storage.setItemSync(TRY, JSON.stringify(t));
  return googleUrl(GOOGLE_CLIENT_ID, t);
}

/** Sign in with Google's answer. True when it did; what goes wrong is shown on the account page (useGoogle). */
export async function finishGoogle(link: string): Promise<boolean> {
  const answer = googleAnswer(link);
  if (!answer || state.busy) return false;
  set({ busy: true, problem: null });
  try {
    const kept = storage.getItemSync(TRY);
    // One answer to each try.
    storage.removeItemSync(TRY);
    const match = matchGoogle(answer, kept ? (JSON.parse(kept) as GoogleTry) : null);
    const problem = match ? await signInGoogle(match.token, match.nonce) : null;
    set({ busy: false, problem });
    return !!match && !problem;
  } catch (e) {
    set({ busy: false, problem: e instanceof Error && e.message === GOOGLE_LATE ? GOOGLE_LATE : GOOGLE_FAILED });
    return false;
  }
}

/**
 * For the start of the app. Android may have closed it behind Google's page, and an answer that comes while it's opening
 * again can miss the page system (it asks for the link too early) or be dropped before any of this code runs. Finishes
 * the sign-in when the answer is there, and says so when it isn't. Null when there's nothing to
 * show on the account page; else whether it signed in.
 */
export function lateGoogle(): Promise<boolean> | null {
  if (Platform.OS === 'web' || state.busy) return null;
  try {
    const kept = storage.getItemSync(TRY);
    if (!kept) return null;
    const link = getLinkingURL();
    if (link && isGoogleLink(link)) return finishGoogle(link);
    const t = JSON.parse(kept) as GoogleTry;
    if (!cutShort(t)) return null;
    // Kept: the button on the page in the browser can still bring the answer.
    storage.setItemSync(TRY, JSON.stringify({ ...t, told: true }));
    set({ busy: false, problem: GOOGLE_UNFINISHED });
    return Promise.resolve(false);
  } catch {
    return null;
  }
}
