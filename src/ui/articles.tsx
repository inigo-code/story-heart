// Plain React in this file: rows read the articles' store while drawing (articleOfItem), and the React Compiler would
// keep their first answers.
'use no memo';

import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { allItems, articleOfItem, minutesOf, openItem, retryArticle, retryWaiting, saveArticle, useArticles, whenSaved, type Article, type Feed, type FeedItem } from '@/lib/articles';
import { Rise, Tap, tick } from '@/ui/motion';
import { Icon, SectionHead, T, useRefresh } from '@/ui/parts';
import { C, GUTTER, R, hasTamil } from '@/ui/theme';
import { whenShown } from '@/lib/start';
import { toast } from '@/ui/toast';

// The parts Articles is drawn with: an article's row (Read later), a feed's item, a feed's badge, and the shelf that
// leads to Articles from Library.

export function ago(at: number) {
  if (!at) return '';
  const m = Math.round((Date.now() - at) / 60000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d ago` : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** Open an article in the reader, or, when its page hasn't come, try again and say so. */
export async function openArticle(router: ReturnType<typeof useRouter>, a: Article) {
  tick();
  if (!a.state) return router.push({ pathname: '/read/[id]', params: { id: a.id } });
  toast('Getting the page…', undefined, 'downloading');
  const got = await retryArticle(a);
  if (got && !got.state) return router.push({ pathname: '/read/[id]', params: { id: got.id } });
  toast(got?.state === 'failed' ? 'This site doesn’t let apps keep its pages.' : 'The page didn’t come. Check your connection and try again.', undefined, 'cloud-off');
}

/** A picture for an article or item: its own lead picture, else the site's first letter on a soft square. */
export function Thumb({ uri, name, size = 76, logo }: { uri?: string; name: string; size?: number; /** A site's logo: shown whole, on white. */ logo?: boolean }) {
  const [bad, setBad] = useState(false);
  if (uri && !bad) return <Image source={{ uri }} onError={() => setBad(true)} recyclingKey={uri} contentFit={logo ? 'contain' : 'cover'} transition={150} style={{ width: size, height: size, borderRadius: R.sm, backgroundColor: logo ? C.white : C.band }} />;
  const letter = (name.replace(/^(the|a)\s+/i, '').trim()[0] ?? '•').toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: R.sm, backgroundColor: C.band, alignItems: 'center', justifyContent: 'center' }}>
      <T v="title" color={C.ink2} allowFontScaling={false} style={{ fontSize: size * 0.42, lineHeight: size * 0.56 }}>
        {letter}
      </T>
    </View>
  );
}

/** An article in Read later: its picture, title, site and minutes, when it was saved, and how far it's been read. */
export function ArticleRow({ a, onMore }: { a: Article; onMore?: (a: Article) => void }) {
  const router = useRouter();
  const ta = a.lang === 'ta' || hasTamil(a.title);
  const mins = minutesOf(a);
  const what = a.state === 'waiting' ? 'Waiting for a connection' : a.state === 'failed' ? 'The site didn’t give its page · Tap to try again' : a.readAt ? 'Read' : a.progress && a.progress > 0.02 ? `${Math.round(a.progress * 100)}% read` : mins ? `${mins} min read` : '';
  return (
    <Tap
      onPress={() => void openArticle(router, a)}
      onLongPress={onMore ? () => onMore(a) : undefined}
      accessibilityRole="button"
      accessibilityLabel={`${a.title}, ${a.site}. ${what}`}
      scale={0.985}
      style={{ flexDirection: 'row', gap: 14, paddingHorizontal: GUTTER, paddingVertical: 12, opacity: a.readAt ? 0.62 : 1 }}>
      <Thumb uri={a.image} name={a.site} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <T v="meta" color={C.ink2} numberOfLines={1}>
          {a.site}
        </T>
        <T v="section" numberOfLines={3} style={{ fontSize: 18, lineHeight: ta ? 32 : 23, letterSpacing: 0 }}>
          {a.title}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          {a.state === 'waiting' ? <ActivityIndicator size="small" color={C.mute} /> : a.state === 'failed' ? <Icon name="refresh" size={15} color={C.ink2} /> : a.readAt ? <Icon name="done" size={15} color={C.ink2} /> : null}
          <T v="small" color={C.mute} numberOfLines={1} style={{ flexShrink: 1 }}>
            {[what, `Saved ${whenSaved(a.savedAt)}`].filter(Boolean).join(' · ')}
          </T>
        </View>
        {!a.readAt && a.progress && a.progress > 0.02 ? (
          <View style={{ height: 3, borderRadius: 2, backgroundColor: C.band, marginTop: 6, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(a.progress * 100)}%`, height: 3, backgroundColor: C.ink }} />
          </View>
        ) : null}
      </View>
      {onMore ? (
        <Tap onPress={() => onMore(a)} accessibilityRole="button" accessibilityLabel={`More for ${a.title}`} hitSlop={10} style={{ alignSelf: 'flex-start', paddingTop: 16 }}>
          <Icon name="more-vert" size={20} color={C.mute} />
        </Tap>
      ) : null}
    </Tap>
  );
}

/** A feed's item: its feed and when, its title and first lines, its picture, and a bookmark that keeps it for later. */
export function ItemRow({ it, feed }: { it: FeedItem; feed?: Feed }) {
  const router = useRouter();
  useArticles();
  const a = articleOfItem(it);
  const [busy, setBusy] = useState(false);
  const ta = feed?.lang === 'ta' || hasTamil(it.title);
  const open = async () => {
    tick();
    if (busy) return;
    setBusy(true);
    const got = await openItem(it, feed);
    setBusy(false);
    if (got && !got.state) return router.push({ pathname: '/read/[id]', params: { id: got.id } });
    toast(got?.state === 'failed' ? 'This site doesn’t let apps keep its pages.' : 'The article didn’t come. Check your connection and try again.', undefined, 'cloud-off');
  };
  const keep = () => {
    tick();
    if (a?.saved) return toast('Already in Read later.', undefined, 'bookmark');
    void saveArticle(it.link, { title: it.title, site: feed?.title, image: it.image, excerpt: it.excerpt, saved: true });
    toast('Saved to Read later', undefined, 'bookmark');
  };
  return (
    <Tap onPress={() => void open()} accessibilityRole="button" accessibilityLabel={`${it.title}, ${feed?.title ?? ''}`} scale={0.985} style={{ paddingHorizontal: GUTTER, paddingVertical: 14, opacity: a?.readAt ? 0.6 : 1 }}>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <T v="meta" color={C.ink2} numberOfLines={1}>
            {[feed?.title, ago(it.date)].filter(Boolean).join(' · ')}
          </T>
          <T v="section" numberOfLines={3} style={{ fontSize: 18, lineHeight: ta ? 32 : 23, letterSpacing: 0 }}>
            {it.title}
          </T>
          {it.excerpt ? (
            <T v="meta" color={C.ink2} numberOfLines={2} style={{ marginTop: 1 }}>
              {it.excerpt}
            </T>
          ) : null}
        </View>
        {it.image ? <Thumb uri={it.image} name={it.title} size={84} /> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
        <T v="small" color={C.mute}>
          {busy ? 'Opening…' : a?.readAt ? 'Read' : a && !a.state ? 'On your phone' : ''}
        </T>
        <Tap onPress={keep} accessibilityRole="button" accessibilityLabel={a?.saved ? 'In Read later' : 'Save to Read later'} hitSlop={10} style={{ padding: 4 }}>
          {busy ? <ActivityIndicator size="small" color={C.ink2} /> : <Icon name={a?.saved ? 'bookmark' : 'bookmark-border'} size={22} color={a?.saved ? C.ink : C.ink2} />}
        </Tap>
      </View>
    </Tap>
  );
}

/** A feed's badge: its picture or first letter, for the row of followed feeds. */
/** A followed site: its picture, its name, and how many of its articles are here (`n`). */
export function FeedBadge({ f, n, on, onPress, onLongPress }: { f: Feed; n?: number; on?: boolean; onPress: () => void; onLongPress?: () => void }) {
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} accessibilityLabel={n != null ? `${f.title}, ${n} ${n === 1 ? 'article' : 'articles'}` : f.title} scale={0.95} style={{ width: 72, alignItems: 'center', gap: 6 }}>
      <View style={{ padding: 2, borderRadius: R.md + 2, borderWidth: 2, borderColor: on ? C.ink : 'transparent' }}>
        <Thumb uri={f.image} name={f.title} size={56} logo />
      </View>
      <T v="small" numberOfLines={1} color={on ? C.ink : C.ink2} style={{ maxWidth: 72 }}>
        {f.title}
      </T>
      {n != null ? (
        <T v="small" color={C.mute} numberOfLines={1} style={{ marginTop: -4, fontSize: 11.5 }}>
          {`${n} ${n === 1 ? 'article' : 'articles'}`}
        </T>
      ) : null}
    </Tap>
  );
}

/** Library's way into Articles: what's waiting in Read later (newest first), or how to save a page. */
export function ArticlesShelf({ i = 2 }: { i?: number }) {
  const router = useRouter();
  const { list, feeds } = useArticles();
  const unread = list.filter((a) => a.saved && !a.readAt);
  // Pull Library down: pages saved with no connection are fetched again.
  useRefresh(() => retryWaiting());
  const go = (tab?: string) => {
    tick();
    router.push({ pathname: '/articles', params: tab ? { tab } : {} });
  };
  return (
    <Rise i={i} style={{ marginTop: 26 }}>
      <SectionHead
        title="Articles"
        sub={unread.length ? `${unread.length} to read later${feeds.length ? ` · ${feeds.length} ${feeds.length === 1 ? 'feed' : 'feeds'}` : ''}` : 'Pages saved from the web, and the sites you follow'}
        onPress={() => go()}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 12 }}>
        {unread.slice(0, 10).map((a) => (
          <Tap key={a.id} onPress={() => void openArticle(router, a)} accessibilityRole="button" accessibilityLabel={`${a.title}, ${a.site}`} scale={0.97} style={{ width: 220, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
            {a.image ? <Image source={{ uri: a.image }} contentFit="cover" style={{ width: 220, height: 110, backgroundColor: C.band }} /> : <View style={{ height: 8 }} />}
            <View style={{ padding: 12, gap: 3 }}>
              <T v="small" color={C.ink2} numberOfLines={1}>
                {a.site}
              </T>
              <T v="section" numberOfLines={3} style={{ fontSize: 17, lineHeight: hasTamil(a.title) ? 30 : 22, letterSpacing: 0 }}>
                {a.title}
              </T>
              <T v="small" color={C.mute} numberOfLines={1}>
                {a.state === 'failed' ? 'The site didn’t give its page' : a.state ? 'Waiting for its page' : minutesOf(a) ? `${minutesOf(a)} min read` : whenSaved(a.savedAt)}
              </T>
            </View>
          </Tap>
        ))}
        <Tap onPress={() => go()} accessibilityRole="button" accessibilityLabel="Read later" scale={0.97} style={card}>
          <View style={badge}>
            <Icon name="bookmark" size={22} filled />
          </View>
          <View style={{ gap: 2 }}>
            <T v="label">Read later</T>
            <T v="meta" color={C.ink2} numberOfLines={3}>
              {list.some((a) => a.saved) ? 'Everything you saved' : 'Share a page from your browser to Story Heart'}
            </T>
          </View>
        </Tap>
        <Tap onPress={() => go('feeds')} accessibilityRole="button" accessibilityLabel="Feeds" scale={0.97} style={card}>
          <View style={badge}>
            <Icon name="rss-feed" size={22} />
          </View>
          <View style={{ gap: 2 }}>
            <T v="label">Feeds</T>
            <T v="meta" color={C.ink2} numberOfLines={3}>
              {feeds.length ? 'New from the sites you follow' : 'Follow BBC, The Guardian, Aeon and more'}
            </T>
          </View>
        </Tap>
      </ScrollView>
    </Rise>
  );
}

/**
 * Home's "From your feeds": what's new from the sites the reader follows, after what waits in Read later, as cards to
 * open at once. Drawn only when there's something: nothing for a reader who has never saved a page or followed a site
 * (Library's Articles shelf invites them).
 */
export function FromYourFeeds({ i = 1 }: { i?: number }) {
  const router = useRouter();
  const { list, feeds } = useArticles();
  const [items, setItems] = useState<FeedItem[]>([]);
  const [busy, setBusy] = useState('');
  const following = feeds.map((f) => f.id).join(',');
  // Feeds kept on the phone show at once; a stale one is asked again only once the splash has gone.
  useEffect(() => {
    if (!following) return;
    let live = true;
    const stop = whenShown(() => void allItems().then((got) => live && setItems(got)));
    return () => {
      live = false;
      stop();
    };
  }, [following]);
  useRefresh(following ? () => allItems(true).then(setItems) : undefined);
  const feedOf = new Map(feeds.map((f) => [f.id, f]));
  const later = list.filter((a) => a.saved && !a.readAt).slice(0, 3);
  // Only feeds still followed (one unfollowed a moment ago drops out at once).
  const fresh = items.filter((it) => feedOf.has(it.feed) && !articleOfItem(it)?.readAt && !later.some((a) => a.url === it.link)).slice(0, 10);
  if (!later.length && !fresh.length) return null;
  const open = async (it: FeedItem, f?: Feed) => {
    tick();
    if (busy) return;
    setBusy(it.id);
    const got = await openItem(it, f);
    setBusy('');
    if (got && !got.state) return router.push({ pathname: '/read/[id]', params: { id: got.id } });
    toast(got?.state === 'failed' ? 'This site doesn’t let apps keep its pages.' : 'The article didn’t come. Check your connection and try again.', undefined, 'cloud-off');
  };
  const tile = (key: string, o: { image?: string; top: string; title: string; foot: string; label: string; onPress: () => void; waiting?: boolean }) => (
    <Tap key={key} onPress={o.onPress} accessibilityRole="button" accessibilityLabel={o.label} scale={0.97} style={{ width: 232, borderRadius: R.card, backgroundColor: C.card, overflow: 'hidden' }}>
      {o.image ? <Image source={{ uri: o.image }} contentFit="cover" recyclingKey={o.image} transition={150} style={{ width: 232, height: 116, backgroundColor: C.band }} /> : null}
      <View style={{ padding: 12, gap: 3, flex: 1 }}>
        <T v="small" color={C.ink2} numberOfLines={1}>
          {o.top}
        </T>
        <T v="section" numberOfLines={3} style={{ fontSize: 17, lineHeight: hasTamil(o.title) ? 30 : 22, letterSpacing: 0 }}>
          {o.title}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
          {o.waiting ? <ActivityIndicator size="small" color={C.flame} /> : null}
          <T v="small" color={C.mute} numberOfLines={1} style={{ flexShrink: 1 }}>
            {o.foot}
          </T>
        </View>
      </View>
    </Tap>
  );
  return (
    <Rise i={i} style={{ marginBottom: 26 }}>
      <SectionHead
        title={fresh.length ? 'From your feeds' : 'Read later'}
        sub={[later.length ? `${list.filter((a) => a.saved && !a.readAt).length} saved to read` : '', fresh.length ? `New from ${feeds.length === 1 ? feeds[0]!.title : `${feeds.length} sites`}` : ''].filter(Boolean).join(' · ')}
        onPress={() => {
          tick();
          router.push({ pathname: '/articles', params: fresh.length && !later.length ? { tab: 'feeds' } : {} });
        }}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 14, gap: 12 }}>
        {later.map((a) =>
          tile(a.id, {
            image: a.image,
            top: a.site,
            title: a.title,
            foot: `Read later${minutesOf(a) ? ` · ${minutesOf(a)} min` : ''}`,
            label: `${a.title}, ${a.site}, in Read later`,
            onPress: () => void openArticle(router, a),
          }),
        )}
        {fresh.map((it) => {
          const f = feedOf.get(it.feed);
          return tile(it.id, {
            image: it.image,
            top: f?.title ?? '',
            title: it.title,
            foot: busy === it.id ? 'Getting the article' : ago(it.date),
            waiting: busy === it.id,
            label: `${it.title}, ${f?.title ?? ''}`,
            onPress: () => void open(it, f),
          });
        })}
      </ScrollView>
    </Rise>
  );
}

const card = { width: 168, minHeight: 150, borderRadius: R.card, backgroundColor: C.band, padding: 14, gap: 12, justifyContent: 'space-between' } as const;
const badge = { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' } as const;
