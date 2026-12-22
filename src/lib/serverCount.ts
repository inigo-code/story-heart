import { bookCount as absCount } from './abs';
import { bookCount as opdsCount, slowSearch } from './opds';
import { servers, setCount } from './servers';

// How many books each Net Library holds, for its card in Library: asked behind the page, one server at a time, at most
// once a day each (a count is one or two small questions, never the whole catalogue). A server that doesn't say keeps
// its card without a number; one that can't be reached keeps the last count.

const DAY = 24 * 60 * 60 * 1000;
let busy = false;

export async function refreshCounts() {
  if (busy) return;
  busy = true;
  try {
    for (const s of servers()) {
      // Unglue.it never says how many it holds, and every reader has it: it isn't asked.
      if (slowSearch(s)) continue;
      if (s.countedAt && Date.now() - s.countedAt < DAY) continue;
      try {
        const n = s.kind === 'abs' ? await absCount(s) : await opdsCount(s);
        setCount(s.id, n ?? s.count);
      } catch {
        // Not reachable now (away from home, signed out): tried again next time Library opens.
      }
    }
  } finally {
    busy = false;
  }
}
