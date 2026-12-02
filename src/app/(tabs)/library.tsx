import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Cover } from '@/ui/cover';
import { Empty, IconButton, SectionHead, T, TabPage } from '@/ui/parts';
import { GUTTER, K, R, TONES } from '@/ui/theme';
import { toast } from '@/ui/toast';

// The free library: public-domain and openly licensed books and audiobooks, in English and Tamil. Milestone 3 brings
// the English sources, milestone 4 the Tamil ones; every book shows its source and licence, and none is ever behind
// Premium. The covers here are printed ones, shown as a preview of what the shelf will hold.

type Lang = 'Tamil' | 'English';

const PREVIEW: Record<Lang, { title: string; author: string; tone: keyof typeof TONES }[]> = {
  Tamil: [
    { title: 'பொன்னியின் செல்வன்', author: 'கல்கி', tone: 'madder' },
    { title: 'சிவகாமியின் சபதம்', author: 'கல்கி', tone: 'indigo' },
    { title: 'பாரதியார் கவிதைகள்', author: 'பாரதியார்', tone: 'leaf' },
    { title: 'திருக்குறள்', author: 'திருவள்ளுவர்', tone: 'turmeric' },
  ],
  English: [
    { title: 'Gitanjali', author: 'Rabindranath Tagore', tone: 'turmeric' },
    { title: 'The Jungle Book', author: 'Rudyard Kipling', tone: 'leaf' },
    { title: 'Pride and Prejudice', author: 'Jane Austen', tone: 'madder' },
    { title: 'The Adventures of Sherlock Holmes', author: 'Arthur Conan Doyle', tone: 'indigo' },
  ],
};

export default function Library() {
  const [lang, setLang] = useState<Lang>('Tamil');
  const soon = () => toast('Coming in the next update', undefined, 'local-library');
  return (
    <TabPage title="Library" actions={<IconButton name="search" label="Search free books" onPress={soon} />}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: K.card, borderRadius: R.pill, padding: 4, borderWidth: 1, borderColor: K.hair }}>
        {(['Tamil', 'English'] as Lang[]).map((l) => {
          const on = l === lang;
          return (
            <Pressable
              key={l}
              onPress={() => setLang(l)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={{ flex: 1, height: 40, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? K.indigo : 'transparent' }}>
              <T v="label" color={on ? '#FFFFFF' : K.ink2} style={{ fontSize: 14 }}>
                {l === 'Tamil' ? 'தமிழ்' : 'English'}
              </T>
            </Pressable>
          );
        })}
      </View>
      <SectionHead title={lang === 'Tamil' ? 'Classics and nationalised books' : 'Classics'} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -GUTTER }} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 4, paddingBottom: 18, gap: 14 }}>
        {PREVIEW[lang].map((b) => (
          <View key={b.title} style={{ width: 104, gap: 8 }}>
            <Cover width={104} height={156} title={b.title} author={b.author} tone={TONES[b.tone]} />
            <T v="metaM" numberOfLines={2}>
              {b.title}
            </T>
          </View>
        ))}
      </ScrollView>
      <Empty
        title="Free to read, free to keep"
        line={
          lang === 'Tamil'
            ? 'Tamil classics and the nationalised books from Tamil Wikisource and Project Madurai, to download and read with no connection.'
            : 'Classics from Standard Ebooks and Project Gutenberg, and audiobooks read by LibriVox volunteers, to download and keep.'
        }
      />
    </TabPage>
  );
}
