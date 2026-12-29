import './joins-setup';
import * as D from '../../src/lib/diary';
import * as S from '../../src/lib/sync';
import * as F from '../../src/lib/favs';
import * as P from '../../src/lib/profile';
import * as L from '../../src/lib/lists';
import * as BM from '../../src/lib/bookmarks';
import * as SET from '../../src/lib/settings';
import { joinFields, joinList } from '../../src/lib/joins';
const g = globalThis as any; let bad = 0;
const is = (w: string, ok: boolean, more: unknown = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', w, ok ? '' : JSON.stringify(more)); };
const row = (kind: string, id: string) => g.__table.get(`${kind}|${id}`);
/** Another phone's change: the whole record, as it holds it. */
const other = (kind: string, id: string, f: (d: any) => any, at = Date.now()) => { const r = row(kind, id); const ok = g.__put({ user_id: 'u1', kind, id, removed: false, data: f(JSON.parse(JSON.stringify(r?.data ?? {}))), modified_at: Math.max(at, (r?.modified_at ?? 0) + 1) }); if (!ok) throw new Error('not written'); };
const tick = () => new Promise((r) => setTimeout(r, 5));
const bk = (key: string) => ({ key, title: key, authors: 'A', source: 'free' }) as any;
const b = (k: string) => F.favs().books.map((x) => x.key).join() + k;

S.startSync(); g.__auth('SIGNED_IN', { user: { id: 'u1', email: 'a@b.c' } });
F.addFav('books', bk('one')); F.addFav('books', bk('two')); F.setFavLine({ id: 'l', text: 'A line', title: 'T' });
P.setProfile({ name: 'Asha', bio: 'Reads at night' }); const list = L.makeList('Monsoon reads', bk('one'));
D.shelve(bk('novel'), 'reading'); D.setProgress('novel', { percent: 0.2 }); const quote = D.saveQuote({ bookKey: 'novel', book: bk('novel'), text: 'Words' } as any);
BM.addBookmark('novel', { cfi: 'a', fraction: 0.1 }); SET.setSettings({ goal: 12, dailyMinutes: 20 });
await S.syncNow(); is('all of it reaches the account', row('prefs', 'favs:me')?.data.books.length === 2 && !!row('prefs', `list:${list.id}`) && !!row('entry', 'novel') && row('prefs', 'reading')?.data.goal === 12, [...g.__table.keys()]);

// The fault: this phone hears nothing of what the other did, changes one thing, and used to send its whole old copy.
await tick(); other('prefs', 'favs:me', (d) => ({ ...d, books: [...d.books, bk('three')], authors: [{ key: 'OL1A', name: 'Writer' }], line: { id: 'm', text: 'Another', title: 'T' } }));
other('prefs', 'profile:me', (d) => ({ ...d, bio: 'Reads all day', sharing: { ...d.sharing, reviews: false } }));
other('prefs', `list:${list.id}`, (d) => ({ ...d, books: [...d.books, bk('two')], notes: { two: 'From Amma' }, changedAt: Date.now() }));
other('entry', 'novel', (d) => ({ ...d, review: 'Loved it', rating: 4.5, updatedAt: Date.now() }));
other('quote', quote.id, (d) => ({ ...d, note: 'For the wedding' }));
other('bookmarks', 'novel', (d) => [...d, { cfi: 'c', fraction: 0.9, at: 3 }]); other('prefs', 'reading', (d) => ({ ...d, goal: 30 }));
await tick();
F.removeFav('books', 'one'); P.setProfile({ name: 'Asha R' }); L.putOnList(list.id, bk('three')); D.setProgress('novel', { percent: 0.5 });
D.saveQuote({ ...quote, page: '12' }); BM.addBookmark('novel', { cfi: 'b', fraction: 0.5 }); SET.setSettings({ dailyMinutes: 45 });
await S.syncNow();
const both = (w: string, here: unknown, there: unknown, ok: (x: any) => boolean) => is(w, ok(here) && ok(there), { here, there });
both('favourites from both stay, one taken off goes', F.favs(), row('prefs', 'favs:me').data, (f) => f.books.map((x: any) => x.key).join() === 'two,three' && f.authors.length === 1 && f.line.id === 'm');
both('a new name here, a new line and a hidden thing there', P.profile(), row('prefs', 'profile:me').data, (p) => p.name === 'Asha R' && p.bio === 'Reads all day' && p.sharing.reviews === false && p.sharing.shelves === true);
both('a list: a book from each, and the note', L.listOf(list.id), row('prefs', `list:${list.id}`).data, (l) => l.books.map((x: any) => x.key).sort().join() === 'one,three,two' && l.notes.two === 'From Amma');
both('pages turned here, a review there', D.entry('novel'), row('entry', 'novel').data, (e) => e.percent === 0.5 && e.review === 'Loved it' && e.rating === 4.5);
both('a quote’s page and note', JSON.parse(g.__kv.get('diary')).quotes[quote.id], row('quote', quote.id).data, (q) => q.page === '12' && q.note === 'For the wedding');
both('bookmarks of both, in the book’s order', BM.bookmarksOf('novel'), row('bookmarks', 'novel').data, (l) => l.map((x: any) => x.cfi).join() === 'a,b,c');
both('two goals', SET.settings(), row('prefs', 'reading').data, (s) => s.goal === 30 && s.dailyMinutes === 45);
is('nothing waits, and no old copies are kept', !Object.keys(JSON.parse(g.__kv.get('sync')).pending).length && !Object.keys(JSON.parse(g.__kv.get('sync')).bases).length);

// Finished there while a page was turned here, later.
other('entry', 'novel', (d) => ({ ...d, shelf: 'read', percent: 1, finishedAt: 9, was: 0.9 })); await tick(); D.setProgress('novel', { percent: 0.6 }); await S.syncNow();
both('a book finished on one phone stays finished', D.entry('novel'), row('entry', 'novel').data, (e) => e.shelf === 'read' && e.percent === 1 && e.finishedAt === 9 && e.review === 'Loved it');

// This phone's clock is an hour behind: its change used to be dropped without a word.
const real = Date.now; Date.now = () => real() - 3.6e6; P.setProfile({ bio: 'Slow clock' }); D.logReading('novel', { ...D.entry('novel')!, rating: 5 } as any); Date.now = real; await S.syncNow();
is('a change from a slow clock counts', row('prefs', 'profile:me').data.bio === 'Slow clock' && P.profile().bio === 'Slow clock' && row('entry', 'novel').data.rating === 5, row('prefs', 'profile:me').data);

// Another phone writes between the reading and the writing.
await tick(); P.setProfile({ name: 'Third' }); g.__before = () => { g.__before = null; other('prefs', 'profile:me', (d) => ({ ...d, bio: 'In between' })); }; await S.syncNow();
both('a write in between is read again', P.profile(), row('prefs', 'profile:me').data, (p) => p.name === 'Third' && p.bio === 'In between');

// The connection drops, more changes, and it comes back.
g.__online = false; F.addFav('shows', { id: 's1', title: 'Show' }); await S.syncNow(); F.addFav('books', bk('four')); g.__online = true; other('prefs', 'favs:me', (d) => ({ ...d, books: d.books.filter((x: any) => x.key !== 'two') })); await S.syncNow();
both('changes made offline join later ones', F.favs(), row('prefs', 'favs:me').data, (f) => f.books.map((x: any) => x.key).join() === 'three,four' && f.shows.length === 1);

// Taken away: a list deleted here while only this phone changed, and one deleted there while this one changed it later.
L.removeList(list.id); await S.syncNow(); is('a list deleted here goes', row('prefs', `list:${list.id}`).removed && !L.listOf(list.id));
const two = L.makeList('Two', bk('one')); await S.syncNow(); await tick(); g.__put({ ...row('prefs', `list:${two.id}`), removed: true, data: {}, modified_at: row('prefs', `list:${two.id}`).modified_at + 1 }); await S.syncNow(); is('one deleted elsewhere goes here', !L.listOf(two.id));

// The first sync of a phone that already has favourites, onto an account with its own.
await S.signOut(); F.addFav('books', bk('five')); other('prefs', 'favs:me', (d) => ({ ...d, authors: [...d.authors, { key: 'OL2A', name: 'Second' }] })); g.__auth('SIGNED_IN', { user: { id: 'u1', email: 'a@b.c' } }); await S.syncNow();
both('signing in again loses neither', F.favs(), row('prefs', 'favs:me').data, (f) => f.books.map((x: any) => x.key).join() === 'three,four,five' && f.authors.length === 2 && f.line.id === 'm');

// The joins themselves.
const j = (base: string | undefined, a: string, c: string, newer = true, most = Infinity) => joinList<string>((x) => x, most)(base?.split(''), a.split(''), c.split(''), newer).join('');
is('order moved there', j('abc', 'abc', 'cab') === 'cab'); is('order moved here', j('abc', 'cab', 'abcd') === 'cabd', j('abc', 'cab', 'abcd')); is('put first there', j('ab', 'ab', 'xab') === 'xab', j('ab', 'ab', 'xab'));
is('no room for both: the later stays', j('abcd', 'abcx', 'abcy', true, 4) === 'abcx' && j('abcd', 'abcx', 'abcy', false, 4) === 'abcy', [j('abcd', 'abcx', 'abcy', true, 4), j('abcd', 'abcx', 'abcy', false, 4)]);
is('an empty old copy blanks nothing', joinFields<any>(undefined, { a: '', b: [] }, { a: 'x', b: [1] }, true).a === 'x'); is('cleared on purpose stays cleared', joinFields<any>({ a: 'x' }, { a: '' }, { a: 'x' }, false).a === '');
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
