import { reloadAppAsync } from 'expo';
import { Directory, File } from 'expo-file-system';

import { hasBook } from './bookFiles';
import { dropSaves, flushSaves } from './saveSoon';
import { storage } from './storage';
import { deviceId } from './sync';

// Backup without an account: the diary saved as one JSON file in a folder the reader picks (Android's own picker, so
// no storage permission), and opened again from a file. Book and audio files aren't in it (they download again, as Read
// later's pages do), nor
// the reader's own servers and their passwords, nor this phone's sync state.

/** What a backup holds: the stores, by their kv-store keys. */
const KEYS = ['diary', 'progress', 'positions', 'bookmarks', 'listening', 'pace', 'pod:following', 'pod:followedAt', 'pod:started', 'pod:known', 'articles', 'keyideas', 'profile', 'badges:seen', 'badges', 'favs', 'lists', 'likes', 'settings'];

/** Settings that belong to this phone, not to the diary. */
const PHONE_ONLY = ['lockOn', 'lockAfter', 'reminderOn', 'friendNotes', 'seenWhatsNew', 'opened', 'updateCheck'];

type Backup = { app: 'story-heart'; version: 1; at: number; /** The phone it was made on, whose minutes it holds. */ device?: string; data: Record<string, unknown> };

type Rec = Record<string, unknown>;

function snapshot(): Backup {
  flushSaves();
  const data: Record<string, unknown> = {};
  for (const k of KEYS) {
    const raw = storage.getItemSync(k);
    if (!raw) continue;
    try {
      const v = JSON.parse(raw) as Record<string, unknown>;
      if (k === 'settings') for (const p of PHONE_ONLY) delete v[p];
      // The photo is a file on this phone, and its copy in the account isn't the backup's to name.
      if (k === 'profile') for (const p of ['photo', 'photoPath']) delete v[p];
      data[k] = v;
    } catch {
      // A value that can't be read is left out.
    }
  }
  return { app: 'story-heart', version: 1, at: Date.now(), device: deviceId(), data };
}

const fileName = () => {
  const d = new Date();
  return `story-heart-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
};

/** Save the diary into a folder the reader picks. Resolves to the file's name, or null if they didn't pick one. */
export async function saveBackup(): Promise<string | null> {
  let dir: Directory;
  try {
    dir = await Directory.pickDirectoryAsync();
  } catch {
    return null;
  }
  const name = fileName();
  const f = dir.createFile(name, 'application/json');
  f.write(JSON.stringify(snapshot()));
  return name;
}

/** Read a backup the reader picks: resolves to it with a few counts to show, or a plain reason it can't be used. */
export async function pickBackup(): Promise<{ backup?: Backup; books?: number; quotes?: number; at?: number; why?: string } | null> {
  let f: File;
  try {
    const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
    if (picked.canceled || !picked.result) return null;
    f = picked.result;
  } catch {
    return null;
  }
  try {
    const b = JSON.parse(await f.text()) as Backup;
    if (b?.app !== 'story-heart' || typeof b.data !== 'object') return { why: 'That file isn’t a Story Heart backup.' };
    const diary = b.data.diary as { entries?: object; quotes?: object } | undefined;
    return { backup: b, books: Object.keys(diary?.entries ?? {}).length, quotes: Object.keys(diary?.quotes ?? {}).length, at: b.at };
  } catch {
    return { why: 'That file couldn’t be read. Pick the backup Story Heart saved; its name starts with story-heart.' };
  }
}

/** A backup's minutes as another phone's: made on a phone that also synced, they would otherwise be counted twice here,
 * once as this phone's own and once more when that phone's come down from the account. */
function asOther(p: Rec, device: string): Rec {
  const days = (p.days ?? {}) as Record<string, number>;
  const kinds = (p.kinds ?? {}) as Rec;
  const goals = (p.goals ?? {}) as Record<string, number>;
  const own = Object.fromEntries(Object.entries(days).map(([d, total]) => [`${d}@${device}`, { total, kinds: kinds[d] ?? {}, goal: goals[d] }]));
  return { ...p, days: {}, kinds: {}, goals: {}, others: { ...((p.others ?? {}) as Rec), ...own } };
}

/** Read later's pages aren't in the backup: each is fetched again, unless this phone still has it. Articles only
 * opened from a feed are left behind. */
function toFetch(a: Rec): Rec {
  const list = ((a.list ?? []) as { id: string; saved?: boolean }[]).filter((x) => x.saved);
  return { ...a, list: list.map((x) => (hasBook(x.id) ? x : { ...x, state: 'waiting' })) };
}

/** Put a backup in place of what's on the phone, then restart the app so every screen reads it. */
export async function restoreBackup(b: Backup) {
  dropSaves();
  const kept = (k: string) => JSON.parse(storage.getItemSync(k) ?? '{}') as Rec;
  const keep = kept('settings');
  for (const k of KEYS) {
    const v = b.data[k];
    if (v === undefined) continue;
    // This phone's own settings (the lock, the reminder, notes from friends) stay as they are.
    const value =
      k === 'settings'
        ? { ...(v as object), ...Object.fromEntries(PHONE_ONLY.filter((p) => p in keep).map((p) => [p, keep[p]])) }
        : k === 'progress' && b.device && b.device !== deviceId()
          ? asOther(v as Rec, b.device)
          : k === 'articles'
            ? toFetch(v as Rec)
            : k === 'profile'
              ? { ...kept('profile'), ...(v as object) }
              : v;
    storage.setItemSync(k, JSON.stringify(value));
  }
  // Signed in, the restored diary joins the account at the next sync as a first sync would: the newer copy of each
  // record wins.
  try {
    const sync = JSON.parse(storage.getItemSync('sync') ?? 'null') as Record<string, unknown> | null;
    if (sync) storage.setItemSync('sync', JSON.stringify({ ...sync, user: null, lastPulledAt: null, pending: {} }));
  } catch {
    // No sync state to reset.
  }
  await reloadAppAsync('Restored a backup');
}
