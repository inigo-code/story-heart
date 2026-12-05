import { reloadAppAsync } from 'expo';

// The web preview's sign out and remove: its storage is the browser's, so clearing that is all of it.
export async function wipePhone(): Promise<void> {
  try {
    globalThis.localStorage?.clear();
  } catch {
    // Nothing kept.
  }
  await reloadAppAsync('Signed out and removed');
}
