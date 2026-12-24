# Story Heart

A diary for everything you read and listen to, with a free library of English and Tamil books, audiobooks and
podcasts. Free, with an optional Premium (on sale from 1.1). Read `PRODUCT.md` (who it is for, brand rules), `PLAN.md`
(the plan, milestones, decisions), `DESIGN.md` (the look, drawn from Apple Books, Blinkist, Headway and Audible) and
`HANDOFF.md` (where things stand) before changing anything. From another account, start with `START-HERE.md`. It follows Heart Apps\Inigo's Playbook stage by stage.

Built like the other Heart Apps: Expo (SDK 58), React Native, Expo Router, EAS builds and `eas update` over the air.

## Layout

- `index.ts`: the entry.
- `src/app/`: the routes. `(tabs)/` holds Home (`index`), Library, Articles (Read later and Feeds), Podcasts and Quotes in a floating tab bar; pushed
  pages: `search`, `book/[id]` (a free book), `read/[id]` (the reader), `entry/[id]` (a book in the diary), `shelf` (My shelves), `downloads` (books and episodes on the phone), `mine` (Your books: files and folders from the phone), `sources` (Net Library: catalogues to add, and by link), `server-add`,
  `server/[id]` (an OPDS catalogue or an Audiobookshelf server), `player` (what's playing: a see-through layer, closed by a pull down), `add` (a book
  by hand), `quote` (keep or edit a quote), `story-lines` (StoryLines: the bank of lines from books, with a For you shelf), `collection/[id]` (a Little library), `little-libraries` (all of them), `kind/[tag]` (a Library shelf in full), `streak`, `badges` (every badge; with `of`, a friend's), `favourite` (choose a favourite book, author, podcast or line; `kind=send`: a book to send a friend), `goal`, `stats`, `recap`, `lists`, `list/[id]` (one list), `liked` (every book with a heart), `premium` and `support` (Premium's page and the badges for supporters; only where Premium can be bought), `reminder`, `likes` (What you like: the interests, changed any time), `whats-new` and `credits` (from About), `show/[id]`, `podcast-folder` (a genre of Your podcasts), `chart`, `podcast-search`, `summaries` (all of them), `ideas/[id]` (a book's key ideas: overview and reader), `profile` (You: numbers, badges, favourites, Friends, the reader's books), `settings` (everything that can be changed, behind You's gear), `profile-edit` (name, photo, about you), `friends` (your code, add a friend, For you, this week, goals together), `friends-see` (what friends see, a switch for each), `friend/[id]` (a friend's shelves and shared quotes), `comments` (on a friend's book or your own, for all of its reader's friends), `thread` (replies on a review: its owner and one friend), `goal-together` (start a goal with friends), `account` (sign in and sync), `import` (Bring your books: Goodreads and StoryGraph), `lock` (App lock), `backup`, `about`, `+not-found` (a link that leads nowhere).
- `src/lib/`: no UI. `settings.ts` (one kv-store value), `storage.ts` (expo-sqlite kv-store; `storage.web.ts` for the
  web preview), `whatsNew.ts`, `heartAppsList.ts`, `problemReport.ts` and `problemLog.ts` (master copies in
  Heart Apps\Tools\expo\problem-report).
- `src/lib/catalog.ts`: the hand-picked free books (each with its designed cover), the Little libraries (`COLLECTIONS`, under 10 books each; `FACES` holds the covers Home draws without loading the libraries, so keep it in step; `todaysLibraries` gives Home and Library six a day) and genres, and the
  English library from `gutenberg.json` (built by `tools/library/make_gutenberg.py`) and the Tamil library from `tamil.json`
  (`tools/library/make_tamil.py`), and modern Tamil books from FreeTamilEbooks.com in `freetamil.json`
  (`tools/library/make_freetamil.py`; resumable), and the free comic Pepper&Carrot from `peppercarrot.json`
  (`tools/library/make_peppercarrot.py`; its pages download into one CBT), more comics by series from `comics.json` (`tools/library/make_comics.py`: MiniFantasyTheater, Little Nemo, Mimi & Eunice and the superheroes of the 1940s, packed by `comics-work/pack.py`, `pack_nemo.py` and `pack_mimi.py` and come from GitHub or, when it's slow, the Archive: `fetchComic` in `bookFiles.ts`; a large one opens while it comes: `zipWatcher`, `onComicPage`, and a finished one the same way, `findComicPages`; `comicSeries`, ids `cx-<series>-<number>`), and children's picture books from Pratham Books' StoryWeaver from `picturebooks.json` (`tools/library/make_picturebooks.py`; one book per story, `other` its edition in the other language; `fitPage` in `reader/main.js` fits their pages, and the paginator's `ahead` draws the next one before it's turned to). `net.ts`: the app's user agent. `mybooks.ts`: the reader's own books (files, folders, from their servers). `coverFind.ts`: Find covers for them (Open Library, Google Books). `covers.ts`: the classics' real covers (Standard Ebooks' paintings, CC0) from `realCovers.json`, served from the app's site (`..\Sites\Story Heart\covers`), the best-known bundled (`assets/covers/`, listed in the generated `coverFiles.ts`); `refCoverUri` for a diary book. All made by `tools/library/make_covers.py` with its rules in `covers.json` (matches by hand, covers kept out, which are bundled); its `tamil` step makes FreeTamilEbooks' covers small for the site, with their colours in `tamilCovers.json`. `pdf.ts`: the PDF page module
  (`modules/pdf-pages`, Android's PdfRenderer).
  `sources.ts` (suggested catalogues and source lists: OPDS addresses only, never code), `serverCount.ts` (each Net Library's book count, once a day: `bookCount` in `opds.ts` and `abs.ts`), `servers.ts` (Unglue.it is there from the start, `UNGLUE_IT`, given once and never asked until opened or searched; `ownServer` for the reader's own; passwords in expo-secure-store; synced as `server` without the password or Kavita's key, `shareable`, which a new phone asks for once; `label`, `renameServer`: the reader's own name for a Net Library; add one only through `tryServer`, and sign requests with `basicAuth(server, url)`, which gives the password to its own host alone), `opds.ts` (OPDS 1 and Kavita's progress), `abs.ts` (Audiobookshelf), `librarySearch.ts` (Search's "In your libraries"),
  `serverSync.ts`.
- `src/lib/storyLines/`: StoryLines, about a thousand lines from books in English and Tamil, from Wikiquote (CC BY-SA), on shelves: classics from the library (a line opens its book) and modern books (short quotations with their Open Library cover; nothing to read). `readerLines` and `lineMood` make the For you shelf, Line of the day and the opening line follow the reader's own books and streak; `lines.ts` is generated by `..\Tools\expo\story-lines` (harvest, pick by number, `make_storylines.py`; see its README), never typed by hand. A line kept goes into the diary's quotes with `bank` set (not counted for the quotes badges).
- `src/lib/keyIdeas.ts` and `keyideas/*.json`: key ideas of popular books (Headway's kind of summary; each idea's paragraphs, its line and a `try`), written for Story Heart in its own words, with the reader's progress (synced as `ideas`). The only summaries: Wikipedia's retellings were taken out (QA.md 142); notes and sources live only in About's Credits.
  `profile.ts` (name, bio, photo, what friends see; synced as `prefs`/`profile:me`, the photo in the private `avatars` bucket), `profilePhoto.ts` (expo-image-picker, the system photo picker, and a 512 px JPEG).
  `friends.ts`: friends by invite code (and `invite.html` links), their shelves, feed and reactions, through the functions of `supabase/friends.sql`; books sent, reading together, goals together, replies, shared quotes and listening through `supabase/friends2.sql` (`friends_extra`); favourites, badges, comments, cheers, asks and people you may know through `supabase/friends3.sql` (`friends_more`; run 2026-12-22; `more` is null until the server has answered once, and none of it is drawn); Report and Block through `supabase/friends4.sql` (run 2026-12-22; `more.blocks` missing means a server without it, and neither is offered; `ui/safety.tsx`); kept on the phone and refreshed behind. `tidy.ts`: kept web answers (only values stored as `{ at, data }`; the reader's own `pod:` keys never) and cache pictures cleared when old.
  `push.ts`: this phone's push address, given to the server while Notes from friends is on (`supabase/friends5.sql`, run 2026-12-23; Firebase, from 1.0.4: SETUP.md section 8). `friendNotes.ts`: Notes from friends, a background check (expo-background-task) defined from `index.ts`, at most one note a day.
  `badges.ts`: which badges are won and when, worn ones, surprises kept (synced as `prefs`/`badges:me`); the badges themselves, titles and words are in `growth.ts`. `favs.ts`: favourites (synced as `favs:me`); `authors.ts`: authors to choose from and their photos (Open Library).
  `settle.ts`: `settled()`, when no page is moving; links from outside (`app/+native-intent.ts`), tapped notes and shared pages wait for it, or a page can stick on top.
  `pile.ts`: the root Stack's rule for a page asked for again: never lifted from the middle of the pile, which could blank the app (`node tools/pile-test.mts`).
  `start.ts`: `whenShown`, work that waits until the splash has gone, and `inQuiet`, heavy jobs one at a time while no finger is moving. `saveSoon.ts`: writes that wait and join up (`gather`: a sync's records, each store written once; `node tools/sync-test/run.mjs`). `importBooks.ts` and `importFile.ts` (`.web.ts`): a Goodreads or StoryGraph file read into the diary. `autoDownload.ts`: new episodes of followed shows by themselves, within the room given (`modules/network-kind` tells Wi-Fi from mobile data).
  `articles.ts`: Read later (a page fetched once and kept as `ar-` books, `.html`, read through Readability in `reader/documents.js`) and feeds (RSS, Atom), with `POPULAR` feeds checked to give whole articles; Read later and feeds synced as `article` and `feed` (the link, never the page). `shareIntake.ts`: pages shared from the browser (the local module `modules/share-intake`, and the SEND intent filter in app.json).
- `src/lib/diary.ts`: the reader's books on three shelves, with progress, dates, rating and review, earlier readings,
  and quotes (one kv-store value until the tables of PLAN.md section 6). `booksearch.ts`: any book from Open Library, then Google Books (no keys; dev builds
  fall back to a few public-domain books when the network is closed). `bookinfo.ts`: a found book's details (about, subjects, author, more by them), kept a month. `librivox.ts` (and `librivox.json`, by
  `tools/library/make_librivox.py`): the library's free audiobooks. `player.ts`: the one player (expo-audio) for
  audiobooks and episodes (it finds a file's real address ahead, `warm`), with the lock screen, speed, sleep timer, kept places, bookmarks of moments (`clips`) and Up next (`queue`). `progress.ts`: minutes a day (by kind) and the streak. `stats.ts`: a week, month or year's
  numbers. `reminder.ts` (expo-notifications: two weeks of notes set ahead, again as the diary or the day's minutes change; a tap opens the book's diary page; `.web.ts` none) and `reminderNotes.ts` (what each note says: the book being read, how far, a nudge to finish it). `shareImage.ts` (a view as a story picture; `.web.ts` none).
  `lock.ts` (App lock: expo-local-authentication; `.web.ts` none). `backup.ts` (the diary as one file; `.web.ts` none). `wipe.ts`: Sign out and remove (everything off the phone, then a restart).
  `supabase.ts` (null until its two EXPO_PUBLIC_ values are set) and `sync.ts` (the account and sync: `syncable`, podcasts in `podSync.ts`,
  `touch`, one `records` table; `supabase/schema.sql`, `sync2.sql` (run 2026-12-22), `supabase/SETUP.md`).
  `podcasts.ts` (feeds read ten at a time, `inLane`; streamed and cut at 100 episodes, `feedStart`; a feed already kept is asked for its top only, with its ETag, and joined, `readAgain`; `checkFollowed` looks at every followed show, at the app's start, on coming back and on opening Podcasts, each at most every 20 minutes; saves go through `put`, one at a time and off the JS thread; `knownStore` for covers as they come, `showsReady` for Your podcasts' first-load count; shows with a feed's own cover get Apple's sized copy once, `appleArt`): Apple's public charts, lookup and search, each show's RSS feed (only its start is asked for), and shows added by link;
  lists are kept on the phone and shown at once, refreshed behind (`onFresh`, `refreshPodcasts` for pull to refresh), and OPML in and
  out (`opmlFile.ts`; `.web.ts` a file input and a download).
  `episodes.ts` and `episodeFiles.ts` (`.web.ts` streams): episodes to play and download. `downloads.ts` and `bookFiles.ts`
  (`.web.ts` for the preview): free books downloaded to the phone. `positions.ts`: where the reader left each book. `bookmarks.ts`: the reader's bookmarks. `pace.ts`: the reader's own
  reading speed, for time left. `volumeKeys.ts`: volume keys turn pages (the local module `modules/volume-keys`).
  `dictionary.ts`: the reader's Look up, English from `assets/dictionary/en.db` (Open English WordNet, built by
  `tools/dictionary/make_dictionary.py`), else `wiktionary.ts` (Tamil, and what WordNet lacks; `.web.ts`: Wiktionary only); `smallWords.ts` comes first (he, as, thou: words WordNet leaves out).
- `src/reader/`: the reader. `page.ts` is generated (don't edit): `reader/main.js` and `vendor/foliate-js` bundled by
  `scripts/make-reader.mjs`. `ReaderView.tsx` (a WebView; `.web.tsx` an iframe), `bridge.ts` (the messages), `pdf.tsx` (PDFs, page by page as
  pictures), `reader/comic.js` (CBZ and CBT; a webtoon strip with zoom), `reader/comicPages.js` (a comic's pages: turned with the finger, pinched, two taps, panel by panel), `reader/comicLook.js` (finds a page's panels and blank margins; a comic whose file has a `panels.json`, as Little Nemo's do, uses that), `comic.tsx` (the comic's page grid, How it reads, the place bar's preview, the next issue), `reader/documents.js` (text, Markdown, web pages, Word, OpenDocument and RTF made into books), `search.tsx` (search in the book), `aloud.tsx`
  (read aloud with the phone's voice, expo-speech), `look.ts`
  (themes, sizes), `fonts.ts` (the page's @font-face rules).
- **You, lists and writers' photos (2026-12-23).** `ui/readerCard.tsx` (the card at the top of You in the leading book's colours, and its four tiles), `lib/lists.ts` and `ui/lists.tsx` (the reader's own lists; `list/[id]` a list, `lists` all; synced), `lib/likes.ts` and `ui/likes.tsx` (the heart on a book's page and Liked books: any number, the reader's alone unless they switch on Your liked books in What friends see, then on a friend's page through `supabase/friends6.sql`; synced a book at a time; the heart is only ever a like, and Favourites, the four on the profile, wear the crown),
  `lib/authorFaces.ts` and `authorFaces.json` (the 5,475 writers people look for most, best read first, each matched by who they are and every face looked at: `knownFace`, `searchKnown`, `readRank`, `whoIs`; made by `tools/library/make_author_faces.py`, whose `author-faces/` holds what was gathered and the pictures left out), `lib/authorPhotos.ts` (everyone else's photos from Wikipedia, namesakes told apart by a book of theirs or by who is most looked up, twenty in one question, kept a month: `wantPhotos`, `photoFor`; never one request a writer), `lib/freeSearch.ts` (the library's own answers first in the favourites' search).
- **Premium's extras**, all through `lib/extras.ts` (`useExtraAccess`: `open`, `locked` (the Play build without Premium: a preview with `ui/premium.tsx`'s gold mark) or `hidden` (everywhere it can't be bought: not a word)). In the web preview
  `localStorage.premiumPreview = 'open'` or `'locked'` shows them. Statistics in full (`lib/deepStats.ts`, `ui/deepStats.tsx`), five more Recap pictures (`ui/recapLooks.tsx`, drawn in units of a 360 by 640 card), Reader+ (`reader/look.ts`'s `plus` pages and
  typefaces, `tools/fonts/make_reader_fonts.py`), the quotes as a PDF or Markdown (`lib/quotesBook.ts` the words, `quotesBookFile.ts` the file; `expo-print` only through `require`, it throws without its native half). `lib/premium/` and its screens are shared
  by the Heart Apps (master in `..\Tools\expo\premium`, `sync_premium.py`): never edit them here. `lib/premiumSetup.tsx` is Story Heart's own words and prices; `supabase/premium.sql` and `functions/revenuecat-webhook` its server side.
- `src/widget/`: the home-screen widget (react-native-android-widget, patched in `patches/` as in Watch Heart): `reading.ts` (what it shows, from the
  stores, also with the app closed; no book named while App lock is on), `ReadingWidget.tsx` (its drawing; `'use no memo'`), `WidgetSync.tsx` (keeps it in step, and
  makes its pictures: Sudar and designed covers captured out of sight into `widget/`), `widgets.ts` (nothing of the library is loaded in an app without its native half). Its tap is
  `storyheart://continue`, answered in `app/+native-intent.ts`. A change to its `app.json` entry needs a build.
- `app.config.js`: adds Firebase's file to a build when it's there (SETUP.md section 8), and changes nothing without it.
- `vendor/foliate-js/`: the reading engine, MIT, copied from its author's GitHub at a pinned commit (see its README).
- `src/ui/`: `theme.ts` (tokens `C`, chosen at start for light or dark (`SCHEME`, `DARK`, the `appearance` setting;
  a change restarts the app), fonts `F`, `fontFor`, type scale, radii), `statusBar.tsx` (`PageStatus`: a page with its own colour at the top asks for light or dark digits, and `LayerStatus` does it for a full-screen layer; never use `StatusBar` in a page), `parts.tsx` (text, icons, buttons,
  round header buttons, page frames (`Page`; its `list` draws a long list as it scrolls, `pinned` keeps a search and its shelves under the top bar, `toTop` a Back to top button), `Field` (a form's field with its name above), `TitleBar` (the bar over a scrolled page), `SwitchRow` (a row with a switch, tapped anywhere), `KeyboardRoom` and `useKeyboardReveal` (the field in use stays above the keyboard), rows, chips, tags, `Later`: a tab page's section drawn as it scrolls near), `cover.tsx` (real and designed covers, `artFor`, `tintOf`; the designs' shapes and palette in `coverShapes.ts`, as bundled pictures in `coverPictures.ts`, made by `scripts/make-cover-shapes.mjs`),
  `books.tsx` (tiles, rows, stacks, collection cards), `goal.tsx` (ring, streak, week), `motion.tsx` (`Tap`, `Rise`, `Grow` (a book's cover growing into its page), `tick`, `SheetModal`, `SheetBackdrop` and `SheetPressable` for every bottom sheet (never a `Pressable` around a list: on Android it stops a slow drag): it rises once its window is on screen, and can slide away with `leaving`), `diary.tsx` (the shelf sheet `chooseShelf`, Continue card, shelf tiles), `refCover.tsx` (a diary book's cover),
  `log.tsx` (`Stars`, the log sheet `openLog`), `miniPlayer.tsx` (over the tab bar), `listen.ts` (`listenTo`), `quote.tsx` (`QuoteCard`), `track.tsx` (the one slider), `mark.tsx` (the app's own logo as a small tile, wherever it signs its name; never the flame, which is the streak's), `celebrate.tsx` and `flame.tsx`
  (the streak), `purchase.tsx` (`celebratePurchase(kind)` and `PurchaseHost`: a thank-you scene for each thing sold; its pictures in `assets/thanks`, listed in the generated `purchaseArt.ts`), `podcast.tsx`, `welcome.tsx`, `icons.tsx` (Solar's icons as two fonts, Linear at rest and Bold when filled, one tone, by Material Icons' names; `iconGlyphs.ts` generated by `tools/fonts/make_icon_fonts.py`, whose `MAP` picks each icon), `wash.tsx` (`Wash`: a gradient that fills its view and grows with it; on Android a plain `<Rect width="100%">` stays at its first size, so use this wherever a view can change height), `toast.tsx`, `whatsNew.tsx`, `updates.tsx` (the over-the-air update check and restart), `lockGate.tsx` (the lock screen over the app), `summary.tsx` (the Summary card and shelf), `avatar.tsx` (a photo or initials), `friends.tsx` (faces, reactions, Home's `FriendsButton` and its row of covers `FriendsLately` with the sheet behind each, friends on a book's page, Send to a friend, Read together, replies under your review), `together.tsx` (Sent to you, Reading together, Goals together, For you), `streakFx.tsx` (embers, the burst, the rolling number), `articles.tsx` (Articles' rows and Home's From your feeds), `autoEpisodes.tsx` (Downloads' New episodes settings), `progress.tsx` (`Progress`: a first load's bar, counted or running), `sudar.tsx` (Sudar, the nine-tailed fire fox: painted layers from `tools/sudar` in `assets/sudar`, placed by the generated `sudarRig.ts`; a pose and head flame per mood, tails 1 to 9 that sway, a shy kit's answers to a tap, a stroke and a hold (`boop`, the hug), the rising smoke of a streak gone out, and the relight once the reader is back (`place`); `sudarLine`, `sudarCheers`), `book3d.tsx` (`Book3D`: a book's page's cover as a book that turns), `badge3d.tsx` (the badges, small solid objects on coloured tiles, that spin and tilt: `Badge` still, `LiveBadge` to handle, `openBadge` and `BadgeHost` for the badge sheet; pictures in `assets/badges` listed in the generated `badgeArt.ts`), `badges.tsx` (`BadgeShelf`, `NextBadge`, `BadgeCase`: the lit case on You and a friend's page), `badgeWatch.tsx` (books, hours, quotes and surprise badges shown as they're won), `favs.tsx` (`MyFavourites`, `Favourites` for a friend's, `FavButton`), `storyLines.tsx` (StoryLines' card, the line's sheet `openLine` and `LineSheetHost`, the picture to share `LineStory` (the line in its block over a shelf: the book's cover and Sudar; Share shows it first, with the six block colours and paper or night, `ShareStep`), Line of the day at the top of StoryLines (Home keeps Today's first line), Quotes' door, and the line as the app opens, `OpeningLine`), `safety.tsx` (Report and Block's sheets: `safetyItems`, `askBlock`, `askReport`, `openBlocked`), `menu.tsx` (`openMenu`, with a `sub` when a choice needs explaining, and `askName`: a sheet asking for a name). A page's pull to refresh: `Page`'s `onRefresh`, or `useRefresh` from a section inside it.
- `assets/fonts/`: static cuts made by `tools/fonts/make_fonts.py` from `assets/fonts/source/` (variable fonts, OFL).
- `scripts/make-icons.mjs`: the launcher, adaptive, splash, favicon and Play icons from the mark (an open book with a
  heart of sound bars rising from it; the rounds that led to it are in `design/icon-ideas/`).
  `scripts/ota.mjs`: over-the-air updates per channel. `scripts/patch-expo-audio.mjs` (npm's postinstall): the player
  starts after 1 s of sound, not 2.5 s.
- `docs/`: the README's `hero.png` and `gallery.png`, made from demo-diary screenshots by
  `python -I tools/readme/make_readme_images.py <screens dir>` (after Kural Heart's).
- `design/`: `fresh/` (the directions; `D` is the one built), `directions/make_premium.py` (the earlier Endpapers
  board), `story-heart-icon.svg`, `icon-preview.png`, `icon-launcher.png` (the icon in the emulator's app drawer).
- `plugins/withHomeServers.js`: plain HTTP and the reader's own certificates, for home servers (the app's code keeps
  plain HTTP to home-network addresses).
- `plugins/withBackToBackground.js`: Back on the first screen puts the app in the background instead of closing it.
- `plugins/withAppearanceAtStart.js`: the splash in the look the reader chose (Android's per-app night mode, set at each start).
- `plugins/withKeptTaps.js` and `patches/expo+58.1.1.patch`: a tapped note is heard while the app is still loading, and an old one isn't answered twice.
- `plugins/withOptionalHardware.js`: shared by all Heart Apps (master in `..\Tools\expo\`); keep it last in app.json.
- `store/`: `listing.md` and `play-console.md` (drafts for Play), `graphics/` (Play graphics). The site's draft is in
  `..\Sites\Story Heart` (not published).

## Commands

```bash
npm run typecheck && npm run lint
npx expo start --web
python -I tools/fonts/make_fonts.py
python -I tools/fonts/make_icon_fonts.py   # after changing its MAP (a new icon name); --fetch takes new Solar icons
python -I tools/dictionary/make_dictionary.py   # after downloading a new Open English WordNet edition
node scripts/make-reader.mjs        # after changing reader/main.js or vendor/foliate-js
node scripts/make-icons.mjs --preview design/icon-preview.png
node scripts/make-cover-shapes.mjs   # after changing src/ui/coverShapes.ts (the designed covers' shapes or palette)
python tools/library/make_covers.py match|make|sheet   # the classics' real covers; its docstring has every step
python -I tools/sudar/make.py       # Sudar's layers (assets/sudar) and rig (src/ui/sudarRig.ts) from design/sudar/masters
node tools/badges/studio/render.mjs <out> all 384 128   # every badge and back, path traced in Chrome on the graphics card (the objects are in badges.mjs)
python -I tools/badges/studio/pack.py <out>   # into assets/badges (with the clay ones and shines), and src/ui/badgeArt.ts
node tools/badges/studio/render.mjs <out> all 640 110 0 celebrate.mjs   # the purchase scenes' pictures (objects in celebrate.mjs)
python -I tools/badges/studio/pack_celebrate.py <out>   # into assets/thanks, and src/ui/purchaseArt.ts
node tools/server-test/run.mjs      # supabase/*.sql on this computer with made-up accounts (PGlite from ..\Mentor Heart)
```

Local APKs: as in Kural Heart's CLAUDE.md (a short copy, the cmake staging lines in `android/settings.gradle`). Ask
before running `eas build`, `eas update` or `eas init`.

## Rules

- Colours come from `C`, never fixed hex, so the dark look holds: `C.onInk` on an ink chip, `C.card` for a card,
  `C.deep` for what stays dark at night, `C.white` only on a book's colour or a picture (never on the flame: `C.onFlame`).
- Follow `DESIGN.md` (warm and bold): warm paper and a warm near-black stage; the flame's orange (`C.flame`, with
  `C.onFlame` type) for everything you can press; colour blocks (`BLOCKS`) for collections, genres and quotes; covers
  big; big serif titles with an orange italic word (`TabPage`'s `headline`); solid bars over scrolling content.
- Fonts are separate families per weight (`F`); never set `fontWeight`. Tamil text goes through `T` or `fontFor`, so it
  gets the Noto Tamil partner and taller lines. Tamil must never clip at 200% text size.
- Offer only books whose licence is clear, show every book's source and licence, and never put a book behind Premium.
- Everything stays in the app: every book, comic, audiobook and episode is read, watched or heard inside Story Heart.
  No "open in", store, buy or browser links for content; what can't play inside isn't offered (PLAN.md section 2).
- Private by default: nothing leaves the phone unless the reader signs in. No ads, analytics or tracking SDKs. The
  Podcast Index secret lives only in a Supabase edge function.
- Permissions: `app.json` blocks what the app must not ask for. Check the merged manifest after adding a library.
- No technical text on screen; never show a source's or server's error.
- Every update shows What's new: bump `WHATS_NEW.id` in `src/lib/whatsNew.ts` and write its lines.
- Use demo data and public-domain books for every screenshot. Never print keys.
- Commits as `Inigo <270059847+inigo-code@users.noreply.github.com>`, with no Claude co-author line. Ask before pushing,
  publishing or creating any account.
