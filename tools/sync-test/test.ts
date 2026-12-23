import './setup';
import * as D from '../../src/lib/diary';
import * as S from '../../src/lib/sync';
import * as PO from '../../src/lib/positions';
import * as BM from '../../src/lib/bookmarks';
import * as PR from '../../src/lib/progress';
const g = globalThis as any; let bad = 0;
const is = (w: string, ok: boolean, more: unknown = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', w, more); };
const kv = () => JSON.parse(g.__kv.get('diary') ?? '{"entries":{}}');
S.startSync(); g.__auth('SIGNED_IN', { user: { id: 'u1', email: 'a@b.c' } });
g.__writes = 0; const t = performance.now(); await S.syncNow(); const ms = Math.round(performance.now() - t);
is('2,000 books', Object.keys(kv().entries).length === 2000, `${g.__writes} writes, ${ms} ms`); is('places', !!PO.positionOf('b7')); is('bookmarks', BM.bookmarksOf('b7').length === 1, BM.bookmarksOf('b7'));
is('each store is written a few times, not once a record', g.__writes < 30, g.__writes);
is('the place reached is kept', JSON.parse(g.__kv.get('sync')).lastPulledAt === g.__last);
// the data was on the phone before the place reached
is('the diary was written before the place reached', g.__order.indexOf('diary') >= 0 && g.__order.indexOf('diary') < g.__order.lastIndexOf('sync-pulled'));
// a removal, and a change here that is newer than the account's
D.setProgress('k5', { percent: 0.5 }); const mine = Date.now();
g.__rows = [{ kind: 'entry', id: 'k6', data: {}, modified_at: mine + 5, removed: true, server_updated_at: new Date(mine + 1e6).toISOString() }, { kind: 'entry', id: 'k5', data: { id: 'k5', shelf: 'want', percent: 0, book: { key: 'k5' } }, modified_at: 1, removed: false, server_updated_at: new Date(mine + 1e6).toISOString() }];
g.__hold = true; await S.syncNow();
is('a book taken off elsewhere goes', !kv().entries.k6);
is('pushed what changed here', g.__pushed.some((r: any) => r.id === 'k5'));
// a single change afterwards is written at once, as before
g.__writes = 0; D.setProgress('k9', { percent: 1 }); D.shelve({ key: 'zz', title: 'Z', authors: '', source: 'hand' } as any, 'want'); is('a change after a sync is written at once', !!kv().entries.zz || Object.values(kv().entries).some((e: any) => e.book.key === 'zz'));
// the connection drops at the second page: what came stays, the place reached doesn't move
const was = JSON.parse(g.__kv.get('sync')).lastPulledAt; g.__rows = Array.from({ length: 1500 }, (_, i) => ({ kind: 'entry', id: `n${i}`, data: { id: `n${i}`, shelf: 'want', percent: 0, updatedAt: 1, book: { key: `n${i}` } }, modified_at: 9, removed: false, server_updated_at: new Date(mine + 2e6 + i).toISOString() })); g.__fail = 1000;
await S.syncNow(); is('a dropped connection keeps the old place', JSON.parse(g.__kv.get('sync')).lastPulledAt === was); g.__fail = 0; await S.syncNow(); is('and the next sync brings the rest', Object.keys(kv().entries).filter((k) => k.startsWith('n')).length === 1500);
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
