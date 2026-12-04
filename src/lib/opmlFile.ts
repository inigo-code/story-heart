import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { followFromOpml, opmlOf, opmlShows } from './podcasts';

// Podcasts in and out of Story Heart as an OPML file, the way podcast apps move a reader's shows (Pocket Casts,
// AntennaPod, Overcast, Apple Podcasts on a Mac). The file is picked or handed over by the phone; nothing is sent.

/** Pick another app's OPML file and follow its shows. Null when nothing was picked. */
export async function importShows(onRead?: (shows: number) => void): Promise<{ added: number; had: number; why?: string } | null> {
  let f: File;
  try {
    const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
    if (picked.canceled || !picked.result) return null;
    f = Array.isArray(picked.result) ? picked.result[0]! : picked.result;
  } catch {
    return null;
  }
  let text = '';
  try {
    text = await f.text();
  } catch {
    return { added: 0, had: 0, why: 'That file couldn’t be read.' };
  }
  const shows = opmlShows(text);
  if (!shows.length) return { added: 0, had: 0, why: 'That file has no shows in it. Pick the OPML file your podcast app exported.' };
  onRead?.(shows.length);
  return followFromOpml(shows);
}

/** Hand the shows followed to another app, or to Files, as an OPML file. Resolves to how many went. */
export async function exportShows(): Promise<number> {
  const { text, count } = opmlOf();
  if (!count) return 0;
  const f = new File(Paths.cache, 'story-heart-podcasts.opml');
  if (f.exists) f.delete();
  f.create();
  f.write(text);
  await Sharing.shareAsync(f.uri, { mimeType: 'text/x-opml', dialogTitle: 'Your podcasts', UTI: 'public.xml' });
  return count;
}
