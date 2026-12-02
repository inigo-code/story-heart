import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GENRES, searchShows } from '@/lib/podcasts';
import type { Show } from '@/lib/podcasts';
import { Icon, RoundButton, T } from '@/ui/parts';
import { Artwork, FollowToggle } from '@/ui/podcast';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';

// Search podcasts by name or topic (Apple's public podcast search), a moment after the reader stops typing.

export default function PodcastSearch() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ q: string; shows: Show[] } | null>(null);
  useEffect(() => {
    const term = q.trim();
    if (!term) return;
    const t = setTimeout(() => {
      searchShows(term)
        .then((shows) => setFound({ q: term, shows }))
        .catch(() => setFound({ q: term, shows: [] }));
    }, 350);
    return () => clearTimeout(t);
  }, [q]);
  const results = q.trim() && found?.q === q.trim() ? found.shows : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.page, paddingTop: insets.top + 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
        <View style={{ flex: 1, minHeight: 50, borderRadius: R.pill, backgroundColor: C.band, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <Icon name="search" size={21} color={C.ink2} />
          <TextInput
            autoFocus
            value={q}
            onChangeText={setQ}
            placeholder="Any show or topic"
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
        {!q.trim() ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {GENRES.slice(1).map((x) => (
              <Pressable key={x.id} onPress={() => setQ(x.label)} accessibilityRole="button" style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: C.outline, justifyContent: 'center' }}>
                <T v="label" style={{ fontSize: 14 }}>
                  {x.label}
                </T>
              </Pressable>
            ))}
          </View>
        ) : results ? (
          results.length ? (
            results.map((s) => (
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
            ))
          ) : (
            <T v="body" color={C.ink2}>
              Nothing found. Try other words, or check your connection.
            </T>
          )
        ) : (
          <T v="meta" color={C.ink2}>
            Searching…
          </T>
        )}
      </ScrollView>
    </View>
  );
}
