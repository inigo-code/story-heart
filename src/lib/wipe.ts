import { reloadAppAsync } from 'expo';
import { Directory, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';

import { stop } from './player';
import { dropSaves } from './saveSoon';
import { servers } from './servers';
import { storage } from './storage';

// Sign out and remove (Inigo, 2026-12-05: "like Watch Heart"): the phone goes back to a fresh Story Heart, for whoever
// uses it next. Everything kept goes: the diary and every store in the kv-store, downloaded books and episodes, the
// reader's own audiobooks and found covers, the profile photo, the Net Libraries and their passwords, the reminder's
// notes and the cache. Then the app starts again from the welcome. The account keeps its copy of what syncs.

/** What the app keeps in its own folder; anything else there (the databases, updates) isn't the reader's. */
const FOLDERS = ['books', 'episodes', 'audio', 'covers'];
const FILES = /^(profile-.*\.jpg|problem-log\.json)$/;

export async function wipePhone(): Promise<void> {
  try {
    stop();
  } catch {
    // Nothing playing.
  }
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  for (const s of servers()) {
    for (const k of [s.id, `${s.id}.token`]) await SecureStore.deleteItemAsync(`server.${k}`).catch(() => {});
  }
  // Let anything the player was saving land first, so it doesn't come back after the clear.
  await new Promise((r) => setTimeout(r, 400));
  try {
    for (const item of Paths.document.list()) {
      if (item instanceof Directory ? FOLDERS.includes(item.name) : FILES.test(item.name)) item.delete();
    }
  } catch {
    // What can't be listed stays.
  }
  try {
    for (const item of Paths.cache.list()) {
      try {
        item.delete();
      } catch {
        // A file in use stays.
      }
    }
  } catch {
    // As above.
  }
  dropSaves();
  storage.clearSync();
  await reloadAppAsync('Signed out and removed');
}
