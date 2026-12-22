import { settled } from '@/lib/settle';

/** Links from outside the app, one at a time: each waits until the page before it has finished moving (settle.ts). */
export async function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (!initial) await settled();
  return path;
}
