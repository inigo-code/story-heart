import { View } from 'react-native';

import { Rise } from '@/ui/motion';
import { Icon, Page, T } from '@/ui/parts';
import type { IconName } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';

// The one place for where things come from and how they're kept: the other pages stay free of notes.
const CREDITS: [IconName, string, string][] = [
  ['menu-book', 'Free books', 'Every book in the library is free to read and keep: public domain, nationalised, or shared by its writer under Creative Commons. From Project Gutenberg, Standard Ebooks, Tamil Wikisource, FreeTamilEbooks.com, Pepper&Carrot, MiniFantasyTheater, Mimi & Eunice, Pratham Books’ StoryWeaver and Book Dash, First Woman and seven science books from NASA, Little Nemo and Krazy Kat from Wikimedia Commons, and other old American comics kept by the Internet Archive, from before 1931 or whose copyright was never renewed. Each book’s page shows its source and licence.'],
  ['auto-stories', 'Picture books', 'Stories from Pratham Books’ StoryWeaver and from Book Dash (www.bookdash.org), shared under CC BY 4.0, set out again for the phone with covers made from their own pictures. Each book’s last page names everyone who made it.'],
  ['image', 'Painted covers', 'Many classics wear a famous painting: covers made by Standard Ebooks and given to the public domain. Each book’s page names its painting and, where known, its painter. Every other cover is designed by Story Heart.'],
  ['headphones', 'Free audiobooks', 'Read by LibriVox volunteers, public domain.'],
  ['podcasts', 'Podcasts', 'Charts and search from Apple Podcasts, with more shows from the Podcast Index. Episodes come from each show’s own feed.'],
  ['library-add', 'Books you add', 'Details and covers from Open Library and Google Books. Barcodes are read by ZXing (Apache licence), on the phone.'],
  ['person', 'Writers’ photos', 'From Wikimedia Commons, through Wikipedia, each under its own free licence, and from Open Library. Tap a favourite writer on your page to see who took theirs.'],
  ['format-quote', 'StoryLines', 'Lines from the English and Tamil Wikiquote (wikiquote.org), used under CC BY-SA 4.0. Lines from books still in copyright are short quotations, each with its book and writer. Covers of books outside the library from Open Library.'],
  ['translate', 'Look up', 'Open English WordNet, and Wiktionary (CC BY-SA).'],
  ['auto-stories', 'Reading', 'foliate-js by John Factotum, MIT licence. Fonts under the SIL Open Font Licence: Newsreader, Inter, Noto Tamil, Bricolage Grotesque, DM Sans, Atkinson Hyperlegible by the Braille Institute, EB Garamond, Literata, Bitter and Mukta Malar. Icons: Solar by 480 Design, CC BY 4.0.'],
  ['local-fire-department', 'Sudar', 'Painted for Story Heart with Canva’s AI, and made sharper with Real-ESRGAN (BSD licence).'],
  ['auto-awesome', 'The badges', 'Award shields drawn for Story Heart, numbers in Inter (OFL).'],
  ['lock', 'Your privacy', 'Your email is used only to sign in. Friends see only what you share. Stats, recaps and pictures to share are made on the phone. Nothing is sold, and there are no ads or tracking.'],
];

// Credits: where everything comes from, and how the reader's things are kept (from About).

export default function Credits() {
  return (
    <Page title="Credits">
      <Rise i={0} style={{ paddingHorizontal: GUTTER, gap: 10, marginTop: 6 }}>
        {CREDITS.map(([icon, head, line]) => (
          <View key={head} style={{ flexDirection: 'row', gap: 14, padding: 16, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
            <View style={{ width: 36, height: 36, borderRadius: R.pill, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={icon} size={19} color={C.ink2} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <T v="label">{head}</T>
              <T v="meta" color={C.ink2}>
                {line}
              </T>
            </View>
          </View>
        ))}
      </Rise>
    </Page>
  );
}
