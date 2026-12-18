import type { CoverArt } from '@/ui/cover';
import { artFor } from '@/ui/cover';

import { articleBook } from './articles';
import { mineBook } from './mybooks';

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
  translator?: string;
  lang: Lang;
  year?: string;
  /** How the book is divided, as its own pages say: "5 parts", "12 stories". */
  parts?: string;
  about: string;
  /** `about` is a summary written by machine (Project Gutenberg's catalogue says so of its own). */
  machineAbout?: boolean;
  /** The book's opening words, exactly as printed (cut with … when long). Home's hero and the book page lead with it. */
  firstLine?: string;
  kind: string;
  source: string;
  licence: string;
  /** What it is, in the words the welcome offers ("Mystery and crime"), for picks and the library's shelves. */
  tags: string[];
  /** The cover Story Heart designs for it, used when it has no art or the art can't load. */
  art: CoverArt;
  cover?: string;
  /** Where the book's EPUB downloads from (its source's own address). Books without one can't be read in the app yet. */
  epub?: string;
  /** A comic's page images, in order (its source's own addresses): downloaded together into one comic file. */
  pages?: string[];
  /** The EPUB's size in KB, when the catalogue says. */
  size?: number;
  /** A free recorded audiobook exists (LibriVox). Every book can also be read aloud by the phone. */
  audiobook?: boolean;
  /** Its LibriVox recording: id, length in seconds, sections (from librivox.json). */
  librivox?: [number, number, number];
  /** The name the reading engine is given (its kind of file shows in it), for the reader's own books. */
  file?: string;
  /** One of the reader's own books (a file, a folder's, a server's): never downloaded again, only removed. */
  mine?: boolean;
};

const SE = 'https://standardebooks.org/images/covers/';
// The hand-picked English books keep Standard Ebooks' covers (CC0 art) but download from Project Gutenberg: since
// December 2026 Standard Ebooks answers an app's download with a "Your download has started" page and a one-time token,
// not the book, and that page carries a link that bans the address that follows it for 24 hours.
// Project Gutenberg's books come from its official mirror, never www.gutenberg.org: the main site is for people
// browsing, and its terms forbid apps from fetching its book files (gutenberg.org/policy/terms_of_use.html, read
// 2026-12-03 from the Internet Archive's copy of 2026-11-16, as the site was down). The mirror serves the same files.
const PG_MIRROR = 'https://gutenberg.pglaf.org/cache/epub';
/** A Project Gutenberg book's EPUB, from its number: EPUB 3 with its pictures, or the text-only EPUB. */
export const pgEpub = (n: number, textOnly = false) => `${PG_MIRROR}/${n}/pg${n}${textOnly ? '' : '-images-3'}.epub`;
/** Over this, a book with pictures downloads as Gutenberg's text-only EPUB: a few illustrated editions run to 10 to 50 MB
 * (Treasure Island's is 49 MB), minutes on a phone's connection, where the text alone is under 1 MB. */
const PG_PICTURES_MAX_KB = 2048;
/** A hand-picked book: `plain` when its edition with pictures is over PG_PICTURES_MAX_KB (checked 2026-12-04). */
const pg = (n: number, plain = false) => pgEpub(n, plain);
/** Gutenberg's books are public domain where Story Heart offers them; the files carry the Project Gutenberg License. */
const PG_LICENCE = 'Public domain, with the Project Gutenberg License';
// Tamil Wikisource's books download from Wikisource's own EPUB export, built from the proofread page with its credits
// (ws-export.wmcloud.org, run by Wikimedia volunteers on Wikimedia Cloud).
/** A Tamil Wikisource page as an EPUB. */
export const wsEpub = (page: string) => `https://ws-export.wmcloud.org/?lang=ta&page=${encodeURIComponent(page.replace(/ /g, '_'))}&format=epub-3`;
/** The Wikisource page an export address names: the app now puts these books together itself (wikisource.ts), since the
 * export was slow and often down. The address stays the catalogue's record of where the book is. */
export function wsPageOf(url: string): string | null {
  const m = /^https:\/\/ws-export\.wmcloud\.org\/\?lang=ta&page=([^&]+)/.exec(url);
  return m ? decodeURIComponent(m[1]!).replace(/_/g, ' ') : null;
}
/** Nationalised works are free for anyone; the transcription is Wikisource's, CC BY-SA 4.0, credited in the EPUB. */
const WS_LICENCE = 'Nationalised, with Wikisource’s CC BY-SA 4.0 text';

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
    firstLine: 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.',
    kind: 'Novel',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(1342, true),
    art: { bg: '#F29FB4', fg: '#5A0F2A', kind: 'dots' },
    cover: SE + 'jane-austen_pride-and-prejudice/495dd49502f1fd5609a27a16f5af2f0a387accb4/cover@2x.jpg',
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
    firstLine: 'To Sherlock Holmes she is always the woman.',
    kind: 'Short stories',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(1661),
    art: { bg: '#1B2B5E', fg: '#F7C843', kind: 'rings' },
    cover: SE + 'arthur-conan-doyle_the-adventures-of-sherlock-holmes/a8e833d443c0db97e1e05312725bbf2a406f0df8/cover@2x.jpg',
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
    firstLine: 'Thou hast made me endless, such is thy pleasure.',
    kind: 'Poetry',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(7164),
    art: { bg: '#F6D9A8', fg: '#B23A1E', kind: 'petals' },
    cover: SE + 'rabindranath-tagore_gitanjali/337bdd3d8aaf8d3700e9bfc1b9eb354fe56d718f/cover@2x.jpg',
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
    firstLine: 'It was seven o’clock of a very warm evening in the Seeonee hills when Father Wolf woke up from his day’s rest…',
    kind: 'Stories',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(236, true),
    art: { bg: '#2F6B3B', fg: '#F6E7B0', kind: 'grid' },
    cover: SE + 'rudyard-kipling_the-jungle-book/4d3d870b2c7a93b6d2fdb83776d22b4451cde89b/cover@2x.jpg',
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
    firstLine: 'Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do…',
    kind: 'Novel',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(11),
    art: { bg: '#5B7FFF', fg: '#FFE6F0', kind: 'grid' },
    cover: SE + 'lewis-carroll_alices-adventures-in-wonderland_john-tenniel/6646aa82efefe0c673971c9df73c778c6f87d383/cover@2x.jpg',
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
    firstLine: 'Mr. Sherlock Holmes, who was usually very late in the mornings, save upon those not infrequent occasions when he was up all night, was seated at the breakfast table.',
    kind: 'Novel',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(2852),
    art: { bg: '#3A2A21', fg: '#E9A23B', kind: 'arches' },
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
    firstLine: 'You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings.',
    kind: 'Novel',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(84),
    art: { bg: '#1E7A5C', fg: '#E8F27A', kind: 'bolt' },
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
    firstLine: 'The Time Traveller (for so it will be convenient to speak of him) was expounding a recondite matter to us.',
    kind: 'Novel',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(35),
    art: { bg: '#F2B705', fg: '#1D1D1F', kind: 'stripes' },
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
    firstLine: 'Squire Trelawney, Dr. Livesey, and the rest of these gentlemen having asked me to write down the whole particulars about Treasure Island…',
    kind: 'Novel',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(120, true),
    art: { bg: '#0F8B8D', fg: '#FFE29A', kind: 'waves' },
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
    firstLine: 'There was no possibility of taking a walk that day.',
    kind: 'Novel',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(1260, true),
    art: { bg: '#B8322A', fg: '#FFD9B8', kind: 'arches' },
  },
  {
    id: 'meditations',
    tags: ['Philosophy', 'Self-help', 'Classics'],
    title: 'Meditations',
    author: 'Marcus Aurelius',
    lang: 'en',
    parts: '12 books',
    about: 'A Roman emperor’s notes to himself on duty, calm and what lies in our power.',
    firstLine: 'From my grandfather Verus I learned good morals and the government of my temper.',
    kind: 'Philosophy',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(2680),
    art: { bg: '#2E2E38', fg: '#F06A43', kind: 'sun' },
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
    firstLine: 'All children, except one, grow up.',
    kind: 'Novel',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(16),
    art: { bg: '#7FB8E6', fg: '#0E2A47', kind: 'dots' },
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
    firstLine: 'The Mole had been working very hard all the morning, spring-cleaning his little home.',
    kind: 'Novel',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(289),
    art: { bg: '#4E7A3A', fg: '#F3E7B3', kind: 'waves' },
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
    firstLine: '“Heaven helps those who help themselves” is a well-tried maxim, embodying in a small compass the results of vast human experience.',
    kind: 'Self-help',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(935),
    art: { bg: '#F5B700', fg: '#1B1B1B', kind: 'rings' },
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
    firstLine: 'The aphorism, “As a man thinketh in his heart so is he,” not only embraces the whole of a man’s being, but is so comprehensive as to reach out to every condition and circumstance of his life.',
    kind: 'Self-help',
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    epub: pg(4507),
    art: { bg: '#1F6E8C', fg: '#FFE8C2', kind: 'sun' },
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
    firstLine: 'ஆதி அந்தமில்லாத கால வெள்ளத்தில் கற்பனை ஓடத்தில் ஏறி, நம்முடன் சிறிது நேரம் பிரயாணம் செய்யுமாறு நேயர்களை அழைக்கிறோம்.',
    kind: 'Historical novel',
    source: 'Tamil Wikisource',
    licence: WS_LICENCE,
    epub: wsEpub('பொன்னியின் செல்வன்'),
    art: { bg: '#E0592A', fg: '#FFF0D0', kind: 'sun' },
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
    licence: WS_LICENCE,
    epub: wsEpub('சிவகாமியின் சபதம்'),
    art: { bg: '#1D3FBB', fg: '#FFD23F', kind: 'arches' },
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
    licence: WS_LICENCE,
    epub: wsEpub('பார்த்திபன் கனவு'),
    art: { bg: '#0E8F7E', fg: '#FFF1C9', kind: 'stripes' },
  },
  {
    id: 'kannan-pattu',
    tags: ['Poetry', 'Spirituality & religion', 'Tamil literature'],
    title: 'கண்ணன் பாட்டு',
    roman: 'Kannan Pattu',
    author: 'பாரதியார்',
    authorRoman: 'Subramania Bharati',
    lang: 'ta',
    year: '1917',
    parts: 'Songs',
    about: 'Mahakavi Bharati’s songs to Kannan, who is by turns his friend, mother, servant, king, child, guru and lover, in the Tamil he made new.',
    kind: 'Poetry',
    source: 'Tamil Wikisource',
    licence: WS_LICENCE,
    epub: wsEpub('கண்ணன் பாட்டு'),
    art: { bg: '#7A2E8E', fg: '#FFD166', kind: 'rings' },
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
    firstLine: 'அகர முதல எழுத்தெல்லாம் ஆதி பகவன் முதற்றே உலகு.',
    kind: 'Classic',
    source: 'Tamil Wikisource',
    licence: 'Public domain, with Wikisource’s CC BY-SA 4.0 text',
    epub: wsEpub('திருக்குறள், மூலம்'),
    art: { bg: '#2F6B3B', fg: '#F6E7B0', kind: 'grid' },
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
    source: 'Tamil Wikisource',
    licence: 'Public domain, with Wikisource’s CC BY-SA 4.0 text',
    epub: wsEpub('சிலப்பதிகாரம்'),
    art: { bg: '#B23A48', fg: '#FFE3C4', kind: 'petals' },
  },
];

// LibriVox's recordings of the library's books (tools/library/make_librivox.py): `pg:<number>` or `id:<hand-picked id>`.
const LIBRIVOX = (require('./librivox.json') as { books: Record<string, [number, number, number]> }).books;
for (const b of BOOKS) {
  const lv = LIBRIVOX[`id:${b.id}`];
  if (lv) {
    b.librivox = lv;
    b.audiobook = true;
  }
}

// The English library: Project Gutenberg's most read books that are out of copyright in India and the EU as well as
// the US, built by tools/library/make_gutenberg.py into gutenberg.json and loaded the first time it's needed. The
// hand-picked books above lead; a Gutenberg book that is one of them is left out.

type GutenbergRow = [number, string, string, string, string, number[], string, number, number];
type GutenbergData = { made: string; cutoff: number; tags: string[]; books: GutenbergRow[] };

// The same book by title (give or take a leading article) and the author's last name ("Mary Shelley" is Gutenberg's
// "Mary Wollstonecraft Shelley").
const sameBook = (title: string, author: string) =>
  `${title.toLowerCase().replace(/^(the|a|an)\s+/, '').replace(/[^a-z0-9]/g, '')}|${(author.split(/\s+and\s+/)[0]!.trim().split(/\s+/).pop() ?? '').toLowerCase().replace(/[^a-z]/g, '')}`;

let gutenbergCache: { list: Book[]; byId: Map<string, Book> } | null = null;

function pgBook(data: GutenbergData, [n, title, author, translator, kind, tags, about, size, plain]: GutenbergRow): Book {
  const id = `pg-${n}`;
  return {
    id,
    title,
    author,
    translator: translator || undefined,
    lang: 'en',
    about,
    machineAbout: !!about,
    kind,
    source: 'Project Gutenberg',
    licence: PG_LICENCE,
    tags: tags.map((t) => data.tags[t]!),
    art: artFor(id),
    epub: pgEpub(n, !!plain || size > PG_PICTURES_MAX_KB),
    // The text-only file's size isn't in the list, so a book switched to it shows none.
    size: plain || size <= PG_PICTURES_MAX_KB ? size : undefined,
    librivox: LIBRIVOX[`pg:${n}`],
    audiobook: !!LIBRIVOX[`pg:${n}`],
  };
}

function gutenberg() {
  if (gutenbergCache) return gutenbergCache;
  const data = require('./gutenberg.json') as GutenbergData;
  const picked = new Set(BOOKS.map((b) => sameBook(b.title, b.author)));
  const list = data.books.filter((r) => !picked.has(sameBook(r[1], r[2]))).map((r) => pgBook(data, r));
  gutenbergCache = { list, byId: new Map(list.map((b) => [b.id, b])) };
  return gutenbergCache;
}

// The Tamil library: Tamil Wikisource's proofread nationalised books, built by tools/library/make_tamil.py into
// tamil.json. A row: page id, the Wikisource page (what the EPUB is made from), author, kind, tags, year, printed
// pages, validated (1) or proofread (0), and the title (the page's name without an edition's publisher).

type TamilRow = [number, string, string, string, number[], string, number, number, string];
type TamilData = { made: string; tags: string[]; books: TamilRow[] };

const KIND_PHRASE: Record<string, string> = {
  'Short stories': 'Short stories',
  Novel: 'A novel',
  'Historical novel': 'A historical novel',
  Poetry: 'Poems',
  'Children’s book': 'A book for children',
  Speeches: 'Speeches',
  Biography: 'A life',
  Letters: 'Letters',
  Play: 'A play',
  Essays: 'Essays',
};

let tamilCache: { list: Book[]; byId: Map<string, Book> } | null = null;

function taBook(data: TamilData, [n, page, author, kind, tags, year, pages, , title]: TamilRow): Book {
  const id = `ta-${n}`;
  return {
    id,
    title,
    author,
    lang: 'ta',
    year: year || undefined,
    parts: pages ? `${pages} pages in print` : undefined,
    about: `${KIND_PHRASE[kind] ?? 'A book'} by ${author}${year ? `, from ${year}` : ''}, nationalised by the Government of Tamil Nadu and proofread by volunteers on Tamil Wikisource.`,
    kind: kind === 'Book' ? 'Non-fiction' : kind,
    source: 'Tamil Wikisource',
    licence: WS_LICENCE,
    tags: tags.map((t) => data.tags[t]!),
    art: artFor(id),
    epub: wsEpub(page),
  };
}

function tamil() {
  if (tamilCache) return tamilCache;
  const data = require('./tamil.json') as TamilData;
  const picked = new Set(BOOKS.filter((b) => b.lang === 'ta').map((b) => b.title));
  const list = data.books.filter((r) => !picked.has(r[8])).map((r) => taBook(data, r));
  tamilCache = { list, byId: new Map(list.map((b) => [b.id, b])) };
  return tamilCache;
}

/** The Tamil library from Tamil Wikisource, validated books first. */
export const tamilBooks = (): Book[] => tamil().list;

// Modern Tamil books from FreeTamilEbooks.com (the Kaniyam Foundation), which their writers put under Creative Commons,
// built by tools/library/make_freetamil.py into freetamil.json. Only CC BY, CC BY-SA, CC BY-ND and public domain, read
// from each EPUB: NonCommercial books are left out, as Story Heart sells an optional Premium. Each EPUB and cover
// downloads from the Internet Archive, where the site keeps them. A row: the site's id, title, author, kind, tags, year
// it was published there, the Internet Archive item, its EPUB, licence code and version, size in KB, cover file ('' for
// none), and the site's few lines about it.

type FtRow = [number, string, string, string, number[], string, string, string, string, string, number, string, string];
type FtData = { made: string; tags: string[]; licences: Record<string, string>; books: FtRow[] };

const IA_FILES = 'https://archive.org/download';
let ftCache: { list: Book[]; byId: Map<string, Book> } | null = null;

function ftBook(data: FtData, [n, title, author, kind, tags, year, item, epub, code, ver, size, cover, about]: FtRow): Book {
  const id = `ft-${n}`;
  const name = data.licences[code] ?? code;
  return {
    id,
    title,
    author,
    lang: 'ta',
    year: year || undefined,
    about: about || `${KIND_PHRASE[kind] ?? 'A book'} by ${author}, published free under ${code === 'pd' ? 'no copyright' : 'a Creative Commons licence'} by FreeTamilEbooks.com.`,
    kind: kind === 'Book' ? 'Non-fiction' : kind,
    source: 'FreeTamilEbooks.com',
    licence: `${name}${ver && code !== 'pd' ? ` ${ver}` : ''}, ${author}, FreeTamilEbooks.com`,
    tags: tags.map((t) => data.tags[t]!),
    art: artFor(id),
    cover: cover ? `${IA_FILES}/${item}/${cover}` : undefined,
    epub: `${IA_FILES}/${item}/${encodeURIComponent(epub)}`,
    size: size || undefined,
  };
}

function freeTamil() {
  if (ftCache) return ftCache;
  const data = require('./freetamil.json') as FtData;
  // A book already offered (hand-picked, or from Wikisource) isn't offered twice. By its title alone, spaces and
  // marks aside: the two sources write an author differently ("அறிஞர் அண்ணா", "அண்ணாதுரை"; "ரா.சீனிவாசன்", "ரா. சீனிவாசன்").
  const key = (t: string) => t.replace(/[\s.\-–—:,!?()‘’'"]+/g, '');
  const offered = new Set([...BOOKS.filter((b) => b.lang === 'ta'), ...tamil().list].map((b) => key(b.title)));
  const list = data.books.filter((r) => !offered.has(key(r[1]))).map((r) => ftBook(data, r));
  ftCache = { list, byId: new Map(list.map((b) => [b.id, b])) };
  return ftCache;
}

/** Modern Tamil books from FreeTamilEbooks.com, newest first. */
export const freeTamilBooks = (): Book[] => freeTamil().list;

// The free comic: Pepper&Carrot, David Revoy's webcomic, in English and Tamil, built by tools/library/make_peppercarrot.py
// into peppercarrot.json. CC BY 4.0: free to share with its credit, which each episode's page and its last page give.
// An episode's pages download from peppercarrot.com when it's opened, into one comic file.

type PcEpisode = { n: number; dir: string; title: string; date: string; pages: string[]; cover: string; langs: Partial<Record<Lang, string>> };
type PcData = { made: string; site: string; translators: Partial<Record<Lang, string[]>>; episodes: PcEpisode[] };

let pcCache: { list: Book[]; byId: Map<string, Book> } | null = null;

function pepperCarrot() {
  if (pcCache) return pcCache;
  const data = require('./peppercarrot.json') as PcData;
  const list: Book[] = [];
  for (const lang of ['en', 'ta'] as const) {
    const by = data.translators[lang]?.join(', ');
    for (const ep of data.episodes) {
      const title = ep.langs[lang];
      if (!title) continue;
      const id = `pc-${lang}-${ep.n}`;
      const base = `${data.site}/0_sources/${ep.dir}/low-res/${lang}_`;
      list.push({
        id,
        title: `Pepper&Carrot ${ep.n}: ${title}`,
        author: 'David Revoy',
        translator: lang === 'en' ? undefined : by,
        lang,
        year: ep.date.slice(0, 4) || undefined,
        parts: `Episode ${ep.n}, ${ep.pages.length} pages`,
        about: `Pepper is a young witch and Carrot her cat, in the magical world of Hereva. Episode ${ep.n} of David Revoy’s webcomic, free for anyone to read and share.`,
        kind: 'Comic',
        source: 'Pepper&Carrot',
        licence: `CC BY 4.0, by David Revoy${lang === 'en' ? '' : `, translated by ${by}`}, www.peppercarrot.com`,
        tags: ['Comics & graphic novels', 'Fantasy'],
        art: artFor(id),
        cover: base + ep.cover,
        pages: ep.pages.map((p) => base + p),
        file: `${id}.cbt`,
      });
    }
  }
  pcCache = { list, byId: new Map(list.map((b) => [b.id, b])) };
  return pcCache;
}

/** The free comics, English episodes first. */
export const comicBooks = (): Book[] => pepperCarrot().list;

/** A book can be read in the app: it has an EPUB, a comic's pages, or it's the reader's own. */
export const canRead = (b: Book) => !!(b.epub || b.pages?.length || b.mine);

/** Load the libraries while nothing else is happening, well after the app has opened and one at a time, so the first
 * visit to the Library or search doesn't wait for them (about 0.15 s each on an emulator, more on a slow phone) and
 * the start never does. */
export function warmLibrary(): () => void {
  const ts = [setTimeout(gutenberg, 8000), setTimeout(tamil, 10000), setTimeout(freeTamil, 12000)];
  return () => ts.forEach(clearTimeout);
}

// One library book found by its id without building its whole library, for the covers, the Continue card and the
// player at start (a diary of a few books shouldn't wait for five thousand).
const oneBook = new Map<string, Book | undefined>();

function libraryBook(id: string): Book | undefined {
  const lib = id.startsWith('pg-') ? gutenbergCache : id.startsWith('ta-') ? tamilCache : id.startsWith('ft-') ? ftCache : id.startsWith('pc-') ? pcCache : undefined;
  if (lib) return lib.byId.get(id);
  if (id.startsWith('pc-')) return pepperCarrot().byId.get(id);
  if (oneBook.has(id)) return oneBook.get(id);
  const n = Number(id.slice(3));
  let found: Book | undefined;
  if (id.startsWith('pg-')) {
    const data = require('./gutenberg.json') as GutenbergData;
    const row = data.books.find((r) => r[0] === n);
    found = row && pgBook(data, row);
  } else if (id.startsWith('ta-')) {
    const data = require('./tamil.json') as TamilData;
    const row = data.books.find((r) => r[0] === n);
    found = row && taBook(data, row);
  } else if (id.startsWith('ft-')) {
    const data = require('./freetamil.json') as FtData;
    const row = data.books.find((r) => r[0] === n);
    found = row && ftBook(data, row);
  }
  oneBook.set(id, found);
  return found;
}

/** A free book's designed cover, without loading its library: a library book's is drawn from its id. */
export function freeArt(id: string): CoverArt | undefined {
  if (/^(pg|ta|ft|pc)-/.test(id)) return artFor(id);
  return book(id)?.art;
}

/** The English library from Project Gutenberg, most read first. */
export const gutenbergBooks = (): Book[] => gutenberg().list;

/** Every free book: the hand-picked ones, then the comics, the English library and the two Tamil ones. */
// Every free book, made once: the lists are fixed for the app's life, and Library, Search and the shelves ask for it at
// each draw (a new array of thousands each time).
let everyBook: Book[] | null = null;
export const allBooks = (): Book[] => (everyBook ??= [...BOOKS, ...pepperCarrot().list, ...gutenberg().list, ...tamil().list, ...freeTamil().list]);

let inLangs: { key: string; list: Book[] } | null = null;
/** The free library in the reader's languages: with Tamil books turned off (You → Languages) it is English only. */
export function booksIn(langs: readonly Lang[]): Book[] {
  const key = langs.join();
  if (inLangs?.key !== key) inLangs = { key, list: allBooks().filter((b) => langs.includes(b.lang)) };
  return inLangs.list;
}

type Part = { n: number; ids: string[] };
let counted: { total: number; gutenberg: Part; audio: Part; tamil: Part; comics: Part } | null = null;
/** How many free books, in all and by where they come from or what they are, each with its first three books (the
 * hand-picked ones first) for the covers on Library's cards. */
export function libraryCounts() {
  if (counted) return counted;
  const all = allBooks();
  const part = (): Part => ({ n: 0, ids: [] });
  const gutenberg = part();
  const audio = part();
  const tamil = part();
  const comics = part();
  const add = (p: Part, b: Book) => {
    p.n++;
    if (p.ids.length < 3) p.ids.push(b.id);
  };
  for (const b of all) {
    if (b.id.startsWith('pg-')) add(gutenberg, b);
    if (b.audiobook) add(audio, b);
    if (b.lang === 'ta') add(tamil, b);
    if (b.tags.includes('Comics & graphic novels')) add(comics, b);
  }
  counted = { total: all.length, gutenberg, audio, tamil, comics };
  return counted;
}

export const book = (id: string): Book | undefined =>
  id.startsWith('my-') ? mineBook(id) : id.startsWith('ar-') ? articleBook(id) : (BOOKS.find((b) => b.id === id) ?? libraryBook(id));

export type Collection = { id: string; title: string; line: string; books: string[] };

export const COLLECTIONS: Collection[] = [
  { id: 'mysteries', title: 'Mysteries and adventures', line: 'Baker Street, the moor and the high seas', books: ['sherlock-holmes', 'hound-of-the-baskervilles', 'treasure-island', 'pg-244', 'pg-2097', 'pg-155', 'pg-204', 'pg-558', 'pg-103'] },
  { id: 'novels', title: 'Novels that last', line: 'Loved for a century and more', books: ['pride-and-prejudice', 'jane-eyre', 'ponniyin-selvan', 'pg-1400', 'pg-768', 'pg-145', 'pg-1399', 'pg-2554', 'pg-37106'] },
  { id: 'strange', title: 'Strange and wonderful', line: 'Monsters, time travel and a rabbit hole', books: ['frankenstein', 'time-machine', 'alice', 'pg-43', 'pg-345', 'pg-36', 'pg-5230', 'pg-174', 'pg-829'] },
  { id: 'young', title: 'For young readers', line: 'To read together, or alone', books: ['peter-pan', 'jungle-book', 'wind-in-the-willows', 'pg-55', 'pg-113', 'pg-45', 'pg-271', 'pg-1874', 'pg-12'] },
  { id: 'wisdom', title: 'Words to live by', line: 'Self-help, old and older', books: ['meditations', 'as-a-man-thinketh', 'self-help', 'thirukkural', 'pg-45109', 'pg-58585', 'pg-205', 'pg-2944', 'pg-10661'] },
  { id: 'kalki', title: 'Kalki’s great novels', line: 'Cholas and Pallavas, and the years of freedom', books: ['ponniyin-selvan', 'sivagamiyin-sabatham', 'parthiban-kanavu', 'ft-7214', 'ft-13847', 'ft-13859', 'ft-8154', 'ft-7850', 'ft-7739'] },
  { id: 'tamil-poems', title: 'Tamil poetry', line: 'Valluvar, Ilango, Bharati and Bharathidasan', books: ['kannan-pattu', 'thirukkural', 'silappathikaram', 'ta-958', 'ft-8041', 'ft-8066', 'ta-1562', 'ta-3537', 'ta-405627'] },
];

/** How many of a collection's books have a free recording, without loading the libraries the rest come from (Home
 * shows it on each collection's card at start). */
export function heardIn(c: Collection): number {
  return c.books.filter((id) => (id.startsWith('pg-') ? !!LIBRIVOX[`pg:${id.slice(3)}`] : !/^(ta|ft|pc)-/.test(id) && !!BOOKS.find((b) => b.id === id)?.audiobook)).length;
}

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
  const lined = picks.filter((b) => b.firstLine);
  const matched = lined.filter((b) => b.tags.some((t) => likes.includes(t)));
  const top = (matched.length ? matched : lined.length ? lined : picks).slice(0, 6);
  return top[day % top.length];
}
