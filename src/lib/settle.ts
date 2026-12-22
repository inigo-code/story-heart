// When the pages are still. A link from outside that arrives while a page is sliding in or away waits for it to finish
// (app/+native-intent.ts): two within a moment once left a book's page stuck on top, impossible to close.

const STILL = 700; // the longest page change is under half a second
const MOST = 3000;

let movedAt = 0;
let line: Promise<unknown> = Promise.resolve();

/** A page was opened or closed. */
export function noteMove() {
  movedAt = Date.now();
}

async function still() {
  const start = Date.now();
  for (;;) {
    const now = Date.now();
    const left = movedAt + STILL - now;
    // A clock set back would make `left` huge: the total wait holds either way.
    if (left <= 0 || now < movedAt || now - start >= MOST) return;
    await new Promise((r) => setTimeout(r, Math.min(left, 200)));
  }
}

/** Resolves once no page is moving, one caller at a time, each counted as a move of its own. */
export function settled(): Promise<void> {
  const next = line.then(still).then(noteMove);
  line = next;
  return next;
}
