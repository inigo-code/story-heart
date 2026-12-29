import { canRead, book as findBook } from '@/lib/catalog';
import { readingNow } from '@/lib/diary';
import { GOOGLE_DONE, finishGoogle } from '@/lib/google';
import { isGoogleLink } from '@/lib/googleAuth';
import { settled } from '@/lib/settle';
import { toast } from '@/ui/toast';

/** The home-screen widget's link: the book it shows, where it was left (as Home's Continue opens it). */
function onWithIt(): string {
  const e = readingNow()[0];
  if (!e) return '/library';
  const free = e.book.freeId ? findBook(e.book.freeId) : undefined;
  return free && canRead(free) ? `/read/${encodeURIComponent(e.book.freeId!)}` : `/entry/${encodeURIComponent(e.id)}`;
}

/** Links from outside the app, one at a time: each waits until the page before it has finished moving (settle.ts). */
export async function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  // Back from Google's page: to the page the reader left, or to Account if Android closed the app meanwhile.
  if (isGoogleLink(path)) {
    void finishGoogle(path).then((ok) => ok && toast(GOOGLE_DONE, undefined, 'cloud-done'));
    return initial ? '/account' : null;
  }
  if (!initial) await settled();
  return /^(storyheart:\/\/\/?|\/)?continue\/?$/.test(path) ? onWithIt() : path;
}
