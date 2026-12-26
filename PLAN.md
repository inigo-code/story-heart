# Story Heart: build plan, version 3

Written 2026-12-02 at stage 1 of `Heart Apps\Inigo's Playbook.md`. The brief is in `PRODUCT.md`. The design comes at
stage 3 in `DESIGN.md`.

## 1. The idea

A diary for everything you read and listen to, with a free library inside it. You log, rate and review books, save
the lines that stayed with you, set a goal for the year and share a Recap. You can download free books and audiobooks,
in English and Tamil, read or listen to them in the app, and follow podcasts. The diary tracks all of it by itself.
The core is free forever; an optional Premium adds extras.

It grew from Watch Heart, so it reuses Watch Heart's proven patterns (diary, lists, Recap story image, sync, friends).
The library, reader, player, podcasts and Premium are new.

## 2. What changed

### Modern Tamil books, 2026-12-05
**FreeTamilEbooks.com** (the Kaniyam Foundation) adds modern Tamil writing whose writers chose an open licence: 348
books beside Wikisource's classics (`tools/library/make_freetamil.py` into `src/lib/freetamil.json`). Only CC BY, CC
BY-SA, CC BY-ND and public domain (CC0), read from each EPUB; NonCommercial is left out, as Story Heart sells an
optional Premium. The books download from the Internet Archive, where the site keeps them. A book Wikisource also has
is offered once, from Wikisource.

### The Tamil library's source, 2026-12-03 (milestone 4)
**Tamil Wikisource** gives the Tamil library: every scanned book whose pages volunteers proofread or validated, that
the Tamil Nadu government nationalised, and whose text is transcluded into a readable page (506 books, built by
`tools/library/make_tamil.py` into `src/lib/tamil.json`). The app downloads each from Wikisource's own EPUB export
(ws-export.wmcloud.org), which puts Wikisource's credits and the CC BY-SA 4.0 licence of the transcription inside the
book. Thirukkural and Silappathikaram now come from Wikisource too (their Wikisource pages). Not used yet: **Project
Madurai**, whose etexts need its coordinators' permission (Inigo to ask, if wanted), and **Tamil Virtual Academy's
PDFs**, which wait for the page viewer (milestone 7); most of the Academy's nationalised scans are already among the
Wikisource books, proofread. The export embeds the FreeSerif fonts in every Tamil EPUB (about 4 MB; no option leaves
them out); the reader uses its own fonts, so they only take room on the phone.

### The English library's source, 2026-12-02 (milestone 3)
Standard Ebooks' full catalogue feed (OPDS) and its bulk downloads are a Patrons Circle benefit ($15 a month or $150 a
year), offered for "personal software projects"; only its New Releases feed is open to all. So Inigo chose **Project
Gutenberg's own catalogue file** (the route Gutenberg offers for bulk use, in place of crawling) for the English
library, built by a script in the repo and shipped as data, filtered to books whose authors died long enough ago to be
out of copyright in India and the EU as well as the US. The hand-picked Standard Ebooks books (each linked one by one,
CC0) stay as the showcase. Gutenberg's robot policy, terms and trademark rule were read on 2026-12-03 (from the
Internet Archive's copies, as gutenberg.org was down): the catalogue data is public domain and meant for this; the main
site is for people and forbids apps fetching its book files, so the app downloads each book from Gutenberg's mirror
(gutenberg.pglaf.org); the books stay free and unaltered with their licence, so the trademark may be named as the
source. Built: 5,000 books (HANDOFF.md). Inigo could still ask Standard Ebooks whether an app may use their feed.

### The reader spike, 2026-12-02 (milestone 3)
foliate-js won, as the decisions table expected. It is vendored in `vendor/foliate-js` (MIT, its author's GitHub at a
pinned commit; the npm package of that name is someone else's), bundled with `reader/main.js` into one page
(`scripts/make-reader.mjs` writes `src/reader/page.ts`) and run in a `react-native-webview` that loads nothing from the
network: the app hands it the book in base64 parts and the fonts as data, and links out of a book go nowhere. Checked in
the web preview, where the same page runs in an iframe: Standard Ebooks' Pride and Prejudice and Jane Eyre download,
open, turn by tap and keep their place; a Tamil Wikisource book (Bharati's பாஞ்சாலி சபதம், from Wikisource's own EPUB
export) reads at 200% in Noto Serif Tamil with no clipped letters, after three fixes in the page's CSS (no machine
slant for Tamil, list numbers kept inside the page, Wikisource's poem indent capped). A Tamil word longer than the line
still breaks where it must, as in any reader. Not yet checked: a phone (the WebView bridge, an 18 MB book's parts,
speed on a mid-range phone) and a MOBI. epub.js stays only as the fallback.

### Everything stays in the app, 2026-12-02
Inigo: "All content we provide through the app should be experienced/consumed within the app, should not redirect to
other platforms." What that means for each kind of content:
- **Free books and comics** download and open in Story Heart's reader; the reader's WebView only draws a file that is
  already on the phone, never a website. A free source is credited by name and licence as text, not as a link out.
- **Audiobooks and podcast episodes** stream or download into Story Heart's own player, video episodes included (an
  RSS enclosure in MP4 or M4V plays in the player, as sound alone when the screen is off). Charts list only shows with
  an open RSS feed, and an episode is listed only if its feed carries the audio or video itself; shows locked to one
  platform are left out, and opened by an old link they say plainly that Story Heart can't bring them in.
- **Show notes, book descriptions and transcripts** are shown in the app. Links inside them are shown as text the
  reader can copy, not opened (a judgement made for the rule; Inigo can relax it to an in-app page later).
- **Diary books from Open Library and Google Books** are only facts and covers for the reader's own shelf; there is no
  "preview on", "buy" or store link.
- **The reader's own libraries and files** (OPDS, Kavita, Audiobookshelf, folders) open in the same reader and player.
- **Not content, so unchanged:** About's links (the Heart Apps site, writing to Inigo, Report a problem), Google
  sign-in, and the reader's own sharing out (a quote card or a Recap sent to another app).

### Gate 1 approved, 2026-12-02
Inigo approved PRODUCT.md and this plan (version 3) with every default in the decisions table ("Approved, go on").
At stage 2 the package name `com.inigocode.storyheart` was found free on Play (its store page returns 404), and three
icon ideas were drawn in `design/icon-ideas/`: A, the heart book (burgundy); B, the listening book (green); C, the
story signal (night blue). Inigo asked for more takes on C, so round 2 (made by `design/icon-ideas/make_signal_set.py`)
has C1 refined (night blue), C2 heart book signal (burgundy), C3 signal rising (bottle green) and C4 signal on amber.
They are on the design canvas https://claude.ai/artifact/BmDMkMzmCTfGAAmZPygB7s, as playbook stage 2.2 asks.
Inigo found rounds 1 and 2 ordinary, so round 3 (`design/icon-ideas/make_round3.py`, `round3.png`) drops the
book-plus-waves layout for five single-idea marks: the bookshelf heart (teal), the story heartbeat (night blue), the
story flame (plum), the origami page (slate blue) and the listening heart (burgundy). It is the second board on the
same canvas. **Inigo picked the story flame (2026-12-02).** It was refined (a two-tone flame, a highlight on the heart,
a warm glow, a narrower book) and `scripts/make-icons.mjs` now renders the whole set from it with resvg: `assets/icon.png`,
the adaptive foreground (mark at 0.69, inside the safe zone), background and monochrome, `splash-icon.png`,
`favicon.png`, `store/graphics/icon-512.png` and `design/story-heart-icon.svg`; `--preview <png>` draws
`design/icon-preview.png`. The notification glyph (the flame with the heart cut out, on the book) is in
`Tools\expo\notification-icons.mjs`, which writes `assets/notification-icon.png`; `design/notification-preview.png`
compares it with the other apps'. Both previews are the canvas's third board. **Gate 2 approved, 2026-12-02**
("Approved, go on"): the name Story Heart, the package `com.inigocode.storyheart` and the story flame icon at full size
and 24 dp. When the Expo app is made here, keep `assets/`, `scripts/` and `store/` (resvg then
comes from the app's own node_modules; until then the script borrows Kural Heart's).

### A new icon, 2026-12-04
Inigo found the story flame with its heart religious. Rounds 4 to 11 in `design/icon-ideas/` tried a listening book,
headphone bands, minimal signals ("doesn't match the other icons"), the Heart Apps family's lens style, a book in
headphones in the app's flame orange, and, after a search of about 200 Play icons (six audiobook apps already put a
book in headphones; Audible and others are orange tiles with waves), a speaking book. Inigo asked for fresh ideas
with no references; round 12 (`round12-fresh.png`, `make_round12_fresh.mjs`) has four, and **Inigo chose idea 2**:
an open book in the flame's orange, cream pages, and a sound wave rising from it whose rose bars make a heart, on
warm near-black. Book, audiobook and podcast in one shape. `scripts/make-icons.mjs` renders the set from it. The
story flame stays the streak's flame.

### The new look, built, 2026-12-02
Inigo found Endpapers and two later rounds short of Headway and Blinkist, asked to start fresh, connected Mobbin and
had the app built in the direction drawn from it (`design/fresh/D.png`): Apple Books' structure, Headway's streak and
onboarding, Blinkist's book of the day, Audible's plain player. Built: Newsreader, Inter, Bricolage Grotesque and DM
Sans; designed paperback covers for books without art; a floating tab bar with search beside it (Home, Library,
Podcasts, Quotes; You behind the profile button); Home with today's free book, picks, free audiobooks, collections and
the daily reading; a library with sources, search, genre filters and shelves; a working search of the
free books; book pages in the cover's colour; collection pages; Podcasts, Quotes, You and About. DESIGN.md is rewritten
from it.

### Everything a reader reads and hears, 2026-12-02
Inigo listed what Story Heart must cover: the reader's own books, comics and audiobooks; free books, comics and
audiobooks; podcasts; the reader's own servers (OPDS, Audiobookshelf); ebook formats (EPUB, PDF, MOBI and others);
comic formats (CBR, CBZ and others); audio formats (MP3, M4A and others); streaming and downloading; tracking and
statistics. All of it is now in scope, as "What Story Heart opens" in section 3 sets out. He dropped the idea of
following video playlists as shows. What was found and decided:
- **OPDS covers most self-hosted libraries.** Kavita, Ubooquity, Calibre-Web, Calibre's content server, Komga and COPS all
  publish OPDS catalogues (Atom feeds with download links, often with search), so one OPDS client reaches them all.
  Kavita and Audiobookshelf also have their own APIs, which let Story Heart send reading and listening progress back,
  so a reader can move between Story Heart and the server's own apps.
- **Audiobookshelf** serves audiobooks, podcasts and ebooks; Story Heart streams or downloads them with the same player
  and reader.
- **The reader's own files** move from "later" into version 1: single files through Android's file picker, or whole
  folders through Android's folder access (no storage permission either way), watched for new files.
- **One reader for many formats.** foliate-js (MIT, the engine of the Foliate reader) reads EPUB, KEPUB, MOBI, AZW,
  AZW3, PRC, FB2 and FBZ in a WebView; it becomes the first candidate for the milestone 3 spike, with epub.js as the
  fallback. Documents (TXT, RTF, HTML, Markdown, DOCX, ODT) are turned into a simple EPUB on the phone, so they get the
  same reader. PDF goes to pdf.js or a native viewer, DjVu to djvu.js once its licence is checked. Comic archives
  (ZIP, RAR, 7z, TAR) are opened by libarchive compiled to WebAssembly, or a native module, decided by a spike.
- **Audio formats** come with Android's own media player (Media3, under `expo-audio`): MP3, M4A, M4B, AAC, Ogg Vorbis,
  Opus, FLAC, WAV, AIFF, ALAC, WebM and MKA audio. Media3's FFmpeg extension adds WMA, APE, WavPack and AC3 if its size
  is worth it. Chapters come from the file, CUE sheets, M3U playlists or one file per chapter.
- **DRM** (Kindle, Kobo, Adobe, Audible) can't be opened, legally or technically; the app says so plainly.
- **Free comics:** public-domain comic archives (Comic Book Plus, Digital Comic Museum) are checked at stage 5 for terms
  and automated access before any is offered.
- **Sign-in details** stay on the phone, in its secure storage. They are never synced or put in a backup; on a new
  phone the reader types the password again. Story Heart contacts only the servers the reader adds.
- **Home servers:** HTTPS by default. Plain HTTP is allowed only for addresses on the home network (private IP ranges
  and `.local` names), after a plain warning. Android blocks plain HTTP unless the app allows it everywhere, so the app
  allows it and its own code keeps to that rule. Certificates the reader installs on the phone are trusted, for servers
  with their own certificate. Check at milestone 7 whether Android's local network permission applies to the target SDK.
- **Statistics** are worked out on the phone from the reading sessions. They never go to an analytics service.
- Everything here is free. Premium never limits reading or listening.

### Genres, 2026-12-02
Inigo asked for the genres readers commonly use, self-help included. The welcome now offers 29 in three groups:
Fiction (literary fiction, mystery and thriller, romance, science fiction, fantasy, horror, historical fiction,
adventure, classics, short stories, poetry, young adult, children's, comics and graphic novels), Non-fiction
(self-help, business and money, biography and memoir, history, science and nature, psychology, philosophy, spirituality
and religion, health and wellness, true crime, travel, politics and society) and Also (Tamil literature, audiobooks,
podcasts). The catalogue's tags use the same words, and two public-domain self-help classics joined it: Samuel Smiles'
Self-Help (1859) and James Allen's As a Man Thinketh (1903). The library's shelves gain Self-help and philosophy.

### For every reader, 2026-12-02
Inigo found the first-day redesign too Tamil-centred: "Don't make it all about Tamil literature. I wanted the Tamil
books too. The app should be used by every reader, listener." So English leads where a language must come first
(the welcome, the library's pills), the home's free book changes daily from the reader's own likes (`picksFor`,
`todaysPick`), listeners get a "Listen free" row on the home, the library is shelved by kind of book (novels, mystery
and adventure, science fiction and fantasy, poetry and philosophy, young readers, and Tamil books as one shelf among
them), and the hand-picked catalogue has thirteen English books and six Tamil ones.

### Gate 3 and stage 4 (milestone 0), 2026-12-02
Inigo asked to start app development after seeing the premium Endpapers board, which is taken as gate 3 approval of
look A as rebuilt by `design/directions/make_premium.py`. `DESIGN.md` is written from that board. The repo
`inigo-code/story-heart` (private) was made the same day, and milestone 0 was built in it from a cloud session:
Expo SDK 58 with Expo Router and JS tabs (Shelf, Library, Podcasts, Quotes, You, as on the board), the Endpapers
tokens in `src/ui/theme.ts`, the four families cut static by `tools/fonts/make_fonts.py`, printed covers with the lotus
block print (`src/ui/cover.tsx`), empty states for every tab, About with the Heart Apps card and Report a problem, What's
new, the icon set from `scripts/make-icons.mjs`, and `withOptionalHardware` last in app.json. Typecheck, lint and the web
preview at 360 x 780 pass. Not yet done: the emulator check, the development build, `eas init` (no EAS project id yet),
and copying the PC folder's `design/icon-ideas/` and canvas previews into the repo. See HANDOFF.md.

### Stage 3 started, 2026-12-02
Inigo asked for the Shelf to lead and said a finished Story Heart must not look like Kural Heart, a bookshop, dark and
moody, or plain. Three looks are drawn by `design/directions/make_directions.py` (Shelf, a book page and the reader,
with real public-domain books as demonstration data) and are on the canvas's second row: A Endpapers (indigo block
print, printed covers for coverless Tamil books), B Name label (brown-paper school covers, ballpoint notes, a READ
stamp), C Reading line (books as metro lines, chapters as stations). Inigo said the screens didn't look premium; he
named Apple Books, Spotify/Audible and Headway/Blinkist as the bar and asked for one look taken to that finish. Look A
was rebuilt by `design/directions/make_premium.py` (Shelf, book page, reader and the read-aloud player): real Standard
Ebooks covers for English books, a fine half-drop lotus block print only on printed Tamil covers and the book page's
endpaper, one indigo, each book's colour tinting its card and player, Source Serif and Noto Serif Tamil with Figtree
and Noto Sans Tamil, and Read pinned at the bottom of the book page. It is the canvas's third row. Gate 3 waits for
his approval; DESIGN.md is written from the build.

### Version 3, 2026-12-02: Premium, podcasts and a new name
Inigo asked for a premium subscription, podcasts, and a name that fits more than reading. Checked the same day:
- **Name:** Read Heart became **Story Heart**, since books, audiobooks and podcasts are all stories. No app on Play or
  the App Store uses the name. "Shelf Heart" was considered, but "Shelf" names are crowded with book trackers. The
  package becomes `com.inigocode.storyheart`.
- **Premium sells features, never the free books.** The library's sources are free to share. Project Madurai asks for
  free distribution, and Project Gutenberg charges royalties when its trademark is used commercially. Keeping every
  book free avoids both problems and keeps the Heart Apps promise.
- **Billing:** Google Play Billing in the Play build. Google also lets developers in India offer an alternative billing
  system with a slightly lower fee, but it needs extra APIs, so start with Play Billing only. Developers in India must
  verify their merchant account with BillDesk to sell outside India, and must handle GST themselves (a GSTIN if they
  are required to have one). Inigo sets these up, with an accountant if needed.
- **Entitlements through RevenueCat** (free until US$2,500 a month in tracked revenue, then 1%), or a small Supabase
  edge function that checks purchases with the Play Developer API. Premium is stored on the reader's account, so the
  GitHub and F-Droid builds unlock it by signing in; those builds don't sell it.
- **Podcasts:** the Podcast Index is a free, open directory. It needs a free key and secret, signed requests and an
  identifying User-Agent. The secret must not ship inside the app, so searches go through a Supabase edge function.
  Episodes come straight from each show's RSS feed.
- **Release order:** Premium waits for version 1.1. A brand-new app with no reviews sells few subscriptions, and the
  merchant set-up takes time. The data model gets an entitlements table from day one, so 1.1 needs no data migration.

### Version 2, 2026-12-02: the library, reader and Tamil books
Inigo asked for an in-app ebook reader, free books and audiobooks to download, reading in the app tracked
automatically, and Tamil books. The sources were checked the same day, and what was found shaped the plan:
- **Tamil Nadu's nationalised books.** The Tamil Virtual Academy's digital library holds about 3,300 of them. A
  Wikimedia Commons note says the state acquired their copyrights and that they are usable under CC0. Many were
  donated to **Tamil Wikisource** in 2015, where they are proofread text, so they read better than scans. Wikisource
  becomes the first Tamil source, and the Academy's PDFs the second.
- **Project Madurai** lets third parties redistribute its etexts if the header page with its logo and credits stays
  intact, and asks to be contacted before the texts are posted online. Inigo writes to its coordinators before release.
- **Project Gutenberg** blocks automated use of its website. Its catalogue data is public domain, and it points apps to
  its mirrors, catalogue files and OPDS feeds. The app uses those, and downloads one book only when a reader taps it.
- **LibriVox** audiobooks are public domain in the US and come through a public API with no key. Forum reports say its
  language filter and some audio links have been unreliable, so test them at stage 5.
- **Free Tamil audiobooks are scarce.** So any downloaded ebook can be read aloud by the phone's own text-to-speech,
  which has a Tamil voice on most Android phones.

### Version 1, 2026-12-02
- Inigo chose this app (then called Read Heart) as the next Heart App. It was the top pick on 2026-11-28, over Paper
  Heart, Viva Heart, Tamil for children and the OR/Stats Lab app.
- Inigo will create a third Supabase account for it, because the main account (Prompt Heart, Watch Heart) is full and
  the second one holds Mentor Heart.
- Every intake answer took the default (Inigo, 2026-12-02: "Yes, fine"). The answers are in PRODUCT.md.

## 3. Scope of version 1

**In:**
- The diary: search and add (Open Library, then Google Books, or by hand); a shelf (want to read, reading, read);
  progress; rating and review with start and finish dates and re-reads; quotes with page and note; a yearly goal; a
  month and year Recap as a story image; a reading reminder, off by default.
- The library: browse and search free books and audiobooks in English and Tamil, download them, and manage storage.
- The reader: EPUB and source text, reflowable, with font size, line spacing, light, sepia and dark pages, Tamil fonts,
  a table of contents, bookmarks, and highlights that save to Quotes. A page viewer for PDFs.
- The player: LibriVox audiobooks and podcast episodes with background play, lock-screen controls, speed, a sleep
  timer and chapters; and read-aloud of any ebook with the phone's text-to-speech.
- Podcasts: search (Podcast Index), follow, new episodes on the shelf, stream or download; add a show by its RSS link,
  private feeds included.
- Your own libraries: OPDS catalogues (Kavita, Ubooquity, Calibre-Web, Calibre, Komga, COPS), Kavita's and
  Audiobookshelf's APIs with progress sent back, and the reader's own files and folders on the phone.
- Downloads: everything from a server, a free source or a podcast streams or downloads; background downloads, Wi-Fi
  only if chosen, automatic new episodes (off by default), and a storage page.
- Statistics: books, pages, minutes read and listened, streaks and the goal, by week, month and year, for every kind
  of book and for podcasts; on the phone only.
- Tracking by itself: progress, minutes read and listened, finishing, and a rating prompt on the last page.
- An optional account with sync between devices; settings, app lock, backup, Trash, What's new, Report a problem and
  the Heart Apps list.
- An `entitlements` table and a "Premium" flag in the code from day one, with nothing for sale yet.

**What Story Heart opens** (wide format support, Inigo, 2026-12-02):

| Kind | Formats | How |
| --- | --- | --- |
| Ebooks, reflowing | EPUB 2 and 3, KEPUB, MOBI, AZW, AZW3 (KF8), PRC, FB2, FBZ | foliate-js in a WebView: one reader with the same fonts, page themes, highlights, bookmarks and read-aloud for all |
| Ebooks, documents | TXT, RTF, HTML and XHTML, Markdown, DOCX, ODT | Turned into a simple EPUB on the phone when opened (mammoth for DOCX, the ODT and RTF text, `marked` for Markdown), then read in the same reader |
| Ebooks, pages | PDF, DjVu, fixed-layout EPUB | pdf.js (or a native PDF module, from the spike) and a DjVu viewer (djvu.js, its licence checked against the app's before use); zoom, page thumbnails, search where the file has text |
| Read-along | EPUB 3 with media overlays | The book's own recorded audio plays with the text highlighted as it goes |
| Comics | CBZ, CBR, CB7, CBT, PDF, fixed-layout EPUB, a folder of images (JPG, PNG, WebP, AVIF, GIF) | Comic viewer: fit, zoom, two-page spreads, right-to-left for manga, vertical scroll for webtoons; archives opened by libarchive (ZIP, RAR 4 and 5, 7z, TAR), decided by a spike |
| Inside archives | Any book or comic above inside a ZIP (`.fb2.zip`, `.epub.zip`) | Unpacked on open |
| Audiobooks | MP3, M4A, M4B, AAC, OGG Vorbis, Opus, FLAC, WAV, AIFF, ALAC, WebM and MKA audio, AMR | Android's media player (Media3, under `expo-audio`) |
| Audiobooks, less common | WMA, APE, WavPack, AC3, E-AC3, DTS | Media3's FFmpeg decoder extension, if its size (a few MB) is worth it; decided at milestone 5 |
| Chapters | M4B and MP4 chapters, MP3 ID3 chapter frames, Ogg and Opus chapter comments, CUE sheets, M3U and M3U8 playlists, a folder with one file per chapter, Audiobookshelf's chapters | Read when the book is added; the player jumps by chapter |
| Read-aloud | Every ebook format with text (not scans) | The phone's voices |
| Podcasts | MP3, M4A, AAC, Opus, OGG; video episodes (MP4, M4V); Podcasting 2.0 chapters (JSON) and transcripts (SRT, VTT, JSON) | The one player (video shown in it, sound alone with the screen off); a transcript view that follows the episode |
| Not possible | Kindle, Kobo, Adobe and Audible files with DRM; CHM and LIT (old Windows help and Microsoft Reader books) | Said plainly, never worked around; CHM and LIT may come later if a reader asks |

**The reader's features** (after Moon+ Reader, Inigo, 2026-12-02; all free unless marked):

| Area | Features |
| --- | --- |
| Pages | Paged or continuous scroll; page turns as slide, curl or none (curl only where the phone keeps 60 fps); two pages side by side in landscape and on tablets |
| Text | Font (the app's, plus the reader's own font files), size by pinch or slider, line spacing, margins, justify, hyphenation, paragraph indent and spacing, bold; publisher's styles on or off |
| Themes | Day, sepia, night and true black, plus custom text and page colours; follows the phone's dark mode or a timer; a warm night filter and brightness by sliding the left edge |
| Tap and gestures | Nine tap zones, each set to next, previous, menu, bookmark or read aloud; volume keys turn pages; swipe up and down edges for brightness and size |
| Auto-scroll | Moon+ Reader's modes: rolling blind, by pixel, by line and by page, with the speed changed while it runs |
| Read aloud | The phone's voices, the spoken sentence highlighted and followed, speed and pitch, a sleep timer, lock-screen controls, carrying on with the screen off |
| Look up | Long-press a word, then Look up: a sheet inside the reader. English from Open English WordNet built into the app (offline, private); Tamil words, and English ones it lacks, from Wiktionary (only the word is sent). No other app, browser or web search (Inigo, 2026-12-02). Translate comes later, also inside the app |
| Notes | Highlights in five colours, notes on them, bookmarks; all into Quotes; export to Markdown (Premium: PDF and the designed share cards) |
| Find your way | Table of contents, full-text search, a progress slider with chapter marks, "time left in chapter and book" from the reader's own speed |
| Status line | Time, battery, page, chapter and progress at the foot, each one optional |
| Comfort | Keep the screen on while reading, lock the orientation, full screen, a gentle reminder to rest the eyes |
| Statistics | Minutes, pages and speed per book, feeding the app's statistics (Premium: speed by book and year against year) |
| Sync | Positions, highlights and bookmarks sync with the account; Kavita and Audiobookshelf get progress back |

**Version 1.1:** Premium on sale; friends and the web version.

**Later:** a "currently reading" widget (a Premium extra), CHM and LIT, Jellyfin audiobooks, more
Indian languages, syncing downloaded files between phones (each phone downloads its own copy; positions and progress
do sync).

## 4. Stack

- Expo SDK 58 (the same as the other four apps; check the current SDK and its docs at stage 4), Expo Router with JS
  tabs, TypeScript. Needs a development build from milestone 0, since the reader and player use native modules.
- On the phone: `expo-sqlite` for the diary, the library catalogue cache and podcasts; a kv store for settings; and
  `expo-file-system` for downloaded books, audio and episodes, in the app's own storage.
- **Reader:** foliate-js in a WebView for EPUB, MOBI, AZW3, FB2 and CBZ, with epub.js (`@epubjs-react-native/core`)
  or Readium as fallbacks. A spike at milestone 3 decides: render a Tamil Wikisource book, a Gutenberg book and a MOBI
  at 200% font size on a mid-range phone. PDF through pdf.js in a WebView or a native PDF module. Comics in a page
  viewer; CBR and CB7 unpacked by libarchive (WebAssembly) or a native module, decided by a spike.
- **Player:** `expo-audio` with background playback and lock-screen controls, if SDK 58 supports both; otherwise a
  proven background-audio library. One player serves audiobooks and podcasts. Read-aloud uses `expo-speech` with the
  phone's voices.
- **Podcasts:** the Podcast Index through a Supabase edge function that holds the key and secret; an RSS parser on the
  phone for feeds and episodes.
- **Your own libraries:** an OPDS 1.2 client (Atom parsed with `fast-xml-parser`, shared with the RSS parser, and
  OpenSearch where the catalogue offers it); Kavita's and Audiobookshelf's REST APIs over `fetch`; sign-in details in
  `expo-secure-store`; Android's file picker (`expo-document-picker`) for single files and its folder access
  (`expo-file-system`'s Storage Access Framework) for watched folders.
- **Downloads:** a download queue that survives the app closing (a background download library, chosen at milestone
  3), Wi-Fi only if chosen.
- **Premium (1.1):** Google Play Billing through RevenueCat's `react-native-purchases` (check its Expo set-up at stage
  4). A webhook mirrors the entitlement to the account in Supabase.
- Backend: Supabase free plan on the third account. Email and password auth, Postgres with row-level security on every
  table, a storage bucket for profile photos only, and edge functions for podcast search and (1.1) entitlements. Book
  files and audio are never uploaded to our backend.
- Reused from the other apps (copy, then adapt): app lock and the app-privacy module, Trash with undo, toasts, action
  sheets, settings UI, JSON backup, the update prompt, the story image maker and Instagram Stories sharing (Watch
  Heart 1.8.0), Report a problem, the Heart Apps list, `withOptionalHardware`, and the Tools\expo scripts (ota.py,
  smoke.py, play_upload.py).

## 5. Content plan

| Source | Language | Use | Access | To check at stage 5 |
| --- | --- | --- | --- | --- |
| Open Library | All | Diary search, editions, covers | No key | Terms, the covers rate limit, a polite User-Agent |
| Google Books | All | Diary search fallback, Indian titles | Optional free key | Keyless quota, display rules |
| Project Gutenberg | English | Free ebooks (EPUB) | OPDS feeds and catalogue files, one book per tap | Terms of use, robot policy, the trademark rule (say "from Project Gutenberg", never brand the app with it) |
| Standard Ebooks | English | Well-made public-domain EPUBs | Its catalogue | Whether its feeds are open to apps; the books themselves are CC0 |
| LibriVox | English, some others | Free audiobooks | Public API, no key | Language filter, audio link reliability, credits shown per reader |
| Tamil Wikisource | Tamil | Classics and nationalised books as proofread text | Wikimedia APIs and EPUB export | Licence per book (public domain or CC BY-SA), attribution |
| Project Madurai | Tamil | Classics as Unicode etexts | Its etext files | Permission from its coordinators; keep the header page intact |
| Tamil Virtual Academy | Tamil | Nationalised books as PDFs | Its digital library | Terms and whether automated access is allowed; the CC0 status per book |
| Podcast Index | All | Podcast search and directory | Free key and secret, through our edge function | Its terms, rate limits, the User-Agent rule |
| Podcast RSS feeds | All | Episodes, audio, artwork | Public feeds | Show each show's name and artwork as its feed gives them; never re-host audio |

How the library is built:
- A **curated catalogue** for Tamil: a list of books with titles, authors, licences and file addresses, made by a script
  in the repo, checked, and shipped as data with each update. This avoids crawling sites that don't offer an API.
- **Live search** for the English sources that offer feeds or APIs, cached on the phone.
- Every book shows its source and licence on its page. Nothing is offered unless its licence is clear, and no book is
  ever behind Premium.
- Never show a source's error text on screen (the "no technical text" rule).

Who checks: Claude builds the catalogue and the licence notes; Inigo checks the Tamil titles and author names.

## 6. Data

On the phone (SQLite):
- `books`: source ids, title, authors, cover URL, pages, language, ISBNs, and the licence when it comes from the
  library.
- `reads`: one per reading, with shelf state, dates, progress, rating and review.
- `quotes`: book, text, page or position, and note.
- `goals`: year and target.
- `downloads`: book or episode, format, file path, size, and when it was downloaded.
- `positions`: the last place in each ebook, audiobook or episode, plus bookmarks.
- `sessions`: start, end, minutes, and whether it was reading, an audiobook or a podcast, for the Recap.
- `shows` and `episodes`: followed podcasts, their episodes, played state and position.
- `folders`: the reader's watched folders (their Android access grant) and the files found in them.
- `servers`: the reader's own libraries (kind, name, address, username); passwords and API keys live in secure storage,
  never in this table.
- Trash.

Everything has a client id and an updated time for sync.

Milestone 1 keeps the diary (`books` and `reads`: shelf, dates, page and percent) as one JSON value in the kv store
(`src/lib/diary.ts`; SQLite underneath on the phone, localStorage in the web preview), keyed by source (`free:`, `ol:`,
`gb:`, `me:`). Milestone 2 adds ratings, reviews, earlier readings and
quotes to the same value. It moves to these tables, with a one-time copy, at milestone 9, before sync (decided at
milestone 2: one value is quick at a diary's size, and keeps the web preview working); the keys carry over as client
ids. **Measured 2026-12-23 and dropped:** on the emulator a diary of 2,000 books opens in 22 ms from one value and 31 ms from a table; a change saves in 18 ms against 7 ms, and
page turns already wait and join up (`saveSoon.ts`). What was slow was a new phone signing in, which saved the whole diary once per record; it now saves each store
once per page of a sync (`gather`, `tools/sync-test`).

In Supabase (after sign-in): the same tables keyed to the user, except `downloads`, plus `entitlements` (Premium,
written only by the server). Row-level security on every table, so each person sees only their own rows. Friends'
tables arrive in 1.1.

Never leaves the phone: book and audio files, the reader's servers and their sign-in details, the app lock, settings, and anything written while signed out (until
the reader chooses to sync it).

## 7. Design system

Decided at stage 3. The direction to propose is "library and paper": warm paper, book-cloth colours and a serif for
titles and quotes, clearly different from Watch Heart's cinema style and Kural Heart's leaf and lamp. The reader gets
its own calm page themes (light, sepia, dark) and a Tamil reading font tested for clipping. The player and podcasts
share one listening look. Two or three directions are shown side by side for Inigo to pick.

## 8. Screens

- **Welcome:** what it is, start without an account or sign in.
- **Shelf (home):** what you're reading and listening to at the top, with progress and a Continue button that reopens
  the reader or player; new podcast episodes; then want to read and read; the goal ring for the year.
- **Library:** free books and audiobooks; English and Tamil tabs; collections (classics, nationalised Tamil authors,
  short reads, audiobooks); search; each book shows its source and licence and a Download button.
- **Podcasts:** followed shows, new episodes, search, "Add by RSS link", and a show page with its episodes.
- **Comic viewer:** a page at a time or two-page spreads, pinch to zoom, right-to-left for manga, progress by page.
- **Statistics (in You):** books, pages, minutes read and listened and streaks, by week, month and year.
- **Downloads and storage (in You):** what is downloaded and how much room it takes, Wi-Fi only, automatic episodes.
- **Your libraries (in Library):** the free library first, then each connected server as its own shelf; "Add a library"
  asks for the kind (OPDS, Kavita, Ubooquity, Calibre-Web, Komga, Audiobookshelf), the address and the sign-in, and
  tests the connection before saving. "On this phone" lists the reader's watched folders and files; "Add a folder"
  and "Open a file" bring more.
- **Search (diary):** one box for title, author or ISBN; results with covers; "Add by hand" at the bottom. Free
  editions found in the library are marked "Read free".
- **Book:** cover, details, your reads of it, rating, review, quotes, the shelf state, and Read or Listen when a free
  copy exists.
- **Reader:** the page, a slim progress bar, and a tap to show the controls (contents, bookmark, font, theme, listen).
- **Player:** cover, chapter or episode, play and pause, skip back and forward, speed, sleep timer.
- **Log:** a quick sheet for progress, finishing, rating and review.
- **Quotes:** every saved line and highlight, searchable, grouped by book.
- **Recap:** month and year, with minutes read and listened, the story image and the share buttons.
- **Premium (1.1):** what it adds, the two plans, the free trial, restore, and a plain line: "Everything you need stays
  free."
- **Profile and settings:** account, sync, Premium, goal, reminder, lock, downloads and storage, reader defaults,
  backup, What's new, Report a problem, About (with every source's credit).
- Empty and error states for each. An empty shelf invites the first search or a free book. No connection reads "No
  connection. Check your internet and try again.", and downloaded books and episodes still open.

The tab layout (Shelf, Library, Podcasts, Quotes, Profile, or a combined Listen tab) is settled at stage 3.

## 9. Motion

Follow the other apps: press feedback on buttons, native slide transitions, sheets that follow the finger, and a calm
fill for the goal ring. Page turns are a simple slide, with no page-curl effect. Everything is still under reduced
motion. Details are settled in DESIGN.md.

## 10. Privacy, permissions, notifications, accessibility

- Permissions: internet, notifications (the reminder, new episodes if the reader turns them on, and the player's
  controls), and the foreground service for media playback (Play asks for a declaration and a short video of the
  player). No storage permission: files live in the app's own folder. The camera (from 1.0.7) is optional: asked for
  on Scan a book alone, to read a paper book's barcode on the phone; no picture is kept or sent.
- No ads, analytics or tracking SDKs. RevenueCat (1.1) gets an anonymous app user id and purchase records only.
  Searching and downloading contact only that book's or show's source, and podcast search goes through our own edge
  function. A server the reader adds is contacted only by them, with their own sign-in.
- Plain HTTP (`usesCleartextTraffic`) is on for home servers only, enforced in the app's code: never for a public
  address. The reader's own files come through the file picker, so there is still no storage permission.
- The reminder is off by default and never names a book on the lock screen while the app lock is on.
- TalkBack labels on every control; the reader and player work with TalkBack; Tamil never clips at 200% font size;
  contrast is checked in every page theme.

## 11. Backup and sync

- Signed out: a JSON backup file through the Android file picker, as in the other apps. Book and audio files aren't in
  it; they can be downloaded again.
- Signed in: sync through Supabase using Watch Heart's sync pattern (client ids, updated times, deletes as tombstones).
  Reading and listening positions sync, so a book or episode continues on another phone after it is downloaded there.
- Add the new project to the keep-alive matrix in the private repo `inigo-code/prompt-heart-backups`, and to the
  nightly encrypted backup there.
- Delete account in the app plus a public delete-account page (Play requires both). Deleting the account doesn't cancel
  a Play subscription, so the app says so and links to Play's subscriptions page first.

## 12. Heart Apps rules

All of `Inigo's Playbook.md` section 0 applies. In particular:
- Commit as Inigo with the noreply address and no Claude lines.
- Never print keys; Inigo sets EAS environment variables and the edge functions' secrets.
- Ask before anything goes outside the computer.
- No technical text on screen.
- No required hardware (`withOptionalHardware` last in app.json's plugins).
- Report a problem from the master copy.
- Every GitHub release carries the APK under a fixed name, `storyheart.apk`.
- The sites and listings say "Free, with an optional Premium", never just "free". This is the first Heart App with a
  paid option.

## 13. Google Play release

- Listing in en-IN with screenshots made from demo data and public-domain books only.
- Data safety: account email, the reading diary (synced and encrypted in transit, deletable), purchase history (1.1),
  no sharing with third parties beyond purchase processing, and no ads.
- The foreground service declaration for media playback, with a short video of the player.
- Each source's credit in About, and on the store listing where its terms ask for it.
- Premium (1.1): a Play payments profile, BillDesk merchant verification, GST as applicable, the two subscription
  products, licence testers for test purchases, and an in-app "Manage subscription" link.
- A new personal account needs a closed test with testers for 14 days before production. The same testers as Prompt
  Heart can help.

## 14. Milestones

| # | What gets built | What Inigo sees at the end |
| --- | --- | --- |
| 0 | Skeleton: folder, repo, app.json, tabs, theme, shared pieces, a development build | The empty app opens on the phone, and the checks pass |
| 1 | Diary search (Open Library, Google Books) and add; the shelf | Search a real book, add it, see it on the shelf offline |
| 2 | Book page, log sheet, progress, rating, review, quotes | A full reading of one paper book, from start to review |
| 3 | Reader spike, then the library (English) and the reader with tracking | Download a Gutenberg book, read a chapter in airplane mode, see the progress move |
| 4 | Tamil library (Wikisource, Project Madurai, Academy PDFs) and the Tamil reading font | Read a Bharathi or Kalki book in Tamil at 200% font size, unclipped |
| 5 | Audiobooks (LibriVox) and read-aloud for ebooks | Listen with the screen off, with lock-screen controls; hear a Tamil book read aloud |
| 6 | Podcasts: search, follow, episodes, downloads, the shared player | Follow a Tamil podcast and play a downloaded episode offline |
| 7 | Your own libraries: OPDS, Kavita, Audiobookshelf; files and watched folders; comics (CBZ, CBR, CB7, CBT) and the other ebook formats; free comics | Read a book from a Kavita server and a CBR from a phone folder, hear an Audiobookshelf book, with progress showing on the servers |
| 8 | Goal, Recap with minutes and the story image; the reminder | A Recap shared to Instagram Stories |
| 9 | Account and sync on the third Supabase account | Two phones show the same shelf and the same positions |
| 10 | Polish and the quality gate (playbook stage 7) | Every line of the checklist ticked |
| 1.1 | Premium on sale; friends and the web version | A licence-test purchase unlocks Premium on two phones |

## 15. Decisions for the owner

| Decision | My default |
| --- | --- |
| Name | Story Heart (Inigo asked for a name that fits more than reading, 2026-12-02) |
| Package | `com.inigocode.storyheart`, permanent after the first Play upload |
| Supabase | A third account, created by Inigo (decided 2026-12-02) |
| Diary book data | Open Library first, Google Books as the fallback |
| A Google Books key | None at first; add a free key only if the keyless quota runs out |
| English free books | Project Gutenberg and Standard Ebooks; LibriVox for audiobooks |
| Tamil free books | Tamil Wikisource first, then Project Madurai and the Tamil Virtual Academy |
| Project Madurai | Inigo emails its coordinators before release, as its homepage asks |
| Tamil audiobooks | Read-aloud with the phone's Tamil voice, plus any LibriVox Tamil recordings |
| Reader engine | foliate-js in a WebView, decided by the milestone 3 spike (2026-12-02); epub.js only as a fallback |
| Podcast directory | The Podcast Index, through a Supabase edge function |
| Premium goes on sale | Version 1.1, with the data ready from version 1 |
| What stays free forever | The diary, every free book and audiobook, the reader, read-aloud, podcasts, sync, the basic Recap |
| What Premium adds | Detailed stats (reading speed, streaks, genres, year against year), extra Recap designs, extra reader fonts and page themes, unlimited custom lists (free gets three), quote and highlight export (PDF and Markdown), the home-screen widgets, and early access to new features |
| Premium price | ₹49 a month or ₹399 a year, with a 7-day free trial; set in Play Console, so it can change without an update |
| Billing | Google Play Billing through RevenueCat; no alternative billing at first |
| GitHub and F-Droid builds | Don't sell Premium; signing in with a Premium account unlocks it |
| Sign-in | Optional; the app works fully without an account (Premium needs one) |
| Friends and the web version | Version 1.1 |
| Goodreads and StoryGraph import | Built 2026-12-22, goes out with What's new 27 |
| Your own files and folders | Version 1 (milestone 7), through Android's file picker and folder access |
| Own libraries | OPDS for all (Kavita, Ubooquity, Calibre-Web, Calibre, Komga); Kavita's and Audiobookshelf's APIs for progress; free |
| Server sign-in details | Secure storage on the phone only; never synced or backed up |
| Plain HTTP servers | Home-network addresses only, after a warning |
| Reader features | As in the table above (after Moon+ Reader); the core (pages, text, themes, tap zones, read-aloud, look-up, notes, search) at milestone 3, the rest by milestone 10 |
| Reader engine for many formats | foliate-js first (EPUB, KEPUB, MOBI, AZW, AZW3, PRC, FB2, FBZ), epub.js as the fallback; the milestone 3 spike decides |
| Documents (TXT, RTF, HTML, Markdown, DOCX, ODT) | Turned into a simple EPUB on the phone, so one reader serves them all |
| DjVu | djvu.js, if its licence fits the app's; otherwise a native viewer, or later |
| Comic archives (ZIP, RAR, 7z, TAR) | libarchive in WebAssembly, or a native module if that is too slow on a mid-range phone |
| Rare audio (WMA, APE, WavPack, AC3) | Media3's FFmpeg extension, if its few MB are worth it (milestone 5) |
| Free comics | Comic Book Plus or Digital Comic Museum, only if their terms allow an app; checked at stage 5 |
| Automatic podcast downloads | Off by default; Wi-Fi only when on |
| Statistics | Worked out on the phone; free: books, pages, minutes, streaks, goal; Premium: reading speed, genres, year against year |
| Ratings | Half stars, out of five, as in Watch Heart |
| Look | "Library and paper", picked from two or three directions at stage 3 |
| Public Heart App | Yes: Play, GitHub APK, F-Droid and its own site |

## 16. Kickoff prompt

```text
Read Inigo's Playbook, PRODUCT.md, DESIGN.md and PLAN.md fully. Build Story Heart one milestone at a time,
starting at milestone 0. After each milestone: run typecheck, lint and tests, check the screens on the web preview at
phone size and on the emulator, update HANDOFF.md, commit as Inigo (no Claude lines), and report in five lines what
changed and what wasn't checked. Follow DESIGN.md exactly. Use demo data for every screenshot. Never print keys.
Offer only books whose licence is clear, and never put a book behind Premium. Ask before pushing, publishing or
creating any account.
```

## 17. Acceptance checklist

- [ ] A book can be found and added to the diary in under ten seconds on mobile data
- [ ] The shelf, book pages, quotes and every downloaded book and episode open in airplane mode
- [ ] A Tamil title is found by search and shows without clipping at 200% font size
- [ ] A Tamil book from the library reads without clipped or broken letters at 200% font size on a 360dp phone
- [ ] Every library book shows its source and licence, and none lacks a clear licence
- [ ] Project Madurai texts keep their header page and credits
- [ ] Reading in the app moves the book to Reading, updates progress and counts minutes
- [ ] Reaching the last page asks for a rating once, and "not now" is respected
- [ ] An audiobook or episode keeps playing with the screen off and responds to lock-screen controls
- [ ] Read-aloud reads a Tamil book with the phone's Tamil voice, and says plainly how to add one when it's missing
- [ ] A podcast can be found, followed and played; a downloaded episode plays in airplane mode
- [ ] The Podcast Index secret appears nowhere in the app bundle
- [ ] Deleting a download frees its space, and the diary entry stays
- [ ] No book, comic, audiobook or episode the app offers opens another app, a store or a browser
- [ ] A book added by hand behaves like any other book
- [ ] Without an account, nothing is sent anywhere except searches and downloads
- [ ] Two signed-in phones end with the same shelf and positions after editing on both
- [ ] Deleting the account removes every row and photo from Supabase, after pointing to Play's subscription page
- [ ] The Recap image shows the right counts for a month with no books ("a quiet month", never a zero to feel bad about)
- [ ] The reminder is off on a fresh install and respects the app lock
- [ ] Every feature marked free works without Premium, and no screen mentions Premium more than once a week
- [ ] No screen shows a source's or server's error text
- [ ] TalkBack can search, add, download, read, listen, rate and share
- [ ] The release APK requires no hardware (`sync_android_features.py` passes)
- [ ] The new project is in the keep-alive matrix and the nightly backup
- [ ] An OPDS catalogue from Kavita, Ubooquity and Calibre-Web each lists, searches and opens a book
- [ ] Progress made in Story Heart shows in Kavita and in Audiobookshelf, and theirs shows in Story Heart
- [ ] No server password or API key appears in the database, a backup file, Supabase or the logs
- [ ] A plain-HTTP address outside the home network is refused with a plain explanation
- [ ] An EPUB, KEPUB, MOBI, AZW3, FB2, TXT, RTF, HTML, Markdown, DOCX, ODT, PDF and DjVu each open from the phone, and nothing asks for storage permission
- [ ] A fixed-layout EPUB keeps its pages, and an EPUB 3 with media overlays plays its audio with the text highlighted
- [ ] A CBZ, CBR (RAR 4 and 5), CB7, CBT, a folder of images and an `.fb2.zip` each open; a manga reads right to left and a webtoon scrolls
- [ ] An MP3, M4A, M4B, AAC, Ogg Vorbis, Opus, FLAC, WAV, AIFF and ALAC file each play; chapters come from an M4B, an MP3 with chapter frames, a CUE sheet and an M3U
- [ ] A folder of MP3s plays as one audiobook, in the right order
- [ ] A podcast with Podcasting 2.0 chapters and a transcript shows both
- [ ] A watched folder shows a file added to it the next time the app opens
- [ ] A DRM-locked file says plainly that it can't be opened
- [ ] A download finishes with the app closed, and waits for Wi-Fi when that is chosen
- [ ] The statistics match the sessions for a week of reading and listening, and send nothing anywhere
- [ ] (1.1) A licence-test purchase unlocks Premium, survives a reinstall, and unlocks the GitHub build after sign-in
- [ ] (1.1) Cancelling in Play removes Premium at the end of the period and keeps all the reader's data
