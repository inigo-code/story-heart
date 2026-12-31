/*
 * New Year 2027: the greeting, and a free month of Premium for everyone who asks for it in January (Inigo, 2026-12-31).
 * MASTER COPY in Tools\expo\new-year\ (Watch Heart, Prompt Heart and Story Heart hold the same file); the server's half
 * is new-year.sql beside it.
 *
 * Everything goes by the phone's own clock, so it begins at 12:00 AM on 1 January wherever the person is, also while the
 * app is open, and ends with 31 January there. Nothing shows before or after. The update can go out days early.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';

const YEAR = 2027;
const START = () => new Date(YEAR, 0, 1).getTime();
const END = () => new Date(YEAR, 1, 1).getTime();
/** The longest a timer can wait (about 24 days). */
const LONGEST = 2 ** 31 - 1;

export const inSeason = (now = Date.now()) => now >= START() && now < END();

/** How long until the season begins or ends, for a timer; null once it's over. */
export function nextChange(now = Date.now()): number | null {
  const at = now < START() ? START() : now < END() ? END() : null;
  return at === null ? null : Math.min(LONGEST, Math.max(250, at - now + 50));
}

/** What the server says about this account's month. */
export type Gift = { claimed: boolean; waiting: boolean; forever: boolean; until: number | null };

export function readGift(raw: unknown): Gift | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.claimed !== 'boolean') return null;
  const until = typeof r.until === 'string' ? Date.parse(r.until) : NaN;
  return { claimed: r.claimed, waiting: r.waiting === true, forever: r.forever === true, until: Number.isNaN(until) ? null : until };
}

/**
 * wishes: a copy without accounts, so only the greeting. forever: they have Premium for good. signin: no account
 * yet. offer: theirs for a tap. mine: running. waiting: kept until their paid plan ends.
 */
export type Phase = 'wishes' | 'forever' | 'signin' | 'offer' | 'mine' | 'waiting';

export function phaseOf(x: { accounts: boolean; signedIn: boolean; forever: boolean; gift: Gift | null }): Phase {
  if (!x.accounts) return 'wishes';
  if (x.forever || x.gift?.forever) return 'forever';
  if (!x.signedIn) return 'signin';
  return !x.gift?.claimed ? 'offer' : x.gift.waiting ? 'waiting' : 'mine';
}

export const day = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

/** The words, plain and the same in every app; each app adds its own wish. */
export function giftWords(phase: Phase, until: number | null, member: string | null, paying = false): { body: string; button: string; small: string | null; card: string; cardLine: string } {
  switch (phase) {
    case 'signin':
      return { body: 'Our gift to you: a month of Premium. Sign in or make a free account, and it’s yours.', button: 'Sign in to get it', small: 'Once for each account, until 31 January. No card needed, and nothing renews.', card: 'A free month of Premium', cardLine: 'Our New Year gift. Sign in to get it' };
    case 'offer':
      return { body: paying ? 'Our gift to you: a month of Premium. It’s added after the Premium you already have.' : 'Our gift to you: a month of Premium.', button: 'Get my free month', small: 'Once for each account, until 31 January. No card needed, and nothing renews.', card: 'A free month of Premium', cardLine: 'Our New Year gift. Tap to get it' };
    case 'mine':
      return { body: `Premium is yours${until ? ` until ${day(until)}` : ' for a month'}. It ends by itself, and nothing renews.`, button: 'Done', small: null, card: 'Happy New Year', cardLine: `Premium is yours${until ? ` until ${day(until)}` : ' for a month'}` };
    case 'waiting':
      return { body: 'Your free month is saved. It starts by itself when your paid plan ends.', button: 'Done', small: null, card: 'Happy New Year', cardLine: 'Your free month starts when your plan ends' };
    case 'forever':
      return { body: `Thank you for being a ${member ?? 'Lifetime Member'}. You already have Premium for good, and you help keep this app going.`, button: 'Thank you', small: null, card: 'Happy New Year', cardLine: `Thank you for being a ${member ?? 'Lifetime Member'}` };
    default:
      return { body: 'Thank you for being here. We’re glad to begin another year with you.', button: 'Thank you', small: null, card: 'Happy New Year', cardLine: 'Thank you for being here' };
  }
}

type Saved = { /** The greeting has been shown. */ seen: boolean; /** Home's card was put away. */ hidden: boolean; /** Asked for before signing in. */ wants: boolean; /** Claimed by signing in: the greeting comes back once to say so. */ tell: boolean; owner: string | null; gift: Gift | null };
const NONE: Saved = { seen: false, hidden: false, wants: false, tell: false, owner: null, gift: null };

/** One for each app: where it keeps things, how it asks the server, and what to do when a month begins. */
export function createNewYear(app: { read: () => string | null; write: (value: string) => void; ask: (claim: boolean) => Promise<unknown>; began: () => void }) {
  let saved = NONE;
  try {
    saved = { ...NONE, ...(JSON.parse(app.read() ?? '{}') as Partial<Saved>) };
  } catch {
    // Starts fresh.
  }
  let user: string | null = null;
  const listeners = new Set<() => void>();
  const set = (to: Partial<Saved>) => {
    saved = { ...saved, ...to };
    try {
      app.write(JSON.stringify(saved));
    } catch {
      // Only not kept.
    }
    listeners.forEach((l) => l());
  };

  /** Asks the server, and takes its answer unless the account has changed meanwhile. */
  async function ask(claim: boolean): Promise<boolean> {
    const who = user;
    if (!who) return false;
    const gift = readGift(await app.ask(claim).catch(() => null));
    if (!gift || user !== who) return false;
    const before = saved.owner === who ? saved.gift : null;
    const done = gift.claimed || gift.forever;
    set({ owner: who, gift, wants: done ? false : saved.wants, tell: saved.tell || (done && saved.wants) });
    if (gift.claimed && !gift.waiting && (!before?.claimed || before.waiting)) app.began();
    return !claim || gift.claimed || gift.forever;
  }

  return {
    get: () => saved,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    seen: () => set({ seen: true, tell: false }),
    hide: () => set({ hidden: true }),
    /** Asked for while signed out: it's claimed by itself once they have signed in. */
    want: () => set({ seen: true, wants: true }),
    /** The account in use, on opening, on signing in and out, and on coming back to the app. */
    async account(id: string | null): Promise<void> {
      user = id;
      if (!id) return;
      const mine = saved.owner === id ? saved.gift : null;
      if (inSeason() ? !mine?.claimed || mine.waiting || saved.wants : mine?.waiting) await ask(saved.wants && inSeason());
    },
    claim: () => ask(true),
  };
}
export type NewYear = ReturnType<typeof createNewYear>;

/** Whether it's January 2027 on this phone, changing by itself at midnight. */
export function useSeason(): boolean {
  const [on, setOn] = useState(() => inSeason());
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const look = () => {
      setOn(inSeason());
      const ms = nextChange();
      if (ms !== null) t = setTimeout(look, ms);
    };
    look();
    return () => clearTimeout(t);
  }, []);
  return on;
}

/** Who is using the app: `forever` is Premium with no end, `paying` any Premium with one. */
export type Who = { userId: string | null; accounts: boolean; forever: boolean; paying: boolean };

/** What to show this person: the phase, whether the greeting and the card are still to be seen, and when the month ends. */
export function useNewYear(store: NewYear, who: Who) {
  const s = useSyncExternalStore(store.subscribe, store.get, store.get);
  const on = useSeason();
  const gift = who.userId && s.owner === who.userId ? s.gift : null;
  return { on, phase: phaseOf({ accounts: who.accounts, signedIn: !!who.userId, forever: who.forever, gift }), until: gift?.until ?? null, seen: s.seen, hidden: s.hidden, tell: s.tell };
}

/**
 * The greeting's turn: once, when `ready` (the app is open, unlocked, on a main page, with no other pop-up), and once more
 * after a sign-in that brought the month. `busy` and `failed` are for the button.
 */
export function useGreeting(store: NewYear, who: Who, ready: boolean, anywhere: boolean) {
  const ny = useNewYear(store, who);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const due = !open && ny.on && ((ready && !ny.seen) || (anywhere && ny.tell));
  useEffect(() => {
    if (!due) return;
    // A moment for the page to settle, and for the account's own answer.
    const t = setTimeout(() => {
      store.seen();
      setOpen(true);
    }, 900);
    return () => clearTimeout(t);
  }, [due, store]);
  return {
    ...ny,
    open: open && ny.on,
    busy,
    failed,
    close: () => {
      setOpen(false);
      setFailed(false);
    },
    claim: async () => {
      setBusy(true);
      setFailed(false);
      const ok = await store.claim();
      setBusy(false);
      setFailed(!ok);
      return ok;
    },
  };
}
