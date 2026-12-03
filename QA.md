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
- **Up next**: a queue you add to (Play next, Play last) and reorder; playing goes on to the next. 1.1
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

### Comics, webtoons, manga and manhwa (Webtoon, Mihon, Perfect Viewer, Panels)

The weakest part today: CBZ and CBT files open as pages, and that's all.

- **Right to left** for manga, chosen per book (and guessed from the file's metadata). 1.1
- **Vertical scroll** with no gaps for webtoons and manhwa. 1.1
- Fit width, fit height, pinch and double-tap zoom, two-page spreads in landscape. 1.1
- CBR (RAR) and CB7: held back by unRAR's licence (F-Droid) and rarity. Later
- Free comics (Comic Book Plus, Digital Comic Museum) when their terms allow an app: PLAN.md stage 5, still to check.
- Kavita and Komga serve comics over OPDS: there for CBZ.
