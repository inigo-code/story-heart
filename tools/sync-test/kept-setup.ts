import './setup';
// What the phone holds as the app starts, one case at a time (kept.ts).
const g = globalThis as any;
const book = (k: string) => ({ id: k, shelf: 'read', percent: 1, updatedAt: 1, addedAt: 1, book: { key: k, title: k, authors: 'A', source: 'hand' } });
export const day = new Date().toDateString();
const diary = JSON.stringify({ entries: { a: book('a'), b: book('b') }, quotes: { q: { id: 'q', bookKey: 'a', book: book('a').book, text: 'A line', createdAt: 1, updatedAt: 1 } } });
g.__was = diary;
g.__kv.set('progress', JSON.stringify({ days: { '2026-12-01': 12 }, kinds: {}, celebrated: '', others: {} }));
g.__kv.set('sync', JSON.stringify({ pending: { 'entry|b': 5 }, lastPulledAt: '2026-12-01T00:00:00.000Z', user: 'u1', device: 'phone1', lastSyncedAt: 1, seeded: ['entry', 'quote', 'position', 'bookmarks', 'place', 'day', 'prefs', 'show', 'episode', 'queue', 'profile', 'article', 'feed', 'ideas', 'server', 'badges', 'favs', 'list', 'like'] }));
const half = diary.slice(0, diary.length / 2);
if (g.__case === 'broken' || g.__case === 'broken-no-copy') g.__kv.set('diary', half);
else g.__kv.set('diary', diary);
if (g.__case === 'broken') g.__kv.set('diary:copy', diary);
g.__half = half;
let asked = 0;
if (g.__case === 'locked') g.__locked = (k: string) => k === 'diary' && ++asked < 3;
if (g.__case === 'stuck') g.__locked = (k: string) => k === 'diary' && !g.__free;
g.__rows = [];
