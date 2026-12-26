import { findIsbn } from './booksearch';
import { wordsAlone, type Book } from './catalog';
import type { BookRef } from './diary';
import { searchBooks } from './freeSearch';
import { settings } from './settings';

// Scanning a paper book's barcode (src/app/scan.tsx; the camera is modules/book-scan). The number is read on the phone;
// only it is sent, to look the book up, as when an ISBN is typed into Search.

/** A book's barcode is its ISBN: 13 digits from 978 or 979 (but 9790, printed music). Any other is a shop's. */
export const isBookCode = (code: string) => /^97[89]\d{10}$/.test(code) && !code.startsWith('9790');

export type Scanned = { isbn: string; state: 'looking' | 'unknown' | 'offline' } | { isbn: string; state: 'found'; book: BookRef; free?: Book };

export async function lookUp(isbn: string): Promise<Scanned> {
  try {
    const book = await findIsbn(isbn);
    return book ? { isbn, state: 'found', book, free: freeCopy(book) } : { isbn, state: 'unknown' };
  } catch {
    return { isbn, state: 'offline' };
  }
}

const last = (s: string) => wordsAlone(s.split(',')[0]).trim().split(' ').pop() ?? '';

/** The same book in the free library, when its title and its writer's last name both match. */
function freeCopy(b: BookRef): Book | undefined {
  const title = wordsAlone(b.title).trim();
  const by = last(b.authors);
  if (!title || !by) return undefined;
  return searchBooks(settings().langs, b.title).find((f) => wordsAlone(f.title).trim() === title && [f.author, f.authorRoman ?? ''].some((a) => last(a) === by));
}
