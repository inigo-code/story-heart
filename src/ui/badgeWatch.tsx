import { usePathname } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';

import { useDiary } from '@/lib/diary';
import { BADGES, wonFor, type Family } from '@/lib/growth';
import { useProgress } from '@/lib/progress';
import { finishedIn } from '@/lib/stats';
import { storage } from '@/lib/storage';

import { openBadge } from './badge3d';
import { isCelebrating } from './celebrate';

// Badges won away from the streak (a book finished, an hour listened, a quote kept) are shown as they're won, as Watch
// Heart's medals are after a log: the badge sheet comes up with the new badge spinning in. The streak's own badges
// (days, weeks) are the celebration's. Never over a book being read or the player: it waits until the reader is back,
// and until any celebration has gone. The first run on a phone only remembers what's already won.

const KEY = 'badges:seen';
const WATCHED: Family[] = ['books', 'heard', 'quotes'];

type Seen = Partial<Record<Family, number>>;

function readSeen(): Seen | null {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Seen) : null;
  } catch {
    return null;
  }
}

/** The highest badge of each watched family that `counts` has reached (0 for none). */
function tops(counts: Record<Family, number>) {
  const out: Seen = {};
  for (const f of WATCHED) out[f] = BADGES[f].filter((t) => counts[f] >= t.n).at(-1)?.n ?? 0;
  return out;
}

/** Mounted once at the root. */
export function BadgeWatch() {
  const { all, quotes } = useDiary();
  const { kinds } = useProgress();
  const path = usePathname();
  const away = path.startsWith('/read/') || path === '/player';
  const books = useMemo(() => finishedIn(all, new Date(0), new Date(8.64e15)).length, [all]);
  const heard = useMemo(() => Math.floor(Object.values(kinds).reduce((sum, k) => sum + (k.book ?? 0) + (k.podcast ?? 0), 0) / 60), [kinds]);
  // Lines kept from StoryLines don't count: the quotes badges are for lines found in books.
  const found = useMemo(() => quotes.filter((q) => !q.bank).length, [quotes]);
  // The newest badge still to be shown, kept outside React: it changes as counts change, and nothing here draws.
  const waiting = useRef<{ family: Family; n: number } | null>(null);

  useEffect(() => {
    const now = tops({ books, heard, quotes: found } as Record<Family, number>);
    const seen = readSeen();
    try {
      storage.setItemSync(KEY, JSON.stringify({ ...seen, ...Object.fromEntries(WATCHED.map((f) => [f, Math.max(now[f] ?? 0, seen?.[f] ?? 0)])) }));
    } catch {}
    if (!seen) return;
    const won = WATCHED.find((f) => (now[f] ?? 0) > (seen[f] ?? 0));
    if (won) waiting.current = { family: won, n: now[won]! };
  }, [books, heard, found]);

  useEffect(() => {
    if (away) return;
    // A moment after the page is in place, and never over a celebration.
    const t = setInterval(() => {
      const w = waiting.current;
      if (!w || isCelebrating()) return;
      waiting.current = null;
      const tier = BADGES[w.family].find((x) => x.n === w.n)!;
      openBadge({ family: w.family, n: w.n, name: tier.name, earned: true, fresh: true, line: wonFor(w.family, w.n) });
    }, 900);
    return () => clearInterval(t);
  }, [away]);

  return null;
}
