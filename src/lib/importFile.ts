import { File } from 'expo-file-system';

/** Pick a file and read it as text. Null when nothing was picked; an empty text when it couldn't be read. */
export async function pickText(): Promise<string | null> {
  try {
    const got = await File.pickFileAsync({ mimeTypes: '*/*' });
    if (got.canceled || !got.result) return null;
    const f = Array.isArray(got.result) ? got.result[0]! : got.result;
    // A diary's file is a few megabytes at most: anything far bigger is something else, and would fill the memory.
    if ((f.size ?? 0) > 30_000_000) return '';
    return await f.text();
  } catch {
    return '';
  }
}
