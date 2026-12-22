// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { Image } from 'expo-image';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, TextInput, View } from 'react-native';

import { items as absItems, keptItems, keptLibraries, libraries, playableOf, search as absSearch, tokenFor, type AbsItem, type AbsLibrary } from '@/lib/abs';
import { lengthLabel } from '@/lib/librivox';
import { addFromServer, mineFrom, useMyBooks } from '@/lib/mybooks';
import { UA, fetchIn } from '@/lib/net';
import { Busy, SignIn, feed, keptFeed, kavitaRef, searchTemplate, searchUrl, slowSearch, type OpdsEntry, type OpdsFeed } from '@/lib/opds';
import { play } from '@/lib/player';
import { basicAuth, hostOf, isHome, nameOf, nameServer, needsKey, removeServer, renameServer, serverById, setPassword, setUser, useServers, type Server } from '@/lib/servers';
import { askName, openMenu } from '@/ui/menu';
import { Progress } from '@/ui/progress';
import { Tap, tick } from '@/ui/motion';
import { Button, Chip, Icon, Page, RoundButton, T, useRefresh } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// One of the reader's own libraries. A catalogue (OPDS) is walked page by page: its shelves, then its books, each read
// in Story Heart once it's downloaded. An Audiobookshelf server lists its books: an audiobook plays in the player (the
// place goes back to the server), an ebook downloads to Your books.

export default function ServerPage() {
  const { id, href, title, q } = useLocalSearchParams<{ id: string; href?: string; title?: string; q?: string }>();
  // Read through the store, so a new name shows at once.
  useServers();
  const server = serverById(id ?? '');
  const router = useRouter();
  if (!server) return <Redirect href="/mine" />;
  const forget = () => {
    tick();
    removeServer(server.id);
    toast('Library taken off. Books you downloaded from it stay.', undefined, 'dns');
    router.back();
  };
  const more = () => {
    tick();
    openMenu(nameOf(server), [
      { icon: 'edit', label: 'Rename', onPress: () => askName('Name this library', server.label ?? nameOf(server), (n) => renameServer(server.id, n), hostOf(server.url)) },
      ...(server.user ? [{ icon: 'key' as const, label: 'Change password', onPress: () => askPassword(server, () => toast('Password kept on this phone.', undefined, 'key')) }] : []),
      { icon: 'delete-outline', label: 'Take this library off', onPress: forget },
    ]);
  };
  return (
    // A long web address never makes the title: the library's name does, with its address small under it.
    <Page title={title || nameOf(server)} sub={title ? nameOf(server) : hostOf(server.url)} actions={!href ? <RoundButton name="more-horiz" label="More" onPress={more} /> : undefined}>
      {/* A Kavita library from the account asks for its key first; once it's typed, the catalogue opens. */}
      {needsKey(server) ? (
        <Problem server={server} signIn home={isHome(server.url)} onRetry={() => toast('Key kept on this phone.', undefined, 'key')} />
      ) : server.kind === 'opds' ? (
        <Catalogue server={server} href={href} />
      ) : (
        <Shelf server={server} words={q} />
      )}
    </Page>
  );
}

const field = [{ minHeight: 48, borderRadius: R.pill, backgroundColor: C.band, paddingHorizontal: 18, color: C.ink }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null];

/** Ask for a library's password (a new phone has its name and address from the account, never its password), keep
 * it, and try again. */
function askPassword(server: Server, onRetry: () => void) {
  const key = needsKey(server);
  // One added without a name, which has begun to ask for one: the name first.
  if (!key && !server.user && server.kind === 'opds')
    return askName(
      'Your name there',
      '',
      (n) => {
        if (!n.trim()) return;
        setUser(server.id, n);
        setTimeout(() => askPassword({ ...server, user: n.trim() }, onRetry), 350);
      },
      'Name',
      { sub: `The name you sign in to ${nameOf(server)} with.` },
    );
  askName(
    key ? 'Kavita’s key' : 'Password',
    '',
    (pw) => {
      if (!pw) return;
      void setPassword(server.id, pw).then(onRetry);
    },
    key ? 'Key' : 'Password',
    { secure: true, max: 200, action: 'Sign in', icon: 'login', sub: server.user ? `For ${server.user} at ${nameOf(server)}. It stays on this phone.` : `For ${nameOf(server)}. It stays on this phone.` },
  );
}

function Problem({ server, signIn, busy, home, onRetry }: { server: Server; signIn?: boolean; busy?: boolean; home: boolean; onRetry: () => void }) {
  const key = needsKey(server);
  return (
    <View style={{ marginHorizontal: GUTTER, marginTop: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, padding: 18, gap: 6 }}>
      <T v="label">{key ? 'It wants its key' : signIn ? 'It wants its password' : busy ? 'Its search is busy' : 'The library isn’t answering'}</T>
      <T v="meta" color={C.ink2}>
        {key
          ? 'Kavita’s key stays on the phone it was added on. Copy it from Kavita (your settings, OPDS) and paste it here once.'
          : signIn
          ? 'Passwords stay on the phone they were typed on. Type it here once, and it stays on this phone too.'
          : busy
            ? `${nameOf(server)} took too long to look. Try again in a moment, or search for a subject, such as history.`
          : home
            ? 'Check that the phone can reach the server (at home, on its Wi-Fi), and try again.'
            : 'Check the connection and try again. If it still doesn’t answer, the catalogue may be down for a while.'}
      </T>
      {signIn ? (
        <Button label={key ? 'Enter the key' : 'Enter the password'} icon="key" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => (tick(), askPassword(server, onRetry))} />
      ) : (
        <Button kind="outline" label="Try again" icon="refresh" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => (tick(), onRetry())} />
      )}
    </View>
  );
}

// ---------- OPDS ----------

function Catalogue({ server, href }: { server: Server; href?: string }) {
  const router = useRouter();
  // The page as last seen shows at once; it's asked for again behind it.
  const [page, setPage] = useState<OpdsFeed | null>(() => keptFeed(server, href ?? server.url) ?? null);
  const [failed, setFailed] = useState<'' | 'down' | 'sign' | 'busy'>('');
  const [tries, setTries] = useState(0);
  const [q, setQ] = useState('');
  const [more, setMore] = useState(false);
  const [auth, setAuth] = useState<Record<string, string>>({});
  // A shelf deep in the catalogue rarely offers search itself; the catalogue's own search (from its first page) does.
  const [template, setTemplate] = useState<string | undefined>();
  useEffect(() => {
    let live = true;
    basicAuth(server).then((a) => live && setAuth(a));
    // Only a shelf deep in it needs the first page's search; the first page brings its own.
    if (href) searchTemplate(server).then((t) => live && setTemplate(t));
    feed(server, href ?? server.url)
      .then((f) => {
        if (!href) nameServer(server.id, f.title);
        if (live) setPage(f);
      })
      // With a page kept, a server that doesn't answer leaves it shown.
      .catch((e) => live && setPage((p) => (p && !(e instanceof SignIn) ? p : (setFailed(e instanceof SignIn ? 'sign' : e instanceof Busy ? 'busy' : 'down'), null))));
    return () => {
      live = false;
    };
  }, [server, href, tries]);
  // Pull down: the page asked for again, from its start.
  useRefresh(() =>
    feed(server, href ?? server.url)
      .then((f) => {
        setFailed('');
        setPage(f);
      })
      .catch(() => toast('The library isn’t answering. Try again in a moment.', undefined, 'cloud-off')),
  );

  const loadMore = async () => {
    if (!page?.next || more) return;
    setMore(true);
    try {
      const n = await feed(server, page.next);
      setPage({ ...page, entries: [...page.entries, ...n.entries], next: n.next });
    } catch {
      toast('The next page didn’t come. Try again.', undefined, 'cloud-off');
    } finally {
      setMore(false);
    }
  };
  const search = page?.search ?? template;
  const find = () => {
    if (!q.trim() || !search) return;
    router.push({ pathname: '/server/[id]', params: { id: server.id, href: searchUrl(search, q.trim()), title: `“${q.trim()}”` } });
  };

  if (failed) return <Problem server={server} signIn={failed === 'sign'} home={isHome(server.url)} busy={failed === 'busy'} onRetry={() => (setFailed(''), setTries((n) => n + 1))} />;
  if (!page) return <Progress label={href && slowSearch(server) && /\/s\.[^/]+\/$/.test(href) ? `Searching ${nameOf(server)}. It can take a little while` : href ? 'Opening this shelf' : `Opening ${nameOf(server)}`} icon="dns" style={{ marginTop: 8 }} />;
  return (
    <View>
      {search ? (
        <View style={{ paddingHorizontal: GUTTER, marginBottom: 8 }}>
          <TextInput value={q} onChangeText={setQ} onSubmitEditing={find} placeholder="Search this library" placeholderTextColor={C.mute} returnKeyType="search" selectionColor={C.flame} accessibilityLabel="Search this library" style={[...field, inputFont(F.sans, 16, q)]} />
        </View>
      ) : null}
      {page.subject ? (
        <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 4, marginBottom: 8 }}>
          {`Its search by title is busy just now, so these are its books on the subject “${page.subject}”.`}
        </T>
      ) : null}
      {!page.entries.length ? (
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 10 }}>
          Nothing here.
        </T>
      ) : null}
      {page.entries.map((e) =>
        e.feed ? (
          <Tap key={e.id} onPress={() => router.push({ pathname: '/server/[id]', params: { id: server.id, href: e.feed!, title: e.title } })} accessibilityRole="button" scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, minHeight: 56, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <Icon name="folder" size={22} color={C.ink2} filled />
            <View style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
              <T v="label" numberOfLines={2}>
                {e.title}
              </T>
              {e.summary ? (
                <T v="meta" color={C.ink2} numberOfLines={1}>
                  {e.summary}
                </T>
              ) : null}
            </View>
            <Icon name="chevron-right" color={C.ink2} />
          </Tap>
        ) : (
          <OpdsBook key={e.id} server={server} e={e} auth={auth} />
        ),
      )}
      {page.next ? <Button kind="outline" label={more ? 'Loading…' : 'More'} style={{ marginHorizontal: GUTTER, marginTop: 16 }} onPress={loadMore} /> : null}
    </View>
  );
}

function OpdsBook({ server, e, auth }: { server: Server; e: OpdsEntry; auth: Record<string, string> }) {
  const router = useRouter();
  const [part, setPart] = useState<number | null>(null);
  /** Every file it lists was tried and none came: some libraries let only browsers download (a check apps can't pass). */
  const [shut, setShut] = useState(false);
  useMyBooks();
  const f = e.files[0];
  // The sign-in goes only to the library's own host.
  const cover = e.cover && hostOf(e.cover) === hostOf(server.url) ? auth : undefined;
  const had = e.files.some((x) => !!mineFrom(x.href));
  const get = async () => {
    if (!f || part != null) return;
    tick();
    setPart(0);
    // A book can come as several files (EPUB, PDF, MOBI), sometimes from different libraries: the next is tried if one
    // doesn't come.
    let r: { id?: string; why?: string; already?: boolean } = {};
    for (const file of e.files) {
      r = await addFromServer(
        {
          url: file.href,
          headers: await basicAuth(server, file.href),
          name: `${e.title || 'book'}.${file.ext}`,
          title: e.title,
          author: e.author,
          from: nameOf(server),
          // One that needs the sign-in is downloaded with it.
          cover: e.cover,
          server: { id: server.id, ref: kavitaRef(file.href) ?? file.href },
        },
        (p) => setPart(p),
      );
      if (r.id) break;
    }
    setPart(null);
    if (r.already) toast('You already have this book, so your copy opens.', undefined, 'library-books');
    if (r.id) return router.push(`/read/${r.id}`);
    // A public catalogue that answers but whose book won't come: the book's library keeps it from apps.
    // Only if the catalogue itself can be reached now: with no connection it's nobody's rule.
    if (!isHome(server.url) && !server.user && (await fetchIn(server.url, { headers: UA }).then((x) => x.ok, () => false))) setShut(true);
    toast(r.why ?? 'It couldn’t download.', undefined, 'cloud-off');
  };
  return (
    <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }}>
      {e.cover ? <Image source={{ uri: e.cover, headers: cover }} cachePolicy="memory-disk" recyclingKey={e.id} transition={120} style={{ width: 54, height: 80, borderRadius: R.sm, backgroundColor: C.band }} contentFit="cover" /> : <View style={{ width: 54, height: 80, borderRadius: R.sm, backgroundColor: C.band }} />}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <T v="label" numberOfLines={2}>
          {e.title}
        </T>
        {e.author ? (
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {e.author}
          </T>
        ) : null}
        {e.summary ? (
          <T v="small" color={C.mute} numberOfLines={2}>
            {e.summary}
          </T>
        ) : null}
        {shut ? (
          <T v="small" color={C.ink2} style={{ marginTop: 4 }}>
            Its library didn’t let Story Heart download it: some let only web browsers in.
          </T>
        ) : f ? (
          <Button small kind={had ? 'outline' : 'fill'} label={part != null ? `Getting it · ${Math.round(part * 100)}%` : had ? 'Read' : 'Read here'} icon="menu-book" style={{ alignSelf: 'flex-start', marginTop: 6 }} onPress={get} />
        ) : (
          <T v="small" color={C.ink2} style={{ marginTop: 4 }}>
            {e.notYet ?? 'This one comes in no kind of file Story Heart reads.'}
          </T>
        )}
      </View>
    </View>
  );
}

// ---------- Audiobookshelf ----------

function Shelf({ server, words }: { server: Server; words?: string }) {
  const router = useRouter();
  // The libraries and first page as last seen show at once; both are asked for again behind them.
  const [libs, setLibs] = useState<AbsLibrary[] | null>(() => keptLibraries(server) ?? null);
  const [lib, setLib] = useState(() => keptLibraries(server)?.[0]?.id ?? '');
  // The books of the library chosen (a list from another library isn't shown while the new one loads).
  const [loaded, setList] = useState<{ lib: string; items: AbsItem[]; total: number; page: number } | null>(() => {
    const first = keptLibraries(server)?.[0]?.id;
    const kept = first ? keptItems(server, first) : undefined;
    return first && kept ? { ...kept, lib: first, page: 0 } : null;
  });
  // Another library chosen shows its first books as last seen until its own come.
  const keptOfLib = useMemo(() => (lib ? keptItems(server, lib) : undefined), [server, lib]);
  const list = loaded?.lib === lib ? loaded : keptOfLib ? { ...keptOfLib, lib, page: 0 } : null;
  const [failed, setFailed] = useState<'' | 'down' | 'sign'>('');
  const [tries, setTries] = useState(0);
  const [q, setQ] = useState(words ?? '');
  const [found, setFound] = useState<AbsItem[] | null>(null);
  const [token, setToken] = useState('');
  const [opening, setOpening] = useState('');
  useEffect(() => {
    libraries(server)
      .then((l) => {
        setLibs(l);
        setLib((now) => (l.some((x) => x.id === now) ? now : (l[0]?.id ?? '')));
      })
      // With libraries kept, a server that doesn't answer leaves them shown.
      .catch((e) => (String(e?.message) === 'sign in' || !keptLibraries(server) ? setFailed(String(e?.message) === 'sign in' ? 'sign' : 'down') : undefined));
    tokenFor(server)
      .then(setToken)
      .catch(() => {});
  }, [server, tries]);
  useEffect(() => {
    if (!lib) return;
    absItems(server, lib, 0)
      .then((r) => setList({ ...r, lib, page: 0 }))
      .catch(() => (keptItems(server, lib) ? undefined : setFailed('down')));
  }, [server, lib, tries]);
  // Pull down: its libraries and the open one's books asked for again.
  useRefresh(() =>
    Promise.all([libraries(server).then(setLibs), lib ? absItems(server, lib, 0).then((r) => setList({ ...r, lib, page: 0 })) : null])
      .then(() => setFailed(''))
      .catch(() => toast('The library isn’t answering. Try again in a moment.', undefined, 'cloud-off')),
  );

  const more = async () => {
    if (!list) return;
    const r = await absItems(server, lib, list.page + 1).catch(() => null);
    if (r) setList({ lib, items: [...list.items, ...r.items], total: r.total, page: list.page + 1 });
  };
  const find = async () => {
    if (!q.trim()) return setFound(null);
    setFound(await absSearch(server, lib, q.trim()).catch(() => []));
  };
  // Opened from Search with its words: those books, in the library chosen.
  useEffect(() => {
    if (!lib || !words?.trim()) return;
    let live = true;
    absSearch(server, lib, words.trim())
      .then((r) => live && setFound(r))
      .catch(() => live && setFound([]));
    return () => {
      live = false;
    };
  }, [server, lib, words]);
  const open = async (it: AbsItem) => {
    if (opening) return;
    tick();
    setOpening(it.id);
    try {
      if (it.audio) {
        const { item, from } = await playableOf(server, it.id);
        play(item, from);
        router.push('/player');
      } else if (it.ebook) {
        const t = await tokenFor(server);
        const r = await addFromServer({ url: `${server.url}/api/items/${it.id}/ebook`, headers: { Authorization: `Bearer ${t}` }, name: `${it.title}.${it.ebook}`, title: it.title, author: it.author, from: nameOf(server), cover: `${server.url}/api/items/${it.id}/cover?width=400&format=jpeg`, server: { id: server.id, ref: it.id } });
        if (r.already) toast('You already have this book, so your copy opens.', undefined, 'library-books');
        if (r.id) router.push(`/read/${r.id}`);
        else toast(r.why ?? 'It couldn’t download.', undefined, 'cloud-off');
      }
    } catch {
      toast('The server didn’t answer. Try again in a moment.', undefined, 'cloud-off');
    } finally {
      setOpening('');
    }
  };

  if (failed) return <Problem server={server} signIn={failed === 'sign'} home={isHome(server.url)} onRetry={() => (setFailed(''), setTries((n) => n + 1))} />;
  if (!libs) return <Progress label={`Opening ${nameOf(server)}`} icon="headphones" style={{ marginTop: 8 }} />;
  const shown = found ?? list?.items;
  return (
    <View>
      {libs.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER, marginBottom: 10 }}>
          {libs.map((l) => (
            <Chip key={l.id} label={l.name} on={l.id === lib} onPress={() => setLib(l.id)} />
          ))}
        </View>
      ) : null}
      <View style={{ paddingHorizontal: GUTTER, marginBottom: 8 }}>
        <TextInput value={q} onChangeText={(t) => (setQ(t), t ? null : setFound(null))} onSubmitEditing={find} placeholder="Search this library" placeholderTextColor={C.mute} returnKeyType="search" selectionColor={C.flame} accessibilityLabel="Search this library" style={[...field, inputFont(F.sans, 16, q)]} />
      </View>
      {!shown ? <Progress label={found === null && q ? 'Searching' : 'Getting its books'} style={{ marginTop: 12 }} /> : null}
      {shown && !shown.length ? (
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 10 }}>
          {found ? 'Nothing found.' : 'No books in this library.'}
        </T>
      ) : null}
      {shown?.map((it) => (
        <Tap key={it.id} onPress={() => open(it)} disabled={!it.audio && !it.ebook} accessibilityRole="button" accessibilityLabel={`${it.title}, ${it.author}`} scale={0.99} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <AbsCover server={server} id={it.id} token={token} audio={it.audio} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <T v="label" numberOfLines={2}>
              {it.title}
            </T>
            <T v="meta" color={C.ink2} numberOfLines={1}>
              {it.author}
            </T>
            <T v="small" color={C.mute} numberOfLines={1}>
              {[it.audio && it.secs ? lengthLabel(it.secs) : null, !it.audio && it.ebook ? `Ebook (${it.ebook.toUpperCase()})` : null, it.progress ? `${Math.round(it.progress * 100)}% heard` : null].filter(Boolean).join(' · ')}
            </T>
          </View>
          {opening === it.id ? <ActivityIndicator color={C.ink2} /> : <Icon name={it.audio ? 'play-circle' : 'menu-book'} size={28} color={C.ink} filled={it.audio} />}
        </Tap>
      ))}
      {!found && list && list.items.length < list.total ? <Button kind="outline" label="More" style={{ marginHorizontal: GUTTER, marginTop: 16 }} onPress={more} /> : null}
    </View>
  );
}

/** An Audiobookshelf book's cover, asked for with the sign-in (newer servers want it in the header) and kept on the
 * phone, so the list draws its covers at once the next time. A book with none shows its kind. */
function AbsCover({ server, id, token, audio }: { server: Server; id: string; token: string; audio: boolean }) {
  const [none, setNone] = useState(false);
  const box = { width: 56, height: 56, borderRadius: R.sm, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' } as const;
  if (!token || none)
    return <View style={box}>{none ? <Icon name={audio ? 'headphones' : 'menu-book'} size={24} color={C.mute} /> : null}</View>;
  return (
    <Image
      source={{ uri: `${server.url}/api/items/${id}/cover?width=200&format=jpeg`, headers: { Authorization: `Bearer ${token}` }, cacheKey: `abs:${server.id}:${id}` }}
      cachePolicy="memory-disk"
      recyclingKey={id}
      transition={120}
      onError={() => setNone(true)}
      style={box}
      contentFit="cover"
    />
  );
}
