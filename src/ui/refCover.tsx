import { freeArt } from '@/lib/catalog';
import { refCoverUri } from '@/lib/covers';
import type { BookRef } from '@/lib/diary';

import { Cover, artFor, tintOf, toneOf } from './cover';
import type { CoverArt } from './cover';

// A diary book's cover, whatever its source.

/** A free book keeps its designed cover; any other book gets one drawn from its key, shown until its picture loads. */
export function artOf(b: BookRef): CoverArt {
  return (b.freeId && freeArt(b.freeId)) || artFor(b.key);
}

/** The colour a diary book lends what's around it: its real cover's painting, or its designed cover's. */
export const refTint = (b: BookRef) => tintOf(toneOf(artOf(b), refCoverUri(b)));

export function RefCover({ b, width, flat }: { b: BookRef; width: number; flat?: boolean }) {
  return <Cover width={width} title={b.title} author={b.authors.split(',')[0]} uri={refCoverUri(b)} art={artOf(b)} flat={flat} />;
}

