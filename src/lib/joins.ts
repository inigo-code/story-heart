// One record changed on two phones before they heard of each other. The newest copy used to win whole, so a phone with an
// old copy of the profile could change one line and send the rest of its old copy over the favourites picked on another
// (Watch Heart, December 2026). Here each part that changed is kept: `base` is the record as this phone and the account
// last agreed on it, `mine` and `theirs` as they are now, and `newer` says whether this phone's change is the later one,
// for a part both of them changed. Plain logic (node tools/sync-test/run.mjs joins).

export type Join<T> = (base: T | undefined, mine: T, theirs: T, newer: boolean) => T;

/** The same value, whatever order its fields come in (the server keeps its own), a missing field counting as undefined. */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b) || (a == null && b == null)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => same(x[k], y[k]));
}

const empty = (v: unknown) => v == null || v === '' || (Array.isArray(v) && !v.length);

/** One value: whichever phone changed it. With no base (a first sync, or a change from before this was kept), an empty
 * value never takes the place of one that's there. */
export function joinValue<T>(base: T | undefined, mine: T, theirs: T, newer: boolean, known: boolean): T {
  if (same(mine, theirs)) return mine;
  if (known) return same(mine, base) ? theirs : same(theirs, base) ? mine : newer ? mine : theirs;
  return empty(mine) ? theirs : empty(theirs) ? mine : newer ? mine : theirs;
}

/** A record field by field; `ways` joins the fields that need more care. */
export function joinFields<T extends object>(base: T | undefined, mine: T, theirs: T, newer: boolean, ways: { [K in keyof T]?: Join<NonNullable<T[K]>> } = {}): T {
  const out = {} as Record<string, unknown>;
  const [b, m, t] = [base, mine, theirs] as (Record<string, unknown> | undefined)[];
  for (const k of new Set([...Object.keys(m!), ...Object.keys(t!)])) {
    const way = (ways as Record<string, Join<unknown> | undefined>)[k];
    const v = way && m![k] != null && t![k] != null ? way(b?.[k] ?? undefined, m![k], t![k], newer) : joinValue(b?.[k], m![k], t![k], newer, !!b);
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

/**
 * A list of things that each have a key, in an order the reader chose: what each phone added or took off since `base` is
 * kept. With no base nothing counts as taken off. More than `most`, and what the older change added gives way.
 */
export function joinList<T>(keyOf: (x: T) => string, most = Infinity): Join<T[]> {
  return (base, mine, theirs, newer) => {
    const was = new Map((base ?? []).map((x) => [keyOf(x), x]));
    const here = new Map(mine.map((x) => [keyOf(x), x]));
    const there = new Map(theirs.map((x) => [keyOf(x), x]));
    let out: T[] = [];
    for (const x of mine) {
      const k = keyOf(x);
      const y = there.get(k);
      if (y !== undefined) out.push(joinValue(was.get(k), x, y, newer, was.has(k)));
      else if (!was.has(k)) out.push(x); // added here; otherwise taken off there
    }
    // Added there: each after the one it follows there, so it keeps the place it was given.
    theirs.forEach((x, n) => {
      const k = keyOf(x);
      if (here.has(k) || was.has(k)) return;
      const before = n ? keyOf(theirs[n - 1]) : null;
      const at = before === null ? -1 : out.findIndex((y) => keyOf(y) === before);
      if (before === null && theirs.length > 1) out.unshift(x);
      else if (at < 0 || n === theirs.length - 1) out.push(x);
      else out.splice(at + 1, 0, x);
    });
    // Put in a new order only there: theirs.
    const both = new Set([...was.keys()].filter((k) => here.has(k) && there.has(k)));
    const order = (l: T[]) => l.map(keyOf).filter((k) => both.has(k)).join('\n');
    if (base && order(mine) === order(base) && order(theirs) !== order(base)) {
      const rank = new Map(theirs.map((x, n) => [keyOf(x), n]));
      out = out.map((x, n) => ({ x, r: rank.get(keyOf(x)) ?? theirs.length + n })).sort((a, b) => a.r - b.r).map((y) => y.x);
    }
    const older = newer ? there : here;
    const kept = newer ? here : there;
    for (let i = out.length - 1; i >= 0 && out.length > most; i--) {
      const k = keyOf(out[i]);
      if (older.has(k) && !kept.has(k)) out.splice(i, 1);
    }
    return out.slice(0, most);
  };
}

/** Values by key (the notes on a list's books): each on its own. */
export const joinMap =
  <T>(): Join<Record<string, T>> =>
  (base, mine, theirs, newer) =>
    joinFields(base, mine, theirs, newer);

export const earliest: Join<number> = (_b, a, b) => Math.min(a, b);
export const latest: Join<number> = (_b, a, b) => Math.max(a, b);
