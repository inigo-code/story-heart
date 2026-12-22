import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { hashOf } from './podcasts';
import { storage } from './storage';
import { syncable, touch } from './sync';

// The reader's own libraries: OPDS catalogues (Kavita, Calibre-Web, Calibre's content server, Komga, COPS,
// Ubooquity) and Audiobookshelf servers. Their names and addresses are kept with the app's data and, signed in, with
// the reader's account, so they come back on another phone or after a reinstall. A password is kept only in the
// phone's secure store (Android's keystore), never in the app's data, a backup or the account: on a new phone each
// library asks for it once. A password is sent nowhere but the reader's own server.

export type ServerKind = 'opds' | 'abs';

export type Server = { id: string; kind: ServerKind; name: string; url: string; user?: string; at: number; /** The reader's own name for it. */ label?: string; /** How many books it holds, and when that was counted. */ count?: number; countedAt?: number };

const KEY = 'servers';

/** The free catalogue every Net Library starts with. Put there once (`GIVEN`), so one taken off stays off, and never
 * asked for anything until the reader opens or searches it. `at` 0: as it came, so it doesn't go to the account. */
export const UNGLUE_IT = { name: 'Unglue.it', url: 'https://unglue.it/api/opds/' };
const GIVEN = 'servers.given';
const idOf = (kind: ServerKind, url: string, user = '') => `srv-${hashOf(`${kind}|${url}|${user}`)}`;
const isUnglue = (s: Server) => s.kind === 'opds' && s.url === tidyUrl(UNGLUE_IT.url);
/** Whether a library is one of the reader's own, not the one that came with Story Heart. */
export const ownServer = (s: Server) => !isUnglue(s);

let list: Server[] = load();
const listeners = new Set<() => void>();
/** Passwords read this session (the secure store is slow to ask each time). */
const secrets = new Map<string, string>();

function load(): Server[] {
  try {
    const kept = JSON.parse(storage.getItemSync(KEY) ?? '[]') as Server[];
    if (storage.getItemSync(GIVEN)) return kept;
    const url = tidyUrl(UNGLUE_IT.url);
    const next: Server[] = kept.some(isUnglue) ? kept : [...kept, { id: idOf('opds', url), kind: 'opds', name: UNGLUE_IT.name, url, at: 0 }];
    storage.setItemSync(KEY, JSON.stringify(next));
    storage.setItemSync(GIVEN, '1');
    return next;
  } catch {
    return [];
  }
}

function save(next: Server[]) {
  list = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(list));
  } catch {
    // Holds for this session.
  }
  listeners.forEach((l) => l());
}

const secretKey = (id: string) => `server.${id}`;

export async function secretOf(id: string): Promise<string> {
  const had = secrets.get(id);
  if (had != null) return had;
  try {
    const v = (await SecureStore.getItemAsync(secretKey(id))) ?? '';
    secrets.set(id, v);
    return v;
  } catch {
    return '';
  }
}

/** A server's sign-in token (Audiobookshelf), kept in the secure store like its password, so opening it doesn't sign
 * in again each time the app starts. */
export const tokenKept = (id: string) => secretOf(`${id}.token`);
export const keepToken = (id: string, t: string) => keepSecret(`${id}.token`, t);

async function keepSecret(id: string, v: string) {
  secrets.set(id, v);
  try {
    if (v) await SecureStore.setItemAsync(secretKey(id), v);
    else await SecureStore.deleteItemAsync(secretKey(id));
  } catch {
    // The web preview has no secure store: it holds for this session only.
  }
}

/** An address on the home network (private ranges, the phone itself, `.local` names): the only place plain HTTP is
 * allowed. */
export function isHome(url: string) {
  const host = hostOf(url).replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase();
  return (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.lan') ||
    host.endsWith('.home.arpa') ||
    /^(10|127)\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^(fc|fd|fe80)/.test(host)
  );
}

/** Plain HTTP to an address outside the home network: not allowed (names and passwords would cross the internet
 * unencrypted). */
export const unsafe = (url: string) => /^http:\/\//i.test(url) && !isHome(url);

/** A server's address tidied: https:// added when it has none, no slash at the end. */
export function tidyUrl(url: string) {
  let u = url.trim();
  if (!/^https?:\/\//i.test(u)) u = `${/^(localhost|\d+\.\d+\.\d+\.\d+)(:|\/|$)/.test(u) ? 'http' : 'https'}://${u}`;
  return u.replace(/\/+$/, '');
}

export async function addServer(s: { kind: ServerKind; name: string; url: string; user?: string; secret?: string }): Promise<Server> {
  const url = tidyUrl(s.url);
  const id = idOf(s.kind, url, s.user);
  const server: Server = { id, kind: s.kind, name: s.name.trim() || hostOf(url), url, user: s.user?.trim() || undefined, at: Date.now() };
  await keepSecret(id, s.secret ?? '');
  save([...list.filter((x) => x.id !== id), server]);
  touch('server', id);
  return server;
}

/** Try a library with `check`, keeping it only if that works. One the reader already had (added again, perhaps while it
 * was down) goes back as it was, with its password and name. */
export async function tryServer(s: Parameters<typeof addServer>[0], check: (s: Server) => Promise<unknown>): Promise<Server> {
  const url = tidyUrl(s.url);
  const had = list.find((x) => x.kind === s.kind && x.url === url && (x.user ?? '') === (s.user?.trim() ?? ''));
  const secret = had ? await secretOf(had.id) : '';
  const added = await addServer(s);
  try {
    await check(added);
    if (had?.label) renameServer(added.id, had.label);
    return serverById(added.id) ?? added;
  } catch (e) {
    removeServer(added.id);
    if (had) {
      await keepSecret(had.id, secret);
      save([...list, had]);
      touch('server', had.id);
    }
    throw e;
  }
}

/** The reader's name on a library that has begun to ask for one. */
export function setUser(id: string, user: string) {
  save(list.map((x) => (x.id === id ? { ...x, user: user.trim() || undefined } : x)));
  touch('server', id);
}

export function removeServer(id: string) {
  void keepSecret(id, '');
  void keepSecret(`${id}.token`, '');
  save(list.filter((x) => x.id !== id));
  dropLists(id);
  touch('server', id);
}

/** Kavita's OPDS address holds its key (…/api/opds/<key>), and an address can hold a password (name:password@host):
 * what syncs is the address without them, so neither leaves the phone. A key is never plain words, as the shelves of
 * another catalogue at that path are (Unglue.it's /api/opds/epub/). */
export const KEYED = /^(https?:\/\/.+?\/api\/opds\/)(?![a-z_-]+(?:[/?#]|$))[^/?#]+/;
export const shareable = (url: string) => url.replace(KEYED, '$1').replace(/^(https?:\/\/[^/@:]+):[^/@]*@/i, '$1@');

/** A Kavita library that came from the account: its key stayed on the phone it was added on. What tells it is the slash
 * `shareable` leaves where the key was; an address added as it stands has none at its end (`tidyUrl`), so an open
 * catalogue at the same path (Unglue.it's is /api/opds too) is never asked for a key. */
export const needsKey = (s: Server) => s.kind === 'opds' && /\/api\/opds\/$/i.test(s.url);

/** A library's password, typed again (on a new phone, or when the server asks): kept like the first one, and its old
 * sign-in token dropped so the next request signs in with it. For a Kavita library that came without its key, the key
 * goes back into its address, which stays on this phone. */
export async function setPassword(id: string, password: string) {
  const s = list.find((x) => x.id === id);
  if (s && needsKey(s)) {
    const url = `${s.url.replace(/\/?$/, '/')}${password.trim()}`;
    save(list.map((x) => (x.id === id ? { ...x, url } : x)));
    return;
  }
  await keepSecret(id, password);
  await keepSecret(`${id}.token`, '');
}

export const serverById = (id: string) => list.find((x) => x.id === id);
/** Every server, outside React. */
export const servers = () => list;

/** A server's name as shown: its own name, or, for one added by its address alone, the kind of library it is (its
 * address goes underneath, small). */
export function nameOf(s: Server): string {
  if (s.label) return s.label;
  const n = s.name.trim();
  // Lower case all through: "Unglue.it" is a name, "unglue.it" an address.
  const address = !n || n === hostOf(s.url) || (n === n.toLowerCase() && /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?\/?$/i.test(n));
  if (!address) return n;
  return s.kind === 'abs' ? 'Audiobookshelf' : 'Your catalogue';
}

/** The reader's own name for a library (empty: the name it came with). Kept as theirs: a catalogue's own title
 * never replaces it. */
export function renameServer(id: string, name: string) {
  const s = list.find((x) => x.id === id);
  if (!s) return;
  const label = name.trim().slice(0, 40) || undefined;
  save(list.map((x) => (x.id === id ? { ...x, label } : x)));
  touch('server', id);
}

/** Keep how many books a server holds (counted behind Library, once a day). */
export function setCount(id: string, count: number | undefined) {
  if (!list.some((x) => x.id === id)) return;
  save(list.map((x) => (x.id === id ? { ...x, count, countedAt: Date.now() } : x)));
}

/** Give a server the name its catalogue calls itself, when it was added by its address alone. */
export function nameServer(id: string, title: string) {
  const s = list.find((x) => x.id === id);
  const t = title.trim();
  if (!s || !t || t.length > 40 || nameOf(s) === s.name) return;
  save(list.map((x) => (x.id === id ? { ...x, name: t } : x)));
  touch('server', id);
}

// What goes to the account: what the library is and where, and the reader's name for it. Not its count (each phone
// counts for itself), and never a password or token.
type Synced = Pick<Server, 'kind' | 'name' | 'url' | 'user' | 'at' | 'label'>;

syncable('server', {
  read: (id) => {
    const s = list.find((x) => x.id === id);
    if (!s) return undefined;
    const r: Synced = { kind: s.kind, name: s.name, url: shareable(s.url), user: s.user, at: s.at, label: s.label };
    return r;
  },
  apply: (id, data) => {
    const r = data as Synced | null;
    if (!r) {
      if (list.some((x) => x.id === id)) removeServer(id);
      return;
    }
    if (r.kind !== 'opds' && r.kind !== 'abs') return;
    if (typeof r.url !== 'string' || !/^https?:\/\//i.test(r.url) || unsafe(r.url)) return;
    const had = list.find((x) => x.id === id);
    // This phone's own address (with Kavita's key) stays while it's the same library.
    const url = had && shareable(had.url) === r.url ? had.url : r.url;
    const next: Server = { ...had, id, kind: r.kind, name: String(r.name ?? ''), url, user: r.user || undefined, at: Number(r.at) || Date.now(), label: r.label || undefined };
    save(had ? list.map((x) => (x.id === id ? next : x)) : [...list, next]);
  },
  all: () => Object.fromEntries(list.filter((s) => s.at || s.label).map((s) => [s.id, s.at])),
});

/** A list from a server as it was last seen, kept with the app's data, so its page shows at once. */
export function keptList<T>(key: string): T | undefined {
  try {
    const raw = storage.getItemSync(`srvlist:${key}`);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}
export function keepList(key: string, v: unknown) {
  try {
    storage.setItemSync(`srvlist:${key}`, JSON.stringify(v));
  } catch {
    // Asked for again next time.
  }
}

/** A library’s lists as last seen go when it does. */
type Keys = { getAllKeysSync?: () => string[]; removeItemSync: (k: string) => unknown };
function dropLists(id: string) {
  try {
    const s = storage as unknown as Keys;
    for (const k of s.getAllKeysSync?.() ?? []) if (k.startsWith(`srvlist:${id}:`)) s.removeItemSync(k);
  } catch {
    // Left; nothing shows them.
  }
}

export function hostOf(url: string) {
  return url.replace(/^https?:\/\//i, '').split(/[/?#]/)[0] ?? url;
}

/** Text as base64, its letters as UTF-8 (names and passwords may hold any letter). */
export const base64 = (t: string) => btoa(String.fromCharCode(...new TextEncoder().encode(t)));

/** The sign-in header for an OPDS server with a name and password (HTTP Basic, as OPDS servers ask). */
/** What signs in to a library, for one address of it. A catalogue's links can lead to other sites, which mustn't be
 * given the name and password: only the library's own host is. */
export async function basicAuth(s: Server, url = s.url): Promise<Record<string, string>> {
  if (!s.user || !sameHost(url, s.url)) return {};
  const pass = await secretOf(s.id);
  return { Authorization: `Basic ${base64(`${s.user}:${pass}`)}` };
}

const sameHost = (a: string, b: string) => hostOf(a).replace(/^.*@/, '').toLowerCase() === hostOf(b).replace(/^.*@/, '').toLowerCase() && (/^https:/i.test(a) || !/^https:/i.test(b));

export function useServers() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => list,
    () => list,
  );
}
