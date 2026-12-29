import type { Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { GOOGLE_FAILED } from './googleAuth';
import { same } from './joins';
import type { Join } from './joins';
import { flushSaves, gather, saveNow, saveSoon } from './saveSoon';
import { storage } from './storage';
import { supabase } from './supabase';

// Sync between the reader's phones, once they sign in (Watch Heart's model). Every record the diary keeps (a book on a
// shelf, a quote, a place in a book or a recording, bookmarks, a day's minutes, the goal) is one JSON row in Supabase's
// `records`, private to its owner by Row Level Security. A change here marks its record; a second or two later the
// marked records go up, then whatever changed elsewhere comes down. A record both phones changed is joined part by part
// when its store says how (`join`; joins.ts); of the others the newer write wins (by the phone's own clock). A deletion
// goes up as a tombstone so the other phones learn of it. Podcasts too: the shows followed, the episodes
// begun (for Continue listening) and Up next. Read later (each page fetched again on the other phone), the feeds
// followed, and where each Summary was left. The reader's Net Libraries too: each one's name, address and user name,
// never its password. Book and audio files, the servers' passwords and the app's settings never leave the phone.

export type Kind = 'entry' | 'quote' | 'position' | 'bookmarks' | 'place' | 'day' | 'prefs' | 'show' | 'episode' | 'queue' | 'profile' | 'article' | 'feed' | 'ideas' | 'server' | 'badges' | 'favs' | 'list' | 'like';

/** The kinds the server's table names (supabase/schema.sql checks them). Later kinds ride in 'prefs' as
 * `kind:id`, so a new kind needs no change on the server. */
const TABLE = new Set<Kind>(['entry', 'quote', 'position', 'bookmarks', 'place', 'day', 'prefs']);
const stored = (kind: Kind, id: string): [Kind, string] => (TABLE.has(kind) ? [kind, id] : ['prefs', `${kind}:${id}`]);
function unstored(kind: Kind, id: string): [Kind, string] {
  const at = id.indexOf(':');
  const inner = at > 0 ? (id.slice(0, at) as Kind) : null;
  return kind === 'prefs' && inner && !TABLE.has(inner) && sources.has(inner) ? [inner, id.slice(at + 1)] : [kind, id];
}

type Source = {
  /** The record as it is now, or undefined when it's gone. */
  read: (id: string) => unknown;
  /** Take a record from another phone (null: it was deleted there). Must not mark it changed again. */
  apply: (id: string, data: unknown) => void;
  /** Every record's id, with when it last changed, for the first sync of a phone that already holds a diary. */
  all: () => Record<string, number>;
  /** How this phone's change and the account's become one record. Without it, the newer copy wins whole. */
  join?: (base: never, mine: never, theirs: never, newer: boolean) => unknown;
};

const sources = new Map<Kind, Source>();

/** A store offers its records to sync (once, when its module loads). */
export function syncable(kind: Kind, source: Source) {
  sources.set(kind, source);
}

type Meta = {
  /** Records changed here and not yet sent: `kind|id` to when. */
  pending: Record<string, number>;
  /** Those that are joined, as they were before the change: what this phone and the account last agreed on. */
  bases?: Record<string, unknown>;
  /** The server's time of the newest row taken, to pull only what's newer. */
  lastPulledAt: string | null;
  /** The account this phone last synced with. A different one starts over. */
  user: string | null;
  /** This phone, for the rows only it writes (a day's minutes). */
  device: string;
  lastSyncedAt: number | null;
  /** The kinds whose records on this phone have joined the account (a kind added in an update joins at its first sync). */
  seeded?: Kind[];
};

const KEY = 'sync';
let meta: Meta = load();

function load(): Meta {
  const fresh: Meta = { pending: {}, lastPulledAt: null, user: null, device: Math.random().toString(36).slice(2, 10), lastSyncedAt: null };
  try {
    const raw = storage.getItemSync(KEY);
    if (raw) return { ...fresh, ...(JSON.parse(raw) as Partial<Meta>) };
  } catch {
    // A fresh start.
  }
  try {
    storage.setItemSync(KEY, JSON.stringify(fresh));
  } catch {
    // Kept for this session.
  }
  return fresh;
}

const saveMeta = () => saveNow(KEY, JSON.stringify(meta));

/** Something kept here was damaged and an older copy stands in for it (kept.ts): the next sync takes everything again.
 * What was waiting to go is let go: a record the copy lacks would go up as one the reader had removed. */
export function pullAgain() {
  meta.lastPulledAt = null;
  meta.pending = {};
  meta.bases = {};
  saveMeta();
}

let held = false;

/** Something kept here couldn't be read at this start (kept.ts): no sync until the next, for the same reason. */
export function holdSync() {
  held = true;
}

/** This phone's own id (random, made on first launch; it names nothing about the phone). */
export const deviceId = () => meta.device;

/** Whether this build has an account to sign in to. */
export const accountsOn = !!supabase;

// ---------- Status, for the account page ----------

export type SyncStatus = { state: 'off' | 'signed-out' | 'syncing' | 'synced' | 'error'; email: string | null; at: number | null; problem: string | null };

let status: SyncStatus = { state: supabase ? 'signed-out' : 'off', email: null, at: meta.lastSyncedAt, problem: null };
const listeners = new Set<() => void>();
function setStatus(p: Partial<SyncStatus>) {
  status = { ...status, ...p };
  listeners.forEach((l) => l());
}

export function useSync(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => status,
  );
}

// ---------- Marking changes ----------

let applying = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** A record changed on this phone: send it soon (when signed in). `was`: as it was before, for a kind that's joined. */
export function touch(kind: Kind, id: string, was?: unknown) {
  if (applying) return;
  const key = `${kind}|${id}`;
  // Only what an account has seen: before a first sign-in there's nothing to agree with.
  if (was !== undefined && meta.user && !(key in meta.pending)) (meta.bases ??= {})[key] = was;
  // A record already waiting only moves its time on, which can wait too; a newly changed one is noted at once.
  const waiting = key in meta.pending;
  meta.pending[key] = Date.now();
  if (waiting) saveSoon(KEY, () => JSON.stringify(meta));
  else saveMeta();
  // A burst of changes (a page turned, a minute played) goes up together, at most twice a minute.
  if (session && !timer) later(Math.max(2500, 30_000 - (Date.now() - lastRun)));
}

/** Many records changed at once (books brought from another app): noted with one save. */
export function touchAll(kind: Kind, ids: string[]) {
  if (applying || !ids.length) return;
  const now = Date.now();
  for (const id of ids) meta.pending[`${kind}|${id}`] = now;
  saveMeta();
  if (session && !timer) later(2500);
}

/** What was just changed goes up now, not with the next burst: something the reader hid from friends, or shared. */
export function touchedNow() {
  if (session && !applying) later(400);
}

let lastRun = 0;

function later(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    syncNow();
  }, ms);
}

// ---------- Push and pull ----------

type Row = { kind: Kind; id: string; data: unknown; modified_at: number | string; removed: boolean; server_updated_at?: string };

const PAGE = 1000;
/** Pull a little before the last row taken: rows from slower transactions can carry slightly older times. */
const OVERLAP = 10_000;

type Joinable = { key: string; kind: Kind; id: string; at: number };

const keyParts = (key: string): [Kind, string] => {
  const [kind, ...rest] = key.split('|');
  return [kind as Kind, rest.join('|')];
};

/** The work of `list`, a few at a time. */
async function fewAtATime<T>(list: T[], work: (x: T) => Promise<void>, most = 5) {
  const waiting = [...list];
  await Promise.all(
    Array.from({ length: Math.min(most, waiting.length) }, async () => {
      for (let x = waiting.shift(); x !== undefined; x = waiting.shift()) await work(x);
    }),
  );
}

/**
 * Records that are joined: each changed one is read from the account first, joined with this phone's, and written only
 * over the very copy that was read. Another phone that got there in between is read and joined in the next round.
 */
async function pushJoined(user: string) {
  const table = () => supabase!.from('records');
  for (let round = 0; round < 4; round++) {
    const todo: Joinable[] = Object.entries(meta.pending).flatMap(([key, at]) => {
      const [kind, id] = keyParts(key);
      return sources.get(kind)?.join ? [{ key, kind, id, at }] : [];
    });
    if (!todo.length) return;

    const theirs = new Map<string, Row>();
    const asks = new Map<Kind, string[]>();
    for (const j of todo) {
      const [k, i] = stored(j.kind, j.id);
      asks.set(k, [...(asks.get(k) ?? []), i]);
    }
    const pages = [...asks].flatMap(([kind, ids]) => Array.from({ length: Math.ceil(ids.length / 100) }, (_, n) => ({ kind, ids: ids.slice(n * 100, n * 100 + 100) })));
    await fewAtATime(pages, async ({ kind, ids }) => {
      const { data, error } = await table().select('kind, id, data, modified_at, removed').eq('user_id', user).eq('kind', kind).in('id', ids);
      if (error) throw error;
      for (const r of data as Row[]) theirs.set(unstored(r.kind, r.id).join('|'), r);
    });

    /** On the server: settled, unless it changed here again meanwhile, when what was sent is the new agreement. */
    const done = (j: Joinable, agreed: unknown) => {
      if (meta.pending[j.key] === j.at) {
        delete meta.pending[j.key];
        delete meta.bases?.[j.key];
      } else (meta.bases ??= {})[j.key] = agreed;
    };
    const fresh: { j: Joinable; row: Omit<Row, 'server_updated_at'> & { user_id: string } }[] = [];
    const over: { j: Joinable; read: Row; data: unknown }[] = [];
    gather(() => {
      for (const j of todo) {
        const src = sources.get(j.kind)!;
        const mine = src.read(j.id);
        const row = theirs.get(j.key);
        // Changed while the account was being read: this change is in `mine` too.
        j.at = meta.pending[j.key] ?? j.at;
        if (!row) {
          const [kind, id] = stored(j.kind, j.id);
          if (mine === undefined) done(j, undefined);
          else fresh.push({ j, row: { user_id: user, kind, id, data: mine, modified_at: j.at, removed: false } });
          continue;
        }
        const base = meta.bases?.[j.key];
        const newer = j.at > Number(row.modified_at);
        const take = (data: unknown) => {
          applying = true;
          try {
            src.apply(j.id, data);
          } catch {
            // One odd row never stops the rest.
          } finally {
            applying = false;
          }
        };
        if (mine === undefined || row.removed) {
          // Taken away on one of them: that stands against an older change, and against no change at all.
          const mineWins = newer || (!row.removed && base !== undefined && same(base, row.data));
          if (mine === undefined && row.removed) done(j, undefined);
          else if (mineWins) over.push({ j, read: row, data: mine });
          else {
            take(row.removed ? null : row.data);
            done(j, row.data);
          }
          continue;
        }
        const joined = (src.join as Join<unknown>)(base, mine, row.data, newer);
        if (!same(joined, mine)) take(joined);
        if (same(joined, row.data)) done(j, row.data);
        else {
          // Until it's written, the account's copy is what the next change is measured against.
          (meta.bases ??= {})[j.key] = row.data;
          over.push({ j, read: row, data: joined });
        }
      }
    });
    flushSaves();
    saveMeta();

    for (let i = 0; i < fresh.length; i += 500) {
      const some = fresh.slice(i, i + 500);
      const { data, error } = await table().upsert(some.map((f) => f.row), { onConflict: 'user_id,kind,id', ignoreDuplicates: true }).select('kind, id');
      if (error) throw error;
      const made = new Set((data as Row[]).map((r) => unstored(r.kind, r.id).join('|')));
      for (const { j, row } of some) if (made.has(j.key)) done(j, row.data);
    }
    await fewAtATime(over, async ({ j, read, data }) => {
      const at = Math.max(Date.now(), Number(read.modified_at) + 1);
      const { data: wrote, error } = await table()
        .update({ data: data ?? {}, modified_at: at, removed: data === undefined })
        .eq('user_id', user)
        .eq('kind', read.kind)
        .eq('id', read.id)
        .eq('modified_at', read.modified_at)
        .select('id');
      if (error) throw error;
      if ((wrote as unknown[] | null)?.length) done(j, data);
    });
    saveMeta();
  }
}

async function push(user: string) {
  await pushJoined(user);
  const sent = Object.fromEntries(Object.entries(meta.pending).filter(([key]) => !sources.get(keyParts(key)[0])?.join));
  const rows = Object.entries(sent).flatMap(([key, at]) => {
    const [kind, id] = keyParts(key);
    const src = sources.get(kind);
    if (!src) return [];
    const data = src.read(id);
    const [k, i] = stored(kind, id);
    return [{ user_id: user, kind: k, id: i, data: data ?? {}, modified_at: at, removed: data === undefined }];
  });
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase!.from('records').upsert(rows.slice(i, i + 500), { onConflict: 'user_id,kind,id' });
    if (error) throw error;
  }
  // Only what hasn't changed again since it was read is done.
  for (const [key, at] of Object.entries(sent)) if (meta.pending[key] === at) delete meta.pending[key];
  saveMeta();
}

async function pull(user: string) {
  const since = meta.lastPulledAt ? new Date(Date.parse(meta.lastPulledAt) - OVERLAP).toISOString() : null;
  let newest = meta.lastPulledAt;
  for (let from = 0; ; from += PAGE) {
    let q = supabase!.from('records').select('kind, id, data, modified_at, removed, server_updated_at').eq('user_id', user);
    if (since) q = q.gt('server_updated_at', since);
    const { data, error } = await q.order('server_updated_at').order('kind').order('id').range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = data as Row[];
    gather(() => rows.forEach(take));
    if (rows.length < PAGE) break;
  }
  // On the phone before the place reached is: an app closed in between asks for them again.
  flushSaves();
  meta.lastPulledAt = newest;
  saveMeta();

  function take(r: Row) {
    if (r.server_updated_at && (!newest || Date.parse(r.server_updated_at) > Date.parse(newest))) newest = r.server_updated_at;
    const [kind, id] = unstored(r.kind, r.id);
    const key = `${kind}|${id}`;
    const mine = meta.pending[key];
    // A newer change here wins; it goes up with the next push.
    const src = sources.get(kind);
    // One that's joined, changed while this sync ran: the next one joins them.
    if (mine && (src?.join || mine >= Number(r.modified_at))) return;
    delete meta.pending[key];
    if (!src) return;
    applying = true;
    try {
      src.apply(id, r.removed ? null : r.data);
    } catch {
      // One odd row never stops the rest.
    } finally {
      applying = false;
    }
  }
}

let session: Session | null = null;
let running: Promise<void> | null = null;
const synced = new Set<() => void>();

/** Hear each sync that went through (the profile sends a new photo then). */
export function onSynced(fn: () => void) {
  synced.add(fn);
  return () => {
    synced.delete(fn);
  };
}

/** Send what changed here, then take what changed elsewhere. Never throws; the status says how it went. */
export function syncNow(): Promise<void> {
  if (!supabase || !session || held) return Promise.resolve();
  if (running) {
    later(1500);
    return running;
  }
  const user = session.user.id;
  lastRun = Date.now();
  running = (async () => {
    setStatus({ state: 'syncing', problem: null });
    try {
      if (meta.user !== user) {
        // A first sync (or another account): everything on this phone joins the account, the newer copy winning.
        meta.user = user;
        meta.lastPulledAt = null;
        meta.seeded = [];
        meta.bases = {};
      }
      // A phone that synced before kinds were counted has its first kinds there already.
      if (!meta.seeded) meta.seeded = [...TABLE];
      // Each kind's records join the account once: all of them at a first sync, a kind new in an update at its first.
      for (const [kind, src] of sources) {
        if (meta.seeded?.includes(kind)) continue;
        for (const [id, at] of Object.entries(src.all())) meta.pending[`${kind}|${id}`] = Math.max(meta.pending[`${kind}|${id}`] ?? 0, at);
        meta.seeded = [...(meta.seeded ?? []), kind];
      }
      saveMeta();
      await push(user);
      await pull(user);
      meta.lastSyncedAt = Date.now();
      saveMeta();
      setStatus({ state: 'synced', at: meta.lastSyncedAt });
      synced.forEach((f) => f());
    } catch (e) {
      setStatus({ state: 'error', problem: plainly(e) });
    } finally {
      running = null;
    }
  })();
  return running;
}

// ---------- Signing in ----------

const NO_EMAILS = 'We can’t send emails right now. Try again in a few hours. Everything on this phone works without an account until then.';

/** A plain line for what went wrong; never the server's own words. */
function plainly(e: unknown, step: 'send' | 'check' | 'google' | 'other' = 'other'): string {
  const m = e instanceof Error ? e.message : String((e as { message?: unknown })?.message ?? '');
  const status = (e as { status?: number })?.status;
  const code = String((e as { code?: unknown })?.code ?? '');
  if (/network|fetch|timed? ?out|connection/i.test(m)) return 'No connection. Check your internet and try again.';
  // Every email the server may send for now has gone, or the mail service turned this one away. (One a minute to each
  // address is the other limit, and that one does pass in a minute.)
  if (!/for security purposes|only request this after/i.test(m) && /over_email_send_rate_limit|email rate limit|error sending/i.test(code + ' ' + m)) return NO_EMAILS;
  if (status === 429 || /rate|too many/i.test(code + ' ' + m)) return 'Too many tries. Wait a minute, then try again.';
  if (step === 'send' && /email|invalid|not.?authori[sz]ed/i.test(code + ' ' + m)) return 'We couldn’t send a code to that address. Check it and try again.';
  if (step === 'check' && /expired|invalid|token|otp/i.test(code + ' ' + m)) return 'That code isn’t right, or it has expired. Ask for a new one.';
  if (step === 'google') return GOOGLE_FAILED;
  return 'Something went wrong. Try again in a moment.';
}

/** Email a six-digit code (a new account is made the first time). Resolves to a plain problem, or null. */
export async function sendCode(email: string): Promise<string | null> {
  if (!supabase) return 'Accounts aren’t open yet.';
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  return error ? plainly(error, 'send') : null;
}

/** Google Play's reviewers can't read a code sent by email, so this one address signs in with a password instead. Its
 * account is made by hand in Supabase (Authentication, Add user, with a password); the password is given to Play only. */
export const REVIEW_EMAIL = 'storyheart-review@inigo.co.in';

/** Sign in the review account with its password. */
export async function signInReview(password: string): Promise<string | null> {
  if (!supabase) return 'Accounts aren’t open yet.';
  const { error } = await supabase.auth.signInWithPassword({ email: REVIEW_EMAIL, password });
  return error ? (/network|fetch|timed? ?out|connection/i.test(error.message) ? 'No connection. Check your internet and try again.' : 'That password isn’t right.') : null;
}

/** Sign in with the emailed code. */
export async function verifyCode(email: string, code: string): Promise<string | null> {
  if (!supabase) return 'Accounts aren’t open yet.';
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  return error ? plainly(error, 'check') : null;
}

/** Sign in with Google's signed note (google.ts); a new account is made the first time. */
export async function signInGoogle(token: string, nonce: string): Promise<string | null> {
  if (!supabase) return 'Accounts aren’t open yet.';
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce });
  return error ? plainly(error, 'google') : null;
}

/** Sign out, keeping the diary on this phone or (`remove`) taking everything off it; the account keeps its copy either
 * way. Before a removal every change goes up first, and a removal that can't send them stops with a plain reason. */
export async function signOut(remove = false): Promise<string | null> {
  if (!supabase) return null;
  if (remove && session) {
    await syncNow();
    if (status.state === 'error' || Object.keys(meta.pending).length) return 'Some changes haven’t reached your account yet. Connect to the internet and try again.';
  }
  // While the server still knows who's asking: friends' news stops coming to this phone.
  await (await import('./push')).dropPush();
  await supabase.auth.signOut().catch(() => {});
  meta = { ...meta, pending: {}, bases: {}, lastPulledAt: null, user: null };
  saveMeta();
  setStatus({ state: 'signed-out', email: null });
  // Asked for here, not imported above: the wipe reaches the player and the servers, which load this module themselves.
  if (remove) await (await import('./wipe')).wipePhone();
  return null;
}

/** Delete the account and every row it holds on the server. The phone keeps its own copy of the diary. */
export async function deleteAccount(): Promise<string | null> {
  if (!supabase || !session) return 'You’re not signed in.';
  const { error } = await supabase.rpc('delete_my_account');
  if (error) return plainly(error);
  await signOut();
  return null;
}

/** Start listening for the sign-in, and sync when it comes, when the app opens, and when it comes back. Once. */
let started = false;
export function startSync() {
  if (started || !supabase) return;
  started = true;
  supabase.auth.onAuthStateChange((_event, s) => {
    session = s;
    known = true;
    setStatus(s ? { state: status.state === 'off' || status.state === 'signed-out' ? 'synced' : status.state, email: s.user.email ?? null } : { state: 'signed-out', email: null });
    if (s) later(300);
  });
  AppState.addEventListener('change', (s) => {
    if (s === 'active' && session) later(500);
  });
}

/** The signed-in account's id, or null. */
export const userId = () => session?.user.id ?? null;

/** The same, with the account last signed in here standing in while the app opens and the sign-in is still being read
 * (that can wait on the network): for what's kept on the phone, so it shows from the first frame. */
let known = false;
export const keptUserId = () => userId() ?? (known ? null : (meta.user ?? null));

