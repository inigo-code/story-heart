import type { BookTone } from '@/ui/theme';
import { TONES } from '@/ui/theme';

// A first, hand-picked shelf of the free library: real public-domain and nationalised books, with facts checked
// against their sources. Milestones 3 and 4 replace this with the catalogue built by script (PLAN.md section 5), and
// downloads; until then these power the home and the library so a first day is never empty.
//
// English covers are Standard Ebooks' (public domain), loaded from their site; with no connection the app prints its
// own cover instead, as it does for every Tamil book.

export type Lang = 'ta' | 'en';

export type Book = {
  id: string;
  title: string;
  /** A Tamil title spelled in Latin letters, for the book page and search. */
  roman?: string;
  author: string;
  authorRoman?: string;
  lang: Lang;
  year?: string;
  /** How the book is divided, as its own pages say: "5 parts", "12 stories". */
  parts: string;
  about: string;
  kind: string;
  source: string;
  licence: string;
  tone: BookTone;
  cover?: string;
  /** A free recorded audiobook exists (LibriVox). Every book can also be read aloud by the phone. */
  audiobook?: boolean;
};

const SE = 'https://standardebooks.org/images/covers/';

export const BOOKS: Book[] = [
  {
    id: 'ponniyin-selvan',
    title: 'பொன்னியின் செல்வன்',
    roman: 'Ponniyin Selvan',
    author: 'கல்கி',
    authorRoman: 'Kalki',
    lang: 'ta',
    year: '1950–54',
    parts: '5 parts',
    about: 'The young Chola prince Arulmozhivarman, the later Rajaraja Chola, in a sweeping tale of court intrigue, spies and loyalty.',
    kind: 'Historical novel',
    source: 'Tamil Wikisource',
    licence: 'Nationalised',
    tone: TONES.madder,
  },
  {
    id: 'sivagamiyin-sabatham',
    title: 'சிவகாமியின் சபதம்',
    roman: 'Sivagamiyin Sabatham',
    author: 'கல்கி',
    authorRoman: 'Kalki',
    lang: 'ta',
    year: '1944–46',
    parts: '4 parts',
    about: 'A historical novel of the Pallava kingdom, in the time of Mahendravarman and Narasimhavarman.',
    kind: 'Historical novel',
    source: 'Tamil Wikisource',
    licence: 'Nationalised',
    tone: TONES.indigo,
  },
  {
    id: 'parthiban-kanavu',
    title: 'பார்த்திபன் கனவு',
    roman: 'Parthiban Kanavu',
    author: 'கல்கி',
    authorRoman: 'Kalki',
    lang: 'ta',
    year: '1941–43',
    parts: '3 parts',
    about: 'The dream of the Chola king Parthiban, and his son Vikraman, who carries it on under Pallava rule.',
    kind: 'Historical novel',
    source: 'Tamil Wikisource',
    licence: 'Nationalised',
    tone: TONES.leaf,
  },
  {
    id: 'bharathiyar-kavithaigal',
    title: 'பாரதியார் கவிதைகள்',
    roman: 'Bharathiyar Kavithaigal',
    author: 'பாரதியார்',
    authorRoman: 'Subramania Bharati',
    lang: 'ta',
    parts: 'Collected poems',
    about: 'The poems of Mahakavi Bharati: songs of freedom, of Kannan and of Kuyil, in the Tamil he made new.',
    kind: 'Poetry',
    source: 'Tamil Wikisource',
    licence: 'Nationalised',
    tone: TONES.turmeric,
  },
  {
    id: 'thirukkural',
    title: 'திருக்குறள்',
    roman: 'Thirukkural',
    author: 'திருவள்ளுவர்',
    authorRoman: 'Thiruvalluvar',
    lang: 'ta',
    parts: '133 chapters',
    about: '1,330 couplets on virtue, wealth and love, each of them seven words long.',
    kind: 'Classic',
    source: 'Project Madurai',
    licence: 'Public domain',
    tone: TONES.leaf,
  },
  {
    id: 'silappathikaram',
    title: 'சிலப்பதிகாரம்',
    roman: 'Silappathikaram',
    author: 'இளங்கோவடிகள்',
    authorRoman: 'Ilango Adigal',
    lang: 'ta',
    parts: '30 cantos',
    about: 'The epic of the anklet: Kannagi and Kovalan, from Puhar to Madurai to the Chera land.',
    kind: 'Epic',
    source: 'Project Madurai',
    licence: 'Public domain',
    tone: TONES.indigo,
  },
  {
    id: 'pride-and-prejudice',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    lang: 'en',
    year: '1813',
    parts: '61 chapters',
    about: 'Elizabeth Bennet, her sisters, and Mr. Darcy, in the comedy of manners readers have loved for two centuries.',
    kind: 'Novel',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.madder,
    cover: SE + 'jane-austen_pride-and-prejudice/495dd49502f1fd5609a27a16f5af2f0a387accb4/cover@2x.jpg',
    audiobook: true,
  },
  {
    id: 'sherlock-holmes',
    title: 'The Adventures of Sherlock Holmes',
    author: 'Arthur Conan Doyle',
    lang: 'en',
    year: '1892',
    parts: '12 stories',
    about: 'Twelve cases for the detective of Baker Street, from A Scandal in Bohemia to The Copper Beeches.',
    kind: 'Short stories',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.indigo,
    cover: SE + 'arthur-conan-doyle_the-adventures-of-sherlock-holmes/a8e833d443c0db97e1e05312725bbf2a406f0df8/cover@2x.jpg',
    audiobook: true,
  },
  {
    id: 'gitanjali',
    title: 'Gitanjali',
    author: 'Rabindranath Tagore',
    lang: 'en',
    year: '1912',
    parts: '103 poems',
    about: 'Song offerings, in Tagore’s own English prose poems, the book that brought him the Nobel Prize.',
    kind: 'Poetry',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.turmeric,
    cover: SE + 'rabindranath-tagore_gitanjali/337bdd3d8aaf8d3700e9bfc1b9eb354fe56d718f/cover@2x.jpg',
    audiobook: true,
  },
  {
    id: 'jungle-book',
    title: 'The Jungle Book',
    author: 'Rudyard Kipling',
    lang: 'en',
    year: '1894',
    parts: '7 stories',
    about: 'Mowgli among the wolves, Rikki-tikki-tavi, and the songs of the jungle.',
    kind: 'Stories',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.leaf,
    cover: SE + 'rudyard-kipling_the-jungle-book/4d3d870b2c7a93b6d2fdb83776d22b4451cde89b/cover@2x.jpg',
    audiobook: true,
  },
  {
    id: 'alice',
    title: 'Alice’s Adventures in Wonderland',
    author: 'Lewis Carroll',
    lang: 'en',
    year: '1865',
    parts: '12 chapters',
    about: 'Down the rabbit hole, to the Mad Tea-Party and the Queen of Hearts’ croquet ground.',
    kind: 'Novel',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.madder,
    cover: SE + 'lewis-carroll_alices-adventures-in-wonderland_john-tenniel/6646aa82efefe0c673971c9df73c778c6f87d383/cover@2x.jpg',
    audiobook: true,
  },
];

export const book = (id: string) => BOOKS.find((b) => b.id === id);

export type Collection = { id: string; title: string; line: string; tone: BookTone; books: string[] };

export const COLLECTIONS: Collection[] = [
  { id: 'kalki', title: 'Kalki’s great histories', line: 'Cholas and Pallavas, in three novels', tone: TONES.madder, books: ['ponniyin-selvan', 'sivagamiyin-sabatham', 'parthiban-kanavu'] },
  { id: 'poems', title: 'Poems to keep', line: 'Bharati, Valluvar and Tagore', tone: TONES.turmeric, books: ['bharathiyar-kavithaigal', 'gitanjali', 'thirukkural'] },
  { id: 'short', title: 'Stories for short sittings', line: 'One story, one bus ride', tone: TONES.leaf, books: ['sherlock-holmes', 'jungle-book', 'alice'] },
  { id: 'classics', title: 'The Tamil classics', line: 'Two thousand years of Tamil', tone: TONES.indigo, books: ['silappathikaram', 'thirukkural'] },
];

export const collection = (id: string) => COLLECTIONS.find((c) => c.id === id);

/** What a reader can choose to see more of, at the start. */
export const INTERESTS = ['Historical novels', 'Poetry', 'Classics', 'Short stories', 'Mystery', 'Children’s books', 'Epics', 'Audiobooks', 'Podcasts'];
