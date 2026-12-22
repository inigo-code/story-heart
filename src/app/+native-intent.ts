import { canRead, book as findBook } from '@/lib/catalog';
import { readingNow } from '@/lib/diary';
import { settled } from '@/lib/settle';

/** The home-screen widget's link: the book it shows, where it was left (as Home's Continue opens it). */
function onWithIt(): string {
  const e = readingNow()[0];
  if (!e) return '/library';
  const free = e.book.freeId ? findBook(e.book.freeId) : undefined;
  return free && canRead(free) ? `/read/${encodeURIComponent(e.book.freeId!)}` : `/entry/${encodeURIComponent(e.id)}`;
}

/** Links from outside the app, one at a time: each waits until the page before it has finished moving (settle.ts). */
export async function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (!initial) await settled();
  return /^(storyheart:\/\/\/?|\/)?continue\/?$/.test(path) ? onWithIt() : path;
}
