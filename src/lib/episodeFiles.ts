import { Directory, File, Paths } from 'expo-file-system';

import { UA } from './net';

// Downloaded podcast episodes on the phone: one file each in the app's own storage, episodes/<name>. The web preview
// streams instead (episodeFiles.web.ts).

function folder() {
  const d = new Directory(Paths.document, 'episodes');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

/** The file's extension from the audio's address, so the player knows what it holds. */
const extOf = (url: string) => (/\.(mp3|m4a|aac|mp4|m4v|ogg|oga|opus|wav|flac)(\?|#|$)/i.exec(url)?.[1] ?? 'mp3').toLowerCase();

export const nameFor = (file: string, url: string) => `${file}.${extOf(url)}`;

/** Download an episode. Resolves to its size and where it is; rejects when it can't. */
export async function fetchEpisode(file: string, url: string, onProgress?: (part: number) => void): Promise<{ size: number; uri: string }> {
  const part = new File(folder(), `${file}.part`);
  if (part.exists) part.delete();
  const got = await File.downloadFileAsync(url, part, {
    headers: UA,
    idempotent: true,
    onProgress: ({ bytesWritten, totalBytes }) => totalBytes > 0 && onProgress?.(bytesWritten / totalBytes),
  });
  // A few kilobytes is a page saying no, not an episode.
  if ((got.size ?? 0) < 32 * 1024) {
    got.delete();
    throw new Error('not audio');
  }
  const f = new File(folder(), nameFor(file, url));
  if (f.exists) f.delete();
  got.moveSync(f);
  return { size: f.size ?? 0, uri: f.uri };
}

export const hasEpisode = (name: string) => new File(folder(), name).exists;

export const episodeUri = (name: string) => new File(folder(), name).uri;

export function dropEpisode(name: string) {
  const f = new File(folder(), name);
  if (f.exists) f.delete();
}
