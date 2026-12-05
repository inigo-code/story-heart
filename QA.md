# Story Heart: test pass and what the best apps do

The 1.0.0 release was pulled back on 2026-12-04 after Inigo found it unfit: books that wouldn't download, podcasts
saying "No connection" on Wi-Fi, lag, placebo buttons, playing issues, and no way back to the podcasts he follows. This
file is the full test pass that followed (build 43 on the emulator, every screen), and each part of the app set beside
the best single-purpose app for that job. 1.0.1 ships when every item marked **1.0.1** is done and tested.

Inigo's direction (2026-12-04): Story Heart brings into one app what an ebook reader, a reading diary, an audiobook
player, a podcast app and a comics, webtoon, manga and manhwa reader each do best. Each part should hold up against
the best app of its kind, not against nothing.

## Bugs, worst first

| # | Where | What happens | Cause | For |
|---|---|---|---|---|
| 1 | Free books | 13 hand-picked English books never download ("Check your connection") | Standard Ebooks now answers apps with a web page | Fixed (cf670fd): from Project Gutenberg |
| 2 | Podcasts | 7 of India's top 25 shows say "No connection" on Wi-Fi | The XML parser's entity limit (1,000) | Fixed (cf670fd) |
| 3 | Free books | Treasure Island takes minutes to download; Pride and Prejudice, The Jungle Book and 740 library books are 2 to 49 MB | Gutenberg's illustrated editions | **1.0.1**: over 2 MB, the text-only edition (under 1 MB) |
| 4 | Player | While audio is playing, every tab page and episode row redraws twice a second (lag everywhere) | Every player listener took the whole state | **1.0.1** (`usePlayerWith`) |
| 5 | Player | Play and pause answer up to half a second late | The button waited for the player's next report | **1.0.1** |
| 6 | Player | Listen or Play shows a plain Play button and 0:00 for seconds while the part loads; nothing says it's coming | The first status report wipes "Loading" | **1.0.1** |
| 7 | Player | A part or episode that can't be played sits on Play forever | Player errors are ignored | **1.0.1**: a plain line and stop |
| 8 | Player | A seek before a part has loaded does nothing | Android ignores it | **1.0.1** |
| 9 | Mini player | Shown only on the four tabs: on a book, a show, Downloads, Stats and the rest, what's playing can't be seen or paused | Mounted in the tab layout | **1.0.1**: on every page but the reader and the player |
| 10 | Podcasts | No place for the shows you follow: a strip above the charts, gone when nothing loads | No library view | **1.0.1**: Your shows (see below) |
| 11 | Podcasts | Following a show from the chart pushes the whole page down under your finger | "Your shows" appears above the chart | **1.0.1** (fixed by 10) |
| 12 | Podcasts | An episode row says "Paused" with no place; a half-heard episode looks like a new one | Rows don't read the kept place | **1.0.1**: minutes left and a bar, Played |
| 13 | Book page | More only says "Sharing and lists comes in a later update" | Placebo | **1.0.1**: real actions |
| 14 | Show page | More only says "Sharing comes in a later update" | Placebo | **1.0.1**: real actions |
| 15 | Quotes | The first-quote steps say holding a line and sharing a card come "(soon)"; both work | Stale text | **1.0.1** |
| 16 | Downloads | Three "A book no longer in the library" rows of 1 KB that open nothing | Entries left by books that are gone | **1.0.1**: cleared |
| 17 | About | "What's new" shows as "What's" | The heading's second line is cut | **1.0.1** |
| 18 | Goal | "No goal this year" under a chosen goal reads as a fact; it's a button that clears the goal | Label | **1.0.1** |
| 19 | Recap | "3 days in a row" beside a 6-day streak | It's the month's best run | **1.0.1**: says so |
| 20 | Reader | Every failure to get a book says "Check your connection" | One message for all | **1.0.1**: busy source, not a book, no room |
| 21 | Search | "One field for everything" finds books only: not podcasts, episodes, your own books or quotes | Not built | 1.1 |
| 22 | Reader | Changing the theme, the page follows the sheet about half a second late | The WebView restyles after | Later |
| 23 | Player | "Loading…" under the buttons comes and goes, so the speed and sleep buttons jump | The line is drawn only while loading | **1.0.1**: its room is always kept |
| 24 | Podcasts | Continue listening doesn't show an episode just paused | The list redrew only when what's playing changed | **1.0.1**: on play, pause and each return to the tab |
| 25 | Show page | "Mark every episode heard" gives no sign it did anything | No answer | **1.0.1**: a line with Undo, which puts back half-heard places |
| 26 | Podcasts | New episodes take five a show, so a daily show's week is cut short | A fixed slice | **1.0.1**: ten |
| 27 | Everywhere | Some actions seem to do nothing until the page is opened again: marking episodes, Continue listening, and anywhere a page reads a book's shelf or place while drawing (the "placebo" feel) | The React Compiler kept the first answer of calls like `heardOf(ep)`, `entry(id)` and `placeOf(key)` | **1.0.1**: the 17 files that read the stores while drawing opt out (`'use no memo'`); seen in the compiled code and on the web preview |
| 28 | What's new | With many lines, the sheet runs off the top: its title and the newest lines can't be seen or scrolled | The sheet didn't scroll | **1.0.1**: it scrolls under the status bar, and lists only what's new in this version |
| 29 | Podcasts | A show followed from Discover isn't in Your shows until the app restarts | The followed list was refreshed only while Your shows was on screen | **1.0.1** |
| 30 | Podcasts | With no show followed, an episode half heard has no Continue listening | The empty card replaced the whole page | **1.0.1**: Continue listening above it |
| 31 | Podcasts | Heard episodes stay in New episodes | No filter | **1.0.1**: unheard only, as the podcast apps keep it |
| 32 | Comics | A tap in the middle of a comic page turns it instead of showing the controls | The page is drawn at its own size and scaled down; the tap's place wasn't scaled | **1.0.1** |
| 33 | Comics | In the strip, the title and page line sit over the pictures, and the page number stays behind at the end | The labels drew over the strip; a short last page never reaches a third of the way down | **1.0.1**: the strip fills the screen, its page shows with the controls, and its last screen is its last page |
| 34 | Comics | "About 8 hours left in the book" on a five-page episode | The reflowable estimate was used, and taken as the reader's pace | **1.0.1**: pages to go, and comics don't count toward pace |
| 35 | Library | A comic episode's cover is cut to a sliver, its title cut off | Wide art was cropped to a book's shape | **1.0.1**: wide art shows whole, over a blur of itself |
| 36 | Catalogues | A catalogue added by an address without its last slash (Unglue.it) opens, but none of its sections do; and the message speaks of a home Wi-Fi | Its relative links were read against the address as typed, not the one the server answered from | **1.0.1**: the answering address; a public catalogue's message speaks of the connection |
| 37 | Comics | The page round a comic stays white in the Night and Black themes | The reader page's own white body covered the theme's colour (books draw their own) | **1.0.1** |
| 38 | Catalogues | A summary shows `&rsquo;` for an apostrophe | Only four entities were read | **1.0.1**: all named and numbered ones |
| 39 | Catalogues | Some of Unglue.it's books never download, with a message about the connection | Their library (OAPEN) lets only web browsers past a bot check, which an app mustn't get round; and only a book's first file was tried | **1.0.1**: each of its files in turn, then a plain line saying its library didn't let Story Heart download it |
| 40 | Everywhere | Pages fill in section by section for up to a second after they open, every time (the "lag" and "not smooth" feel) | Every page's sections rose in 70 ms apart over 420 ms, on pages opened many times a day | **1.0.1**: pages open whole; the rise stays only on the welcome, a recap and a streak, quicker |
| 41 | Everywhere | Presses wobble: covers, cards, tab icons, Follow and the play button bounce back past their size | Springs with little damping (ratios 0.4 to 0.65), and a squash to 70 to 80% | **1.0.1**: a 100 ms sink and a plain return; a small, settled spring only on the reader's own acts (stars, shelf, Follow) |
| 42 | Tabs | Switching tabs fades the page and bounces the icon | A fade between peers, used dozens of times a day | **1.0.1**: tabs switch at once; the pill glides in 200 ms |
| 43 | Pages | Pages open three different ways (from the right, fading up, fading), and Android's own crossfade shows two pages half see-through at once | Per-page transitions | **1.0.1**: one slide for every page; the reader, searches and the player keep theirs; reduce motion fades |
| 44 | Sheets | Sheets come up with a dark slab rising behind them, and a few hundred ms late | RN Modal's "slide" moves the dimmed backdrop too, and its window fade holds the sheet back | **1.0.1**: the page dims in place while the sheet slides up by its own height, drawn by the app (the More menu went from about 350 ms to 180 ms after the tap on the emulator) |
| 45 | Library | Covers and stars squash every time a page shows them | The shelf pop and star pop ran when the page first drew, not only when they changed | **1.0.1** |
| 46 | Player | The progress bar surges and stops twice a second while playing | Each half-second step eased in and out | **1.0.1**: steps run at an even speed; jumps are quick |
| 47 | Read aloud | While it reads, Highlight shows all the time and the pause and stop bar is gone | foliate turned to each sentence as a *selection*, so the page reported the spoken sentence as the reader's own pick | **1.0.1**: it turns to the sentence as a place; the read-aloud bar always stays while it reads, with a highlight's or a pick's buttons above it |
| 48 | Read aloud | Only play, speed and a cross | | **1.0.1**: a paragraph back and on, play or pause, speed, and a stop square |
| 49 | Welcome, Home | The first covers come in late | The five hand-picked covers were fetched from Standard Ebooks each time (about 1.4 s each on a phone) | **1.0.1**: they come with the app (480 px WebP, 244 KB in all) |
| 50 | Home and every tab | What scrolls under the floating tab bar shows through the phone's navigation buttons (3-button navigation) | Nothing behind the bar | **1.0.1**: the page's colour rises from the foot of the screen to the bar's middle |
| 51 | Player | Stop sits at the top right, where Close usually is; few tools | | **1.0.1**: a menu (⋯) holds Go to the book or show, Bookmarks, Mark as played and Stop; under the controls: any speed from 0.5× to 3×, sleep, chapters, bookmarks of moments, an episode's notes |
| 52 | Everywhere | No dark theme | Colours were fixed | **1.0.1**: Same as phone, Light or Dark (You > Look); the reader's page follows until a theme is picked |
| 53 | Start, Library, Home | Taps lag and pages are slow to fill, worst at start and on the first visit to Library | Every shelf of covers was put on screen at once (Library held the phone for about 2.8 s on the emulator, Home about 1.7 s at start), and each row drew three screens of covers ahead | **1.0.1**: sections off screen are drawn as the page scrolls near them, one a frame, and rows draw less ahead. On the emulator Home draws in 0.2 s (was 0.9) and no stall at start or in Library passes 0.26 s (was 1.2 and 1.3 s) |
| 54 | Podcasts | No Up next: an episode's end stops everything | | **1.0.1**: Play next and Play last (press and hold an episode, or open it on its show page), the list in the player (play now, move, remove, clear); the next one starts when an episode ends, or when it's marked played. Checked on the emulator |
| 55 | Library, Home | Scrolling stutters just after a shelf appears | Each row was a list that measured and filled itself behind the scenes | **1.0.1**: a row draws its first five covers, and the rest a few a frame once it's swiped |
| 56 | Every tab | The page still shows faintly behind the phone's navigation buttons | The page's colour under the bar stopped at 94% | **1.0.1**: fully solid from just above the bar's middle down |
| 57 | Player | An audiobook or episode takes a while to start after Play | LibriVox's site was asked for the chapters only on Play (it can take seconds); every file went through redirects first (archive.org, podcast download counters); the player was made on the first Play | **1.0.1**: a book page fetches its recording as it opens, and recordings listened to are kept on the phone; the file's real address is found ahead (the book page, a finger on an episode's Play, the next part, Up next); what was playing is made ready a moment after the app opens |
| 58 | Player, mini player | Stop is buried in the ⋯ menu | | **1.0.1**: Stop in the tools under the controls (the episode's notes moved to ⋯), and a cross on the mini player while it's paused |
| 59 | Home, Library, Search | Audiobooks only as a row called Listen free | | **1.0.1**: the row is Audiobooks with See all (all 1,800), an Audiobooks chip in Library that turns every shelf to audiobooks, and Audiobooks in Search's Browse |
| 60 | Your libraries | A catalogue or Audiobookshelf can be searched only on its own page, and a catalogue's shelves lose the search box | Most catalogues offer search only on their first page | **1.0.1**: Search looks in every library you added ("In your libraries", each with See all); every page of a catalogue keeps its search |
| 61 | Reader | No pinch for type size | | **1.0.1**: two fingers spread or pinch the type, shown as they move, set when they lift (books whose text flows) |
| 62 | Reader | Pages jump when turned (a tap, a volume key, a swipe let go) | foliate animates only when asked | **1.0.1**: the page slides over in 300 ms, at once with reduce motion on |
| 63 | Read aloud | The volume keys turn pages instead of changing the voice's volume | The keys turned pages whenever the reader was open | **1.0.1**: while it reads aloud the keys are the media volume, even between sentences |
| 64 | Library | A section head loses its last word ("Most read this") | Android measures a title set with negative letter spacing a hair short | **1.0.1**: section heads at natural spacing |
| 65 | Icon | The flame and heart looks religious | | **1.0.1**: a new icon, an open book with a sound wave rising from it whose bars make a heart (book, audiobook and podcast in one); chosen from twelve rounds in `design/icon-ideas/` and checked against about 200 Play icons (none close; six audiobook apps put a book in headphones, which it avoids) |
| 66 | Podcasts | Charts, new episodes and artwork come slowly beside Pocket Casts; every open starts blank and loads again | A list past its age waited for the network; a show asked Apple for its feed before reading it; whole feeds downloaded (one is 12 MB); every picture came at 600 px, and an episode's often at 3000 px | **1.0.1**: lists show what the phone holds at once and refresh behind; a show's feed is known from the chart or search, so it's read straight away; only the first 400 KB of a feed is asked for; Apple's artwork in the size drawn (a tile's is a tenth of the bytes), the show's for episodes that repeat it, and as JPEG (Apple sends PNG by default: 754 KB at 600 px, 179 KB as JPEG), kept in memory |
| 67 | Podcasts, a show | No pull to refresh | | **1.0.1**: pull down on Podcasts (both places) and on a show |
| 68 | Search | Finding a book to read and finding one to track look alike; "For your diary" doesn't say what to do | | **1.0.1**: "Free in Story Heart: read or listen now, free to keep" and "Other books, to track: not free to read here. Tap + to add one to your diary"; each free book shows Read (or Comic) and Listen; a podcast's name searches podcasts a tap away |
| 69 | A found book | A book from search shows only its title, author and year | | **1.0.1**: About this book, subjects, About the author (photo, years, bio), More by them (the free library's own first, marked Free) from Open Library or Google Books, kept a month; Free to read here when the library has the same book |
| 70 | Your books | The same book could be added twice from two servers, and adding one already there said nothing | Only the same file or link was caught | **1.0.1**: the same file (kind and size), link, or title and author in the same kind of file opens the copy you have, and says so |
| 71 | Podcasts | No way to bring shows from another podcast app | | **1.0.1**: Move your shows: bring them from an OPML file (Pocket Casts, AntennaPod, Overcast and most others export one), or send yours; a show already followed isn't added twice |
| 72 | Tab bar | Switching Home to Library makes the bar jump | The tapped tab waited for its page to draw, then the capsules slid, the new one over the old | **1.0.1**: the tab lights at once and the capsule changes in place; the other tabs are drawn behind Home once it settles |
| 73 | Whole app | The app starts over (splash, every page drawn again) each time it is opened after Back | On Android 16 Back on Home finished the activity, through React Native's back handling, though Android 12 and later mean to keep a root activity | **1.0.1**: Back on the first screen puts the app in the background (`plugins/withBackToBackground.js`), so it opens where it was |
| 74 | Library | Books and audiobooks added from the phone don't show in Library | Your books lived only on its own page | **1.0.1**: Your books in Library (books and audiobooks, a tap opens or plays them); audio files picked together, or a folder of them, are one audiobook with its parts, titled by its folder, "From this phone" in the player |
| 75 | Home, Library | Scrolling feels laggy and shaky | Sections drawn as they scrolled near mounted mid-scroll, on the UI thread | **1.0.1**: a section draws once the scroll rests (checked twice, 120 ms apart) |
| 76 | Library | Catalogues and Audiobookshelf are scattered (chips, Your books, Sources) | | **1.0.1**: one Net Library: cards in Library with an Add card, its own page (was Sources), and a section in Your books |
| 77 | A server's page | The address is the title, huge, wrapping into the search box | Servers added by address were named by it | **1.0.1**: the catalogue's own name (from its first page) or Audiobookshelf / Your catalogue, the address small under it; a page title stops at three lines |
| 78 | A server's page | OPDS and Audiobookshelf lists load slowly; Audiobookshelf covers blank | Each open asked again with nothing shown; each OPDS page also read its search description, and the first page was read twice; ABS signed in again each start; covers took the token in the address, which newer servers refuse | **1.0.1**: lists as last seen show at once and refresh behind; search description read once; the ABS token kept; covers asked with the sign-in header and kept on the phone |
| 79 | Your books, a folder | A chosen folder is named "primary:Audiobooks", and one whose audiobook was already picked says "No books in it yet" | The phone's own name for the folder was shown; only its ebooks were counted | **1.0.1**: the folder's plain name; its audiobooks count, so it says every book in it is above |
| 80 | Your books | Books and audiobooks with no cover stay without one | A cover came only from the file itself, an audiobook's folder picture, or a catalogue open to all | **1.0.1**: Find covers in Your books (shown while some have none): looked up by title and author on Open Library, then Google Books, only when tapped, taken only when the title (and author) match, kept on the phone; the book's own cover replaces a found one when it opens. A catalogue's cover that needs the sign-in is downloaded with it |
| 81 | Account | Followed podcasts, episodes begun and Up next don't sync (Pocket Casts syncs them) | Only the diary's records synced | **1.0.1**: each followed show (with its name, artwork and feed, so one added by link plays on the other phone), each episode begun (Continue listening) and Up next (episodes as episodes; your own audiobooks stay on their phone) sync; places and heard marks already did. They ride in the 'prefs' rows as `kind:id`, so the server needs no change. Checked with two pretend phones on one pretend server: follow, unfollow, Up next, heard and begun all carry over |
| 82 | Whole app | Features in more than one place under different names: the Net Library on its own page, in Library and again inside Your books (with its own Add going elsewhere); You says "Your books and libraries"; "My shelves" beside Your books and Your shows; the Net Library page opens on the free library's own sources | Grew screen by screen | **1.0.1**: Your books is the phone's books, with one row to the Net Library; You lists Your books and Net Library apart; Your shelves; the Net Library page starts with your servers, then catalogues to add and Add by link, and ends with what's already in the free library |
| 83 | Servers, search, podcasts | A server or source that doesn't answer leaves a spinner up for a minute or two (the endless Finding… of Find covers) | Android's requests wait without end for a host that doesn't answer | **1.0.1**: every request to a server, a catalogue, Open Library, Google Books, LibriVox or a feed gives up after 20 seconds (a whole feed 45), and shows what was kept or the plain problem |
| 84 | Your books | A book downloaded from a server before it was named shows the server's address as its source | The name was kept when it was added | **1.0.1**: a book's source is its server's name now; a folder's is its plain name |
| 85 | Library | Tamil has Wikisource's classics but little modern writing (Kindle and Pratilipi are full of it, behind a store or an account) | Only Wikisource was read | **1.0.1**: 348 books from FreeTamilEbooks.com, writers' own CC BY, BY-SA and BY-ND and public-domain books (NonCommercial left out), each licence read from its EPUB, Wikisource's copy kept where both have a book. On the emulator: the cover, "CC BY-SA" and FreeTamilEbooks.com on the page, the EPUB downloads from the Internet Archive and opens, Tamil reads cleanly and doesn't clip at 200% |
| 86 | Book page | At 200% text size the two buttons cut their words short ("Readi…", "Continue..") and the source too | Two buttons side by side | **1.0.1**: from 150% they go one above the other, and the source takes its own line |
| 87 | Found book | A book found in search (Robin Sharma's) had no description and two "Put it on a shelf" buttons | Only Open Library was asked; a card under the page repeated the button | **1.0.1**: the other source (Google Books, or Open Library) is asked by title and author when one has no description; the card is gone |
| 88 | Home | "Chosen for you" opened Library | It pointed at the Library tab | **1.0.1**: it opens all the picks, chosen from your languages and interests |
| 89 | Book page | The author's name and arrow did nothing | Drawn as a link with no action | **1.0.1**: it opens Search with their name |
| 90 | Your books | A book of your own said "Reading this book comes in a later update" | The page checked only for a library download | **1.0.1**: it opens in the reader, as from Your books |
| 91 | Player | After Stop, the player stayed in the phone's notifications | expo-audio keeps a media session while a player holds anything | **1.0.1**: Stop lets the player go; the next Play makes a new one. On the emulator: no Story Heart notification after Stop |
| 92 | Player, pages | The player's credits ran under the phone's buttons; the mini player had only play | No strip under the buttons | **1.0.1**: a solid strip under them on every page; the mini player has 10 back and 30 on |
| 93 | Tab bar | A tapped tab's capsule went dark for a moment, like a glitch | Its name faded in half a second after the capsule (seen at 20 frames a second) | **1.0.1**: the name comes with the capsule |
| 94 | Podcasts | "Your shows" was a flat grid; show pages and the player were a flat colour | | **1.0.1**: "Your podcasts", in folders by genre with their artwork (one whole, two or three leant together, four as a mosaic) and new-episode counts; a show's page and an episode in the player sit on their artwork, blurred, as Apple Podcasts does. Seen on the emulator with six shows in four folders |
| 95 | Reader | Type and page looked plain | A list of controls | **1.0.1**: a live preview of your page, page tiles, a size track, typefaces and line spacing drawn, Pages or Scroll. Seen on the emulator |
| 96 | Summaries | No book summaries (Headway, Blinkist) | | **1.0.1**: summaries from Wikipedia, credited (CC BY-SA 4.0): a novel's plot, or a book of ideas section by section, with minutes to read and Listen. On free and found book pages when one exists, a shelf in Library and Home, and all of them in Summaries (46 popular books checked) |
| 97 | Articles | No way to save a web page or follow a site (Instapaper, Raindrop, Feedly) | | **1.0.1**: share a page from the browser to Story Heart: it is saved with the date and time and read in the reader as the article alone (Readability), with its title, site, writer and picture, offline too. Read later (to read and read, minutes, progress, long-press to mark or delete), Feeds (any site's RSS or Atom, 32 popular feeds by topic checked to give whole articles). On the emulator: a BBC article shared from outside opened Articles and read cleanly; following The Guardian listed its articles and one opened whole |
| 98 | Code | A `` in two regular expressions had become a backspace character: Quotes' chapter names (`ui/quote.tsx`) and the reason FreeTamilEbooks books are left out (`make_freetamil.py`) | Written through a shell that read `` as a backspace | **1.0.1**: both put right, and every source file checked for control characters. Neither changed what readers saw: a chapter name came out the same, and a book without a clear licence was left out either way |
| 99 | Reader | Text ran over itself at the top and foot of the page | The chapter and page labels had no background over the scrolling page | **1.0.1**: the label strips are solid, in the page's colour |
| 100 | Library | A shelf in full (Audiobooks and the others) had no way to narrow it | | **1.0.1**: filters by genre, language and order on every shelf page (`kind/[tag]`) |
| 101 | Buttons | Sign in and other buttons sometimes needed a second tap | With the keyboard up, the first tap only closed it; slow actions could be pressed again | **1.0.1**: pages keep taps while the keyboard is up; slow buttons show a spinner and can't be pressed twice (`busy`) |
| 102 | You | No way to set a name or photo | | **1.0.1**: Your profile (You, the face at the top): name, photo (the system photo picker, no permission), a line about you, and what friends see. Home greets you by name |
| 103 | Summaries | Wikipedia's summaries were a poor match for Headway's | No openly licensed summaries of popular books exist; Headway's and Blinkist's are their own | **1.0.1**: key ideas of 30 popular books, written for Story Heart: overview, page-by-page ideas, takeaways, Listen, Save, keep a line as a quote, summary of the day, Continue; reading them counts minutes. Wikipedia stays for novels' stories |
| 104 | Motion | Moving between pages and scrolling felt clanky | Heavy rows drew during the page's slide; long episode lists drew at once | **1.0.1**: lower rows wait for the slide to end (`Settled`, `Later`); a show draws 30 episodes, then Show more |
| 105 | Streak | Asked whether 15 minutes a day is recorded by itself | | Yes: the reader, PDFs, the player and key ideas add minutes while you read or listen (the reader stops counting after 3 idle minutes) |
| 106 | Friends | No friends (Watch Heart has them) | | **1.0.1**: invite codes (10 tries an hour), friends' shelves, reviews, streaks and this week's minutes, a feed on Home, friends who have a book on its page, cheers on books, all as each friend chooses to share. Needs `supabase/friends.sql` run on the project |
| 107 | Storage | Kept web answers and picture caches grew without end | | **1.0.1**: `tidy.ts` clears kept answers after 45 days (feeds after 7) and old cache pictures after 3; Downloads shows what's kept and can clear it |
| 108 | Loading | Importing podcasts or adding sources showed nothing while it worked; your own books opened slowly | Large files were read in small slices through JavaScript | **1.0.1**: a working toast while shows are added, spinners on slow buttons; books up to 12 MB are read in one native step |
| 109 | Streak | The streak felt flat | | **1.0.1**: the day's celebration bursts into sparks with embers, the day number rolls over, badges at 3, 7, 14, 30, 50, 100, 200, 365, 500 and 1,000 days (Streak page), progress to the next, Share; the flame on Home pops when the streak rises |
| 110 | Email | The sign-in email had no logo | An orange dot stood in | **1.0.1**: the icon from the site; paste `supabase/email-templates/code.html` into Confirm signup and Magic Link again |
| 111 | Switches | On switches had a teal knob in the web preview and a white knob on a white track in the dark look | | **1.0.1**: one `Toggle`, ink track and knob in the ink's opposite |
| 112 | Friends | The add-a-friend field pushed Add off the screen; without the server the code spun for ever | | **1.0.1**: the field shrinks to fit; it says the code couldn't be fetched and offers Refresh |
| 113 | Switches | In the dark look the on knob was a dark circle hanging off a white track, lost against the card | Android's knob overhangs the track | **1.0.1**: dark look, a white knob on a grey track; light look, black track and white knob. Seen on the emulator |
| 114 | Screen readers | Buttons with an icon were read with a stray comma first (", 5 minutes, A page or two") | The icon's glyph counted as an empty word in the button's name | **1.0.1**: icons are hidden from screen readers. On the emulator the chips read "All", "Literary fiction" |
| 115 | Library | A shelf opened by a link was titled with its tag ("audio") | | **1.0.1**: Audiobooks, Chosen for you, Comics, else the tag capitalised |
| 116 | Downloads | A saved article showed as 1 KB | Its size was read from the file handle it was written through | **1.0.1**: read from a fresh handle (new saves) |
| 117 | Code | The CBT writer (`bookFiles.ts`) held seven raw NUL bytes in its strings, so tools took the file for binary | | **1.0.1**: written as ` `; no other source file holds a control character |
| 118 | Start | The libraries' 5,900 books were built three seconds after start, all at once, and a cover or the Continue card built a whole library to find one book | `warmLibrary` loaded all three together; `book()` built a library for any of its ids | **1.0.1**: they load one at a time, 8, 10 and 12 s after start; one book is found from its own row (`libraryBook`), and a cover's colours come from its id (`freeArt`). The splash fades out in 0.2 s. On the emulator a cold start reaches its first frame in about 1.05 s |
| 119 | Splash | A reader who chose Dark on a light phone saw a white splash flash into the dark app (and Light on a dark phone the reverse) | Android 12 and later draw the splash from the phone's mode, before any of the app's code runs | **1.0.1**: `plugins/withAppearanceAtStart.js` reads the Appearance setting at each start and hands it to Android (`UiModeManager.setApplicationNightMode`), so the next splash is drawn in it. On the emulator (phone light, app Dark): the splash is dark, and the opening animation never white |
| 120 | Key ideas | An idea ended without its point drawn out, and the first page didn't say whom the book is for (Headway does both) | | **1.0.1**: "Who it's for" on the first page, and each of the 178 ideas ends "In one line", written for Story Heart; held, it keeps as a quote, and Listen reads it. Its bar and the dots take the cover's brighter colour in the dark look (`markOf`), where the tint all but vanished. Seen in the web preview |
| 121 | Player | An episode marked heard while it sat paused in the mini player (Mark every episode heard, on its show) kept its place, and Play went on from there (0:26 on the emulator) | `markHeard` passed over what was in the player; `play` and `toggle` resumed the loaded file without asking whether it was heard | **1.0.1**: what's paused is marked too and goes back to its start; a heard episode always plays from the start. Seen on the emulator: paused at 0:16, marked heard, Play started at 0:00 |
| 122 | Player | Streamed audio waited for 2.5 s of sound before starting, 5 s after running dry | ExoPlayer's defaults in expo-audio | **1.0.1**: 1 s and 2.5 s, by `scripts/patch-expo-audio.mjs` (npm's postinstall, so on EAS too). On the emulator's fast connection the first sound came about 1.5 s after the tap either way: the gain is on slow mobile data, to check on a phone |
| 123 | Articles | A saved article kept only its lead picture; and a picture over 200 KB made the reader start a new part, so the lead sat alone on page 2 and every picture began a page, with "min left in chapter" counting parts | Only the og:image was fetched; `sectionsOf` counted a picture's data as text | **1.0.1**: the article's own pictures (in its `<article>` or `<main>`, else from its title on; not logos, faces, icons or trackers; at most 16 and about 3.5 MB) are fetched into the page; the lead isn't shown twice; pictures don't count toward a part's size; small icons and those in links are dropped. Seen on the emulator with two Public Domain Review essays: 16 and 18 pictures inline with their captions, the lead with the title, 17 min left for a 15-minute article |
| 124 | Player | Coming back to an audiobook or episode after a while started mid-sentence, where it stopped (Audible, Pocket Casts and Apple Podcasts step back) | Resume went to the exact kept place | **1.0.1**: smart rewind (`rewindFor` in `player.ts`): 5 s back after a minute away, 15 s after 15 minutes, 30 s after an hour, in `play` and `toggle`; not on a heard or finished one. Seen on the emulator: paused at 0:58 for over 15 minutes, Play picked up at 0:43 |
| 125 | Player | The sleep timer cut the sound off mid-word, and its shortest choice was 15 minutes | `sleepNow` paused at once | **1.0.1**: the volume falls over the last 8 s (`fadeOut`, restored by `endFade` on any change), and 5 and 10 minutes are offered. The new choices seen on the emulator; the fade is to hear on a phone |
| 126 | Mini player | Its progress line jumped every half second, and the stop cross popped in and out | The width came straight from each report | **1.0.1**: `Hairline` runs at an even speed between reports and moves quickly after a skip (Reanimated, out of the layout); the cross fades in 120 ms and out in 100 ms; reduce motion respected |
| 127 | Tab bar | With the mini player up, the page showed through the gap between it and the tab bar; on pushed pages a sliver showed under the mini player | The solid foot stopped at the bar | **1.0.1**: the tab bar's foot reaches behind the mini player (`useMiniRoom`), and `PageMini` lays a solid foot to its middle. Seen on the emulator, on Home, the Audiobooks shelf and a book's page |
| 128 | Library | The Audiobooks shelf (1,800 designed covers) janked on every fling: about 11% of frames, p99 up to 150 ms | 18 rows drawn before the first frame, and each designed cover measured its title afresh | **1.0.1**: `fitTitle` is cached; `kind/[tag]` draws five rows to start, two at a time after, and lets far rows go. On the emulator: later flings 4.6 to 9% janky with p99 65 ms; the very first fling over new covers is still about 16% |
| 129 | Search | Ten kinds in Browse by kind had no icon | Missing from `KIND_ICON` | **1.0.1**: every kind has one. Seen on the emulator |
| 130 | Design | About's "A HEART APP" badge was uppercase and fixed orange, its What's new dots and the toast's icon and action were orange, and the Quotes example's hairline vanished in the dark look | Against DESIGN.md (no eyebrows, colour only from books and the flame, `C` only) | **1.0.1**: "A Heart App" sits in the version line; the dots are grey; the toast is white on deep, its action underlined; the hairline is `C.line`. About seen on the emulator |
| 131 | Book page | A book with nothing to read inside the app had a Read button that said "comes in a later update" | A placeholder toast | **1.0.1**: no Read button then (PLAN.md section 2). No book in today's catalogue lacks a file, so it only guards |
| 132 | Library | The first fling over covers not yet seen still janked (about 12% of frames on the Audiobooks shelf after a fresh start) | react-native-svg drew each designed cover on the screen's thread as it scrolled in: with its shapes switched off the same fling was 5% | **1.0.1**: small covers (up to 140 dp) show their design as one of 99 bundled pictures (`scripts/make-cover-shapes.mjs` renders them with resvg from `coverShapes.ts`; `coverPictures.ts` requires them, 830 KB), decoded away from the screen's thread and kept; big covers draw the same shapes as a few paths (one per colour, 20 elements down to 2 for the dots), checked pixel for pixel against the old drawing. On a freshly started emulator, alternating builds four times: 8.5% janky against 11.8%, lower in every pair, for about 40 MB more of decoded pictures. An SVG picture through expo-image was tried and dropped: it replays every path on every frame |
| 133 | Podcasts | Shows followed, imported from another app or not, were gone after the app was opened again, and the folders with them | The start-up tidy-up (tidy.ts) took every `pod:` value without a fetch time for a stale web answer: it deleted `pod:following`, `pod:known`, `pod:followedAt` and `pod:started` at each start (and Clear them now did too) | **1.0.1**: only values stored as `{ at, data }` are let go, and the reader's own keys never. Shows lost on a phone before this come back only through sync (signed in) or a new import |
| 134 | Podcasts | Folders shuffled: a show moved between folders, imported shows all sat in More | A show's genre came from wherever it was met: Apple's chart (the top genre), its lookup (a sub-genre first, such as Documentary) or its feed (its own spelling, `&amp;`) | **1.0.1**: `genreOf` maps every genre to Apple's top ones, spelled one way. The folder page redraws when follows or feeds change, reads only its own shows' feeds after it slides in, and says when it's empty |
| 135 | Podcasts | A show's page opened slowly | It drew 30 episode rows while sliding in, then read the phone's copy again and drew them all again | **1.0.1**: 8 rows as it slides in, the rest after; the copy is checked after the slide and not drawn again when it's the same. Its blurred backdrop (and the player's) is a small copy of the artwork scaled up, blurred once, where it was the artwork blurred at full-screen size twice. On the emulator a show now opens like a book page (3 to 5 slow frames at the start) |
| 136 | Start | The change from the splash to Home was laggy: its fade got about 3 frames | The fade ran while Home drew and the start-up work (what was playing, sync, the reminder) ran inside it | **1.0.1**: the splash hides once Home's first frame is drawn, and work that can wait starts after it (`start.ts`). Recorded on the emulator: the fade now runs about 8 frames, evenly |
| 137 | Summaries | Summaries were short (about 450 words), only 30 books, and Wikipedia's on a book's page was also called Summary | | **1.0.1**: 47 books; each idea has a third paragraph and a Try this step (about 900 words a book); Wikipedia's is From Wikipedia everywhere, Summary is only Story Heart's own |
| 138 | Library | Long shelves still janked a little after the covers | Each tile was a dozen views with an animated press of its own | **1.0.1**: a tile is a pressable, a cover (one view on Android), a plank and two texts, the headphones a letter in the author's line |
| 139 | Design | Stats' chart used fixed greys and month dates at 8 px; the streak and profile tiles' labels sat left of their numbers when they wrapped; a tag and a feed chip were fixed heights that clip at 200% text | | **1.0.1**: greys from `C`, month dates every fifth day at 11 px, labels centred, heights grow with the text |
| 140 | Everywhere | Still janky while something played or a download ran | Every page left open under the current one (each tab, each page pushed before) redrew whenever the player, downloads or follows changed | **1.0.1**: `freezeOnBlur` on the stack and the tabs: a page out of view waits and catches up when it's shown again. Not yet felt on a real phone |

Motion checked on the emulator by recording the screen (about 10 frames a second): tab switches, a page opening, the
More menu and the shelf sheet. Feel (press timing, sheet speed, the slide) still wants a real phone: the emulator drops
frames, and a sheet still takes about 200 to 330 ms to show there, most of it Android opening the Modal's window.

Checked and working: cold start, Home, Library, collections, a book page, download with Close (it keeps going and the
page shows it), the reader (cover, contents links, page turns, type and page sheet, scroll mode), the audiobook and
episode player (play, pause, skip, speed, sleep timer), follow, episode download, Statistics, Streak, Goal, Recap,
Reminder, Downloads, Your books, My shelves, You, Sign in, App lock, Backup, About, the chart, podcast search, Add a
library, Add a book, Quote. No crash and no JavaScript error in the log.

## Beside the best app of each kind

### Podcasts (Pocket Casts, Apple Podcasts, Overcast, AntennaPod)

They open on **your** shows; discovery is a second place. All four have:

- **Your shows**: the followed shows as a grid of artwork, each with its count of new episodes. **1.0.1**
- **New episodes** from them, newest first, each with Played, a place (minutes left) and download. **1.0.1**
- **Continue listening** / In progress: episodes started and not finished. **1.0.1**
- **Up next**: a queue you add to (Play next, Play last) and reorder; playing goes on to the next. **1.0.1** (press and hold an episode, or open it on its show; the list is in the player)
- Downloaded episodes, and a history of what you heard. Downloads exists (You > Downloads); a link from Your shows. **1.0.1**
- Per show: sort newest or oldest, mark all played, unfollow, notifications for new episodes, auto-download. Unfollow and mark played **1.0.1**; the rest 1.1
- Skip silence, volume boost, chapters, trim intro. Chapters 1.1; the rest later.

Story Heart today: charts first, a strip of followed shows when the network answers. **Plan:** the Podcasts tab gets
two places at the top, as Library has: **Your shows** (opens first once you follow anything) and **Discover** (the
charts as now).

### Audiobooks (Audible, BookPlayer, Smart AudioBook Player, Voice)

- A big player with chapter list, speed, sleep timer: **there**.
- Mini player on every screen: **1.0.1** (bug 9).
- Bookmarks with notes in an audiobook; Audible's clips. 1.1
- Sleep timer that shakes to extend, fades out. Later
- Your own audiobook files and folders, and Audiobookshelf: **there**.
- Time left in the whole book, not only the part; finished books marked. Time left 1.0.1 (the player shows the part only).

### Ebook reader (Apple Books, Kindle, Moon+ Reader, KOReader)

- Themes, sizes, fonts, lines, pages or scroll, volume keys, look up, search, highlights in colours, notes,
  bookmarks, read aloud: **there**.
- Brightness in the reader, margins, more fonts (Literata, OpenDyslexic). 1.1
- Tap a page edge to turn, swipe; links work: **there**.
- Reading position synced across phones (with an account): there.

### Reading diary (Goodreads, StoryGraph, Bookly)

- Shelves, progress, dates, rating and review, rereads, quotes, a yearly goal, streak, stats and recap: **there**.
- Bookly's timer for a paper book (start, stop, pages). 1.1
- StoryGraph's moods and pace on finishing; a half-star. Later
- Import from Goodreads (CSV). 1.1

### Comics, webtoons, manga and manhwa (Webtoon, Mihon, Kotatsu, Perfect Viewer, Panels)

- **Right to left** for manga: guessed from ComicInfo.xml (`<Manga>YesAndRightToLeft`), chosen per book in How it
  reads, kept with the book's place (and synced). **1.0.1**
- **One long strip** for webtoons and manhwa: every page under the next with no gaps, loaded as they come near and let
  go when far; guessed from tall pages (over 1.9 times as tall as wide) or ComicInfo's format. **1.0.1**
- Pinch and double-tap zoom in the strip; a phone turned sideways shows two pages in page mode. **1.0.1**
- Zoom in page mode (pinch on a single page). Later
- CBR (RAR) and CB7: held back by unRAR's licence (F-Droid) and rarity. Later
- Free comic: **Pepper&Carrot** (David Revoy, CC BY 4.0), 39 episodes in English and 8 in Tamil, its pages
  downloaded into one comic file on the phone. **1.0.1** (`tools/library/make_peppercarrot.py`)
- Comic Book Plus, Digital Comic Museum: their sites block apps (403); no clear terms for an app. Not offered.
- **Sources** (Library): Kotatsu and Mihon take extensions, which are downloaded code that reads other sites, mostly
  copied manga; Play bans apps that download code, and Tachiyomi was shut down over it. Story Heart takes catalogues
  only (OPDS): Unglue.it to add with a tap, the reader's own Komga, Kavita, Calibre-Web and Audiobookshelf, and any
  catalogue or source list (a small JSON file naming catalogues) by its link. **1.0.1**
- Public catalogues checked 2026-12-04: Gutenberg's OPDS (503), Standard Ebooks (401, patrons only), Feedbooks and
  Wikisource's export (bot walls), Internet Archive (no answer): not offered. Unglue.it answers.
- Checked 2026-12-04 for more free books (Anna's Archive was asked for and refused: it shares books without permission).
  **FreeTamilEbooks.com fits:** 907 modern Tamil books in 35 genres, listed by its WordPress API
  (`/wp-json/wp/v2/ebooks`, `genres`, `authors`; its `/opds/` is behind a bot wall, so not that), each EPUB stored on
  archive.org (the download link redirects there), and each book's licence written inside its EPUB (`dc:rights` or
  the title page): CC BY, CC BY-SA, public domain, and some CC BY-NC-SA. A build script like `make_tamil.py` would
  read the licence from each EPUB once and keep only books with a clear one. **OAPEN does not fit yet:** its OAI-PMH
  feed answers (45,200 books, each with its CC licence and file link in the `xoai` format, mostly PDFs) but its REST
  API is closed to outside addresses, and the files themselves and its website are behind a bot wall, so the app
  can't download them. DOAB's API is closed the same way. OAPEN gives API access on request.
