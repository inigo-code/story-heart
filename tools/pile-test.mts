// The pile of pages (src/lib/pile.ts) against Expo Router's own stack: node tools/pile-test.mts
import { pileRouter } from '../src/lib/pile.ts';
import { createRequire } from 'node:module';
const r = createRequire(import.meta.url);
const { StackRouter } = r('../node_modules/expo-router/build/react-navigation/routers/StackRouter.js');
const base = StackRouter({});
const mine = { ...base, ...pileRouter(base) };
const once = (n) => ({ params }) => n + ':' + JSON.stringify(params ?? {});
const names = ['(tabs)', 'search', 'read/[id]', 'book/[id]', 'player'];
const o = { routeNames: names, routeParamList: {}, routeGetIdList: { 'read/[id]': once('read'), 'book/[id]': once('book'), player: once('player') } };
let bad = 0;
const go = (router, asks) => { let s = { stale: false, type: 'stack', key: 'stack-1', index: 0, routeKeySeq: 1, routeNames: names, routes: [{ key: 'tabs-1', name: '(tabs)' }] }; const all = [s]; for (const [type, name, id] of asks) { s = router.getStateForAction(s, { type, payload: { name, params: id ? { id } : undefined } }, o).state; all.push(s); } return all; };
const show = (s) => s.routes.slice(0, s.index + 1).map((x) => x.name[0] + (x.params?.id ?? '')).join(' ');
// A page kept from one pile to the next must keep its order.
const lifted = (a, b) => { const kept = b.routes.map((x) => x.key).filter((k) => a.routes.some((y) => y.key === k)); const was = a.routes.map((x) => x.key).filter((k) => kept.includes(k)); return kept.join() !== was.join(); };
const uniq = (s) => new Set(s.routes.map((x) => x.key)).size === s.routes.length;
const t = (what, asks, want) => { const all = go(mine, asks); const got = show(all.at(-1)); const moved = all.some((s, i) => i && lifted(all[i - 1], s)); const ok = got === want && !moved && all.every(uniq); if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', what, '|', got, moved ? 'LIFTED' : ''); };
const B = (i) => ['PUSH', 'book/[id]', i], R = (i) => ['PUSH', 'read/[id]', i], P = ['PUSH', 'player'];
t('second quick tap', [B(1), B(1)], '( b1');
t('book lower down', [B(1), B(2), B(1)], '( b1 b2 b1');
t('and again on top', [B(1), B(2), B(1), B(1)], '( b1 b2 b1');
t('reader lower down', [B(1), R(1), B(2), R(1)], '( b1 r1');
t('other reader', [R(1), R(2)], '( r1 r2');
t('reader under a reader', [R(1), R(2), R(1)], '( r1');
t('player lower down', [P, B(1), P], '( p');
t('search twice', [['PUSH', 'search'], B(1), ['PUSH', 'search']], '( s b1 s');
t('navigate', [B(1), B(2), ['NAVIGATE', 'book/[id]', 1]], '( b1 b2 b1');
const old = go(base, [B(1), B(2), B(1)]); console.log('before the fix, lifted:', old.some((s, i) => i && lifted(old[i - 1], s)));
let x = 7, n = 0; const rnd = (k) => (x = (x * 48271) % 2147483647) % k;
for (let j = 0; j < 3000; j++) { const asks = Array.from({ length: 12 }, () => [B, R, () => P][rnd(3)](rnd(4))); const all = go(mine, asks); if (all.some((s, i) => (i && lifted(all[i - 1], s)) || !uniq(s))) n++; }
console.log('3000 random walks, bad:', n); process.exit(bad || n ? 1 : 0);
