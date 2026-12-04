import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { storage } from './storage';

// Housekeeping, a little after each start: answers kept from the web (book details, summaries, podcast lists, feeds)
// that nobody has looked at for weeks are let go, and the phone's cache folder loses the pictures made for sharing and
// the photos cropped for a profile once they're a few days old. The diary, downloads and settings are never touched.

const DAY = 86_400_000;
/** What's kept from the web, by its key's start, and for how long after it was last fetched. */
const KEPT: { prefix: string; days: number; not?: string }[] = [
  { prefix: 'sum:', days: 45 },
  { prefix: 'sumtext:', days: 45 },
  { prefix: 'info:', days: 45 },
  { prefix: 'pod:', days: 45, not: 'pod:met:' },
  { prefix: 'feeditems:', days: 7 },
];

type Store = { getAllKeysAsync?: () => Promise<string[]>; getItemAsync?: (k: string) => Promise<string | null>; removeItemAsync?: (k: string) => Promise<void> };

/** Remove what's kept from the web: all of it with `all`, else what's gone stale. How many went. */
export async function tidyKept(all = false): Promise<number> {
  const s = storage as unknown as Store;
  if (!s.getAllKeysAsync || !s.getItemAsync || !s.removeItemAsync) return 0;
  const keys = await s.getAllKeysAsync();
  const now = Date.now();
  let gone = 0;
  for (const k of keys) {
    const rule = KEPT.find((r) => k.startsWith(r.prefix) && !(r.not && k.startsWith(r.not)));
    if (!rule) continue;
    let at = 0;
    if (!all) {
      try {
        at = (JSON.parse((await s.getItemAsync(k)) ?? '{}') as { at?: number }).at ?? 0;
      } catch {
        at = 0;
      }
      if (now - at < rule.days * DAY) continue;
    }
    await s.removeItemAsync(k).catch(() => {});
    gone++;
  }
  return gone;
}

/** How many answers from the web are kept on the phone. */
export async function keptCount(): Promise<number> {
  const s = storage as unknown as Store;
  if (!s.getAllKeysAsync) return 0;
  const keys = await s.getAllKeysAsync();
  return keys.filter((k) => KEPT.some((r) => k.startsWith(r.prefix) && !(r.not && k.startsWith(r.not)))).length;
}

/** Old files in the cache folder (shared pictures, cropped photos, manipulated images), past `days`. */
function tidyCacheFiles(days = 3) {
  if (Platform.OS === 'web') return;
  const cutoff = Date.now() - days * DAY;
  const walk = (dir: Directory, depth: number) => {
    for (const item of dir.list()) {
      if (item instanceof Directory) {
        // Only the folders these come from: expo's own (ImageManipulator, ImagePicker) and view-shot's.
        if (depth < 2 && /ImageManipulator|ImagePicker|ReactNative-snapshot|view-shot/i.test(item.name)) walk(item, depth + 1);
        continue;
      }
      const f = item as File;
      if (!/\.(png|jpe?g)$/i.test(f.name)) continue;
      const info = f.info();
      const when = info.modificationTime ?? info.creationTime ?? Date.now();
      if (when < cutoff) {
        try {
          f.delete();
        } catch {
          // In use; next time.
        }
      }
    }
  };
  try {
    walk(new Directory(Paths.cache), 0);
  } catch {
    // Nothing to tidy.
  }
}

/** Once, a little after the app opens. */
let started = false;
export function startTidy() {
  if (started) return;
  started = true;
  setTimeout(() => {
    tidyKept().catch(() => {});
    tidyCacheFiles();
  }, 25_000);
}
