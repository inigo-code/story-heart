import { day } from './kept-setup';
import * as D from '../../src/lib/diary';
import * as PR from '../../src/lib/progress';
import * as S from '../../src/lib/sync';
const g = globalThis as any; let bad = 0;
const is = (w: string, ok: boolean, more: unknown = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', w, ok ? '' : more); };
const kv = () => JSON.parse(g.__kv.get('diary'));
const meta = () => JSON.parse(g.__kv.get('sync'));
const mine = { key: 'new', title: 'New', authors: '', source: 'hand' } as any;
const removed = () => g.__pushed.filter((r: any) => r.removed).map((r: any) => r.id).join();
S.startSync(); g.__auth('SIGNED_IN', { user: { id: 'u1', email: 'a@b.c' } });
const c = g.__case;
if (c === 'fine' || c === 'locked') {
  is('the diary opens', D.everyEntry().length === 2);
  for (const f of g.__shown ?? []) f();
  await new Promise((r) => setTimeout(r, 20));
  is('a copy is made for the day', g.__kv.get('diary:copy') === g.__was && g.__kv.get('diary:copied') === day);
  D.shelve(mine, 'want');
  is('a change is saved, and the copy stays as it was', Object.keys(kv().entries).join() === 'a,b,new' && g.__kv.get('diary:copy') === g.__was);
  await S.syncNow(); is('it syncs, and removes nothing', g.__pushed.some((r: any) => r.id === 'b') && !removed(), removed());
}
if (c === 'stuck') {
  is('it opens empty', D.everyEntry().length === 0);
  D.shelve(mine, 'want');
  is('nothing is written over the diary', g.__kv.get('diary') === g.__was);
  await S.syncNow(); is('nothing goes to the account', g.__pushed.length === 0, g.__pushed.length);
  g.__free = true; D.setProgress('new', { percent: 0.5 }); S; (await import('../../src/lib/saveSoon')).flushSaves();
  is('once it can be read, both are kept', Object.keys(kv().entries).sort().join() === 'a,b,new' && !!kv().quotes.q, Object.keys(kv().entries));
  D.shelve({ ...mine, key: 'new2' }, 'want'); is('and at the change after that', Object.keys(kv().entries).sort().join() === 'a,b,new,new2', Object.keys(kv().entries));
}
if (c === 'broken') {
  is('the copy takes its place', D.everyEntry().length === 2 && !!kv);
  is('the damaged one is set aside', g.__kv.get('diary:broken') === g.__half);
  is('the account is asked for everything again', meta().lastPulledAt === null);
  D.shelve(mine, 'want'); is('changes are saved on top', Object.keys(kv().entries).sort().join() === 'a,b,new');
  await S.syncNow(); is('nothing is told as removed', !removed(), removed());
}
if (c === 'broken-no-copy') {
  is('it opens empty, the damaged one set aside', D.everyEntry().length === 0 && g.__kv.get('diary:broken') === g.__half);
  g.__rows = [{ kind: 'entry', id: 'a', data: { id: 'a', shelf: 'read', percent: 1, updatedAt: 1, addedAt: 1, book: { key: 'a', title: 'a', authors: '', source: 'hand' } }, modified_at: 5, removed: false, server_updated_at: '2026-11-01T00:00:00.000Z' }];
  await S.syncNow(); is('the account brings it back, and hears of no removal', !!D.entry('a') && !removed(), removed());
}
is('the days read are there', PR.dayKey(new Date(2026, 11, 1)) === '2026-12-01' && g.__kv.get('progress').includes('"2026-12-01":12'));
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
