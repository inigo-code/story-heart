// The pile of pages. A page asked for again is never pulled out of the middle of the pile and put on top, which is what
// the router does by itself: Android can fail to move a page that way, and the whole app went blank (2026-12-23).

type Page = { key: string; name: string; params?: object };
type Pile = { index: number; routes: Page[] };
type Ask = { type: string; payload?: object };
type Rules = { routeGetIdList: Record<string, ((o: { params?: any }) => string | undefined) | undefined> };

/** Pages there's only ever one of, with a place of their own: asked for again, the pages over them close. */
const BACK_TO = new Set(['read/[id]', 'player']);

/** What to ask the router instead, when the page asked for is already lower in the pile. Null: as it was asked. */
export function askInstead<A extends Ask, O extends Rules>(pile: Pile, action: A, options: O): { action: A; options: O } | null {
  if (action.type !== 'PUSH' && action.type !== 'NAVIGATE') return null;
  const { name, params } = (action.payload ?? {}) as { name?: string; params?: object };
  const idOf = name ? options.routeGetIdList[name] : undefined;
  const id = idOf?.({ params });
  if (!name || !idOf || id === undefined) return null;
  const same = (r: Page) => r.name === name && idOf({ params: r.params }) === id;
  const at = pile.routes.slice(0, pile.index + 1).findLastIndex(same);
  // Not there, or on top already (a second quick tap): the router's own rule is right.
  if (at < 0 || at === pile.index) return null;
  if (BACK_TO.has(name)) return { action: { ...action, type: 'NAVIGATE', payload: { ...action.payload, pop: true } }, options };
  // A book's or a shelf's page opens as a new page, so Back still goes the way the reader came.
  return { action: { ...action, type: 'PUSH' }, options: { ...options, routeGetIdList: { ...options.routeGetIdList, [name]: undefined } } };
}

/** The root Stack's router, with that rule. */
export const pileRouter = (original: any) => ({
  getStateForAction(state: any, action: any, options: any) {
    const other = state?.routes ? askInstead({ index: state.index ?? state.routes.length - 1, routes: state.routes }, action, options) : null;
    return other ? original.getStateForAction(state, other.action, other.options) : original.getStateForAction(state, action, options);
  },
});
