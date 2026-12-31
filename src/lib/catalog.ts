import type { CoverArt } from '@/ui/cover';
import { artFor } from '@/ui/cover';

import { articleBook } from './articles';
import { realCover } from './covers';
import { mineBook } from './mybooks';
import nasa from './nasaBooks.json';
import { inQuiet } from './start';

// A first, hand-picked shelf of the free library: real public-domain and nationalised books for every kind of reader,
// with Tamil books as one shelf among them. Each is out of copyright in India as well as where it was written. Milestones 3 and 4 replace this with the catalogue built by script (PLAN.md section 5), and
// downloads; until then these power the home and the library so a first day is never empty.
//
// English classics have real covers where Standard Ebooks made one (covers.ts); every other book gets the app's own.

export type Lang = 'ta' | 'en';

export type Book = {
  id: string;
  title: string;
  /** A Tamil title spelled in Latin letters, for the book page and search. */
  roman?: string;
  author: string;
  authorRoman?: string;
  /** The story's name in English, under a Tamil picture book's title and found by search. */
  inEnglish?: string;
  translator?: string;
  /** A picture book's edition in the other language. Lists show a story once (booksIn); its page has a button for each. */
  other?: string;
  /** Who drew a picture book's pictures. */
  illustrator?: string;
  /** The comic it's an issue of (COMIC_SERIES in `comicSeries`): issues stand together behind one cover. */
  series?: string;
  /** How many pages a comic's file holds. */
  pageCount?: number;
  /** How much there is to read on a picture book's page, 1 (a few words) to 4. */
  level?: 1 | 2 | 3 | 4;
  /** A picture book told without words: nothing to read aloud. */
  wordless?: boolean;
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

// The hand-picked English books have Standard Ebooks' covers (CC0 art) but download from Project Gutenberg: since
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
/** NASA's own science books, set again for a phone (tools/library/make_nasa.py). */
const NASA: Book[] = nasa.books.map((b) => ({
  id: b.id,
  title: b.title,
  author: b.author,
  lang: 'en',
  year: b.year,
  parts: b.parts,
  about: b.about,
  kind: 'Science, in pictures',
  source: 'NASA',
  licence: 'NASA’s own work, free of copyright. NASA hasn’t endorsed this app',
  tags: ['Science & nature'],
  art: { bg: b.tone, fg: '#FFFFFF', kind: 'dots' },
  cover: realCover(b.id),
  epub: `${nasa.base}${b.id}.epub`,
  size: b.size,
}));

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
  ...NASA,
];

// LibriVox's recordings of the library's books (tools/library/make_librivox.py): `pg:<number>` or `id:<hand-picked id>`.
const LIBRIVOX = (require('./librivox.json') as { books: Record<string, [number, number, number]> }).books;
for (const b of BOOKS) {
  b.cover = realCover(b.id);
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

/** `list` leaves out the hand-picked books, which stand in BOOKS; `ranked` has them too, each at its own place in the
 * order of most read. */
let gutenbergCache: { list: Book[]; ranked: Book[]; byId: Map<string, Book> } | null = null;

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
    cover: realCover(id),
    epub: pgEpub(n, !!plain || size > PG_PICTURES_MAX_KB),
    // The text-only file's size isn't in the list, so a book switched to it shows none.
    size: plain || size <= PG_PICTURES_MAX_KB ? size : undefined,
    librivox: LIBRIVOX[`pg:${n}`],
    audiobook: !!LIBRIVOX[`pg:${n}`],
  };
}

// The last name of a row's first author, without the regular expressions of sameBook, which fifteen thousand rows feel.
function lastName(author: string) {
  const and = author.indexOf(' and ');
  const first = and < 0 ? author : author.slice(0, and);
  return first.slice(first.lastIndexOf(' ') + 1).toLowerCase();
}

// Made a part at a time in quiet moments (warmLibrary); whoever needs it before then has the rest made at once.
const PARTS = 6;
let made: { next: number; list: Book[]; ranked: Book[]; byId: Map<string, Book>; names: Set<string>; picked: Map<string, Book> } | null = null;

function gutenbergPart(parts = 1) {
  if (gutenbergCache) return;
  const data = require('./gutenberg.json') as GutenbergData;
  made ??= { next: 0, list: [], ranked: [], byId: new Map(), names: new Set(BOOKS.map((b) => lastName(b.author))), picked: new Map(BOOKS.map((b) => [sameBook(b.title, b.author), b])) };
  const from = made.next;
  const end = Math.min(data.books.length, from + Math.ceil(data.books.length / PARTS) * parts);
  for (let i = from; i < end; i++) {
    const row = data.books[i]!;
    const picked = made.names.has(lastName(row[2])) ? made.picked.get(sameBook(row[1], row[2])) : undefined;
    if (picked) {
      made.ranked.push(picked);
      continue;
    }
    const b = pgBook(data, row);
    made.list.push(b);
    made.ranked.push(b);
    made.byId.set(b.id, b);
  }
  made.next = end;
  if (end === data.books.length) {
    gutenbergCache = { list: made.list, ranked: made.ranked, byId: made.byId };
    made = null;
  }
}

function gutenberg() {
  if (!gutenbergCache) gutenbergPart(PARTS);
  return gutenbergCache!;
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
// from each EPUB: NonCommercial books are left out, as Story Heart sells an optional Premium. Each EPUB
// downloads from the Internet Archive, where the site keeps them; their covers come small from the app's site (covers.ts). A row: the site's id, title, author, kind, tags, year
// it was published there, the Internet Archive item, its EPUB, licence code and version, size in KB, cover file ('' for
// none), and the site's few lines about it.

type FtRow = [number, string, string, string, number[], string, string, string, string, string, number, string, string];
type FtData = { made: string; tags: string[]; licences: Record<string, string>; books: FtRow[] };

const IA_FILES = 'https://archive.org/download';
let ftCache: { list: Book[]; byId: Map<string, Book> } | null = null;

// The site names some books "Title – novel – author": the kind and the author stand under the title already.
const FT_KINDS = /^(நாவல்|சிறுவர் நாவல்|சிறுகதைகள்|சிறுகதை|சிறுகதைத் தொகுப்பு|கதைகள்|கட்டுரைகள்|கட்டுரை|கட்டுரைகள், கவிதைகள்|கவிதைகள்|குறுங்கவிதைகள்|இலக்கியம்|சங்க இலக்கியம்|வரலாறு|வாழ்க்கை வரலாறு|அறிவியல்|ஆன்மிகம்|சொற்பொழிவுகள்)$/;
function ftTitle(title: string, author: string) {
  const bare = (t: string) => t.replace(/[\s.]+/g, '');
  const parts = title.split(/\s+–\s+/);
  if (parts.length > 2 && bare(parts[parts.length - 1]!) === bare(author)) {
    parts.pop();
    if (parts.length > 1 && FT_KINDS.test(parts[parts.length - 1]!.trim())) parts.pop();
  }
  return parts.join(' – ');
}

function ftBook(data: FtData, [n, named, author, kind, tags, year, item, epub, code, ver, size, cover, about]: FtRow): Book {
  const id = `ft-${n}`;
  const title = ftTitle(named, author);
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
    cover: realCover(id) ?? (cover ? `${IA_FILES}/${item}/${cover}` : undefined),
    epub: `${IA_FILES}/${item}/${encodeURIComponent(epub)}`,
    size: size || undefined,
  };
}

function freeTamil() {
  if (ftCache) return ftCache;
  const data = require('./freetamil.json') as FtData;
  // A book already offered (hand-picked, or from Wikisource) isn't offered twice. By its title as the site gives it,
  // spaces and marks aside: the two sources write an author differently ("அறிஞர் அண்ணா", "அண்ணாதுரை"). By its bare title
  // (ftTitle) the author must be the same too, titles before the name aside ("டாக்டர். மா. இராசமாணிக்கனார்").
  const key = (t: string) => t.replace(/[\s.\-–—:,!?()‘’'"]+/g, '');
  const offered = new Map([...BOOKS.filter((b) => b.lang === 'ta'), ...tamil().list].map((b) => [key(b.title), key(b.author)]));
  const twice = (b: Book, named: string) => {
    if (offered.has(key(named))) return true;
    const by = offered.get(key(b.title));
    const own = key(b.author);
    return !!by && (by.endsWith(own) || own.endsWith(by));
  };
  const all = data.books.map((r) => ftBook(data, r));
  // The ones left out of the list are still found by id: a diary or a Little library may hold them.
  ftCache = { list: all.filter((b, i) => !twice(b, data.books[i]![1])), byId: new Map(all.map((b) => [b.id, b])) };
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
        pageCount: ep.pages.length,
        about: `Pepper is a young witch and Carrot her cat, in the magical world of Hereva. Episode ${ep.n} of David Revoy’s webcomic, free for anyone to read and share.`,
        kind: 'Comic',
        source: 'Pepper&Carrot',
        licence: `CC BY 4.0, by David Revoy${lang === 'en' ? '' : `, translated by ${by}`}, www.peppercarrot.com`,
        tags: ['Comics & graphic novels', 'Fantasy'],
        series: `pc-${lang}`,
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

// The other free comics, series by series, built by tools/library/make_comics.py into comics.json: old American comic books
// whose copyright wasn't renewed (read from the Internet Archive a page at a time), and newspaper comics and strips laid
// out for a phone and kept with the picture books' files. Only issues looked through page by page are in it.
// An issue: its number, its name on the shelf, year, and where it is: pages of the Archive's item (first, last, those left
// out), or pictures by name under the series' `base` (or by their whole address), or only a `count`, when they're in one file alone; one file there holds
// them all, when there is one, and comes first (bookFiles.ts, `fetchComic`). They carry the comics tag alone, or hundreds of issues would fill the
// shelves of books for fantasy and adventure.

type CxPages = { item: string; from: number; to: number; out?: number[]; w?: number } | { list: string[] } | { count: number };
/** The same pages in one file as well, under the series' `base`: its name and its size in KB. */
type CxFile = { cbz?: string; kb?: number };
type CxIssue = [n: number, title: string, year: string, pages: CxPages & CxFile, about?: string];
type CxSeries = { id: string; name: string; author: string; line: string; about: string; source: string; licence: string; base?: string; issues: CxIssue[] };
type CxData = { made: string; series: CxSeries[] };

let cxCache: { list: Book[]; byId: Map<string, Book> } | null = null;

function moreComics() {
  if (cxCache) return cxCache;
  const data = require('./comics.json') as CxData;
  const list = data.series.flatMap((s) =>
    s.issues.map(([n, title, year, pages, about]): Book => {
      const id = `cx-${s.id}-${n}`;
      const urls =
        'count' in pages
          ? undefined
          : 'list' in pages
          ? pages.list.map((p) => (p.startsWith('http') ? p : s.base + p))
          : Array.from({ length: pages.to - pages.from + 1 }, (_, i) => pages.from + i)
              .filter((p) => !pages.out?.includes(p))
              .map((p) => `${IA_FILES}/${pages.item}/page/n${p}_w${pages.w ?? 1200}.jpg`);
      const count = 'count' in pages ? pages.count : urls!.length;
      return {
        id,
        title,
        author: s.author,
        lang: 'en',
        year: year || undefined,
        parts: `${count} ${count === 1 ? 'page' : 'pages'}`,
        pageCount: count,
        about: about ? `${about} ${s.about}` : s.about,
        kind: 'Comic',
        source: s.source,
        licence: s.licence,
        tags: ['Comics & graphic novels'],
        series: s.id,
        art: artFor(id),
        cover: realCover(id),
        pages: urls,
        epub: pages.cbz ? s.base + pages.cbz : undefined,
        size: pages.kb,
        file: `${id}.cbt`,
      };
    }),
  );
  cxCache = { list, byId: new Map(list.map((b) => [b.id, b])) };
  return cxCache;
}

/** The free comics, Pepper&Carrot's English episodes first. */
export const comicBooks = (): Book[] => [...pepperCarrot().list, ...moreComics().list];

export type Series = { id: string; name: string; line: string; lang: Lang; issues: Book[] };
let seriesCache: Series[] | null = null;

/** The comics by series, each with its issues in order. */
export function comicSeries(langs: readonly Lang[]): Series[] {
  seriesCache ??= (() => {
    const named = new Map((require('./comics.json') as CxData).series.map((s) => [s.id, s]));
    const out = new Map<string, Series>();
    for (const b of comicBooks()) {
      const id = b.series!;
      if (!out.has(id)) out.set(id, { id, name: named.get(id)?.name ?? (b.lang === 'ta' ? 'Pepper&Carrot in Tamil' : 'Pepper&Carrot'), line: named.get(id)?.line ?? 'A young witch and her cat', lang: b.lang, issues: [] });
      out.get(id)!.issues.push(b);
    }
    return [...out.values()];
  })();
  return seriesCache.filter((s) => langs.includes(s.lang));
}

// The picture books: children's stories from Pratham Books' StoryWeaver in English and Tamil, CC BY 4.0, laid out again
// for a phone by tools/library/make_picturebooks.py, which also makes picturebooks.json and their covers (covers.ts).
// The easiest come first. Each story is in both languages: two books, each the other's `other`. Book Dash's (from South
// Africa, make_bookdash.py), the rows that name it at the end, are in English only.

type PbRow = [slug: string, lang: Lang, title: string, author: string, illustrator: string, translator: string | 0, year: string, pages: number, kb: number, publisher?: 'Book Dash'];
type PbData = { made: string; base: string; stories: Record<string, [level: 1 | 2 | 3 | 4, about: string, inTamil?: string]>; books: PbRow[] };

/** What a picture book's level says on its page. */
export const LEVELS = { 1: 'A few words a page', 2: 'A line or two a page', 3: 'A short paragraph a page', 4: 'A longer story' } as const;

const WORDLESS = new Set(['little-red-string']);

let pbCache: { list: Book[]; byId: Map<string, Book> } | null = null;

function pictureStories() {
  if (pbCache) return pbCache;
  const data = require('./picturebooks.json') as PbData;
  const english = new Map(data.books.filter((r) => r[1] === 'en').map((r) => [r[0], r[2]]));
  const list = data.books.map(([slug, lang, title, author, illustrator, translator, year, pages, size, publisher]): Book => {
    const id = `pb-${lang}-${slug}`;
    const [level, about, inTamil] = data.stories[slug]!;
    return {
      id,
      title,
      inEnglish: lang === 'ta' ? english.get(slug) : undefined,
      other: publisher ? undefined : `pb-${lang === 'ta' ? 'en' : 'ta'}-${slug}`,
      author,
      illustrator,
      translator: translator || undefined,
      lang,
      year,
      parts: `${pages} pages`,
      level,
      wordless: WORDLESS.has(slug) || undefined,
      about: lang === 'ta' && inTamil ? `${about} ${inTamil}` : about,
      kind: 'Picture book',
      source: publisher ?? 'Pratham Books’ StoryWeaver',
      licence: publisher ? 'CC BY 4.0, first published by Book Dash' : 'CC BY 4.0, © Pratham Books',
      tags: ['Picture books', 'Children’s'],
      art: artFor(id),
      cover: realCover(id),
      epub: `${data.base}${id}.epub`,
      size,
    };
  });
  pbCache = { list, byId: new Map(list.map((b) => [b.id, b])) };
  return pbCache;
}

/** A book can be read in the app: it has an EPUB, a comic's pages, or it's the reader's own. */
export const canRead = (b: Book) => !!(b.epub || b.pages?.length || b.mine);

/** Load the libraries while nothing else is happening, well after the app has opened and one at a time, so the first
 * visit to the Library or search doesn't wait for them (about 0.15 s each on an emulator, more on a slow phone) and
 * the start never does. */
export function warmLibrary(): () => void {
  // Never under a moving finger: read while a page scrolls, each is a hitch the reader feels.
  // Then what each book is found by, a tenth at a time, so Search's first letter doesn't wait for fifteen thousand.
  const TENTHS = 10;
  const words = Array.from({ length: TENTHS }, (_, i) => () => {
    const all = allBooks();
    for (let n = Math.floor((all.length * i) / TENTHS), end = Math.floor((all.length * (i + 1)) / TENTHS); n < end; n++) hayOf(all[n]!);
  });
  return inQuiet([...Array.from({ length: PARTS }, () => () => gutenbergPart()), tamil, freeTamil, ...words], 3000);
}

/** The English and Tamil libraries are made: Library can be drawn without holding the phone up. */
export const libraryReady = () => !!(gutenbergCache && tamilCache && ftCache);

/** Small letters, without accents or curly apostrophes: "bronte" finds Brontë, and "alice's" Alice’s. */
export function plainText(s: string): string {
  const t = s.toLowerCase().replace(/[‘’]/g, "'");
  return /[\u00c0-\u024f]/.test(t) ? t.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : t;
}

/** A title or a search as its words alone, without the article it begins with. */
export const wordsAlone = (s: string) => plainText(s).replace(/'/g, '').replace(/[\s.,:;!?"“”()\[\]&/–—-]+/g, ' ').trim().replace(/^(?:the|an?) (?=.)/, '');

// What a book is found by in Search, made once: made again for every book at every letter, it held the keyboard up.
const hays = new Map<string, string>();
// Its titles, its writers (each with a space after), and its kinds, as wordsAlone.
const heads = new Map<string, { titles: string[]; names: string[]; kinds: string }>();
const kindWords = new Map<string, string>();
const kindOf = (t: string) => kindWords.get(t) ?? (kindWords.set(t, wordsAlone(t)), kindWords.get(t)!);
export function hayOf(b: Book): string {
  let hay = hays.get(b.id);
  if (hay === undefined) {
    heads.set(b.id, {
      titles: [b.title, b.roman, b.inEnglish].filter(Boolean).map((t) => wordsAlone(t!)),
      names: [...b.author.split(' and '), b.authorRoman].filter(Boolean).map((a) => ` ${wordsAlone(a!)} `),
      kinds: ` ${[...b.tags, b.kind ?? '', b.audiobook ? 'audiobooks' : ''].map(kindOf).join(' ')} `,
    });
    hay = [b.title, b.roman, b.inEnglish, b.author, b.authorRoman, b.illustrator, b.translator, b.kind, b.audiobook ? 'audiobooks' : '', ...b.tags].filter(Boolean).join(' ');
    // It begins with a space, so a space before what's typed means the start of a word.
    hay = ` ${plainText(hay)}`;
    hays.set(b.id, hay);
  }
  return hay;
}

/** How near a book found is to what was typed, 0 the nearest: its title; its writer's name or last name, its kind,
 * or a title that begins with those words (the most read of them first); a title that has them, one with a word begun so;
 * a writer's name begun so; each word begun somewhere; and last the letters inside other words ("art" in "started"). `q` is the search's `wordsAlone`,
 * `words` its words as typed (`plainText`). */
export function nearness(b: Book, q: string, words: readonly string[]): number {
  const hay = hayOf(b);
  if (!q) return 0;
  const { titles, names, kinds } = heads.get(b.id)!;
  if (titles.includes(q)) return 0;
  const whole = ` ${q} `;
  // One or two letters are the start of something, not a writer's initials.
  if (q.length > 2 && q !== 'the' && (names.some((a) => a.endsWith(whole)) || kinds.includes(whole))) return 1;
  let near = 9;
  for (const t of titles) {
    const n = t.startsWith(`${q} `) ? 1 : q.length > 2 && ` ${t} `.includes(whole) ? 3 : t.startsWith(q) ? 4 : ` ${t}`.includes(` ${q}`) ? 5 : 9;
    if (n < near) near = n;
  }
  if (near < 9) return near;
  if (names.some((a) => a.includes(` ${q}`))) return 6;
  return words.every((w) => hay.includes(` ${w}`)) ? 7 : 8;
}

// One library book found by its id without building its whole library, for the covers, the Continue card and the
// player at start (a diary of a few books shouldn't wait for fifteen thousand).
const oneBook = new Map<string, Book | undefined>();

function libraryBook(id: string): Book | undefined {
  const lib = id.startsWith('pg-') ? gutenbergCache : id.startsWith('ta-') ? tamilCache : id.startsWith('ft-') ? ftCache : id.startsWith('pc-') ? pcCache : id.startsWith('cx-') ? cxCache : id.startsWith('pb-') ? pbCache : undefined;
  if (lib) return lib.byId.get(id);
  if (id.startsWith('pc-')) return pepperCarrot().byId.get(id);
  if (id.startsWith('cx-')) return moreComics().byId.get(id);
  if (id.startsWith('pb-')) return pictureStories().byId.get(id);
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
  if (/^(pg|ta|ft|pc|pb|cx)-/.test(id)) return artFor(id);
  return book(id)?.art;
}

/** The English library from Project Gutenberg, most read first. */
export const gutenbergBooks = (): Book[] => gutenberg().list;

/** Every English classic, most read first, the hand-picked ones among them (Pride and Prejudice leads). */
export const classics = (): Book[] => gutenberg().ranked;

/** Every free book: the hand-picked ones, then the comics, the English library, the two Tamil ones and the picture books
 * (last, or they would fill every children's shelf before its classics). */
// Every free book, made once: the lists are fixed for the app's life, and Library, Search and the shelves ask for it at
// each draw (a new array of thousands each time).
let everyBook: Book[] | null = null;
export const allBooks = (): Book[] => (everyBook ??= [...BOOKS, ...comicBooks(), ...gutenberg().list, ...tamil().list, ...freeTamil().list, ...pictureStories().list]);

let inLangs: { key: string; list: Book[] } | null = null;
/** The free library in the reader's languages: with Tamil books turned off (You → Languages) it is English only. A story
 * in both languages stands once, as its English book. */
export function booksIn(langs: readonly Lang[]): Book[] {
  const key = langs.join();
  if (inLangs?.key !== key) inLangs = { key, list: allBooks().filter((b) => langs.includes(b.lang) && !(b.other && b.lang === 'ta' && langs.includes('en'))) };
  return inLangs.list;
}

/** These books in one language: a story in both as its book in that one, and the rest only if they're in it. */
export function inLang(books: readonly Book[], lang: Lang): Book[] {
  return books.flatMap((b) => (b.lang === lang ? [b] : b.other ? [book(b.other)!] : []));
}

type Part = { n: number; ids: string[] };
let counted: { total: number; tamilOnly: number; tamilComics: number; gutenberg: Part; audio: Part; tamil: Part; comics: Part } | null = null;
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
  // The card counts the hand-picked classics too (its covers stay the others', as Audiobooks shows the hand-picked).
  gutenberg.n = classics().length;
  // A story in both languages is one book in the total: a picture book, or a comic's Tamil issue (all of them are in
  // English as well).
  const tamilComics = comicBooks().filter((b) => b.lang === 'ta').length;
  const twice = all.filter((b) => b.other && b.lang === 'ta').length + tamilComics;
  counted = { total: all.length - twice, tamilOnly: tamil.n - twice, tamilComics, gutenberg, audio, tamil, comics };
  return counted;
}

export const book = (id: string): Book | undefined =>
  id.startsWith('my-') ? mineBook(id) : id.startsWith('ar-') ? articleBook(id) : (BOOKS.find((b) => b.id === id) ?? libraryBook(id));

/** A Little library: up to nine books to choose between, in one language (a Tamil book may stand among English ones). */
export type Collection = { id: string; lang: Lang; title: string; line: string; books: string[] };

// In an order that mixes them (picture books and the rest by turns, no two alike near each other), so any few in a row differ: Home and Library show six at a time (todaysLibraries). In
// each, books whose designed covers share a colour stand apart, as two alike side by side read as one book twice.
export const COLLECTIONS: Collection[] = [
  { id: 'universe', lang: 'en', title: 'Earth and the universe', line: 'NASA’s own books, from city lights to black skies full of galaxies', books: ['nasa-earth-as-art', 'nasa-earth-at-night', 'nasa-hubble-focus-our-amazing-solar-system', 'nasa-hubble-focus-galaxies-through-space-and-time', 'nasa-hubble-focus-the-lives-of-stars', 'nasa-hubble-focus-strange-new-worlds', 'nasa-hubble-focus-dark-universe'] },
  { id: 'south-africa-pictures', lang: 'en', title: 'Picture books from South Africa', line: 'A picnic with a donkey, a sleepy sloth and a runaway cat', books: ['pb-en-bd-a-beautiful-day', 'pb-en-bd-sleepy-mr-sloth', 'pb-en-bd-come-back-cat', 'pb-en-bd-bathtub-safari', 'pb-en-bd-tortoise-finds-his-home', 'pb-en-bd-what-if', 'pb-en-bd-how-about-you', 'pb-en-bd-londi-the-dreaming-girl', 'pb-en-bd-i-will-help-you'] },
  { id: 'mysteries', lang: 'en', title: 'Mysteries and adventures', line: 'Baker Street, the moor and the high seas', books: ['sherlock-holmes', 'hound-of-the-baskervilles', 'treasure-island', 'pg-244', 'pg-2097', 'pg-155', 'pg-204', 'pg-558', 'pg-103'] },
  { id: 'laugh-pictures-2', lang: 'en', title: 'More picture books to laugh at', line: 'A lion on holiday and a king who can’t sleep', books: ['pb-en-lion-on-the-loose', 'pb-en-tok-tok', 'pb-en-kaakaasaurus', 'pb-en-vegetables-came-to-school', 'pb-en-boink-mystery', 'pb-en-grandpa-fish', 'pb-en-a-perfect-match', 'pb-en-lazy-mama', 'pb-en-whats-cooking'] },
  { id: 'short', lang: 'en', title: 'Short reads', line: 'Each done in under an hour', books: ['pg-7256', 'pg-11757', 'pg-1080', 'pg-1952', 'pg-1063', 'pg-41', 'pg-23218', 'pg-1065', 'pg-3174'] },
  { id: 'pictures', lang: 'en', title: 'First picture books', line: 'A big picture and a few words on every page', books: ['pb-en-moon-and-cap', 'pb-en-susheelas-kolams', 'pb-en-wild-cat', 'pb-en-my-friends', 'pb-en-kite', 'pb-en-not-afraid', 'pb-en-haircut-day', 'pb-en-angry-akku', 'pb-en-ammachis-machines'] },
  { id: 'young', lang: 'en', title: 'For young readers', line: 'To read together, or alone', books: ['peter-pan', 'jungle-book', 'wind-in-the-willows', 'pg-55', 'pg-113', 'pg-45', 'pg-271', 'pg-1874', 'pg-12'] },
  { id: 'wild-pictures', lang: 'en', title: 'Picture books from the wild', line: 'Spiders, flamingos and a cat nobody can find', books: ['pb-en-dive', 'pb-en-dance-of-the-flamingo', 'pb-en-off-to-see-spiders', 'pb-en-cat-in-the-ghat', 'pb-en-little-bird-big-mountains', 'pb-en-up-world-down-world', 'pb-en-welcome-to-the-forest', 'pb-en-seed-collecting', 'pb-en-one-summer-afternoon'] },
  { id: 'tamil-pictures-6', lang: 'ta', title: 'Tamil picture books for the very young', line: 'A fawn who trips, a doorbell and hide-and-seek', books: ['pb-ta-smile-please', 'pb-ta-hide-and-seek', 'pb-ta-ting-tong', 'pb-ta-chintu', 'pb-ta-i-can-climb', 'pb-ta-happy-and-sad', 'pb-ta-suma', 'pb-ta-colours', 'pb-ta-lost-and-found'] },
  { id: 'novels', lang: 'en', title: 'Novels that last', line: 'Loved for a century and more', books: ['pride-and-prejudice', 'jane-eyre', 'ponniyin-selvan', 'pg-1400', 'pg-768', 'pg-145', 'pg-1399', 'pg-2554', 'pg-37106'] },
  { id: 'laugh-pictures', lang: 'en', title: 'Picture books to laugh at', line: 'A naughty top, a pottering pig and a hungry motorbike', books: ['pb-en-naughty-top', 'pb-en-miss-laya-starts', 'pb-en-pottering-pig', 'pb-en-what-if', 'pb-en-miss-laya-hungry', 'pb-en-rakshas-sweetie-man', 'pb-en-miss-laya-fruits', 'pb-en-its-play-time', 'pb-en-miss-laya-big-box'] },
  { id: 'tamil-stories', lang: 'ta', title: 'Tamil stories', line: 'Pudumaippittan, Bharati, La.\u00a0Sa.\u00a0Ra. and more', books: ['ft-8592', 'ft-10727', 'ft-8190', 'ft-7641', 'ta-623497', 'ta-935', 'ta-435522', 'ta-619864', 'ft-14685'] },
  { id: 'look-pictures', lang: 'en', title: 'Picture books to look closely at', line: 'Somebody is hiding on every page', books: ['pb-en-i-spy', 'pb-en-where-am-i', 'pb-en-you-cant-find-me', 'pb-en-look-up', 'pb-en-stick-your-tongue-out', 'pb-en-who-ate-all-that-up', 'pb-en-food-monster', 'pb-en-did-you-hear', 'pb-en-my-city-my-dogs'] },
  { id: 'tamil-poems', lang: 'ta', title: 'Tamil poetry', line: 'Valluvar, Ilango, Bharati and Bharathidasan', books: ['kannan-pattu', 'thirukkural', 'silappathikaram', 'ft-8041', 'ta-958', 'ft-8066', 'ta-1562', 'ta-3537', 'ta-405627'] },
  { id: 'tamil-pictures', lang: 'ta', title: 'Picture books in Tamil', line: 'For a lap, a bedtime and a first reader', books: ['pb-ta-laundry-day', 'pb-ta-umbrella-for-druvi', 'pb-ta-wiggly-tooth', 'pb-ta-bat-in-sambar', 'pb-ta-moon-and-cap', 'pb-ta-bounce', 'pb-ta-rainbow-sambar', 'pb-ta-absent-minded-ajja', 'pb-ta-kite'] },
  { id: 'school-pictures', lang: 'en', title: 'Picture books about school', line: 'A first day, an empty school and chappals that know the way', books: ['pb-en-ranis-first-day', 'pb-en-chius-power', 'pb-en-phanis-funny-chappals', 'pb-en-when-amma-went-to-school', 'pb-en-no-smiles-today', 'pb-en-big-big-matchbox', 'pb-en-do-and-dont', 'pb-en-going-home', 'pb-en-too-big-too-small'] },
  { id: 'ghosts', lang: 'en', title: 'Ghost stories', line: 'For a dark evening and a lamp', books: ['pg-209', 'pg-46', 'pg-175', 'pg-4366', 'pg-8486', 'pg-14522', 'pg-1289', 'pg-14471', 'pg-1210'] },
  { id: 'own-way-pictures', lang: 'en', title: 'Picture books about going your own way', line: 'A hen who flies, a javelin and a tiny seed', books: ['pb-en-bd-amazing-daisy', 'pb-en-bd-a-tiny-seed', 'pb-en-bd-zanele-situ-my-story', 'pb-en-bd-lory-dory', 'pb-en-bd-rafikis-style', 'pb-en-bd-gracas-dream', 'pb-en-bd-is-there-anyone-like-me', 'pb-en-bd-sindiwe-and-the-fireflies', 'pb-en-bd-there-must-be-a-rainbow'] },
  { id: 'year-pictures', lang: 'en', title: 'A year in picture books', line: 'Mangoes, monsoon, a full moon and hot tea', books: ['pb-en-everything-looks-new', 'pb-en-lassi-ice-cream-falooda', 'pb-en-peacocks-and-pakodas', 'pb-en-kheer-full-moon', 'pb-en-hot-tea-warm-rugs', 'pb-en-neema-eating'] },
  { id: 'kalki', lang: 'ta', title: 'Kalki’s great novels', line: 'Cholas and Pallavas, and the years of freedom', books: ['ponniyin-selvan', 'sivagamiyin-sabatham', 'parthiban-kanavu', 'ft-7214', 'ft-13847', 'ft-13859', 'ft-8154', 'ft-7850', 'ft-7739'] },
  { id: 'tall-pictures', lang: 'en', title: 'Picture books with a tall tale', line: 'Raining fish, dancing elephants and a fly in space', books: ['pb-en-day-it-rained-fish', 'pb-en-dancing-elephants', 'pb-en-fly-in-space', 'pb-en-too-many-bananas', 'pb-en-scarecrows-on-parade', 'pb-en-fox-and-clay', 'pb-en-singing-in-the-rain', 'pb-en-too-much-noise', 'pb-en-where-is-gogo'] },
  { id: 'more-pictures', lang: 'en', title: 'Picture books to grow into', line: 'Butterflies, biryani and a first flight', books: ['pb-en-jadav', 'pb-en-rainbow-sambar', 'pb-en-butterfly-smile', 'pb-en-uma-versus-upma', 'pb-en-book-for-puchku', 'pb-en-poori-puff', 'pb-en-arya', 'pb-en-biryani', 'pb-en-muttajji'] },
  { id: 'love', lang: 'en', title: 'Love stories', line: 'Long looks and second chances', books: ['pg-105', 'pg-1513', 'pg-67979', 'pg-541', 'pg-107', 'pg-158', 'pg-1608', 'pg-468', 'pg-2002'] },
  { id: 'kind-pictures', lang: 'en', title: 'Picture books about lending a hand', line: 'A feast for somebody, a gift from the cart', books: ['pb-en-farida-feast', 'pb-en-cheenus-gift', 'pb-en-gullis-box', 'pb-en-sonas-nose', 'pb-en-i-can-help', 'pb-en-ameena-up-to', 'pb-en-janice-chinatown', 'pb-en-my-tree-friend', 'pb-en-magic-block'] },
  { id: 'listen', lang: 'en', title: 'Best to listen to', line: 'One good reader, start to finish', books: ['pg-74', 'treasure-island', 'pg-113', 'wind-in-the-willows', 'pg-108', 'pg-43', 'pg-62', 'pg-16389', 'pg-521'] },
  { id: 'home-pictures', lang: 'en', title: 'Picture books about home', line: 'Amma, Ajja and a bat in the sambar', books: ['pb-en-grandmas-glasses', 'pb-en-bat-in-sambar', 'pb-en-daddys-mo', 'pb-en-wiggly-tooth', 'pb-en-amma-back', 'pb-en-laundry-day', 'pb-en-absent-minded-ajja', 'pb-en-little-red-string', 'pb-en-kalpanas-cycle'] },
  { id: 'ancients', lang: 'en', title: 'Ancient wisdom', line: 'India, China and Greece, two thousand years on', books: ['pg-2388', 'pg-216', 'pg-44024', 'pg-2017', 'pg-45109', 'pg-3283', 'pg-59709', 'pg-2526', 'meditations'] },
  { id: 'tamil-pictures-4', lang: 'ta', title: 'Tamil picture books to laugh at', line: 'A lion who loves pakodas and a fish with a radio', books: ['pb-ta-lion-on-the-loose', 'pb-ta-grandpa-fish', 'pb-ta-tok-tok', 'pb-ta-whats-cooking', 'pb-ta-vegetables-came-to-school', 'pb-ta-boink-mystery', 'pb-ta-a-perfect-match', 'pb-ta-lazy-mama', 'pb-ta-reeti-and-mithu'] },
  { id: 'whys', lang: 'en', title: 'Children’s big questions', line: 'Why the sky is blue and bees buzz', books: ['pb-en-sun-at-night', 'pb-en-bees-buzz', 'pb-en-sky-so-blue', 'pb-en-glow-like-fireflies', 'pb-en-thunder', 'pb-en-aeroplanes', 'pb-en-things-fall-up', 'pb-en-where-did-your-dimples-go', 'pb-en-toothpaste'] },
  { id: 'tamil-pictures-5', lang: 'ta', title: 'Tamil picture books about the world', line: 'Coral reefs, spiders and a walk in space', books: ['pb-ta-dive', 'pb-ta-gul-in-space', 'pb-ta-off-to-see-spiders', 'pb-ta-apus-giant-earthquake', 'pb-ta-dance-of-the-flamingo', 'pb-ta-welcome-to-the-forest', 'pb-ta-toothpaste', 'pb-ta-creatures-of-old', 'pb-ta-inside-the-web'] },
  { id: 'wisdom', lang: 'en', title: 'Words to live by', line: 'Self-help, old and older', books: ['meditations', 'as-a-man-thinketh', 'self-help', 'thirukkural', 'pg-45109', 'pg-58585', 'pg-205', 'pg-2944', 'pg-10661'] },
  { id: 'outdoor-pictures', lang: 'en', title: 'Picture books out of doors', line: 'A tiger, a dragonfly and a ball that won’t stop', books: ['pb-en-tiger-is-here', 'pb-en-bounce', 'pb-en-umbrella-for-druvi', 'pb-en-chuskit', 'pb-en-ant-mung-bean', 'pb-en-koels-song', 'pb-en-taras-treetop', 'pb-en-gurru-and-peechu'] },
  { id: 'india', lang: 'en', title: 'Indian writers', line: 'Tagore, Gandhi, Kabir and more', books: ['gitanjali', 'pg-7166', 'pg-2518', 'pg-6519', 'pg-23245', 'pg-6524', 'pg-7452', 'pg-38488', 'pg-40461'] },
  { id: 'brave-pictures', lang: 'en', title: 'Picture books about being brave', line: 'A dancer, a queen and a giant who won’t fight', books: ['pb-en-kali-wants-to-dance', 'pb-en-chipko-takes-root', 'pb-en-paplu-the-giant', 'pb-en-ahilyabai-holkar', 'pb-en-friend-for-little-goat', 'pb-en-the-new-girl', 'pb-en-a-helping-hand', 'pb-en-slip-and-slide', 'pb-en-manikantan-has-enough'] },
  { id: 'tamil-pictures-7', lang: 'ta', title: 'Tamil picture books with a tall tale', line: 'A noisy highway, a singer and a herd that dances', books: ['pb-ta-too-much-noise', 'pb-ta-singing-in-the-rain', 'pb-ta-fox-and-clay', 'pb-ta-day-it-rained-fish', 'pb-ta-scarecrows-on-parade', 'pb-ta-dancing-elephants', 'pb-ta-fly-in-space', 'pb-ta-where-is-gogo', 'pb-ta-too-many-bananas'] },
  { id: 'lives', lang: 'en', title: 'True lives', line: 'Told by those who lived them', books: ['pg-148', 'pg-5199', 'pg-23', 'pg-45631', 'pg-1325', 'pg-2010', 'pg-10376', 'pg-2376', 'pg-3177'] },
  { id: 'growing-pictures', lang: 'en', title: 'Picture books about you', line: 'Itches, sneezes, teeth and where thoughts go', books: ['pb-en-where-thoughts-go', 'pb-en-sniffles', 'pb-en-brushing-is-no-fun', 'pb-en-scratch', 'pb-en-listen-to-my-body', 'pb-en-aimans-school-bag', 'pb-en-cloud-of-trash', 'pb-en-satya-watch-out', 'pb-en-not-now'] },
  { id: 'poems', lang: 'en', title: 'Poems to keep', line: 'To learn a line of, and carry about', books: ['pg-246', 'pg-1322', 'pg-13650', 'pg-12242', 'pg-1934', 'pg-151', 'pg-1280', 'pg-1041', 'pg-16950'] },
  { id: 'curious-pictures', lang: 'en', title: 'Picture books for curious heads', line: 'Seventeen camels, an earthquake and very old eggs', books: ['pb-en-the-will', 'pb-en-apus-giant-earthquake', 'pb-en-tale-of-the-toilet', 'pb-en-one-by-two', 'pb-en-creatures-of-old', 'pb-en-mukhils-bloody-adventure', 'pb-en-counting-on-moru', 'pb-en-annas-experiments', 'pb-en-fascinating-fibonaccis'] },
  { id: 'tamil-classics', lang: 'ta', title: 'Tamil classics', line: 'From the Sangam poets to Abirami Pattar', books: ['ta-645', 'ta-552588', 'ft-8661', 'ta-433842', 'ta-538399', 'ta-546622', 'ft-6446', 'ta-538332', 'ft-7429'] },
  { id: 'tamil-pictures-2', lang: 'ta', title: 'More picture books in Tamil', line: 'A naughty top, a feast and a hungry motorbike', books: ['pb-ta-naughty-top', 'pb-ta-farida-feast', 'pb-ta-miss-laya-starts', 'pb-ta-keyas-day-at-the-beach', 'pb-ta-where-thoughts-go', 'pb-ta-pottering-pig', 'pb-ta-i-spy', 'pb-ta-spider-spider', 'pb-ta-peacocks-and-pakodas'] },
  { id: 'paw-pictures', lang: 'en', title: 'Picture books with cats and dogs', line: 'A clean cat, a thin dog and a case for Kaaloo', books: ['pb-en-clean-cat', 'pb-en-ammus-puppy', 'pb-en-maaloo-kaaloo-and-who', 'pb-en-fat-king-thin-dog', 'pb-en-cats-fault', 'pb-en-timmy-and-pepe', 'pb-en-street-or-zoo', 'pb-en-aaloo-maaloo-kaaloo'] },
  { id: 'strange', lang: 'en', title: 'Strange and wonderful', line: 'Monsters, time travel, Wonderland', books: ['frankenstein', 'time-machine', 'alice', 'pg-43', 'pg-345', 'pg-36', 'pg-5230', 'pg-174', 'pg-829'] },
  { id: 'small-pictures', lang: 'en', title: 'Picture books about small creatures', line: 'A crab, a louse and forty-two feet', books: ['pb-en-keyas-day-at-the-beach', 'pb-en-spider-spider', 'pb-en-gobys-best-friend', 'pb-en-best-foot-forward', 'pb-en-louses-new-house', 'pb-en-hundred-thirty-seventh-leg', 'pb-en-mouse-in-the-house', 'pb-en-eyads-pigeons', 'pb-en-inside-the-web'] },
  { id: 'tamil-novels', lang: 'ta', title: 'Tamil novels', line: 'With the very first, from 1879', books: ['ft-8528', 'ft-8540', 'ft-8866', 'ta-2360', 'ft-7713', 'ft-8360', 'ta-443294', 'ft-8552', 'ta-624342'] },
  { id: 'tamil-pictures-3', lang: 'ta', title: 'Tamil picture books to grow into', line: 'A year of seasons, and animals to find', books: ['pb-ta-where-am-i', 'pb-ta-lassi-ice-cream-falooda', 'pb-ta-gobys-best-friend', 'pb-ta-cheenus-gift', 'pb-ta-best-foot-forward', 'pb-ta-kheer-full-moon', 'pb-ta-stick-your-tongue-out', 'pb-ta-my-tree-friend', 'pb-ta-taras-treetop'] },
  { id: 'small-hands-pictures', lang: 'en', title: 'Picture books for the very young', line: 'Dogs, doorbells and getting down from a table', books: ['pb-en-chintu', 'pb-en-ting-tong', 'pb-en-i-can-climb', 'pb-en-hide-and-seek', 'pb-en-suma', 'pb-en-happy-and-sad', 'pb-en-smile-please', 'pb-en-colours', 'pb-en-lost-and-found'] },
];

/** The first three books of a collection, when they come from the big libraries: [title, author].
 * Home draws them without loading thousands of books for a few covers. Keep it in step with COLLECTIONS. */
const FACES: Record<string, [string, string]> = {
  'pg-7256': ['The Gift of the Magi', 'O. Henry'],
  'pg-2388': ['The Bhagavad Gita', 'Vyasa'],
  'pg-216': ['Tao Te Ching', 'Laozi'],
  'pg-44024': ['The Art of War', 'Sun Tzu'],
  'pg-11757': ['The Velveteen Rabbit', 'Margery Williams Bianco'],
  'pg-1080': ['A Modest Proposal', 'Jonathan Swift'],
  'pg-7166': ['The Home and the World', 'Rabindranath Tagore'],
  'pg-2518': ['The Hungry Stones, and Other Stories', 'Rabindranath Tagore'],
  'ta-645': ['அபிராமி அந்தாதி', 'அபிராமி பட்டர்'],
  'ta-552588': ['நற்றிணை 1', 'புலியூர்க் கேசிகன்'],
  'ft-8661': ['சிலம்பின் கதை – இலக்கியம் – ரா. சீனிவாசன்', 'ரா. சீனிவாசன்'],
  'ft-8592': ['புதுமைப்பித்தன் படைப்புகள் – 1, 2', 'புதுமைப்பித்தன்'],
  'ft-10727': ['கதைக் கொத்து', 'சி. சுப்ரமணிய பாரதியார்'],
  'ft-8190': ['வல்லிக்கண்ணன் கதைகள் – சிறுகதைகள் – வல்லிக்கண்ணன்', 'வல்லிக்கண்ணன்'],
  'ft-8528': ['குறிஞ்சி மலர்', 'நா. பார்த்தசாரதி'],
  'ft-8540': ['குறிஞ்சித் தேன்', 'ராஜம் கிருஷ்ணன்'],
  'ft-8866': ['விசிறி வாழை – நாவல் – சாவி', 'சாவி'],
  'pg-74': ['The Adventures of Tom Sawyer', 'Mark Twain'],
  'pg-113': ['The Secret Garden', 'Frances Hodgson Burnett'],
  'pg-209': ['The Turn of the Screw', 'Henry James'],
  'pg-46': ['A Christmas Carol in Prose', 'Charles Dickens'],
  'pg-175': ['The Phantom of the Opera', 'Gaston Leroux'],
  'pg-105': ['Persuasion', 'Jane Austen'],
  'pg-1513': ['Romeo and Juliet', 'William Shakespeare'],
  'pg-67979': ['The Blue Castle', 'L. M. Montgomery'],
  'pg-246': ['The Rubaiyat of Omar Khayyam', 'Omar Khayyam'],
  'pg-1322': ['Leaves of Grass', 'Walt Whitman'],
  'pg-13650': ['Nonsense Books', 'Edward Lear'],
  'pg-148': ['The Autobiography of Benjamin Franklin', 'Benjamin Franklin'],
  'pg-5199': ['South', 'Ernest Henry Shackleton'],
  'pg-23': ['Narrative of the Life of Frederick Douglass, an American Slave', 'Frederick Douglass'],
  'pb-en-bd-a-beautiful-day': ['A Beautiful Day', 'Elana Bregin'],
  'pb-en-bd-sleepy-mr-sloth': ['Sleepy Mr Sloth', 'Paul Kennedy'],
  'pb-en-bd-come-back-cat': ['Come Back, Cat!', 'Nicola Rijsdijk'],
  'pb-en-bd-amazing-daisy': ['Amazing Daisy!', 'Nozizwe Herero'],
  'pb-en-bd-a-tiny-seed': ['A Tiny Seed', 'Nicola Rijsdijk'],
  'pb-en-bd-zanele-situ-my-story': ['Zanele Situ: My Story', 'Liz Sparg'],
  'pb-en-moon-and-cap': ['The Moon and The Cap', 'Rohini Nilekani'],
  'pb-en-susheelas-kolams': ['Susheela’s Kolams', 'Sridala Swami'],
  'pb-en-wild-cat': ['Wild Cat! Wild Cat!', 'Sejal Mehta'],
  'pb-en-jadav': ['Jadav and the Tree-Place', 'Vinayak Varma'],
  'pb-en-rainbow-sambar': ['Rainbow Sambar', 'Mathangi Subramanian'],
  'pb-en-butterfly-smile': ['A Butterfly Smile', 'Mathangi Subramanian'],
  'pb-en-sun-at-night': ['Sister, Sister, Where Does the Sun Go at Night?', 'Roopa Pai'],
  'pb-en-bees-buzz': ['Why Do Bees Buzz?', 'Nabanita Deshmukh'],
  'pb-en-sky-so-blue': ['Sister, Sister, Why is the Sky So Blue?', 'Roopa Pai'],
  'pb-en-grandmas-glasses': ['Grandma’s Glasses', 'Rohini Nilekani'],
  'pb-en-bat-in-sambar': ['Amma, There is a Bat in My Sambar!', 'Menaka Raman'],
  'pb-en-daddys-mo': ['Daddy’s Mo', 'Madhuri Purandare'],
  'pb-en-tiger-is-here': ['Watch Out! The Tiger is Here!', 'Sejal Mehta'],
  'pb-en-bounce': ['Bounce!', 'C G Salamander'],
  'pb-en-umbrella-for-druvi': ['An Umbrella for Druvi', 'Shabnam Minwalla'],
  'pb-ta-laundry-day': ['சலவை நாள்', 'Mathangi Subramanian'],
  'pb-ta-umbrella-for-druvi': ['துருவிக்கு ஒரு குடை', 'Shabnam Minwalla'],
  'pb-ta-wiggly-tooth': ['புனுவின் ஆடும் பல்', 'Reshma Thapa Gurung'],
  'pb-en-naughty-top': ['Pambaram, the Naughty Top', 'Kavitha Punniyamurthi'],
  'pb-en-miss-laya-starts': ['Miss Laya Starts Her Fantastic Motorbike', 'Mala Kumar'],
  'pb-en-pottering-pig': ['The Pottering Pig', 'Rohit Kulkarni'],
  'pb-en-i-spy': ['I Spy!', 'Samvida Venkatesh'],
  'pb-en-where-am-i': ['Where Am I?', 'Priya Venkatesh'],
  'pb-en-you-cant-find-me': ['You Can’t Find Me!', 'Jemma Jose'],
  'pb-en-everything-looks-new': ['Everything Looks New!', 'Mala Kumar, Manisha Chaudhry'],
  'pb-en-lassi-ice-cream-falooda': ['Lassi, Ice-cream or Falooda?', 'Mala Kumar, Manisha Chaudhry'],
  'pb-en-peacocks-and-pakodas': ['Peacocks and Pakodas!', 'Mala Kumar, Manisha Chaudhry'],
  'pb-en-where-thoughts-go': ['Where Do My Thoughts Go?', 'Sherein Bansal'],
  'pb-en-sniffles': ['Sniffles', 'Sunando Chakraborty'],
  'pb-en-brushing-is-no-fun': ['Brushing is No Fun!', 'Srividhya Venkat'],
  'pb-en-keyas-day-at-the-beach': ['Keya’s Day at the Beach', 'Radha Rangarajan'],
  'pb-en-spider-spider': ['Spider, Spider', 'Kanchan Bannerjee'],
  'pb-en-gobys-best-friend': ['Goby’s Noisy Best Friend', 'Sheila Dhir'],
  'pb-en-farida-feast': ['Farida Plans a Feast', 'Maegan Dobson Sippy'],
  'pb-en-cheenus-gift': ['Cheenu’s Gift', 'Sridala Swami'],
  'pb-en-gullis-box': ['Gulli’s Box of Things', 'Anupama Ajinkya Apte'],
  'pb-ta-naughty-top': ['குறும்புக்காரப் பம்பரம்', 'Kavitha Punniyamurthi'],
  'pb-ta-farida-feast': ['ஃபரிதாவின் விருந்து', 'Maegan Dobson Sippy'],
  'pb-ta-miss-laya-starts': ['லயா டீச்சரின் அற்புத மோட்டர் பைக்கின் ஓட்டம்', 'Mala Kumar'],
  'pb-ta-where-am-i': ['நான் எங்கே இருக்கிறேன்? கண்டுபிடி!', 'Priya Venkatesh'],
  'pb-ta-lassi-ice-cream-falooda': ['லஸ்ஸியா, ஐஸ்க்ரீமா, ஃபலூடாவா?', 'Mala Kumar, Manisha Chaudhry'],
  'pb-ta-gobys-best-friend': ['கோபியின் உயிர் காத்த டுப்பி', 'Sheila Dhir'],
  'pb-en-tale-of-the-toilet': ['The Tale of the Toilet', 'Veena Prasad'],
  'pb-en-lion-on-the-loose': ['Lion on the Loose', 'Paro Anand'],
  'pb-en-tok-tok': ['Tok Tok', 'Vidya Pradhan'],
  'pb-en-kaakaasaurus': ['Kaakaasaurus', 'Shalini Srinivasan'],
  'pb-en-dive': ['DIVE!', 'Rajiv Eipe'],
  'pb-en-dance-of-the-flamingo': ['The Dance of the Flamingo', 'Anita Mani'],
  'pb-en-off-to-see-spiders': ['Off to See Spiders!', 'Vena Kapoor'],
  'pb-ta-lion-on-the-loose': ['சிங்கம் சாப்பிட்ட பக்கோடா', 'Paro Anand'],
  'pb-ta-grandpa-fish': ['தாத்தா மீனும் வானொலிப் பெட்டியும்', 'Venkatramana Gowda'],
  'pb-ta-tok-tok': ['டொக் டொக்!', 'Vidya Pradhan'],
  'pb-en-kali-wants-to-dance': ['Kali Wants to Dance', 'Aparna Karthikeyan'],
  'pb-en-chipko-takes-root': ['Chipko Takes Root', 'Jeyanthi Manokaran'],
  'pb-en-paplu-the-giant': ['Paplu, the Giant', 'Ramendra Kumar'],
  'pb-en-apus-giant-earthquake': ['Apu’s Giant Earthquake', 'Sudeshna Shome Ghosh'],
  'pb-ta-dive': ['கடலடியில் ஓர் அற்புத உலகம்!', 'Rajiv Eipe'],
  'pb-ta-gul-in-space': ['விண்வெளியில் பிறந்தநாள்', 'Richa Jha'],
  'pb-ta-off-to-see-spiders': ['சிலந்தியைத் தேடி', 'Vena Kapoor'],
  'pb-en-the-will': ['The Will', 'Anis Azmi'],
  'pb-ta-smile-please': ['சிரி, மானே, சிரி!', 'Sanjiv Jaiswal ‘Sanjay’'],
  'pb-ta-hide-and-seek': ['கண்ணாமூச்சி', 'Kanchan Bannerjee'],
  'pb-ta-ting-tong': ['டிங் டாங்!', 'Lubaina Bandukwala'],
  'pb-en-ranis-first-day': ['Rani’s First Day at School', 'Cheryl Rao'],
  'pb-en-chius-power': ['Chiu’s Power', 'Shrujana Shridhar'],
  'pb-en-phanis-funny-chappals': ['Phani’s Funny Chappals', 'Sridala Swami'],
  'pb-en-day-it-rained-fish': ['The Day It Rained Fish', 'Ramendra Kumar'],
  'pb-en-dancing-elephants': ['The Elephants Who Liked to Dance', 'Munda Writers’ Group'],
  'pb-en-fly-in-space': ['Fly in Space', 'Aashima Freidog'],
  'pb-ta-too-much-noise': ['ஒரே சத்தம்!', 'Rohini Nilekani'],
  'pb-ta-singing-in-the-rain': ['மழையில் ஒரு பாட்டு', 'Mala Kumar, Manisha Chaudhry'],
  'pb-ta-fox-and-clay': ['நரியும் களிமண் கட்டியும்', 'Kui Writers’ Group'],
  'pb-en-clean-cat': ['Clean Cat', 'Kanchan Bannerjee'],
  'pb-en-ammus-puppy': ['Ammu’s Puppy', 'Sowmya Rajendran'],
  'pb-en-maaloo-kaaloo-and-who': ['Maaloo, Kaaloo... and Who?', 'Vinita Krishna'],
  'pb-en-chintu': ['Chintu', 'Kanchan Bannerjee'],
  'pb-en-ting-tong': ['Ting Tong', 'Lubaina Bandukwala'],
  'pb-en-i-can-climb': ['I Can Climb!', 'Mini Shrinivasan'],
};

/** What a cover needs of a book. */
export type CoverBook = Pick<Book, 'id' | 'title' | 'author' | 'art' | 'cover'>;

/** The three books that stand on a collection's card. */
export function facesOf(c: Collection): CoverBook[] {
  return c.books
    .slice(0, 3)
    .map((id): CoverBook | undefined => {
      const f = FACES[id];
      if (!f) return book(id);
      return { id, title: id.startsWith('ft-') ? ftTitle(f[0], f[1]) : f[0], author: f[1], art: artFor(id), cover: realCover(id) };
    })
    .filter((b): b is CoverBook => !!b);
}

/** The Little libraries in the reader's languages. */
export const collectionsIn = (langs: readonly Lang[]) => COLLECTIONS.filter((c) => langs.includes(c.lang));

/** How many Little libraries a page shows before its See all. */
const SHOWN_LIBRARIES = 6;

/** Six of the Little libraries, the next six each day, so every one comes round. `turn` picks another six the same day:
 * Library shows the day's first (0), Home the ones after (1). */
export function todaysLibraries(langs: readonly Lang[], turn: 0 | 1, date = new Date()): Collection[] {
  const all = collectionsIn(langs);
  if (all.length <= SHOWN_LIBRARIES) return all;
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
  const from = ((day + turn) * SHOWN_LIBRARIES) % all.length;
  return Array.from({ length: SHOWN_LIBRARIES }, (_, i) => all[(from + i) % all.length]!);
}

/** The Little libraries with the most of these books in them, for a kind chosen on Library. */
export function librariesWith(books: readonly Book[], langs: readonly Lang[]): Collection[] {
  const ids = new Set(books.map((b) => b.id));
  return collectionsIn(langs)
    .map((c) => ({ c, n: c.books.filter((id) => ids.has(id)).length }))
    .filter((x) => x.n > 1)
    .sort((x, y) => y.n - x.n)
    .slice(0, SHOWN_LIBRARIES)
    .map((x) => x.c);
}

/** How many of a collection's books have a free recording, without loading the libraries the rest come from (Home
 * shows it on each collection's card at start). */
export function heardIn(c: Collection): number {
  return c.books.filter((id) => (id.startsWith('pg-') ? !!LIBRIVOX[`pg:${id.slice(3)}`] : !/^(ta|ft|pc|pb)-/.test(id) && !!BOOKS.find((b) => b.id === id)?.audiobook)).length;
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
