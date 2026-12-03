import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { hashOf } from './podcasts';
import { storage } from './storage';

// The reader's own libraries: OPDS catalogues (Kavita, Calibre-Web, Calibre's content server, Komga, COPS,
// Ubooquity) and Audiobookshelf servers. Their names and addresses are kept with the app's data; a password is kept
// only in the phone's secure store (Android's keystore), never in the app's data or a backup. Nothing is sent anywhere
// but the reader's own server.

export type ServerKind = 'opds' | 'abs';

export type Server = { id: string; kind: ServerKind; name: string; url: string; user?: string; at: number };

const KEY = 'servers';
let list: Server[] = load();
const listeners = new Set<() => void>();
/** Passwords read this session (the secure store is slow to ask each time). */
const secrets = new Map<string, string>();

function load(): Server[] {
  try {
    return JSON.parse(storage.getItemSync(KEY) ?? '[]') as Server[];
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
  const id = `srv-${hashOf(`${s.kind}|${url}|${s.user ?? ''}`)}`;
  const server: Server = { id, kind: s.kind, name: s.name.trim() || hostOf(url), url, user: s.user?.trim() || undefined, at: Date.now() };
  await keepSecret(id, s.secret ?? '');
  save([...list.filter((x) => x.id !== id), server]);
  return server;
}

export function removeServer(id: string) {
  void keepSecret(id, '');
  save(list.filter((x) => x.id !== id));
}

export const serverById = (id: string) => list.find((x) => x.id === id);

export function hostOf(url: string) {
  return url.replace(/^https?:\/\//i, '').split(/[/?#]/)[0] ?? url;
}

/** Text as base64, its letters as UTF-8 (names and passwords may hold any letter). */
export const base64 = (t: string) => btoa(String.fromCharCode(...new TextEncoder().encode(t)));

/** The sign-in header for an OPDS server with a name and password (HTTP Basic, as OPDS servers ask). */
export async function basicAuth(s: Server): Promise<Record<string, string>> {
  if (!s.user) return {};
  const pass = await secretOf(s.id);
  return { Authorization: `Basic ${base64(`${s.user}:${pass}`)}` };
}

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
