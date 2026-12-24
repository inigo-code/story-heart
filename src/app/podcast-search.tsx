import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GENRES, addFeed, moreShows, searchShows } from '@/lib/podcasts';
import type { Show } from '@/lib/podcasts';
import { tick } from '@/ui/motion';
import { Icon, RoundButton, T } from '@/ui/parts';
import { Artwork, FollowToggle } from '@/ui/podcast';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Search podcasts by name or topic, a moment after the reader stops typing: Apple's public podcast search first, then,
// beneath it as they come, the shows it left out (the Podcast Index, through the app's own server).

export default function PodcastSearch() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // Opened from the main search with its words, it searches for them at once.
  const { q: asked } = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState(asked ?? '');
  const [found, setFound] = useState<{ q: string; shows: Show[]; more?: Show[]; failed?: boolean } | null>(null);
  useEffect(() => {
    const term = q.trim();
    if (!term || /^(https?:\/\/|feed:|podcast:)/i.test(term)) return;
    let left = false;
    const t = setTimeout(async () => {
      let failed = false;
      const shows = await searchShows(term).catch(() => ((failed = true), [] as Show[]));
      if (left) return;
      setFound({ q: term, shows, failed });
      const more = await moreShows(term, shows);
      if (!left) setFound({ q: term, shows, more, failed: failed && !more.length });
    }, 350);
    return () => {
      left = true;
      clearTimeout(t);
    };
  }, [q]);
  // A link pasted in: a show's own RSS feed (a private one too) is added and followed.
  const link = /^(https?:\/\/|feed:|podcast:|pcast:|itpc:)\S+$|^\S+\.\S+\/\S*(rss|feed|xml|podcast)\S*$/i.test(q.trim());
  const [adding, setAdding] = useState(false);
  const add = () => {
    if (adding) return;
    tick();
    setAdding(true);
    addFeed(q.trim())
      .then((id) => {
        toast('Added. It’s with your podcasts.', undefined, 'podcasts');
        router.replace(`/show/${id}`);
      })
      .catch(() => toast('That link isn’t a podcast feed, or it can’t be reached.', undefined, 'link-off'))
      .finally(() => setAdding(false));
  };
  const results = q.trim() && !link && found?.q === q.trim() ? found.shows : null;
  const failed = !!results && !!found?.failed;
  const more = results ? found?.more : undefined;
  const row = (s: Show) => (
    <Pressable key={s.id} onPress={() => router.push(`/show/${s.id}`)} accessibilityRole="link" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, backgroundColor: pressed ? C.press : 'transparent' })}>
      <Artwork show={s} size={56} />
      <View style={{ flex: 1 }}>
        <T v="label" numberOfLines={1}>
          {s.title}
        </T>
        <T v="meta" color={C.ink2} numberOfLines={1}>
          {s.author}
        </T>
      </View>
      <FollowToggle id={s.id} />
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.page, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
        <View style={{ flex: 1, minHeight: 50, borderRadius: R.pill, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <Icon name="search" size={21} color={C.ink2} />
          <TextInput
            autoFocus
            value={q}
            onChangeText={setQ}
            placeholder="Any show, topic or RSS link"
            placeholderTextColor={C.mute}
            returnKeyType="search"
            selectionColor={C.flame}
            accessibilityLabel="Search podcasts"
            style={[{ flex: 1, ...inputFont(F.sans, 16, q), color: C.ink, paddingVertical: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
          />
        </View>
        <RoundButton name="close" label="Close" onPress={() => router.back()} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 16, paddingBottom: insets.bottom + 40 }}>
        {link ? (
          <Pressable onPress={add} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: R.card, backgroundColor: pressed ? C.press : C.card, borderWidth: 1, borderColor: C.line })}>
            <Icon name="rss-feed" size={26} />
            <View style={{ flex: 1 }}>
              <T v="label">{adding ? 'Adding…' : 'Add this show'}</T>
              <T v="meta" color={C.ink2} numberOfLines={1}>
                {q.trim()}
              </T>
            </View>
          </Pressable>
        ) : !q.trim() ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {GENRES.slice(1).map((x) => (
              <Pressable key={x.id} onPress={() => setQ(x.label)} accessibilityRole="button" style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: R.md, borderWidth: 1, borderColor: C.outline, justifyContent: 'center' }}>
                <T v="control">
                  {x.label}
                </T>
              </Pressable>
            ))}
            <T v="meta" color={C.ink2} style={{ marginTop: 18, width: '100%' }}>
              Have a show’s RSS link? Paste it above to add it. Private feeds work too.
            </T>
          </View>
        ) : results ? (
          results.length || more?.length ? (
            <>
              {results.map(row)}
              {more?.length ? (
                <T v="section" accessibilityRole="header" style={{ marginTop: results.length ? 22 : 0, marginBottom: 6 }}>
                  More shows
                </T>
              ) : null}
              {more?.map(row)}
            </>
          ) : !more ? (
            <T v="meta" color={C.ink2}>
              Searching…
            </T>
          ) : (
            <T v="body" color={C.ink2}>
              {failed ? 'No connection. Check your internet and try again; downloaded episodes still play.' : 'Nothing found. Try other words or the show’s name.'}
            </T>
          )
        ) : (
          <T v="meta" color={C.ink2}>
            Searching…
          </T>
        )}
      </ScrollView>
      {/* Solid under the phone's own buttons, so nothing scrolls beneath them (DESIGN.md: solid bars). */}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: insets.bottom, backgroundColor: C.page }} />
    </View>
  );
}
