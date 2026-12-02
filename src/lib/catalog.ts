import type { BookTone } from '@/ui/theme';
import { TONES } from '@/ui/theme';

// A first, hand-picked shelf of the free library: real public-domain and nationalised books for every kind of reader,
// with Tamil books as one shelf among them. Each is out of copyright in India as well as where it was written. Milestones 3 and 4 replace this with the catalogue built by script (PLAN.md section 5), and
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
  /** What it is, in the words the welcome offers ("Mystery and crime"), for picks and the library's shelves. */
  tags: string[];
  tone: BookTone;
  cover?: string;
  /** A free recorded audiobook exists (LibriVox). Every book can also be read aloud by the phone. */
  audiobook?: boolean;
};

const SE = 'https://standardebooks.org/images/covers/';

export const BOOKS: Book[] = [
  {
    id: 'pride-and-prejudice',
    tags: ['Literary fiction', 'Romance', 'Classics'],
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
    tags: ['Mystery & thriller', 'Short stories', 'Classics'],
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
    tags: ['Poetry', 'Spirituality & religion', 'Classics'],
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
    tags: ['Children’s', 'Adventure', 'Classics'],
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
    tags: ['Children’s', 'Fantasy', 'Classics'],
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
  {
    id: 'hound-of-the-baskervilles',
    tags: ['Mystery & thriller', 'Classics'],
    title: 'The Hound of the Baskervilles',
    author: 'Arthur Conan Doyle',
    lang: 'en',
    year: '1902',
    parts: '15 chapters',
    about: 'A family curse, a moor in the fog, and Holmes and Watson’s most famous case.',
    kind: 'Novel',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.leaf,
    audiobook: true,
  },
  {
    id: 'frankenstein',
    tags: ['Science fiction', 'Horror', 'Classics'],
    title: 'Frankenstein',
    author: 'Mary Shelley',
    lang: 'en',
    year: '1818',
    parts: '3 volumes',
    about: 'A young scientist makes a living being, and cannot face what he has made.',
    kind: 'Novel',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.indigo,
    audiobook: true,
  },
  {
    id: 'time-machine',
    tags: ['Science fiction', 'Adventure', 'Classics'],
    title: 'The Time Machine',
    author: 'H. G. Wells',
    lang: 'en',
    year: '1895',
    parts: 'A short novel',
    about: 'An inventor travels hundreds of thousands of years ahead, to a world split in two.',
    kind: 'Novel',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.turmeric,
    audiobook: true,
  },
  {
    id: 'treasure-island',
    tags: ['Adventure', 'Children’s', 'Classics'],
    title: 'Treasure Island',
    author: 'Robert Louis Stevenson',
    lang: 'en',
    year: '1883',
    parts: '6 parts',
    about: 'Young Jim Hawkins, a map, and Long John Silver: the pirate story every other one follows.',
    kind: 'Novel',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.madder,
    audiobook: true,
  },
  {
    id: 'jane-eyre',
    tags: ['Literary fiction', 'Romance', 'Classics'],
    title: 'Jane Eyre',
    author: 'Charlotte Brontë',
    lang: 'en',
    year: '1847',
    parts: '38 chapters',
    about: 'An orphan becomes a governess at Thornfield Hall, and will not give up herself for anyone.',
    kind: 'Novel',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.leaf,
    audiobook: true,
  },
  {
    id: 'meditations',
    tags: ['Philosophy', 'Self-help', 'Classics'],
    title: 'Meditations',
    author: 'Marcus Aurelius',
    lang: 'en',
    parts: '12 books',
    about: 'A Roman emperor’s notes to himself on duty, calm and what lies in our power.',
    kind: 'Philosophy',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.indigo,
    audiobook: true,
  },
  {
    id: 'peter-pan',
    tags: ['Children’s', 'Fantasy', 'Classics'],
    title: 'Peter Pan',
    author: 'J. M. Barrie',
    lang: 'en',
    year: '1911',
    parts: '17 chapters',
    about: 'The boy who wouldn’t grow up, Wendy, and the second star to the right.',
    kind: 'Novel',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.turmeric,
    audiobook: true,
  },
  {
    id: 'wind-in-the-willows',
    tags: ['Children’s', 'Classics'],
    title: 'The Wind in the Willows',
    author: 'Kenneth Grahame',
    lang: 'en',
    year: '1908',
    parts: '12 chapters',
    about: 'Mole, Ratty, Badger and the incorrigible Mr. Toad, on the river and the open road.',
    kind: 'Novel',
    source: 'Standard Ebooks',
    licence: 'Public domain',
    tone: TONES.leaf,
    audiobook: true,
  },
  {
    id: 'self-help',
    tags: ['Self-help', 'Biography & memoir', 'Classics'],
    title: 'Self-Help',
    author: 'Samuel Smiles',
    lang: 'en',
    year: '1859',
    parts: '13 chapters',
    about: 'The book that named the genre: how ordinary people, by work and character, made remarkable lives.',
    kind: 'Self-help',
    source: 'Project Gutenberg',
    licence: 'Public domain',
    tone: TONES.turmeric,
    audiobook: true,
  },
  {
    id: 'as-a-man-thinketh',
    tags: ['Self-help', 'Philosophy'],
    title: 'As a Man Thinketh',
    author: 'James Allen',
    lang: 'en',
    year: '1903',
    parts: '7 short essays',
    about: 'A short classic on how our thoughts shape our character, our health and our circumstances.',
    kind: 'Self-help',
    source: 'Project Gutenberg',
    licence: 'Public domain',
    tone: TONES.leaf,
    audiobook: true,
  },
  {
    id: 'ponniyin-selvan',
    tags: ['Historical fiction', 'Classics', 'Tamil literature'],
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
    tags: ['Historical fiction', 'Classics', 'Tamil literature'],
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
    tags: ['Historical fiction', 'Classics', 'Tamil literature'],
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
    tags: ['Poetry', 'Tamil literature'],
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
    tags: ['Poetry', 'Philosophy', 'Self-help', 'Classics', 'Tamil literature'],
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
    tags: ['Poetry', 'Classics', 'Tamil literature'],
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
];

export const book = (id: string) => BOOKS.find((b) => b.id === id);

export type Collection = { id: string; title: string; line: string; tone: BookTone; books: string[] };

export const COLLECTIONS: Collection[] = [
  { id: 'mysteries', title: 'Mysteries and adventures', line: 'Baker Street, the moor and the high seas', tone: TONES.indigo, books: ['sherlock-holmes', 'hound-of-the-baskervilles', 'treasure-island'] },
  { id: 'novels', title: 'Novels that last', line: 'Loved for a century and more', tone: TONES.madder, books: ['pride-and-prejudice', 'jane-eyre', 'ponniyin-selvan'] },
  { id: 'strange', title: 'Strange and wonderful', line: 'Monsters, time travel and a rabbit hole', tone: TONES.leaf, books: ['frankenstein', 'time-machine', 'alice'] },
  { id: 'young', title: 'For young readers', line: 'To read together, or alone', tone: TONES.turmeric, books: ['peter-pan', 'jungle-book', 'wind-in-the-willows'] },
  { id: 'wisdom', title: 'Words to live by', line: 'Self-help, old and older', tone: TONES.indigo, books: ['meditations', 'as-a-man-thinketh', 'self-help', 'thirukkural'] },
  { id: 'kalki', title: 'Kalki’s great histories', line: 'Cholas and Pallavas, in three Tamil novels', tone: TONES.madder, books: ['ponniyin-selvan', 'sivagamiyin-sabatham', 'parthiban-kanavu'] },
  { id: 'tamil-poems', title: 'Tamil poetry', line: 'Bharati, Valluvar and Ilango', tone: TONES.turmeric, books: ['bharathiyar-kavithaigal', 'thirukkural', 'silappathikaram'] },
];

export const collection = (id: string) => COLLECTIONS.find((c) => c.id === id);

/** What a reader can choose to see more of, at the start. Book tags use the same words. */
export const INTERESTS = [
  // Fiction
  'Literary fiction',
  'Mystery & thriller',
  'Romance',
  'Science fiction',
  'Fantasy',
  'Horror',
  'Historical fiction',
  'Adventure',
  'Classics',
  'Short stories',
  'Poetry',
  'Young adult',
  'Children’s',
  'Comics & graphic novels',
  // Non-fiction
  'Self-help',
  'Business & money',
  'Biography & memoir',
  'History',
  'Science & nature',
  'Psychology',
  'Philosophy',
  'Spirituality & religion',
  'Health & wellness',
  'True crime',
  'Travel',
  'Politics & society',
  // Also
  'Tamil literature',
  'Audiobooks',
  'Podcasts',
];

/** The welcome groups the interests under these headings, in this order. */
export const INTEREST_GROUPS: { title: string; items: string[] }[] = [
  { title: 'Fiction', items: INTERESTS.slice(0, 14) },
  { title: 'Non-fiction', items: INTERESTS.slice(14, 26) },
  { title: 'Also', items: INTERESTS.slice(26) },
];

/** Books in the reader's languages, the ones that match what they like first (and audiobooks first for listeners). */
export function picksFor(langs: Lang[], likes: string[]): Book[] {
  const listen = likes.includes('Audiobooks');
  const score = (b: Book) => b.tags.filter((t) => likes.includes(t)).length * 2 + (listen && b.audiobook ? 1 : 0);
  return BOOKS.filter((b) => langs.includes(b.lang))
    .map((b, i) => ({ b, i, s: score(b) }))
    .sort((x, y) => y.s - x.s || x.i - y.i)
    .map((x) => x.b);
}

/**
 * A free book a day: the same all day, a different one tomorrow. It comes from the books that match what the reader
 * likes, when any do, so a reader who chose mysteries isn't handed poetry.
 */
export function todaysPick(picks: Book[], likes: string[], date = new Date()): Book | undefined {
  if (!picks.length) return undefined;
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
  const matched = picks.filter((b) => b.tags.some((t) => likes.includes(t)));
  const top = (matched.length ? matched : picks).slice(0, 6);
  return top[day % top.length];
}
