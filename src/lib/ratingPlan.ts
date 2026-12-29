// When to show Google's rating card ("Rate this app", over the app, stars and all). Plain logic with no imports, tested
// in Watch Heart's tests/ratingPlan.test.mts; askRating.ts does the asking.
//
// MASTER COPY: Heart Apps\Tools\expo\ask-rating\. Change it there, then run sync_ask_rating.py, which copies it into
// every Heart Apps Expo app's src/lib/.
//
// The rules (Inigo, 2026-12-30: "without frequently annoying the user"): only someone who has really used the app, only
// just after something good, months apart, three times at most, ever. Google forbids asking "do you like the app?"
// first, or steering anyone's stars, so there is no question of our own: the card either comes up or it doesn't.

const DAY = 86_400_000;

export type RatingNotes = {
  /** When this phone first opened the app with this in it. */
  since: number;
  /** Different days the app was opened on, and the last of them (YYYY-MM-DD). */
  days: number;
  lastDay: string;
  /** Things done by hand: a film logged, a prompt copied, a page written. Imports don't count. */
  deeds: number;
  /** When the card was asked for. */
  asks: number[];
  /** When a problem was last reported from About. */
  reported: number;
};

export type RatingRule = {
  /** Things done by hand before the first ask. */
  deeds: number;
  /** Different days the app was opened. */
  days: number;
  /** Days since the app was first opened. */
  wait: number;
  /** Days between two asks. Google shows the card about once a month at most whatever we ask. */
  apart: number;
  /** Asks in all, ever. Google never says whether someone rated, so this is what keeps it from nagging. */
  most: number;
  /** Days of quiet after an error was shown, and after a problem was reported. */
  calm: number;
  calmReported: number;
};

export const RATING_RULE: RatingRule = { deeds: 10, days: 5, wait: 14, apart: 120, most: 3, calm: 1, calmReported: 30 };

const two = (n: number) => String(n).padStart(2, '0');
const dayOf = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

export const newNotes = (now: number): RatingNotes => ({ since: now, days: 0, lastDay: '', deeds: 0, asks: [], reported: 0 });

const whole = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** What was kept on the phone, or a fresh start when it can't be read. */
export function readNotes(saved: unknown, now: number): RatingNotes {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Partial<RatingNotes>;
  return {
    // A clock set back can't make someone new again, or the wait endless.
    since: Math.min(whole(s.since) || now, now),
    days: whole(s.days),
    lastDay: typeof s.lastDay === 'string' ? s.lastDay : '',
    deeds: whole(s.deeds),
    asks: Array.isArray(s.asks) ? s.asks.filter((a) => whole(a) > 0) : [],
    reported: whole(s.reported),
  };
}

/** The app was opened, or came back: each day counts once. */
export function opened(n: RatingNotes, now: number): RatingNotes {
  const day = dayOf(now);
  return day === n.lastDay ? n : { ...n, days: n.days + 1, lastDay: day };
}

/** Whether this is someone to ask, now that something good has happened. `lastError`: when an error was last shown. */
export function mayAsk(n: RatingNotes, now: number, lastError = 0, rule: RatingRule = RATING_RULE): boolean {
  if (n.asks.length >= rule.most) return false;
  if (n.deeds < rule.deeds || n.days < rule.days || now - n.since < rule.wait * DAY) return false;
  // Math.abs: an ask dated in the future (the phone's clock was wrong) still counts as recent, not as never.
  if (n.asks.some((a) => Math.abs(now - a) < rule.apart * DAY)) return false;
  if (lastError && Math.abs(now - lastError) < rule.calm * DAY) return false;
  return !(n.reported && Math.abs(now - n.reported) < rule.calmReported * DAY);
}
