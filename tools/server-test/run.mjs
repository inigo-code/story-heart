// The server's SQL, tried on this computer with made-up accounts: node tools/server-test/run.mjs
// It runs supabase/*.sql in PGlite (Postgres in Node), borrowed from ..\Mentor Heart, with stand-ins for Supabase's auth
// and storage. Nothing reaches the real server.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const lite = path.join(root, '..', 'Mentor Heart', 'node_modules', '@electric-sql', 'pglite', 'dist');
const { PGlite } = await import(pathToFileURL(path.join(lite, 'index.js')));
const { pgcrypto } = await import(pathToFileURL(path.join(lite, 'contrib', 'pgcrypto.js')));
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon; create role authenticated; create schema auth; create schema extensions; create schema storage;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
  grant usage on schema auth, public, storage, extensions to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit int, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text); alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;`);
// Twice: every file says it's safe to run again.
for (let k = 0; k < 2; k++) for (const f of ['schema.sql', 'friends.sql', 'friends2.sql', 'sync2.sql', 'friends3.sql', 'friends4.sql']) await db.exec(fs.readFileSync(path.join(root, 'supabase', f), 'utf8')).catch((e) => { console.error(f, e.message); process.exit(1); });

const U = Object.fromEntries('abcdz'.split('').map((c, i) => [c, `0000000${i + 1}-0000-4000-8000-000000000000`]));
for (const id of Object.values(U)) await db.query('insert into auth.users values ($1)', [id]);
const as = async (who, sql, args = []) => {
  await db.exec(`reset role; select set_config('app.uid', '${who ? U[who] : ''}', false); set role ${who ? 'authenticated' : 'anon'};`);
  try { return (await db.query(sql, args)).rows; } finally { await db.exec('reset role'); }
};
const fn = async (who, name, args = {}) => { const k = Object.keys(args); return as(who, `select * from public.${name}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')})`, Object.values(args)); };
const one = async (...a) => Object.values((await fn(...a))[0])[0];
const put = (who, kind, id, data, at = Date.now()) => as(who, `insert into public.records (user_id, kind, id, data, modified_at) values ($1,$2,$3,$4,$5) on conflict (user_id, kind, id) do update set data = excluded.data, modified_at = excluded.modified_at, removed = false`, [U[who], kind, id, data, at]);
const no = (p, why) => assert.rejects(p, why ? new RegExp(why) : undefined);
const more = (who) => one(who, 'friends_more');
let n = 0; const ok = (t) => (n++, console.log('ok', t));

const book = (key, x = {}) => ({ key, title: `Book ${key}`, authors: 'Someone', source: 'hand', ...x });
for (const c of 'abcd') await put(c, 'prefs', 'profile:me', { name: c.toUpperCase(), bio: '', photoPath: `${U[c]}/p.jpg`, sharing: c === 'c' ? { findable: true } : {} });
await put('b', 'entry', 'e1', { id: 'e1', book: book('k1'), shelf: 'read', rating: 4, review: 'Good', updatedAt: Date.now(), finishedAt: Date.now() });
const code = async (c) => one(c, 'my_invite_code');
await fn('a', 'redeem_invite', { invite: await code('b') }); await fn('b', 'redeem_invite', { invite: await code('c') }); await fn('b', 'redeem_invite', { invite: await code('d') });
ok('a-b, b-c and b-d are friends');

await put('b', 'prefs', 'favs:me', { books: [book('k1', { cover: 'file:///x.jpg', secret: 1 }), book('k2'), book('k3'), book('k4'), book('k5')], authors: [{ key: 'OL1A', name: 'Jane', photo: 'http://x' }], shows: [{ id: '123', title: 'Show' }, { id: 'f-abc', title: 'My private feed' }], line: { id: 'q', text: 'x'.repeat(900), title: 'T', note: 'mine' } });
await put('b', 'prefs', 'badges:me', { won: {}, worn: ['books-1'], all: { 'books-1': 5 } });
let m = await more('a'); let b = m.profiles[U.b];
assert.equal(b.favs.books.length, 4); assert.equal(b.favs.books[0].cover, undefined); assert.equal(b.favs.books[0].secret, undefined); assert.equal(b.favs.authors[0].photo, undefined);
assert.deepEqual(b.favs.shows.map((s) => s.id), ['123']); assert.equal(b.favs.line.text.length, 600); assert.equal(b.favs.line.note, undefined);
assert.deepEqual(b.badges, { won: { 'books-1': 5 }, worn: ['books-1'] }); assert.equal(b.common, 0); ok('favourites and badges reach a friend, tidied');
assert.equal((await more('c')).profiles[U.a], undefined); assert.deepEqual((await more('z')).profiles, {}); ok('and nobody else');
await put('b', 'prefs', 'profile:me', { name: 'B', sharing: { favourites: false, badges: false } }, Date.now() + 5);
b = (await more('a')).profiles[U.b]; assert.equal(b.favs, undefined); assert.equal(b.badges, undefined); ok('each switch hides its part');
for (const junk of [{ books: 'x', authors: { a: 1 }, shows: null, line: 'q' }, [], 'x']) { await put('b', 'prefs', 'favs:me', JSON.stringify(junk), Date.now() + 10 + n); await put('b', 'prefs', 'badges:me', JSON.stringify(junk), Date.now() + 10 + n); await new Promise((r) => setTimeout(r, 15)); }
await put('b', 'prefs', 'profile:me', { name: 'B', sharing: {} }, Date.now() + 20); await new Promise((r) => setTimeout(r, 30));
await more('a'); ok('odd records break nothing');

await fn('a', 'comment_entry', { owner: U.b, entry: 'e1', body: ' Lovely ' }); await fn('c', 'comment_entry', { owner: U.b, entry: 'e1', body: 'Agreed' });
let cs = await fn('a', 'comments_on', { owner: U.b, entry: 'e1' });
assert.deepEqual(cs.map((c) => [c.name, c.body, !!c.photo_path]), [['A', 'Lovely', false], ['C', 'Agreed', false]]);
assert.equal((await fn('b', 'comments_on', { owner: U.b, entry: 'e1' }))[1].photo_path, `${U.c}/p.jpg`); ok('comments: seen by all of the owner’s friends, photos only between friends');
assert.deepEqual(await fn('z', 'comments_on', { owner: U.b, entry: 'e1' }), []); await no(fn('z', 'comment_entry', { owner: U.b, entry: 'e1', body: 'x' }), 'not friends'); await no(fn('a', 'comment_entry', { owner: U.b, entry: 'e1', body: '  ' }), 'empty'); ok('strangers can neither read nor write them');
m = await more('b'); assert.equal(m.comments.length, 2); assert.equal(m.comments[0].title, 'Book k1'); assert.equal(m.counts[0].n, 2);
assert.equal((await more('a')).comments.length, 1); assert.equal((await more('c')).comments.length, 0); assert.equal((await more('d')).counts[0].n, 2); ok('news: the owner hears of all, a commenter of those after theirs');
await fn('d', 'delete_comment', { comment: cs[0].id }); assert.equal((await fn('b', 'comments_on', { owner: U.b, entry: 'e1' })).length, 2);
await fn('b', 'delete_comment', { comment: cs[1].id }); await fn('a', 'delete_comment', { comment: cs[0].id }); assert.equal((await fn('b', 'comments_on', { owner: U.b, entry: 'e1' })).length, 0); ok('only the writer or the owner deletes');
await put('b', 'prefs', 'profile:me', { name: 'B', sharing: { shelves: false } }, Date.now()); await no(fn('a', 'comment_entry', { owner: U.b, entry: 'e1', body: 'x' }), 'not shared'); await put('b', 'prefs', 'profile:me', { name: 'B', sharing: {} }, Date.now() + 1); await new Promise((r) => setTimeout(r, 5)); ok('no comments on shelves kept private');

await fn('a', 'cheer_friend', { friend: U.b, about: 'badge:books-1' }); await fn('a', 'cheer_friend', { friend: U.b, about: 'badge:books-1' });
assert.equal((await more('b')).cheers.length, 1); assert.equal((await more('a')).sent.length, 1); await no(fn('a', 'cheer_friend', { friend: U.b, about: 'rude words' })); await no(fn('z', 'cheer_friend', { friend: U.b, about: 'hello' }), 'not friends'); ok('cheers: once each, only what is offered, only friends');

m = await more('a'); assert.deepEqual(m.people.map((p) => [p.name, p.common, p.asked]), [['C', 1, false]]); ok('people: only who switched it on (C, not D)');
await no(fn('a', 'ask_friend', { person: U.d }), 'not found'); await no(fn('a', 'ask_friend', { person: U.a }), 'yourself'); await no(fn('z', 'ask_friend', { person: U.c }), 'not found');
assert.equal(await one('a', 'ask_friend', { person: U.c }), 'asked'); assert.equal((await more('a')).people[0].asked, true); assert.deepEqual((await more('c')).asks.map((x) => x.name), ['A']);
await fn('b', 'answer_ask', { person: U.a, accept: true }); assert.equal((await more('c')).asks.length, 1);
await fn('c', 'answer_ask', { person: U.a, accept: false }); assert.equal((await more('c')).asks.length, 0); assert.equal((await more('a')).people[0].asked, true); await fn('a', 'ask_friend', { person: U.c }); assert.equal((await more('c')).asks.length, 0); ok('a no is quiet and lasting');
await put('a', 'prefs', 'profile:me', { name: 'A', sharing: { findable: true } }, Date.now()); assert.equal(await one('c', 'ask_friend', { person: U.a }), 'asked'); await fn('a', 'answer_ask', { person: U.c, accept: true });
assert.ok((await more('c')).profiles[U.a]); assert.equal((await more('a')).profiles[U.b].common, 1); assert.equal((await more('a')).people.length, 0); ok('a yes makes friends both ways');

await fn('a', 'comment_entry', { owner: U.b, entry: 'e1', body: 'Again' }); await fn('a', 'remove_friend', { friend: U.b }); m = await more('b'); assert.equal(m.comments.length, 0); assert.equal(m.cheers.length, 0); assert.equal(m.profiles[U.a], undefined); assert.equal((await fn('b', 'comments_on', { owner: U.b, entry: 'e1' })).length, 0); ok('unfriending takes it all back');
for (const f of ['name_of', 'favs_for_friends', 'badges_for_friends', 'can_find']) await no(as('a', `select public.${f}($1)`, [U.b]), 'permission'); await no(as('a', 'select * from public.entry_comments'), 'permission'); await no(as(null, 'select public.friends_more()'), 'permission'); ok('helpers and tables are closed');

// friends4: Report and Block. a, b, c and d: b is friends with c and d, a with c; a is made b's friend again.
await fn('a', 'redeem_invite', { invite: await code('b') }); await fn('a', 'comment_entry', { owner: U.b, entry: 'e1', body: 'From A' }); await fn('d', 'comment_entry', { owner: U.b, entry: 'e1', body: 'Rude' });
const seen = async (w) => (await fn(w, 'comments_on', { owner: U.b, entry: 'e1' })).map((c) => c.body); const rude = (await fn('a', 'comments_on', { owner: U.b, entry: 'e1' })).find((c) => c.body === 'Rude');
const reports = async () => (await db.query('select * from public.content_reports order by created_at')).rows;
await fn('a', 'report_content', { person: U.d, kind: 'comment', ref: rude.id, reason: 'rude' }); await fn('a', 'report_content', { person: U.d, kind: 'comment', ref: rude.id, reason: 'spam' });
assert.deepEqual((await reports()).map((x) => [x.words, x.reason]), [['Rude', 'rude']]); assert.deepEqual(await seen('a'), ['From A']); assert.deepEqual(await seen('b'), ['From A', 'Rude']); assert.equal((await more('a')).counts[0].n, 1); ok('report: once, in the server’s own copy, gone for who reported only');
await no(fn('a', 'report_content', { person: U.c, kind: 'comment', ref: rude.id, reason: 'rude' }), 'not found'); await no(fn('z', 'report_content', { person: U.d, kind: 'comment', ref: rude.id, reason: 'rude' }), 'not found'); await no(fn('z', 'report_content', { person: U.b, kind: 'person', ref: '', reason: 'rude' }), 'not found'); await no(fn('a', 'report_content', { person: U.b, kind: 'person', ref: '', reason: 'x' })); await no(fn('a', 'report_content', { person: U.a, kind: 'person', ref: '', reason: 'rude' }), 'yourself');
await fn('a', 'report_content', { person: U.b, kind: 'review', ref: 'e1', reason: 'other' }); await fn('a', 'report_content', { person: U.b, kind: 'person', ref: 'x', reason: 'other' }); const rep = await one('a', 'reply_entry', { owner: U.b, entry: 'e1', friend: U.a, body: 'Psst' }); await fn('b', 'report_content', { person: U.a, kind: 'reply', ref: rep, reason: 'rude' }); await no(fn('c', 'report_content', { person: U.a, kind: 'reply', ref: rep, reason: 'rude' }), 'not found');
assert.deepEqual((await reports()).slice(1).map((x) => [x.kind, x.words.slice(0, 4)]), [['review', 'Good'], ['person', 'B'], ['reply', 'Psst']]); assert.equal(await one(null, 'reports_open'), 4); ok('report: only what you can see; a review, a person and a reply too; a stranger learns only the number');
const goal = await one('b', 'create_circle', { name: 'Us', weekly: 100, members: [U.a, U.d] }); await fn('a', 'answer_circle', { circle: goal, accept: true }); await fn('d', 'answer_circle', { circle: goal, accept: true }); const inGoal = async (w) => (await one(w, 'friends_extra')).circles[0].members.map((x) => x.id).sort();
await put('d', 'prefs', 'profile:me', { name: 'D', sharing: { findable: true } }, Date.now() + 2); await new Promise((r) => setTimeout(r, 5)); assert.equal((await inGoal('a')).length, 3); assert.ok((await more('a')).people.some((p) => p.id === U.d)); await fn('d', 'ask_friend', { person: U.a });
await fn('a', 'block_person', { person: U.d }); m = await more('a'); let md = await more('d'); assert.deepEqual(m.blocks.map((x) => x.name), ['D']); assert.deepEqual(md.blocks, []); assert.ok(!m.people.some((p) => p.id === U.d)); assert.ok(!md.people.some((p) => p.id === U.a)); assert.equal(m.asks.length, 0);
assert.deepEqual(await seen('d'), ['Rude']); assert.equal((await inGoal('a')).length, 2); assert.equal((await inGoal('d')).length, 2); assert.equal((await inGoal('b')).length, 3); await no(fn('d', 'ask_friend', { person: U.a }), 'not found'); await no(fn('a', 'ask_friend', { person: U.d }), 'not found');
assert.equal(await one('d', 'redeem_invite', { invite: await code('a') }), null); await no(fn('a', 'redeem_invite', { invite: await code('d') }), 'blocked'); ok('block: apart in comments, suggestions, asks, codes and goals, both ways, and only the blocker is told');
await fn('d', 'unblock_person', { person: U.a }); assert.equal(await one('d', 'redeem_invite', { invite: await code('a') }), null); await fn('a', 'unblock_person', { person: U.d }); assert.equal(await one('d', 'redeem_invite', { invite: await code('a') }), U.a); await fn('a', 'block_person', { person: U.d }); m = await more('a'); assert.equal(m.profiles[U.d], undefined); assert.equal((await more('d')).profiles[U.a], undefined); ok('unblock: only by who blocked; blocking a friend ends it');
for (const f of ['person_blocks', 'content_reports']) await no(as('a', `select * from public.${f}`), 'permission'); await no(as('a', `select public.apart('${U.a}', '${U.b}')`), 'permission'); await no(as(null, `select public.block_person('${U.a}')`), 'permission'); await no(fn('a', 'block_person', { person: U.a }), 'yourself'); ok('and closed to everyone else');

// sync2: a phone with a wrong date
const far = Date.now() + 400 * 86400000; const row = async () => (await as('d', `select data ->> 'v' as v, modified_at from public.records where id = 'w'`))[0];
await put('d', 'prefs', 'w', { v: 1 }, far); let r = await row(); assert.ok(Number(r.modified_at) <= Date.now() + 1000); await new Promise((x) => setTimeout(x, 5)); await put('d', 'prefs', 'w', { v: 2 }); assert.equal((await row()).v, '2');
await put('d', 'prefs', 'w', { v: 3 }, 1000); assert.equal((await row()).v, '2'); await db.exec(`alter table public.records disable trigger all; update public.records set modified_at = ${far} where id = 'w'; alter table public.records enable trigger all`); await put('d', 'prefs', 'w', { v: 4 }); assert.equal((await row()).v, '4'); ok('sync2: a wrong date no longer blocks the other phones, and older writes still lose');
await db.exec(`delete from auth.users where id = '${U.b}'`); ok('an account deletes cleanly');
console.log(n, 'checks passed'); process.exit(0);
