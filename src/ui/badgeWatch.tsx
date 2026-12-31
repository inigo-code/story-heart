import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { keepWon, useBadges } from '@/lib/badges';
import { badgeOf, type Family } from '@/lib/growth';
import { storage } from '@/lib/storage';

import { badgeUp, openBadge } from './badge3d';
import { isCelebrating } from './celebrate';
import { logUp } from './log';
import { toast } from './toast';

// Badges won away from the streak (a book finished, an hour listened, a quote kept, a surprise) are shown as they're
// won: the badge sheet comes up with the new badge spinning in, one after another when several come at once. The
// streak's own badges (days, weeks) are the celebration's. Never over a book being read or the player: they wait until
// the reader is back, and until any celebration has gone and a book just finished has been rated. The first run on a phone only remembers what's already won,
// and badges that arrive with a diary (from the account or from Goodreads) are told of in one line, not one by one.

const KEY = 'badges:seen';
const FRESH = 3 * 86400000;

/** The ids already shown or told of. Before 2026-12-22 this held the highest of each family: those count as new. */
function readSeen(): string[] | null {
  try {
    const raw = storage.getItemSync(KEY);
    const v: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(v) ? (v as string[]) : null;
  } catch {
    return null;
  }
}

/** Mounted once at the root. */
export function BadgeWatch() {
  const router = useRouter();
  const { won } = useBadges();
  const path = usePathname();
  const away = path.startsWith('/read/') || path === '/player' || path === '/welcome';
  // Still to be shown, kept outside React: it changes as counts change, and nothing here draws.
  const waiting = useRef<{ family: Family; n: number; name: string }[]>([]);
  const arrived = useRef(0);
  const wonAt = useRef(0);

  useEffect(() => {
    keepWon(won);
    const seen = readSeen();
    const ids = Object.keys(won);
    const fresh = seen ? ids.filter((id) => !seen.includes(id)) : [];
    if (seen && !fresh.length) return;
    try {
      storage.setItemSync(KEY, JSON.stringify([...new Set([...(seen ?? []), ...ids])]));
    } catch {
      // Shown again next time, at worst.
    }
    for (const id of fresh) {
      const b = badgeOf(id);
      if (!b || b.family === 'days' || b.family === 'weeks') continue;
      // No time told (a first friend) means now.
      if (!won[id] || Date.now() - won[id]! < FRESH) {
        waiting.current.push(b);
        wonAt.current = Date.now();
      } else arrived.current++;
    }
    // A crowd of them came with a diary, whatever their dates.
    if (waiting.current.length > 3) {
      arrived.current += waiting.current.length;
      waiting.current = [];
    }
  }, [won]);

  useEffect(() => {
    if (away) return;
    // A moment after the page is in place, and never over a celebration.
    const t = setInterval(() => {
      // The rating sheet rises a moment after its book is finished: the badge gives it that moment.
      if (isCelebrating() || badgeUp() || logUp() || Date.now() - wonAt.current < 900) return;
      const b = waiting.current.shift();
      if (b) return openBadge({ ...b, fresh: true });
      const n = arrived.current;
      if (!n) return;
      arrived.current = 0;
      toast(n === 1 ? 'A badge came with your diary.' : `${n} badges came with your diary.`, { label: 'See', run: () => router.push('/badges') }, 'auto-awesome');
    }, 900);
    return () => clearInterval(t);
  }, [away, router]);

  return null;
}

