import { book as findBook } from '@/lib/catalog';
import type { BookRef } from '@/lib/diary';

import { Cover, artFor } from './cover';
import type { CoverArt } from './cover';

// A diary book's cover, whatever its source.

/** A free book keeps its designed cover; any other book gets one drawn from its key, shown until its picture loads. */
export function artOf(b: BookRef): CoverArt {
  return (b.freeId && findBook(b.freeId)?.art) || artFor(b.key);
}

export function RefCover({ b, width, flat }: { b: BookRef; width: number; flat?: boolean }) {
  return <Cover width={width} title={b.title} author={b.authors.split(',')[0]} uri={b.cover} art={artOf(b)} flat={flat} />;
}

