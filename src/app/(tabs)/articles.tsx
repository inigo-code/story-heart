// Plain React in this file: it reads the articles' store while drawing (feedByUrl and the like), and the React
// Compiler would keep their first answers.
'use no memo';

import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, TextInput, View } from 'react-native';

import {
  POPULAR,
  addFeed,
  allItems,
  feedByUrl,
  itemsKept,
  linkIn,
  markRead,
  removeArticle,
  removeFeed,
  retryWaiting,
  isSaved,
  saveArticle,
  tidyArticles,
  useArticles,
  type Article,
  type FeedItem,
} from '@/lib/articles';
import { ArticleRow, FeedBadge, ItemRow } from '@/ui/articles';
import { openMenu } from '@/ui/menu';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Chip, Empty, Icon, RoundButton, TabPage, SectionHead, T, Later as Soon, useRefresh, useSettled } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Articles, as Feedly and Instapaper have them: Feeds first (the newest from the sites followed, popular sites to follow
// by topic), and Read later (pages shared from the browser or saved by link, each with the date and time it was saved,
// unread first). Every article opens in the reader, only the article, and stays on the phone.

type Tab = 'feeds' | 'later';

export default function Articles() {
  // Pressed in the tab bar it opens on Feeds; a page shared to the app asks for Read later. Each asking has its own time
  // (`at`), so it wins even where the same was asked before, until the reader picks again.
  const { tab: want, at } = useLocalSearchParams<{ tab?: string; at?: string }>();
  const t = `${want ?? ''} ${at ?? ''}`;
  const asked: Tab = want === 'later' ? 'later' : 'feeds';
  const [own, setOwn] = useState<{ t: string; tab: Tab }>({ t, tab: asked });
  const tab = own.t === t ? own.tab : asked;
  const setTab = (x: Tab) => setOwn({ t, tab: x });
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    tidyArticles();
    retryWaiting();
  }, []);
  return (
    <TabPage
      title="Articles"
      headline={['Pages worth', 'reading.']}
      actions={
        <RoundButton
          name={adding ? 'close' : 'add'}
          label={adding ? 'Close' : tab === 'feeds' ? 'Follow a site' : 'Save a link'}
          onPress={() => {
            tick();
            setAdding((a) => !a);
          }}
        />
      }>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: GUTTER, marginTop: 4 }}>
        <Chip label="Feeds" icon="rss-feed" on={tab === 'feeds'} onPress={() => setTab('feeds')} />
        <Chip label="Read later" icon="bookmark-border" on={tab === 'later'} onPress={() => setTab('later')} />
      </View>
      {adding ? <AddLink feeds={tab === 'feeds'} done={() => setAdding(false)} /> : null}
      {tab === 'later' ? <Later onAdd={() => setAdding(true)} /> : <Feeds />}
    </TabPage>
  );
}

/** Save a page by its link, or follow a site by its address (its feed is found from any of its pages). */
function AddLink({ feeds, done }: { feeds: boolean; done: () => void }) {
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const go = async () => {
    const url = linkIn(link) ?? (link.trim() && !/\s/.test(link.trim()) ? `https://${link.trim()}` : null);
    if (!url) return setProblem('That doesn’t look like a web address.');
    tick();
    setBusy(true);
    if (feeds) {
      try {
        await addFeed(url);
        toast('Following. Its newest articles are below.', undefined, 'rss-feed');
        done();
      } catch {
        setProblem('No feed was found there. Try the site’s home page, or its RSS address.');
      }
    } else {
      const there = isSaved(url);
      void saveArticle(url);
      toast(there ? 'Already in Read later' : 'Saved to Read later', undefined, 'bookmark');
      done();
    }
    setBusy(false);
  };
  return (
    <Rise style={{ paddingHorizontal: GUTTER, marginTop: 16, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: R.md, backgroundColor: C.band, paddingLeft: 14 }}>
        <Icon name={feeds ? 'rss-feed' : 'link'} size={20} color={C.ink2} />
        <TextInput
          value={link}
          onChangeText={(v) => {
            setLink(v);
            setProblem('');
          }}
          onSubmitEditing={() => void go()}
          autoFocus
          placeholder={feeds ? 'A site, or its feed’s address' : 'An article’s address'}
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          accessibilityLabel={feeds ? 'Address of a site or its feed' : 'Address of an article'}
          style={[{ flex: 1, minHeight: 52, color: C.ink, paddingRight: 14 }, inputFont(F.sans, 16, link), Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
        />
      </View>
      {problem ? <T v="body">{problem}</T> : null}
      <Button label={busy ? 'Looking…' : feeds ? 'Follow' : 'Save'} icon={feeds ? 'add' : 'bookmark'} onPress={() => void go()} disabled={!link.trim() || busy} />
    </Rise>
  );
}

function Later({ onAdd }: { onAdd: () => void }) {
  const { list } = useArticles();
  const [show, setShow] = useState<'unread' | 'read'>('unread');
  const saved = list.filter((a) => a.saved);
  const unread = saved.filter((a) => !a.readAt);
  const read = saved.filter((a) => !!a.readAt).sort((a, b) => (b.readAt ?? 0) - (a.readAt ?? 0));
  // While the page slides in, a screenful; the rest once it has stopped (and on the way back, nothing new to draw).
  const settled = useSettled();
  const shown = (show === 'unread' ? unread : read).slice(0, settled ? undefined : 6);
  // Pull down: pages saved with no connection are fetched again.
  useRefresh(() => retryWaiting());
  const more = (a: Article) => {
    tick();
    openMenu(a.title, [
      a.readAt ? { icon: 'replay', label: 'Mark as unread', onPress: () => markRead(a.id, false) } : { icon: 'done', label: 'Mark as read', onPress: () => markRead(a.id) },
      {
        icon: 'delete-outline',
        label: 'Delete from your phone',
        onPress: () => {
          const undo = removeArticle(a.id);
          toast('Article deleted', { label: 'Undo', run: undo }, 'delete-outline');
        },
      },
    ]);
  };
  if (!saved.length)
    return (
      <Empty
        style={{ marginTop: 22 }}
        title="Save it now, read it later"
        line="In your browser or any app, tap Share, then Story Heart. The article is kept here with the date and time, without the clutter, to read even with no connection."
        actions={<Button small label="Save a link" icon="link" onPress={onAdd} />}
      />
    );
  return (
    <View style={{ marginTop: 18 }}>
      <View style={{ flexDirection: 'row', gap: 18, paddingHorizontal: GUTTER, marginBottom: 6 }}>
        {(['unread', 'read'] as const).map((k) => (
          <Tap key={k} onPress={() => setShow(k)} accessibilityRole="tab" accessibilityState={{ selected: show === k }} hitSlop={8} scale={0.96}>
            <T v="label" color={show === k ? C.ink : C.mute}>
              {k === 'unread' ? `To read · ${unread.length}` : `Read · ${read.length}`}
            </T>
            <View style={{ height: 2, marginTop: 6, borderRadius: R.pill, backgroundColor: show === k ? C.ink : 'transparent' }} />
          </Tap>
        ))}
      </View>
      {shown.length ? (
        shown.map((a) => <ArticleRow key={a.id} a={a} onMore={more} />)
      ) : (
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 18 }}>
          {show === 'unread' ? 'You’ve read everything you saved.' : 'Articles you finish come here.'}
        </T>
      )}
    </View>
  );
}

function Feeds() {
  const { feeds } = useArticles();
  const [only, setOnly] = useState<string | null>(null);
  const [items, setItems] = useState<FeedItem[]>(() =>
    feeds
      .flatMap((f) => itemsKept(f.id))
      .sort((a, b) => b.date - a.date),
  );
  const [round, setRound] = useState(0);
  const key = feeds.map((f) => f.id).join('|');
  /** The feeds and round last read: while it isn't this one, the newest are being looked for. */
  const [loaded, setLoaded] = useState('');
  const loading = !!key && loaded !== `${key}#${round}`;
  // The newest are asked for once the page has slid in: reading a feed's answer holds the phone up for a moment.
  const settled = useSettled();
  useEffect(() => {
    if (!key || !settled) return;
    let live = true;
    allItems(round > 0)
      .then((all) => live && setItems(all))
      .finally(() => live && setLoaded(`${key}#${round}`));
    return () => {
      live = false;
    };
  }, [key, round, settled]);
  // Pull down: every feed asked for its newest, as the refresh button does.
  useRefresh(key ? () => allItems(true).then(setItems) : undefined);
  const byId = new Map(feeds.map((f) => [f.id, f]));
  const [limit, setLimit] = useState(25);
  const all = items.filter((it) => byId.has(it.feed) && (!only || it.feed === only));
  const shown = all.slice(0, settled ? limit : 6);
  // How many articles each feed has here, for its badge.
  const count = new Map<string, number>();
  for (const it of items) if (byId.has(it.feed)) count.set(it.feed, (count.get(it.feed) ?? 0) + 1);
  const total = [...count.values()].reduce((a, b) => a + b, 0);
  const unfollow = (id: string) => {
    const f = byId.get(id);
    if (!f) return;
    tick();
    openMenu(f.title, [
      {
        icon: 'remove-circle-outline',
        label: 'Stop following',
        onPress: () => {
          removeFeed(id);
          if (only === id) setOnly(null);
          toast(`Stopped following ${f.title}`, undefined, 'rss-feed');
        },
      },
    ]);
  };

  return (
    <View style={{ marginTop: 18 }}>
      {feeds.length ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER - 10, gap: 2 }}>
            <Tap onPress={() => setOnly(null)} accessibilityRole="button" accessibilityState={{ selected: !only }} accessibilityLabel={`All feeds, ${total} articles`} scale={0.95} style={{ width: 80, alignItems: 'center', gap: 6 }}>
              <View style={{ padding: 2, borderRadius: R.md + 2, borderWidth: 2, borderColor: !only ? C.ink : 'transparent' }}>
                <View style={{ width: 56, height: 56, borderRadius: R.sm, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="rss-feed" size={26} color={C.onInk} />
                </View>
              </View>
              <T v="small" color={!only ? C.ink : C.ink2}>
                All
              </T>
              <T v="small" color={C.mute} numberOfLines={1} style={{ marginTop: -4,  }}>
                {`${total} ${total === 1 ? 'article' : 'articles'}`}
              </T>
            </Tap>
            {feeds.map((f) => (
              <FeedBadge key={f.id} f={f} n={count.get(f.id) ?? 0} on={only === f.id} onPress={() => setOnly(only === f.id ? null : f.id)} onLongPress={() => unfollow(f.id)} />
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: GUTTER, marginTop: 18 }}>
            <T v="section" accessibilityRole="header">
              {only ? (byId.get(only)?.title ?? 'Latest') : 'Latest'}
            </T>
            {loading ? (
              <ActivityIndicator size="small" color={C.ink2} />
            ) : (
              <Tap onPress={() => setRound((n) => n + 1)} accessibilityRole="button" accessibilityLabel="Look for new articles" hitSlop={10} style={{ padding: 4 }}>
                <Icon name="refresh" size={22} color={C.ink2} />
              </Tap>
            )}
          </View>
          {shown.length ? (
            <>
              {shown.map((it) => (
                <ItemRow key={`${it.feed}#${it.id}`} it={it} feed={byId.get(it.feed)} />
              ))}
              {all.length > limit ? <Button kind="outline" small label="Show more" icon="expand-more" style={{ alignSelf: 'center', marginTop: 8 }} onPress={() => setLimit((n) => n + 25)} /> : null}
            </>
          ) : (
            <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 14 }}>
              {loading ? 'Looking for the newest articles…' : 'Nothing new came. Check your connection and try again.'}
            </T>
          )}
          <T v="small" color={C.mute} style={{ paddingHorizontal: GUTTER, marginTop: 14 }}>
            Long-press a feed to stop following it.
          </T>
        </>
      ) : (
        <Empty
          title="The sites you love, in one place"
          line="Follow a site and its newest articles come here, to read without the clutter. Start with a few below, or add any site with the + above."
        />
      )}
      {/* Drawn as the reader scrolls near it (some fifty buttons), not as the page arrives. */}
      <Soon height={900}>
        <Popular />
      </Soon>
    </View>
  );
}

/** Popular sites to follow, by topic, each with Follow. */
function Popular() {
  useArticles();
  const [busy, setBusy] = useState<string | null>(null);
  const follow = async (title: string, url: string, lang?: 'ta') => {
    tick();
    const f = feedByUrl(url);
    if (f) {
      removeFeed(f.id);
      return toast(`Stopped following ${title}`, undefined, 'rss-feed');
    }
    setBusy(url);
    try {
      await addFeed(url, { title, lang });
      toast(`Following ${title}`, undefined, 'rss-feed');
    } catch {
      toast(`${title} didn’t answer. Try again in a moment.`, undefined, 'cloud-off');
    }
    setBusy(null);
  };
  return (
    <View style={{ marginTop: 30 }}>
      <SectionHead title="Popular feeds" sub="Sites that give their whole articles. Tap to follow." />
      {POPULAR.map((g) => (
        <View key={g.topic} style={{ marginTop: 18 }}>
          <T v="metaM" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginBottom: 10 }}>
            {g.topic}
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER }}>
            {g.feeds.map((f) => {
              const on = !!feedByUrl(f.url);
              return (
                <Tap
                  key={f.url}
                  onPress={() => void follow(f.title, f.url, f.lang)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on, busy: busy === f.url }}
                  accessibilityLabel={f.title}
                  scale={0.95}
                  style={{ minHeight: 40, borderRadius: R.pill, paddingLeft: 11, paddingRight: 15, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: on ? C.ink : C.card, borderWidth: on ? 0 : 1, borderColor: C.outline }}>
                  {busy === f.url ? <ActivityIndicator size="small" color={on ? C.onInk : C.ink} /> : <Icon name={on ? 'check' : 'add'} size={18} color={on ? C.onInk : C.ink} />}
                  <T v="control" color={on ? C.onInk : C.ink}>
                    {f.title}
                  </T>
                </Tap>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}
