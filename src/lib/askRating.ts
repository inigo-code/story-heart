// Asks for a rating with Google Play's own card, at a good moment and rarely (the rules are in ratingPlan.ts). Counts
// stay on this phone; nothing is sent, and Google doesn't tell the app what anyone did with the card.
//
// MASTER COPY: Heart Apps\Tools\expo\ask-rating\. Change it there, then run sync_ask_rating.py, which copies it into
// every Heart Apps Expo app's src/lib/.
//
// Each app wires it in itself: startRating() in the root layout, ratingDeed() where something is done by hand,
// goodMoment() just after something good, quietRating() on the Premium page, ratingReported() beside "Report a
// problem", and a "Rate on Google Play" row in About that calls openStorePage(). That row never calls the card: Google
// may not show it, and a button that does nothing is worse than none.
//
// The card needs the native part of expo-store-review, which comes with a new build. On an older build everything here
// still counts and never asks, so this is safe to send over the air (never import expo-store-review itself: it throws
// on a build without it).

import { requireOptionalNativeModule } from 'expo';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { AppState, Linking, Platform } from 'react-native';

import { recentErrors } from './problemLog';
import { mayAsk, opened, RATING_RULE, readNotes, type RatingNotes, type RatingRule } from './ratingPlan';

type StoreReview = { isAvailableAsync?: () => Promise<boolean>; requestReview?: () => Promise<void> };
const review = Platform.OS === 'android' ? requireOptionalNativeModule<StoreReview>('ExpoStoreReview') : null;

/** Long enough for a sheet to finish closing, so the card comes up over a still page. */
const SETTLE = 1200;
/** Coming back from Instagram later than this, the moment has passed. */
const RETURN = 10 * 60_000;
const QUIET = 10 * 60_000;

let notes: RatingNotes | null = null;
let rule: RatingRule = RATING_RULE;
let quietUntil = 0;
let held = false;
let waiting: { timer?: ReturnType<typeof setTimeout>; until: number; back: boolean } | null = null;

const notesFile = () => new File(Paths.document, 'rating-notes.json');

function save(next: RatingNotes) {
  if (next === notes) return;
  notes = next;
  try {
    const file = notesFile();
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify(next));
  } catch {
    // Counting must never cause a problem of its own.
  }
}

/** Call once when the app starts (the root layout). `own` changes a rule for this app. */
export function startRating(own: Partial<RatingRule> = {}) {
  if (notes || Platform.OS !== 'android') return;
  rule = { ...RATING_RULE, ...own };
  let saved: unknown = null;
  try {
    const file = notesFile();
    if (file.exists) saved = JSON.parse(file.textSync());
  } catch {
    // Unreadable: start again.
  }
  save(opened(readNotes(saved, Date.now()), Date.now()));
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    if (notes) save(opened(notes, Date.now()));
    if (waiting?.back) settle();
  });
}

/** Something done by hand: a film logged, a prompt copied, a page written. */
export function ratingDeed() {
  if (notes) save({ ...notes, deeds: notes.deeds + 1 });
}

/** A problem was reported from About: no asking for a month. */
export function ratingReported() {
  if (notes) save({ ...notes, reported: Date.now() });
}

/** The Premium page was opened: money and stars are never asked for together. */
export function quietRating() {
  quietUntil = Date.now() + QUIET;
}

/** While the app is locked, or a page is up that nothing should cover. */
export function holdRating(on: boolean) {
  held = on;
}

function settle() {
  if (!waiting) return;
  clearTimeout(waiting.timer);
  waiting.timer = setTimeout(() => void ask(), SETTLE);
}

/**
 * Something good just happened (an award put away, a story shared). Asks if it's time to, and otherwise does nothing.
 * `afterReturn`: the app is on its way to another one, so it waits until the person is back.
 */
export function goodMoment({ afterReturn = false }: { afterReturn?: boolean } = {}) {
  if (!review?.requestReview || !notes || !mayAsk(notes, Date.now(), lastError(), rule)) return;
  clearTimeout(waiting?.timer);
  waiting = { until: Date.now() + (afterReturn ? RETURN : SETTLE * 3), back: afterReturn };
  settle();
}

const lastError = () => Math.max(0, ...recentErrors().map((e) => e.at));

async function ask() {
  const moment = waiting;
  if (!moment || !notes) return;
  // Gone to another app: wait for the return if this moment does, and let it go if not.
  if (AppState.currentState !== 'active') {
    if (!moment.back) waiting = null;
    return;
  }
  waiting = null;
  const now = Date.now();
  if (held || now > moment.until || now < quietUntil || !mayAsk(notes, now, lastError(), rule)) return;
  try {
    if (review?.isAvailableAsync && !(await review.isAvailableAsync())) return;
    // Counted before it's shown: Google doesn't say whether it was, and twice is worse than not at all.
    save({ ...notes, asks: [...notes.asks, now] });
    await review?.requestReview?.();
  } catch {
    // No card this time. Nothing to tell anyone.
  }
}

const PACKAGE = Constants.expoConfig?.android?.package ?? '';

/** The app's page on Google Play, for the "Rate on Google Play" row. */
export async function openStorePage() {
  try {
    await Linking.openURL(`market://details?id=${PACKAGE}`);
  } catch {
    await Linking.openURL(`https://play.google.com/store/apps/details?id=${PACKAGE}`).catch(() => {});
  }
}
