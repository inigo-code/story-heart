import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { episodesDone } from './episodes';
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

/** The reader's own values under the answers' prefixes: never cleared, not even by Clear them now. */
const OWN = new Set(['pod:following', 'pod:followedAt', 'pod:known', 'pod:started']);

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
    if (!rule || OWN.has(k)) continue;
    // Only answers kept from the web, which are stored with when they came (`{ at, data }`). A value without a time is
    // the reader's own (the shows they follow, the names of shows imported from another app, what they've begun),
    // which shares a prefix with the answers: it was taken for a stale answer and lost at every start.
    let at: unknown;
    try {
      at = (JSON.parse((await s.getItemAsync(k)) ?? '{}') as { at?: unknown }).at;
    } catch {
      continue;
    }
    if (typeof at !== 'number') continue;
    if (!all && now - at < rule.days * DAY) continue;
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
  return keys.filter((k) => KEPT.some((r) => k.startsWith(r.prefix) && !(r.not && k.startsWith(r.not))) && !OWN.has(k)).length;
}

/** Old files in the cache folder (shared pictures, cropped photos, manipulated images), past `days`. */
function tidyCacheFiles(days = 3) {
  if (Platform.OS === 'web') return;
  const cutoff = Date.now() - days * DAY;
  const walk = (dir: Directory, depth: number) => {
    for (const item of dir.list()) {
      if (item instanceof Directory) {
        // Only the folders these come from: expo's own (ImageManipulator, ImagePicker), view-shot's, and the PDF reader's
        // pages (drawn again in a moment when the PDF is next opened).
        if (depth < 2 && /ImageManipulator|ImagePicker|ReactNative-snapshot|view-shot|pdf-pages/i.test(item.name)) walk(item, depth + 1);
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

/** Downloads cut off by the app closing leave half a file behind, and one removed in the moment its list was being
 * saved leaves a whole one: an episode can be 100 MB nobody can see. Those over a day old go. */
function tidyHalves() {
  if (Platform.OS === 'web') return;
  const cutoff = Date.now() - DAY;
  const known = new Set(Object.values(episodesDone()).map((d) => d.name));
  for (const name of ['books', 'episodes']) {
    try {
      const dir = new Directory(Paths.document, name);
      if (!dir.exists) continue;
      for (const item of dir.list()) {
        const half = /\.(part|pages)$/.test(item.name);
        if (!half && (name !== 'episodes' || known.has(item.name))) continue;
        const when = item instanceof File ? (item.info().modificationTime ?? Date.now()) : 0;
        if (when < cutoff) item.delete();
      }
    } catch {
      // In use, or gone already; next time.
    }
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
    tidyHalves();
  }, 25_000);
}
