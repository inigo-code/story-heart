import type { ImageSource } from 'expo-image';

// The hand-picked books' covers come with the app (Standard Ebooks' covers, public domain, at 480 px), so the welcome
// screen and Home show them at once instead of waiting on the network. The diary keeps each book's cover address, so
// books kept before this still find their picture here.

const SE = 'https://standardebooks.org/images/covers/';

const BUNDLED: Record<string, number> = {
  'jane-austen_pride-and-prejudice': require('../../assets/covers/jane-austen_pride-and-prejudice.webp'),
  'arthur-conan-doyle_the-adventures-of-sherlock-holmes': require('../../assets/covers/arthur-conan-doyle_the-adventures-of-sherlock-holmes.webp'),
  'rabindranath-tagore_gitanjali': require('../../assets/covers/rabindranath-tagore_gitanjali.webp'),
  'rudyard-kipling_the-jungle-book': require('../../assets/covers/rudyard-kipling_the-jungle-book.webp'),
  'lewis-carroll_alices-adventures-in-wonderland_john-tenniel': require('../../assets/covers/lewis-carroll_alices-adventures-in-wonderland_john-tenniel.webp'),
};

/** The bundled picture for a cover address, if the app has one. */
export function bundledCover(uri: string): number | undefined {
  if (!uri.startsWith(SE)) return undefined;
  return BUNDLED[uri.slice(SE.length).split('/')[0] ?? ''];
}

/** What an Image shows for a cover address: the bundled copy when there is one, else the address. */
export function coverSource(uri: string): ImageSource | number {
  return bundledCover(uri) ?? { uri };
}
