// The app's start in order: the first page is drawn under the splash, the splash fades away, and only then does work
// that can wait begin (loading what was last playing, and so on). Work timed from the code's own start landed in the
// middle of the splash's fade, which then ran at a few frames a second.

let shown = false;
const waiting = new Set<() => void>();

/** The splash has gone and the first page is on screen (the root layout calls it). */
export function markShown() {
  if (shown) return;
  shown = true;
  for (const go of [...waiting]) go();
  waiting.clear();
}

/** Runs `fn` `after` ms once the first page is on screen. Returns a cancel. */
export function whenShown(fn: () => void, after = 0): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  const go = () => {
    waiting.delete(go);
    t = setTimeout(fn, after);
  };
  if (shown) go();
  else waiting.add(go);
  return () => {
    waiting.delete(go);
    if (t) clearTimeout(t);
  };
}

let lastTouch = 0;

/** A finger touched the screen (the root view hears every touch). */
export function noteTouch() {
  lastTouch = Date.now();
}

/** Whether the reader has left the screen alone for `ms`: work that would hold the phone up waits for that. */
export const idleFor = (ms: number) => Date.now() - lastTouch >= ms;

/** Runs each of `jobs` in turn, one at a time, from `after` ms on, each only once the screen has been left alone for
 * `rest` ms: work that holds the phone up for a moment, and that nobody has asked for yet. Returns a cancel. */
export function inQuiet(jobs: (() => unknown)[], after: number, rest = 1500): () => void {
  const left = [...jobs];
  let t: ReturnType<typeof setTimeout>;
  const next = () => {
    if (idleFor(rest)) left.shift()?.();
    if (left.length) t = setTimeout(next, 700);
  };
  t = setTimeout(next, after);
  return () => clearTimeout(t);
}
