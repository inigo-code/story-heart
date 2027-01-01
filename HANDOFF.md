# Story Heart handoff

## Start here

New to this project, or working from another account? Read `START-HERE.md` first (accounts, rules, build and release, open work).

Read `PRODUCT.md` (the brief), `PLAN.md` (the plan, decisions and milestones), `DESIGN.md` (the look) and
`CLAUDE.md` (how to work here), and Heart Apps\Inigo's Playbook.md.

## Live

**1.0.0 was pulled back on 2026-12-04**, the day it went out: Inigo found it unfit (books that wouldn't download,
podcasts saying No connection, lag, placebo buttons, playing issues, no way back to followed podcasts). He chose to pull
it and release **1.0.1** after a full test pass. `QA.md` holds that pass: every bug worst first, and each part of the
app beside the best app of its kind. 1.0.1 (versionCode 4, What's new id 2) is in the working tree; it ships when every
QA.md item marked 1.0.1 is done and tested.

**1.0.1 is built (2026-12-06)**, every QA.md item done: EAS production bundle `dist/storyheart-1.0.1.aab`
(versionCode 5, build `1c1a02e3`) and preview APK `dist/storyheart-1.0.1.apk` (versionCode 6, ARM, build `c7c289e6`),
both from `978c017`'s tree, signed with the upload key below, permissions as test23, Solar's icons, the Supabase
project in the bundle. Play notes: `Tools\expo\play-notes\story-heart-1.0.1.txt`. Since done: pushed, GitHub release
v1.0.1, F-Droid, both sites published.

**Play closed test (2026-12-06):** the app exists in Play Console (`com.inigocode.storyheart`). Closed testing - Alpha
holds a draft of `dist/storyheart-1.0.1-vc7.aab` (versionCode 7, build `d43b12a5`, from `f863818`: adds the reviewer
login, `REVIEW_EMAIL` in `sync.ts`, a password field on Account for that address only), 178 countries, the "Heart Apps
- Testers" list. Done: store listing (text from `store/listing.md`, the 7 screenshots from 2026-12-03, still with the
old icons), store settings, privacy policy, ads, advertising ID, government, financial, health, Data safety (a draft).
Since done: the reviewer account (Supabase and Sign-in details, by Inigo), Target audience 13+, Data safety saved, content
ratings (Teen, 12+, parental guidance: the library and podcasts can hold violence, sex, language and drugs in words),
the foreground service declaration (media playback, with `store/video/player-background.mp4`, served from the site at
`assets/play/`). App content is clear; the 15 changes were sent for review on 2026-12-06 (managed publishing off, so testers get it once approved; reviews take up to about seven days).

- **GitHub:** inigo-code/story-heart is public. Release `v1.0.0` (at `0a09856`) is back to a draft, so
  `releases/latest/download/storyheart.apk` answers 404 (and the README's download links with it) until 1.0.1.
- **F-Droid:** the 1.0.0 APK moved to `Heart Apps\Story Heart F-Droid\held\`; the repo's index is empty.
- **Sites:** Heart Apps Home `01f58cd` takes Story Heart off the home page and `Sites\Story Heart` `effc015` puts back
  "Coming soon" (both local). The web keeps 1.0.0's links until Inigo pushes 01f58cd and runs `publish_heartapps.py`.
- **Play:** not to be uploaded: 1.0.1 replaces it. Was: the bundle (versionCode 2, channel production, built from `eeca28e`) and its notes
  (`Tools\expo\play-notes\story-heart-1.0.0.txt`). Inigo creates the app in Play Console and uploads it by hand to a
  closed test (12 testers for 14 days) before production.
- **Both builds:** the same upload key (SHA-256 `04b94ca6…8c29883f`), runtime `d5de2385`, the Supabase project in the
  bundle, no required hardware. 1.0.0 had What's new id 1.
- **Over the air:** `python ..\Tools\expo\ota.py story-heart "What changed"` (Story Heart is in `ota-apps.json`), or
  `node scripts/ota.mjs`. Never add `updates.requestHeaders` to app.json: it changes the fingerprint (to `75955cb4`),
  so the update would reach no phone. Bump `WHATS_NEW.id` with each update.
- **Heart Apps list:** Story Heart is in `Tools\heart-apps\apps.json` ("A diary for everything you read and hear"); the
  four other sites' footers list it (local commits, out with the publish). The other apps' About cards get it the next
  time `sync_heart_apps.py` runs before their own updates.

## How to build, test and release

```bash
npm ci
npm run typecheck && npm run lint
npx expo start --web        # the web preview; check at 360 x 780
npx expo prebuild -p android --clean --no-install
```

Local Android builds follow Kural Heart's CLAUDE.md (a short copy at C:\sh, the cmake staging lines); they are for
testing. Releases are EAS builds: `eas build -p android --profile preview` (the APK, ARM only, for GitHub and F-Droid)
and `--profile production` (the Play bundle). Each bumps versionCode in app.json: commit it. Ask Inigo before each one.

A local build makes the app's code again only when a `.js`/`.ts` file changed: after a change to a library list alone
(`gutenberg.json`, `tamil.json`, `freetamil.json` and the like), delete
`C:\sh\android\app\build\generated\assets\react\release\index.android.bundle` first, or the APK keeps the old list.

Copying to the short copy: from PowerShell, `robocopy <project> C:\sh /MIR /XD node_modules android .git .expo dist design docs
store tools`, then copy each `modules\<name>\android` on its own (`/XD android` skips them; without them the app quietly
lacks PDF pages, volume keys and sharing). Never give `/XD` the project's full `android` path with `/MIR`: robocopy then
deletes `C:\sh\android` (it happened on 2026-12-05; `npx expo prebuild -p android --no-install` in C:\sh and the cmake lines
put it back). From Git Bash, `C:\\sh` loses its backslashes: robocopy then copies into a folder `sh` inside the project.

## Open work

- **Listening with the screen off, 2027-01-01 (on the emulator, 1.0.8). Sent the same day, 22:42, with `--silent` (66e707a, id stays 53, next is 54).** Android holds the app's timers while it is behind or the screen is
  off, and the player's clock was a timer: a 5-minute sleep timer never ran out, 1 of about 7 minutes was counted for the day, and the place stayed where
  the screen went off if the app was then closed. `beat()` in `player.ts` now runs from the player's own reports too (twice a second while it plays), so
  keep anything that must happen while listening in there, never in a `setTimeout` or `setInterval` alone. Also: a pause from the lock screen keeps its
  exact place; Up next goes on under a running sleep timer (it used to stop at the first episode's end); "End of this episode" marks it heard, and "End of
  this part" leaves the next part ready; a stream that loses its connection carries on from the download if there is one; with no connection Up next goes
  on to the first episode that's on the phone (`nextUp`; `connection` moved to `network.ts`). Seen working on the emulator with the screen off: the timer,
  minutes, places, downloads, Up next, airplane mode, Play and Pause from the lock screen. Not tried: a real phone.
- **Reading, listening and the diary tested as a new reader (2026-12-31, on the emulator, 1.0.8).** Sent 2026-12-31, 20:44, with the New Year greeting and free month (`src/lib/newYear.ts`, copied from `Tools\expo\new-year`; `ui/newYear.tsx`; `supabase/new-year.sql`, run on the live project) in one `--silent` update (05b70d7, id stays 53). Fixed: Later on
  the update message holds until a newer update (`ui/updates.tsx`; the other Heart Apps may ask again on every return: not checked); a place after a
  skip while playing is written 1.5 s later, not up to 30 s (`seekTo`); a picture's caption no longer names the chapter under it (`plainChapters` in
  `reader/main.js`, Pride and Prejudice); a badge won by finishing a book waits for its rating (`logUp`); a translated book found by the title typed
  shows that title (`says` in `booksearch.ts`), and Search hides an online book only when the free one is by the same writer (`sameWriter`: Coelho's The
  Alchemist beside Ben Jonson's); 21 library books' writers' names in order (Leonardo da Vinci, Thomas Aquinas; `make_gutenberg.py` too); one
  percentage everywhere, counted down; six speeds in one row; no "Longest run ever: 0 days". Not tried: downloads of episodes, Up next, a sleep timer
  running out, listening with no connection, a real phone.
- **Three small fixes from a new reader's first minutes, 2026-12-31, sent with `--silent` (no What's new; the id stays 53, next is 54), with Inigo's yes.**
  Found on the emulator with Play's 1.0.8 bundle, which took that day's library update over the air (pop-up, restart, diary
  kept, right counts, the Tamil book opens). Long Tamil text is never justified (`T` in `parts.tsx`: two or three long words a
  line left wide gaps); the welcome's five books fit on their shelf (`Building` in `welcome.tsx`); Sudar shows once its body
  has loaded, a second at most (`Fox` in `sudar.tsx`: the tail and flame hung in the air for a moment). Checked on the
  emulator in this code; not on a real phone.
  - **Not explained:** once, on a very first start, Home didn't scroll for some seconds after the opening line was closed,
    and the update sheet didn't show. Three more first starts were fine.
  - Maybe: in late December, Home's goal card could offer the new year (on 31 December it still said "Set a goal for 2026").
- **The Library's counts put right, sent 2026-12-31 with Inigo's yes, over the air to every runtime on both channels (`865a973`, with What's new 53); next is 54.**
  English classics is 15,000 (was 14,985: the 15 hand-picked ones, Pride and Prejudice among them, were left out of the
  card, its page and Most read this month; `classics()` in `catalog.ts` has them all, each at its place in the order of
  most read). The total is 16,207 (was 16,215: the eight Tamil Pepper&Carrot issues were counted twice), and with Tamil
  off the Comics card says 138. "Other Japanese Stories" (`ft-14581`) opened a Sherlock Holmes story, as its source's page
  links to the wrong Internet Archive item: it has its own file and cover now (`RIGHT_ITEM` in `make_freetamil.py`).
  It asks for a restart once, as the phones' code from before `91ac085` always does; it brings that code, so small
  corrections can go with `--silent` from now on. The site's cover is published. A phone that downloaded that book before keeps the wrong
  file until it's removed and downloaded again, and may show the old cover for a while.
- **1.0.8 (versionCode 17, commit `3b1a435`), What's new 53: on Play's closed test (track `alpha`) since 2026-12-30.** Inigo: "build the other apps that has ota updates not in the updated build and send to play store as well." Carries 1.0.7's scanner and What's new 52 (Continue with Google, changes from two phones joined), and asks for a rating.
  - **The barcode line is live in the privacy policy** (Sites\Story Heart `3c7350e`, "Effective 30 December 2026"), published just before the build moved to `alpha` (Inigo: "do everything").
  - **Rating:** `src/lib/askRating.ts` and `ratingPlan.ts` are copies; the masters are in `..\Tools\expo\ask-rating`. Google's card after a celebration is closed (`deeds: 5`), three times at most, four months apart. "Rate on Google Play" row in About. `expo-store-review` is native.
  - Runtime `b727261a7c8baf8a2577ab1c4b751f795ab70b78`, in `ota-apps.json`. Next versionCode 18, next What's new 54.
  - Checked on the emulator, the bundle itself as an update over 1.0.7: a list kept, What's new, Library, the scanner's page, About, no crash; same signer and permissions. Not checked: a real phone, a signed-in account, Google's own rating card.
- **What's new 52, sent 2026-12-29 with Inigo's yes, over the air to every runtime on both channels, 1.0.7's included; next is 53.** Asked for by Inigo: "same sign-up setup and other related fixes". The new code was run inside a 1.0.1 build (`be5afcf2`, the oldest) first: it opens, the scanner stays hidden, Google's page opens and cancelling comes back.
  - **Changes from two phones join** (`lib/joins.ts`, `pushJoined` in `lib/sync.ts`): favourites, profile, lists, badges, bookmarks, goals, shelves and quotes went up whole, so a phone with an old copy could wipe what another had just added. Each source says how it joins (`join`); `touch(kind, id, was)` keeps the record as last agreed while it waits. A joined record is written only over the copy that was read. Up next still goes whole.
  - **Continue with Google** (`lib/googleAuth.ts`, `lib/google.ts`, `ui/googleButton.tsx`), set up in Google Cloud and Supabase on 2026-12-29, and the client ID is in, so the button shows (`supabase/SETUP.md` 3b). `google.html` is live and a real sign-in worked on the emulator (in `..\Sites\Story Heart`, with the privacy and account deletion wording; the barcode line there is 1.0.7's). Nothing native, so it can go over the air.
  - When the server's emails run out, signing in says so ("Try again in a few hours") instead of "Wait a minute".
  - Checked: `node tools/sync-test/run.mjs` (the new `joins` case fails on the code before this), and on the emulator with a stand-in server: sign-in, cancel, wrong answer, app closed meanwhile, a profile changed on two phones, both looks, largest text. Not tried on a real phone.
- **Scan a paper book, built 2026-12-27 with Inigo's yes, for 1.0.7. Pushed 2026-12-29; its privacy line is not published. Ask before that.**
  - **1.0.7 (versionCode 16, commit `3f2b9b5`) is on Play's internal test (track `internal`) since 2026-12-27, with Inigo's yes, for them to try on real books.** The closed test still has 1.0.6. Next, each with a yes: publish the privacy line, move the same bundle to `alpha` (`play_upload.py --promote`). Built in `D:\shp` (20 minutes); the bundle was installed over 1.0.4 on the emulator: diary kept, a scan, a book and a comic open, no crash.
  - Runtime `02da23fa5920d46ad4c51a492b6d22f32641b4db`, already in `ota-apps.json`.
  - Maybe: a scanned book whose free copy is already on a shelf still says "Put it on a shelf", as the paper edition is a book of its own. Search's first row opens `/scan`: the camera reads the ISBN on the back, `lib/bookScan.ts` finds the book (Open Library, then Google Books), and it goes on a shelf, or opens here if it's in the free library.
  - Native: `modules/book-scan` (CameraX 1.6.0, ZXing core 3.5.3), so 1.0.7 has a new runtime. ML Kit and expo-camera were left out, as they report use to Google. `BarcodeReader.kt` finds the bars itself (five rows averaged, dark and light judged locally, edges to a third of a pixel): ZXing's own way read none of a white label on a dark cover, and 28 of 48 slightly blurred test pictures against 46 of 48.
  - The camera is asked for on a tap, on that page only; `app.json` had to give expo-image-picker a `cameraPermission` text, as `false` takes the permission out of the whole app. The camera is optional, so tablets without one keep the app.
  - What's new 51 is written: the scanner's line shows only where the scanner is (`canScan`), the ISBN line everywhere.
  - Tested on the emulator with a film of five barcodes as its camera (`-camera-back videofile:<mp4>`; it shows the film's left part, so place things there): upright, sideways, slanted, upside down, a grocery barcode, an unknown number; no connection, camera refused twice and allowed in the phone's settings, 200% text, a small screen, both looks. **Not tested: a real phone's camera (focus, poor light) and the light button**, as the emulator has no light.
  - Waiting: the privacy page's line is a draft in `..\Sites\Story Heart\privacy.html`, and Play's Data safety needs no change (`store/play-console.md`).
- **1.0.6 (versionCode 15), 2026-12-25, on Play's closed test (track `alpha`) since that evening, asked for by Inigo.** Commit `8a80b79`, What's new 48 to 50 inside; nothing new natively, so the runtime is 1.0.5's (`570cb695`) and `ota-apps.json` needs no change. Not on GitHub or F-Droid. The bundle itself was installed over 1.0.4 on the emulator: diary kept, pages, a book and a comic open.
  - Built in `D:\shp` in 20 minutes: `git archive`, `.env.local` and `google-services.json`, `npm ci`, prebuild, the cmake lines in `settings.gradle` with staging in `D:/shc` and `CMAKE_OBJECT_PATH_MAX` 240 for `app`, 128 for the rest, the production channel in the manifest, `:app:bundleRelease`, then `resign_build.py` and `play_upload.py`.
- **What's new 50, sent 2026-12-25 with Inigo's yes (commit `bef8dea` pushed, all six runtimes on both channels checked on the server; next is 51).** Inigo's screenshot: the Poster's sun covered the foot of "December 2026" (every month). In `ui/recapLooks.tsx`: the name is smaller and higher, the sun lower and a little wider; a quiet month's black strip has a line; ten hours and more drop their minutes on the Cover too (`short`); a long Tamil word on the Ticket is smaller, not broken (`titleSize`); `Say` gives short lines a hair space, as Android dropped the last word at some widths ("6 days with a"). All six pictures seen with eight sets of awkward numbers in the web preview, and on the emulator (Poster at four widths).
- **What's new 49, sent 2026-12-25 with Inigo's yes (commit `b74d2fd` pushed, all six runtimes on both channels checked on the server).** Small fixes from the friends' notes test, seen in a test copy: `agoAlone` (`ui/articles.tsx`) gives a time standing alone a hair space after it, as Android dropped the "now" of "just now"; `canAskTogether` (`ui/friends.tsx`) hides Read together on a book's page while a friend's ask waits, or when no friend is left to ask (it said "Add a friend first"); the update sheet waits for the opening line's sheet (`useLineOpen`; can only be seen when a real update comes).
- **What's new 48, sent 2026-12-25 with Inigo's yes (commit `555895c` pushed, all six runtimes on both channels checked on the server).** Big books open much faster. `readBookParts` (`bookFiles.ts`) read any file over 12 MB through JavaScript, about 15 s for Earth as Art (24 MB) on the emulator; the phone now encodes it natively, 3 MB at a time (`expo-file-system/legacy`, about 1 s), and the page lets the browser unpack each part (`bookOf` in `reader/main.js`), about twice as fast as its own loop. Every kind of book goes through these two.
- **What's new 47, sent 2026-12-25 with Inigo's yes (commit `f6a975b` pushed).** 26 new free books, all online the same day (files on GitHub release `picture-books`, 521 there now; covers on the site; each checked against the original):
  - 19 picture books from **Book Dash** (CC BY 4.0), ids `pb-en-bd-<slug>`: `tools/library/bookdash.json` and `make_bookdash.py`; `make_picturebooks.py list` takes them in. Little libraries `south-africa-pictures` and `own-way-pictures`. Sbu's Special Shoes left out (its pencil lines too faint). bookdash.org's robots.txt shuts `/book-source-files/` and the `?view-file=`, `?download=` addresses: don't script those.
  - Seven of **NASA's own books**, ids `nasa-<slug>`: `tools/library/nasa.json` and `make_nasa.py` (`covers`, `epub`, `sheet`, `listed`), into `src/lib/nasaBooks.json`; Little library `universe`. NASA's originals in `nasa-work/from/` (not in git). Others' pictures, videos, fonts and badges are taken out. Not taken: Not Yet Imagined, the Hubble overview (others' pictures in them).
  - African Storybook mixes CC BY and CC BY-NC: not taken.
- **1.0.5 (versionCode 14), 2026-12-25.** On Play's closed test since that day with Inigo's yes, with Premium on sale; not on GitHub or F-Droid. Runtime `570cb695223942f396e4be631c2931edf56c24f5`. New natively: text-selection handles in the flame's orange (`plugins/withFlameHandles.js`; Android's were teal).
- **The diary survives a bad read (`lib/kept.ts`).** A stored value the phone can't read is asked for again, then held and never written over; a damaged one is set aside as `<key>:broken` and the day's `<key>:copy` takes its place. Tables were measured before and dropped (PLAN.md section 6): that is settled, not open work.
- **`supabase/friends7.sql` run 2026-12-25.** Tested the same day between two accounts: "Is your friend now" came in 2 s, "Asks you to read…" in 3 s, "Is reading … with you" in 1 s, and a tap opens Friends. The test accounts are no longer needed.
  - **Two emulators from one AVD are one phone to Google** (the same device number): notes go to whichever is connected, or nowhere. Block Google Play services' network on the sending one (`iptables -m owner --uid-owner <its uid>`), and have the older one turn its notes off and on again. Better: a second AVD.
- **Never build on F:.** That USB drive gives back wrong data at random (about 75 of 49,000 copied files, 2026-12-25; a Play build broke on it). C:, D: and the memory passed the same check. Build in `D:\shp` or on C:.

- **What's new 46, sent 2026-12-25 with Inigo's yes: 52 more picture books, online and pushed.** 202 stories, slugs new since c29cda5 in `tools/library/picturebooks.json`; Tamil rewritten line by line in `tools/library/picturewords.txt`; six new Little libraries. Every page proofread and looked at; shelves and book pages seen on the emulators in both looks.
  - Checked on both test phones 2026-12-25: reading in both languages and looks, 200% text, comics opening as they come on a slow connection (MiniFantasyTheater, Pepper&Carrot 4, 12, 28 with their GIF pages, a page not here yet, a finished one reopened).
  - Also in 46: Sudar's smoke and the loading shimmers rest while their page is covered (`useWhileSeen`, `ui/live.ts`): the smoke used to draw every frame for ever under other pages. Counted with `dumpsys gfxinfo`: 194 frames in 4 s on its page, 0 covered, 215 on coming back.
  - A test copy made by swapping the bundle into an old APK shows none of the repainted badges (its asset list is older); the live updates hold all 112.
  - Then, each only after Inigo's yes: the 104 new EPUBs, and the rebuilt fascinating-fibonaccis, the-missing-bat, friend-for-little-goat and eyads-pigeons (both languages), from `picturebooks-work/books` to GitHub release `picture-books`; the 104 covers to `..\Sites\Story Heart\covers`; check both by SHA-256; push; send 46.
  - `facing` in picturebooks.json: a book whose words stand opposite the picture before them. `thanks.support`: who paid for the book.

- **What's new 45, sent 2026-12-25 with Inigo's yes (both channels, all five runtimes; commit `1eb74f7` pushed; checked on the update server; `supabase/friends7.sql` was run later the same day):** every friends feature gone
  through between two real accounts on two emulators with 1.0.4. All of it worked; what it found, fixed:
  - Tapping a friend's book that isn't in the free library did nothing (`openFriendBook`): it opens the diary's page for it.
  - Whoever shared a code never heard it was used: "Ravi is your friend now" in For you (`joined` in `newsOf`; `made` in the friends store holds the
    friendships made here or known before, by person and date). `friends7.sql` sends it at once too, and a yes to reading together.
  - Nobody asked for a name: Share code and Add do, when there is none. `lib/names.ts` has the first names and initials ("A friend" stays whole).
  - Conversations (`thread`, `comments`) and a friend's page keep themselves current while open (`ui/live.ts`), with pull to refresh.
  - What friends see goes up at once, not with the next sync (`touchedNow` in `sync.ts`); hidden within about 2 seconds, was up to 30.
  - A goal you're asked into stands at the top of Friends; one you're in shows without friends too, so it can be left.
  - Remove friend and New code ask first; a reported private reply leaves the screen; the emoji row stays on one line; "just now"; "More by" leaves
    out the book itself; an empty shelf no longer says its owner hides it; opening a backup keeps Notes from friends as they were.
  - Not tested: a photo reaching a friend, People you may know (needs a third account), what a friend is listening to.
  - Quick way to try new code on a phone that already has the app, with its sign-in kept: `expo export:embed`, hermesc, put the bundle and a newer
    `commitTime` in `assets/app.manifest` into the installed APK, zipalign, sign with the debug key, `adb install -r`. New pictures are missing in it.
    Type-check first: a missing import only shows as a white screen.
- **What's new 44, sent 2026-12-24 with Inigo's yes (both channels, all five runtimes; commit `95713c2` pushed; checked on the update server; next is 45):** 1.0.4 tested from start to finish as a new reader on the
  emulator (a clean install of the Play bundle, its first update, welcome, reading, listening, comics, picture books, podcasts, diary,
  settings, Premium's pages, dark and light, 200% text, no internet). No crash. What it found, fixed:
  - **A downloaded comic took 7 to 8 seconds to open, every time**: it was handed to the page whole. `findComicPages` (`bookFiles.ts`)
    finds the pages in the finished file, and it opens the way a comic still coming does. On a second try it's handed over whole.
  - **An update that lost a few files gave up** until the app was opened again. `ui/updates.tsx` asks again after 5, 20 and 60 seconds.
  - **A typed quote or review was lost** on Back or a tap outside. The quote page asks first; the review sheet keeps the words
    (`drafts` in `ui/log.tsx`) and offers Save in the message.
  - Library's long shelves keep their name and Back on scrolling (`TitleBar` in `ui/parts.tsx`, now `Page`'s bar too).
  - Rows with a switch turn it wherever they're tapped (`SwitchRow`).
  - A story's numbered parts say which story ("A Scandal in Bohemia · II"; `nameParts` in `reader/main.js`), not "Chapter II".
  - Library shows Net Library under the free library until the reader has a library of their own.
  - Home's Audiobooks opens with books not in Chosen for you just above; search pages are solid under the phone's own bar; hosts' privacy lines are cut
    from podcast descriptions; StoryLines lost nine lines in modern translators' English (`story-lines/drop.json`) and The Aeneid's
    wrong year.
  - A link to a page the app doesn't have shows `+not-found.tsx`, not the router's developers' page.
  - **For the next store build:** the handles for selecting text are Android's teal; `colorAccent` in the native styles would make
    them the flame's orange. It changes the runtime, so not over the air.
- **What's new 43, sent 2026-12-24 with Inigo's yes (both channels, all five runtimes; commit `af9f9b4` pushed; checked on the update server; next is 44):** the badges' rims are painted, not metal. Bosco found shiny 3D out of place in Watch Heart, and Inigo asked for "no clashes on any android app". Only the rims and the backs changed (`tools/badges/studio/badges.mjs`: clay, paper, sun, flame, ink); the 40 objects are the ones Inigo approved on 2026-12-22. All 66 pictures rendered again and packed. Seen in the web preview (Badges, an opened badge, the profile case in light); not on a phone. No new native code, so it can go over the air.
- **What's new 42, sent 2026-12-24 (both channels, all five runtimes; commit `ae3e366` pushed; privacy page published; next is 43):** three things Inigo asked for from their phone.
  - **What's new couldn't be scrolled.** Every bottom sheet was a button (`Pressable`) inside a button; on Android the outer one takes the
    finger as soon as JS hears of the touch, and a slow drag never reached the list (a quick flick did). In `ui/motion.tsx` the
    backdrop's button now lies behind the sheet and the sheet is a plain view; What's new, the update prompt and Podcasts' country list
    use the same three parts (`SheetModal`, `SheetBackdrop`, `SheetPressable`). The update prompt waits until What's new is closed.
    Never put a `Pressable` around a list.
  - **What friends see** moved from Your profile to its own page (`friends-see.tsx`), opened from the foot of Friends. The privacy page
    says where it is: changed in `Sites\Story Heart\privacy.html`, to be published with the update.
  - **Premium** stands at the top of Settings, right under the account.
- **What's new 41, sent 2026-12-24 (both channels, all five runtimes; commit `eca5b04` pushed):** three things. Next is 42.
  - **Twenty more key ideas (80 in all):** `keyideas/growth.json` and `world.json`, from The Compound Effect and The One Thing
    to Wings of Fire, Cosmos and Being Mortal. Inigo said to send them; a copy to read is in
    `dist/twenty-new-summaries.html` (not in git). Their order in the two files is chosen so that neighbouring designed covers differ
    in colour and shape. A title people type another way has `aka` (The Five Love Languages, The Four Hour Work Week).
  - **You's card and the lights over the badges.** The card's shading stopped short under the numbers once a supporter's badge arrived and made
    the card taller: on Android react-native-svg keeps a shape at the size it was first drawn. `ui/wash.tsx` draws a gradient that stretches
    with its view; the card, the fade behind the tab bar, the player and a Recap look use it. The badges' lights are one soft glow each, no steps.
  - **Comics open while they come.** Superhero comics had lost their quick files (a `make_comics.py` run on 2026-12-23 without its old
    `--packed`; packed is now the default and it stops if a file is missing). A comic over 4 MB now opens as soon as the page it opens at and
    the next are down, read out of the growing file (`zipWatcher`, `onComicPage`, `comicPageData` in `bookFiles.ts`; `liveComic` in
    `reader/comic.js`; the messages `page`, `panels` and `coming`). A page not here yet can be turned past and says it's on its way. The Archive
    is asked only when the one file's pages stop coming (6 s to start, then 10 s a page): two at once halve a slow connection.
    At 97 KB a second Crack Comics 3 shows its first page about 4 s after it's asked for (it was over two minutes for the whole file).
- **Premium is on sale: What's new 40 sent 2026-12-23 with Inigo's yes (commit `3338d79`, pushed; all five runtimes, both channels, checked on the update server; next is 41).** Only Play copies show it (`EXPO_PUBLIC_REVENUECAT_KEY` is in EAS's `production` alone; GitHub and F-Droid copies are on `preview`), so every later update carries it. It needs 1.0.4's native half (`sellsPremium` in `lib/extras.ts`): the internal track has it, the closed test's 1.0.3 shows nothing until 1.0.4 gets there. The home and privacy pages say so.
  On Play the same day: Data safety (Purchase history) and a new content rating (digital goods, blocking, reporting, violence in pictures; the ages didn't change), both in Google's review. Every rating answer is in `store/play-console.md`.
  Checked 2026-12-23, after Inigo said the test was made: no customer or sale in RevenueCat (test or real), no call to the webhook, `entitlements` empty, no Story Heart order in Play. The key in the app is this project's own. Why: the internal track had no tester list ticked, so nobody could install 1.0.4 from Play. Fixed the same day with Inigo's yes: "Premium licence testers" (one account) ticked, the track is Active; the join link is https://play.google.com/apps/internaltest/4700521225476325151
  Test purchases made 2026-12-23 on Inigo's phone: Monthly before signing in, then changed to Yearly on the account, cancelled, ended; RevenueCat has all of it. The webhook first answered 401 (the password in RevenueCat differed from Supabase's); Inigo saved a new one in both the same day (`supabase\premium-keys.ps1 -Password`) and that part is right now. It then answered 500, "permission denied for table entitlements": this project gives new tables no rights by themselves, so **a new table that an edge function writes needs its own `grant ... to service_role`**. The one line is in `supabase/premium.sql`, tried in `tools/server-test/run.mjs`, and was run on the server 2026-12-23 with Inigo's yes; the purchase sent again wrote the account's row (premium false, as the test subscription had ended). **2026-12-24, 03:38 UTC: a running one works all the way.** Monthly (test card, USD 0.49): the server answered 200 within seconds and the row says premium, until 03:43:38; the first renewal moved it to 03:48:38, 39 seconds after it was due. Not tried: Once, the badges and a chai in Story Heart (they work in Prompt Heart and Watch Heart with the same function), and Premium opening on a second phone. Play's content rating and Data safety changes were published 2026-12-23, nothing is in review.
  Anyone not on Play's licence testers list is charged for real.
- **A thank-you scene for every purchase (2026-12-23, Inigo: "purchase celebration and animations for all types"), sent in What's new 40.** `src/ui/purchase.tsx`: Monthly (moon), Yearly (tree), Once (sealed book), Supporter (clay lamp), Patron (five flames), Grand Patron (great lamp), chai. Shown by Premium's and Support's `onBought`. In the web preview's console: `celebratePurchase('chai')`.
  Checked in a browser in both looks, at 360 by 640 and with motion turned down. Seen playing on the emulator too, and all at 200% text (the emulator found two titles losing their last word: a tight title must run across the page). The emulator's copy is a test build that plays all seven by itself and takes no updates: put a normal build over it before the next over-the-air test. Not tried yet: a real purchase.
- **What's new 38 sent 2026-12-23 with Inigo's yes (commit `c6a6d5c`, pushed; all five runtimes, both channels, checked on the update server): 58 more picture books in English and Tamil.** The next update is 39. Their 116 files are on the GitHub release `picture-books` (391 files now, all 300 books checked by SHA-256)
  and all 300 covers are live on the site (Sites\Story Heart, "Covers of 58 more picture books"). The order for a next batch: files, covers, check both, push, then the update.
  Which 58: `picturebooks-work/new5b.txt`. 150 stories now, 300 books. Left out: six chapter books, Badshahi Park (a king hangs himself), and "3... 2... 1... Blast-off!" (no Tamil edition). One Summer Afternoon is a sad one (a baby crane dies) and its summary says so.
  The publisher's Tamil edition broke off or missed words in 15 of them; those parts were filled in from the English, and each one's credits page says so (`finished` in `picturebooks.json`). Every page of all 58 was looked at in both languages, then the shelves, book pages and reader in the web preview in both looks; not on a phone or the emulator.
  Six new Little libraries (38 in all); `COLLECTIONS` now takes picture books and the rest by turns, no two alike near each other, for a reader of English, of Tamil or of both.
  Also in 38: three corrections in `keyideas/classics.json`, after the 13 summaries of classics were read again against the books.
- **Premium's shop was set up hidden first (2026-12-23), and switched on the same evening (top of this list).** Play products and RevenueCat: `..\Premium set-up.md`.
  The server side is in too (2026-12-23, Inigo's yes to each): `supabase/premium.sql` run (Success; the two functions exist and refuse anyone not signed in), `revenuecat-webhook` deployed with JWT verification off , RevenueCat's webhook "Supabase entitlements" made, Authorization empty.
  Keys in (2026-12-23): Inigo ran `supabase\premium-keys.ps1`, and the function answers 401 without the password. Inigo ran `-SwitchOn` the same evening.
- **38 and 39 tested on the emulator (2026-12-23), in the real 1.0.4 with the update taken over the air.** Podcast search and More shows, shows with and without Apple's number opened, followed and played, the Tamil shelves, new picture books downloaded and read in both languages, dark and light, 200% text, and no connection (kept shelves and shows open; a new search says No connection and works again after). No crash. Not on a real phone.
  Fixed in What's new 40: Discover's No. 1 card had its button against the author's name when the show's name took two lines (`OnAirHero`, a gap of 12).
  Noted for the next batch of picture books: The Fascinating Fibonaccis, picture `p4`, has a few specks of the next drawing along its edges (both languages).
- **What's new 39 sent 2026-12-23 with Inigo's yes (commit e3f3e78, all five runtimes, both channels, checked on the update server; next is 40): more podcasts, from the Podcast Index.** Its keys are saved and its function answers. Looked at first: its Tamil "trending" list is 22 shows, mostly news and sermons, so it isn't used; its search is good (14 topics beside Apple's: 0 to 29 shows each that Apple's leaves out).
  In the app: podcast search shows Apple's answer first, then More shows beneath it (`moreShows`); Discover has Tamil stories and Tamil stories for children under Tamil shows (`tamilStories`: says it's Tamil, ten episodes or more, one in the last four years, not marked explicit, those still being made first). The Index down: search and Tamil shows are as they were.
  The function now also gives each show's episode count, newest date and explicit mark, and leaves out dead and empty feeds (deployed again the same day). Credited in About; the privacy page's line was published just before it. Seen in the web preview in both looks, not on a phone.
- **1.0.4 is on Play's internal test (versionCode 13, 2026-12-23).** To the closed test around 30 December, with Inigo's yes: in `..\Tools\expo`, `play_upload.py story-heart --promote 13 --track alpha --notes play-notes/story-heart-1.0.4.txt` (add `--rehearse` first; Google accepted the rehearsal).
  Two reminders are set in Claude's app and run only while it is open: 30 December 10:00 (closed test) and 5 January 19:00 (apply for production). Both check and ask; neither publishes. Testers' words must come from testers.
- **The new store pictures and feature graphic were sent to Google for review on 2026-12-23.** The full description's two numbers (15,000 classics, 5,700 audiobooks) were changed in Play Console and sent for review the same day, with Inigo's yes; it now matches `store/listing.md`. The short description lost its “free” the same day (Play warns about price words), sent for review too. By that evening the pictures and the numbers were published; only the short description was in review.
- **The comics website (heartapps/story-heart-comics) was deleted on 2026-12-23** with Inigo's yes, after checking that all 32 of its comics are on the `picture-books` release, where the app gets them.
- **Decided 2026-12-23:** books under non-commercial licences stay out. `C:\sh` (3.3 GB, an old build copy) can go, by Inigo's own hand; builds use `C:\shp`, which has the same `debug.keystore`.

- **Faces for the famous writers (Inigo: "Why there is no pic for Robert greene author?", then "Have the pics for all the famous authors, whom the user might search", 2026-12-23; What's new 37, sent the same day with their yes, commit `485cb24`, all five runtimes, both channels, checked on the update server; the next update is 38).** Two Robert Greenes, so Wikipedia's page of that name is a list and the app gave up. Now `authorFaces.json` (497 KB, read when the first face is wanted, about 10 ms on a computer) holds 5,475 writers under 8,812
  spellings, the best read first: the authors of the 12,000 books most kept on Open Library, matched by their Open Library number on Wikidata, the library's own writers, India's and Tamil ones, and the widely known. 178 of the 200 best read have a face; the rest are mostly translators, or have no free photo anywhere (Morgan Housel, Ana Huang, Rhonda Byrne, Rina Kent). Every face was looked at on contact sheets; signatures, buildings and
  book pages are in `tools/library/author-faces/leave-out.json`. Favourite author's search brings the best-read writers from the phone as the name is typed (`searchKnown`), before Open Library answers, and puts the best read first. For everyone else `authorPhotos.ts` tells namesakes apart (`tellApart`) and refuses a picture whose file isn't named after them (Joseph Murphy had a drawing of chakras).
  Checked: 160 famous names before 22 without a face, after 7; tsc, lint, sync, server and logic tests; the web preview in light and dark, and Android (this code put on the emulator before it was sent). Not checked: a real phone. The list is packed as two long strings (`plain` and `other`): it adds about 0.8 MB to the app. The privacy page says where writers' photos come from and that liked books and lists are kept with an account (published 2026-12-23 with Inigo's yes).

- **Liked books among friends (Inigo: "Yes make it. Use chrome extension to run the queries", 2026-12-23; What's new 36, sent the same day with their yes, commit `3fbf35c`, all five runtimes, both channels, checked on the update server).** "Your liked books" in Your profile, What friends see, off until turned on (`sharing.likes` in profile:me). A friend who shares them has a Liked chip beside their shelves
  (`friend/[id].tsx`, `LikedRow` in `ui/likes.tsx`, also Liked books' own shelf); one who doesn't shows nothing about it. Liked books says "Only you see them" or "Your friends see them". Server: `supabase/friends6.sql` (`friend_likes`), run on the real project through Inigo's Chrome the
  same day and refused signed out; tested on this computer (`tools/server-test`, 41 checks). Seen in the web preview with made-up friends, light and dark. Not tried: two real accounts.
  - The privacy line is published (Your friends see: liked books, only if turned on).
  - Later kinds of record ride in `prefs` as `kind:id` on the server (`stored` in `sync.ts`): a query for likes looks for `like:%`, not a kind of its own.

- **1.0.4 is on GitHub and F-Droid (2026-12-23, with Inigo's yes: "yes to all").** Release `v1.0.4` (`storyheart.apk`, `storyheart-1.0.4.apk`; versionCode 13, from `7779dc5`) and `..\Story Heart F-Droid`, published with `publish_heartapps.py`. To do: the bundle on Play's closed test
  around 30 December (`play-notes/story-heart-1.0.4.txt`). Phones on older versions got What's new 35's changes with 36, over the air.
  Tried on the emulator as Play delivers it: over an older copy with the diary kept, reading with no internet from a cold start (an article with its picture, Thirukkural, First Woman), likes, the Recap in both looks. Not tried: a real phone, signing in.
  - **An ARM APK crashes on the x86 emulator, and that is the emulator:** SoLoader looks for x86_64 files the APK doesn't carry (1.0.2 does the same). Test the bundle there; the APK's native files, dex and app code were checked to be byte for byte the bundle's.
  - **An article read by swiping sideways doesn't move, on purpose:** articles scroll (`articleFlow`); books turn.
  - **After 1.0.4, for the next update:** the book page's menu "Remove from this phone" now says so and offers Undo, like the line lower on the page and Downloads. Saved articles aren't in Downloads' total; they're removed in Articles.

- **Like button and Liked books (Inigo asked, 2026-12-23; in 1.0.4).** A heart at the top of every book's page and diary page (`ui/likes.tsx`), `/liked` (from You, Library, and first on Your lists). Any number, private, synced a book at a time (`lib/likes.ts`, kind `like`), in
  the backup. The heart now only ever means a like: Favourites, the four on the profile, wear the crown (`castle` in the icon set). Friends see likes only from What's new 36, when switched on; likes don't yet steer the picks on Home.
- **Recap, from Inigo's screenshots (2026-12-23; in 1.0.4).** A quiet month was white words on a cream card in the dark look: now a warm dark card with Sudar asleep, in every look. The old flame logo is gone: the app signs with `ui/mark.tsx` (Recap, lock screen, shared lines).
  "Admit one reader" is off the ticket.
- **Building 1.0.4 (`C:\shp`).** APK first with `expo-channel-name` set to `preview` in the prebuilt manifest, ARM only (`:app:assembleRelease`), then `production` and `:app:bundleRelease`; both have runtime `cc65938e`. bundletool needs `--aapt2=<SDK build-tools>\aapt2.exe` now ("Could not extract aapt2").
- **1.0.4 (versionCode 13): what's in it (2026-12-23, What's new 35).** Instant news from friends; a new You page (`ui/readerCard.tsx`); lists; writers' photos from Wikipedia and faster covers; the Clear typeface; 52 more picture books (92 stories, 184 books); the
  first newspaper funnies, First Woman, Feature Comics; sign-in on a new phone much faster; and Premium's pages and extras, all hidden until it is on sale. New native parts since 1.0.3: `react-native-purchases`, `expo-print`, Firebase messaging.
- **Premium is built and hidden (2026-12-23).** Without `EXPO_PUBLIC_REVENUECAT_KEY` in a Play build, nothing of it shows anywhere. Built: Premium's page and Support page, statistics in full, five more Recap pictures, Reader+ (six pages, four typefaces), the quotes as a book,
  more than three lists. To put it on sale (`..\Premium set-up.md`): a build with billing on Play (1.0.4 is the first), Inigo makes the products in Play Console and the RevenueCat project, `supabase/premium.sql` is run and the webhook deployed (each with Inigo's
  yes; tested only on this computer, `node tools/server-test/run.mjs`), then a build with the key. Not tried: a real purchase.

- **Everything still open is being done, with Inigo's yes (2026-12-23: "yes to all, complete everything including later things").** 1.0.4 goes to Play's closed test around 30 December, as the next weekly version, with the new comics and
  picture books inside. Store pictures: Google refused the upload ("The caller does not have permission"): the key `play_listing_images.py` uses may upload versions but not change the store page. Inigo gives it "Manage store presence" in Play Console
  (Users and permissions), or puts the pictures up by hand (`store/graphics/screenshots`, `feature-graphic.png`).

- **What's new 34 sent 2026-12-23** (commit `04a3fa4`, pushed; Inigo's yes; all three runtimes, both channels, checked on the update server): 34 comic packs and 44 picture-book files added to the GitHub release
  `picture-books` (146 in all, checked by SHA-256), 78 covers live on the site. The next update is What's new 35.
- **1.0.3 is on Play's closed test (uploaded 2026-12-23, 07:03, with Inigo's yes; track `alpha`, completed; the next Play build needs versionCode 13).** `dist/storyheart-1.0.3.aab` (versionCode 12) and its mapping, from commit `04a3fa4`, made in `C:\shp` as in the
  1.0.3 notes below (src taken with `git archive`; 17 minutes), signed with the upload key. Runtime `38e6635c`, in `ota-apps.json` for both channels. Notes for testers: `..\Tools\expo\play-notes\story-heart-1.0.3.txt`.
  Tried on the emulator as Play would deliver it: over an older copy with the diary kept, a first install, new comics and picture books from GitHub, the widget and its tap, the update server. Not tried: a real phone, signing in.
  In `..\Tools\expo`: `.play-venv\Scripts\python.exe -X utf8 play_upload.py story-heart <aab> --track alpha --notes <notes> --mapping <mapping>`. bundletool: sign its test APKs with `C:\shp\android\app\debug.keystore`, or they won't go over a test build.
- **Blank app, fixed (2026-12-23; fixed over the air with What's new 34; the fault was in every version before it).** Opening a page that was already lower in the pile (book 1, book 2, book 1 again) made the router pull it out of the
  middle and put it on top. Android's side sometimes couldn't re-attach it ("addViewAt: cannot insert view"), and React Native shut down to a white page. `src/lib/pile.ts`, given to the root Stack as
  `UNSTABLE_router`, never lifts a page: a book, diary or shelf page opens as a new one, and the reader and the player go back down to the one already open. `node tools/pile-test.mts` checks it against the real
  router; check it again after every Expo Router update, since the prop's name says it may go.
- **A book that wouldn't open, once (2026-12-23; in What's new 34).** Pride and Prejudice said "This book didn't open" on the emulator though its file was whole; it never happened again in seven tries, so the cause isn't proven.
  The likely one, closed: when Android drops the page's process as a book opens, the old opening went on pouring into the new page (`run` in `read/[id].tsx`). A book that fails is now also tried once more on a
  fresh page before the message, and Try again always starts on a fresh page. Tested by killing the page's process at seven moments and with a cut-off file.
- **Titles broken mid-word on designed covers, fixed:** `ems` in `ui/cover.tsx` uses the letters' real widths ("The Dhamm / apada"); it only ever makes a title smaller.
- **Captions off the page, fixed:** Gutenberg gives pictures boxes of a fixed width (550 px); `reader/main.js` keeps them to the page.
- **Home-screen widget (2026-12-23; in What's new 34, needs a build).** `src/widget/`: the book being read (cover, title, how far), the streak and Sudar, who sleeps when there's no
  book. One size, resized from 2 to 4 cells across; a tap opens the book. No book is named while App lock is on (checked in the code only). Settings has "Home-screen widget", which opens Android's own
  add sheet; hidden in an app without the native half. The library's `flex` takes whole numbers only (a fraction becomes 0). Seen on the emulator in English and Tamil, at 1.5 times
  the text size and empty. The Premium plan lists a widget among its extras: free until Premium is on sale, and Inigo's to decide then.
- **Little Nemo and Mimi & Eunice (2026-12-23; in What's new 34).** Both made by `make_comics.py` (`NEMO`, `MIMI`) and packed by `comics-work/pack_nemo.py` and `pack_mimi.py`.
  - **Panels in the file:** the gaps between Nemo's panels are too thin for the phone to find in its small copy of a page, so `comics-work/nemo_panels.py` finds them here at full size (hand layouts in `ROWS` and
    `BOXES`; every page checked by eye) and each book carries a `panels.json` (file name to boxes), which the reader (`reader/comic.js`, `comicPages.js`) takes before looking for itself.
  - **Little Nemo:** 60 Sundays, 14 January 1906 to 28 April 1907, 12 to a book, whole pages 1600 px wide (zoom or panel by panel to read the words). Left out for racist caricature:
    7 January, 23 and 30 September, 11 and 25 November 1906, and everything from May 1907 on (the jungle story and the Imp, who stays for years). When GitHub is slow they come from Wikimedia Commons.
  - **Mimi & Eunice:** 156 strips picked by hand, 26 to a book, each strip's panels one under the other. CC BY-SA 3.0 (said on the site's About page); she asks that whoever changes them says so, and each
    book's page does. One home only (GitHub), like the picture books.
- **55 superhero comics (2026-12-23; in What's new 34).** Crack 1, 3, 6, 9, 11, 14 and Smash 1, 4 to 10 (1939 to 1941) join, and Hit Comics (Kid Eternity: 46, 47, 50, 54 to 56, 60, 61, 64; 1947 to
  1950, dates checked against two indexes). Skipped issues and pages, with why, are in `picks.json`; `setpick.py` writes an entry. Not started: Feature, Modern Comics, Forbidden Worlds (up to 115: from 1964
  on American comics were renewed by law).
- **13 summaries of free classics (2026-12-23; in What's new 34; Inigo hasn't reviewed them).** `src/lib/keyideas/classics.json`, 60 in all: Tao Te Ching, Bhagavad Gita, Dhammapada, Analects, Apology, Republic,
  Self-Help, How to Live on 24 Hours a Day, Franklin, On Liberty, Rights of Woman, Origin of Species, Up from Slavery. Each leads to the whole book, free.
- **22 more picture books, both languages, and four Little libraries (2026-12-22; in What's new 34).** 40 stories in 80 books. About 125 more Tamil pairs are listed in
  `tools/library/picturebooks-work/match.txt`. The wordless one (`WORDLESS` in catalog.ts) offers no reading aloud.
- **No translation in the comics reader (Inigo, 2026-12-22: "drop translations").** The free translator's Tamil was uneven. Don't offer it again; the trial's code was removed.
- **Articles opens on Feeds (Inigo, 2026-12-22; What's new 33, sent the same day, commit `d6a3ec7`).** Each press of the tab, whichever half was open before; a page shared to the app still opens Read later.
- **Superhero comics (2026-12-22; What's new 32, sent the same day, commit `3322f73`):** 32 issues of the 1940s whose copyright wasn't renewed: Crack Comics
  (Captain Triumph, 16) and Smash Comics (Midnight and the Jester, 16), in `comics.json` by `tools/library/make_comics.py` (`OLD`:
  issues, years, a line each written from the stories themselves). Every page was looked at; what's left out of each issue is in
  `tools/library/comics-work/picks.json` with why an issue was skipped. Rules: 1946 on (no wartime
  issues), no racist strips (Floogy the Fiji, Dewey Drip, Black X's servant), no adverts, no Lady Luck (her stories may be a
  newspaper's), no Superman, Batman, Captain Marvel, Blue Beetle, Daredevil, Black Terror; no heroes in the store listing.
  `pack.py <series>` makes one .cbz an issue (1080 px WebP); upload them to the `picture-books` release, then
  `make_comics.py` (it stops if an issue has no file; `--archive` leaves the files out: page by page from the Archive, 46 s or far more).
  A GitHub website for them was made and tried the same evening (heartapps/story-heart-comics, Inigo's yes) and is NOT used: GitHub's
  websites crawl just as its releases do (25 KB/s, while Cloudflare gave 14 MB/s at the same moment). Each connection is held back on
  its own: 8 pieces at once were about ten times as fast with curl, but Android's HTTP/2 puts them all on one connection, so an
  over-the-air update can't use it; a build with a native downloader could, and would help the picture books and the APK too.
  Each issue has two homes: the one file on GitHub and its pages on the Archive. On 2026-12-22 every GitHub release file (ours, the
  picture books and the 1.0.2 APK alike) went from 7 MB/s to 40 KB/s within minutes here, so `fetchComic` (bookFiles.ts) asks
  GitHub first and, when it crawls for 6 s, the Archive too, and keeps whichever will be here sooner. The picture books and the
  APK have no second home. The comic opener tells CBZ from CBT by its first bytes. The packs, covers and the privacy line are online.
  Panel by panel was measured on all 1,058 packed pages (`reader/comicLook.js`): a cut with ink near both ends runs through a
  panel's frame, so it's a balloon, not a gutter; panels are put in reading order after the cutting; a cover is one picture; a
  mid-tone edge is art, not paper. Text pages still cut into paragraphs, and a few crowded or round-panelled pages cut oddly.
  The gesture tests: run them in a headless Chrome of their own. The Browser pane is slowed to one timer a second whenever the Claude window is covered, and then 14 of the 36 fail for no fault of the reader.
  Done since (above): Inigo asked where nos. 1 to 10 are (2026-12-22). They're on the Archive (Smash 1 to 16; Crack 1 to 9, 11, 13 to 15;
  1939 to 1941): Bozo the Robot, Black Condor, the Clock, Alias the Spider. Look for caricatures (a turbaned villain is on Crack 8's cover),
  and leave out Jane Arden and Ned Brant (newspaper strips, with a copyright of their own). The Archive's Smash 3 is a second copy of no. 4.
  Then: Hit, Feature, Modern Comics, Forbidden Worlds (`fetch_ia.py` carries on where it stopped).
  Seen once in the emulator, by links only: three links in a few seconds while a heavy comic was opening left the reader on top of the
  next page, then a blank page (“tile memory limits exceeded”). Tapping, Back while it opens and the next issue are all fine.
- **Comics have their own reader (2026-12-22; What's new 31, sent 2026-12-22, commit `6ddfecb` pushed; groups: preview `accba6f9` (f2c7115f), production `a27b53d4` (be5afcf2), `f4363682` (b01c84d8), `ce83bc46` (f2c7115f); seen in all six).** Inigo: "Comics reader should have the features of popular comic reader apps
  that suit us. Pinch to zoom, etc., are expected options for reading comics, if possible with translation feature." `reader/comicPages.js` (`Pages`) draws a CBZ or CBT in place of foliate:
  pages follow the finger, pinch 1 to 5 times, double tap, pan with a glide, a drag at the edge turns; panel by panel (`reader/comicLook.js` finds the panels and the plain margins on a small grey
  copy; tried on 48 pages of old scans, 47 split rightly); two pages on a wide screen; `src/reader/comic.tsx` has the page grid, the place bar's preview, How it reads and the next issue. A comic asks
  how it was on the turn past its last page or as it closes, not over the last page. The gesture test page is in the session scratchpad (`rtest`), 36 checks.
- **What's new 30 was sent 2026-12-22** (all three runtimes, both channels, checked on the update server), code pushed (`56b9973`), site published.
- **The English library is 15,000 books, and 5,711 audiobooks (2026-12-22; What's new 30).** Inigo: "Improve the library count on every category and genre."
  `make_gutenberg.py` keeps every book already here, then the ancient wisdom books (by number, `ANCIENT`: The Art of War in Calthrop's 1908 version, as Giles
  died in 1958; Tao Te Ching, the Gita, the Dhammapada, the Upanishads, the Yoga Sutras, Chuang Tzu), those with a LibriVox recording, the thin genres to 800
  each, then the most downloaded. Every genre grew (Self-help 54 to 211, True crime 5 to 134, Health 82 to 586), and Young adult, which had none, has 800.
  The genre rules read each subject's main heading now: looser ones had put Hamlet in Self-help and prisoners of war in True crime.
  **`NEVER` holds 41 works that aren't offered**: those preaching hatred of a people, or for slavery or eugenics, and old medical writing on suicide and sex.
  Five were in the library before (The International Jew, The Clansman, The Passing of the Great Race, The Rising Tide of Color, Sex and Character); a
  reader who shelved one keeps it in the diary, without a Read button. It needs `rdf-files.tar.bz2` (127 MB) and LibriVox's list (`make_librivox.py --save`).
  A twentieth Little library, Ancient wisdom.
  Speed: the English library is made in six parts in quiet moments (`gutenbergPart`, 15 to 55 ms each on the emulator; at once it was 300 to 550 ms), and Library is
  drawn ahead only once they're in (`libraryReady`). Search ranks what it finds (`nearness` in catalog.ts: title, author or kind, words begun, letters inside) and ignores accents.
- **Comics stand by series (2026-12-22; What's new 30).** `comics.json`, built by `tools/library/make_comics.py` from picks made by eye (the pictures and picks are in the
  git-ignored `tools/library/comics-work`, the only copy). Library's Comics shelf and page show one tile a series (`SeriesTile`, `comicSeries`), which opens its
  issues in order (`kind/series:<id>`); an issue's page leads to the ones after it; Search shows a series once unless a number is typed. Pages download four at a time.
  First in: MiniFantasyTheater, 82 strips in 8 books (strip 35 left out). Next: superhero comics from the Internet Archive (`fetch_ia.py` brings each issue's pages to
  look through; every issue so far needed pages taken out, racist caricatures among them), Mimi & Eunice (picks in `picks.json`), and Little Nemo, cut into rows.
- **News from friends at once: done, waiting for the 1.0.4 build (2026-12-23).** `supabase/friends5.sql` is run, the Firebase project `story-heart` is made, Expo has the push key (the local copy is deleted), and the
  privacy page that says so is live. **Tried with real notes on the emulator:** app in the background, closed by Android but still among the recent apps, swiped away, and reopened without a tap: Friends opens each time, Home on a plain
  reopening. Two faults found that way and fixed, both native, so only in a new build: Expo dropped a tap that came while the app was loading (`patches/expo+58.1.1.patch`), and an old tap was answered again
  when Android rebuilt the app (`plugins/withKeptTaps.js`). The opening line now closes by itself when a note takes the reader to another page. Not tried: two real accounts, a real phone. Steps:
  `supabase/SETUP.md` section 8. It also repairs reactions to a friend's book, which stopped with an error on the server until it (now repaired there; not seen with two real accounts).
- **Library's featured books are gone (2026-12-22; What's new 30, sent the same day).** Inigo asked what the untitled open-book cards between Little libraries
  and Audiobooks were, and chose "Remove it" over a titled, daily-changing First lines. The six books are still in the library.
- **Unglue.it is on by default (2026-12-22; What's new 29, sent the same day to all three runtimes, with Inigo's yes).** Inigo: "Turn on Unglue.it by default." Every Net Library starts with it, new
  readers' and old (`UNGLUE_IT`, `GIVEN` in `servers.ts`), put there once, so one taken off stays off, here and on the reader's other phones. It is
  never asked for anything by itself (no daily count: it doesn't say one), only when opened or searched, and as it came it isn't sent to the account.
  Search always offers "Search Unglue.it" last. In Net Library it shows under Free catalogues, not Your servers.
  - **Tested:** 19 checks on made-up phones (new, own server, already added, taken off, another phone); on the emulator an update brought it back once,
    it opened, came off, and stayed off after a restart. Dark look and 200% text not looked at again (no new parts, only words).
  - **Privacy page:** its line about Unglue.it published first (`store/privacy-unglue.md`).
  - **Told Inigo, who said yes:** some of its books may be CC NonCommercial. They come from Unglue.it's own catalogue, not from Story Heart, but it's now there
    without the reader adding it, so it's nearer the line in START-HERE.md ("NonCommercial books: options", route 1).
- **What's new 28 sent 2026-12-22** (preview and production, all three runtimes; pushed), with Inigo's yes, and the privacy page's reporting and
  blocking lines published first. Inigo ran `supabase/friends4.sql` from the phone the same evening (checked signed
  out: all there, all refuse), so Report and Block are on.
- **Report and Block (2026-12-22; on).** What's new 28, all JavaScript. Google Play asks for both wherever
  readers' words reach people they don't know, which comments do.
  - **Where:** a comment's three dots, a reply (held down) and its page, a friend's review (the dots on its Comments page), a friend's page, an ask
    to be friends. Unblock at the foot of Friends, "Blocked people". `ui/safety.tsx`; `blockPerson`, `report`, `canReport` in `friends.ts`.
  - **Server: `supabase/friends4.sql`, run 2026-12-22.** Block is both ways and never told: comments, people you may know, asks, codes, goals together.
    A report keeps the server's own copy of the words (table `content_reports`; set `handled_at` when dealt with).
  - **To be told of a report:** `story-heart-reports.yml` in the private `prompt-heart-backups` repo asks `reports_open()` every morning (about 09:11 IST)
    and fails on the job "A report is waiting" when it isn't 0, so GitHub emails Inigo, daily until `handled_at` is filled in. Added 2026-12-22; run
    once for real (passed) and once as a test, whose email arrived (its Run workflow has a test box).
  - **Tested:** 23 checks of the SQL on this computer (`tools/server-test`), the app on the emulator with made-up people, 200% text. Not with two real
    accounts, nor on a phone.
- **Settings page and badge case (2026-12-22; What's new 28).** Inigo: "Why there is no separate settings page", and the badges were
  "not displayed very well on the profile page" (three small ones overlapping in a row). `settings.tsx` took the account, goals, reminder, likes,
  languages, look, privacy and updates off You. `BadgeCase` (`ui/badges.tsx`): dark in both looks, a lamp behind each badge won, dark wood, names,
  the next to win. Friends' pages have it too.
- **Net Library's wrong guesses (2026-12-22; What's new 28).** Inigo's phone asked for "Kavita's key" at Unglue.it: its address ends in
  `/api/opds`, as Kavita's does. Then, asked for similar bugs: `needsKey` goes by the slash `shareable` leaves; a key is told from a shelf's name
  (`KEYED`); a library added again while it's down is no longer lost (`tryServer`); the name and password go only to the library's own host
  (`basicAuth(s, url)`); "forbidden" isn't taken for a password; one that begins to ask for a name can be given one; books for sale or loan aren't
  offered as free; a book in an unknown kind of file isn't shown as a folder; a web page isn't kept as a book; no connection isn't blamed on the
  library. 30 checks on made-up servers pass. **Unglue.it's search:** its catalogue doesn't announce one; `/s.<words>/` (title, author) often gives
  up with 503, so its books on that subject (`/kw.<words>/`) are shown instead, and say so (`searched`, `slowSearch` in `opds.ts`). The main Search
  only offers it, as asking at every pause in typing would be unkind to a small free site. Your books says how to reach Google Drive (Add files, the menu, Drive): not tried with a real Drive.
- **What's new 27 sent 2026-12-22** (commit `e45abee`, pushed; runtimes `be5afcf2`, `b01c84d8`, `f2c7115f`, preview and production). Not yet seen on a
  real phone.
- **New badges, favourites, and friends who can say something (2026-12-22; sent in What's new 27, `friends3.sql` run the same evening).**
  - **Badges:** 40 path-traced objects in six families (the sixth is surprises) replace the laurel shields, which Inigo found unattractive. A page of
    their own (`badges`), titles, "Closest to you", three to wear. DESIGN.md has the why; `tools/badges/studio` draws them.
  - **Favourites:** books, authors, podcasts and a line, on You; from a book's page too. JavaScript only: in What's new 27.
  - **2026-12-22, evening:** the privacy page's new lines are live (site commit `git log -1` in `..\Sites\Story Heart`), and Inigo ran
    `friends3.sql` from a phone ("Ran successfully"). Checked from here signed out: every function and table exists and refuses. Not tried between two
    real accounts, and no What's new line has told readers yet. **Before the Play production release:** comments
    reach people who aren't friends, so Play's rules on content readers write need a way to report a comment and to block a person in the app (built, above), and the
    age-rating form's "users can interact" answer must be Yes (`store/play-console.md` drafted No; what was sent isn't known here).
  - **Friends, on since 2026-12-22: `supabase/friends3.sql`.** Favourites and badges on a friend's page, comments
    all of a reader's friends see, cheers, asks and people you may know (off until switched on). Until it's run the app hides all of it (`more` is
    null), so the update can go out first. Order: ask Inigo, publish the privacy page's new lines (`store/privacy-friends3.md`), run the file, then
    tell readers: "Friends can comment on each other's books, cheer a new badge, and see each other's favourites. You choose what they see."
    Tried only on this computer with made-up accounts (`node tools/server-test/run.mjs`, 18 checks), never between two real ones.
  - **`supabase/sync2.sql`: RUN by Inigo from a phone, 2026-12-22.** That is Inigo's word; the result wasn't seen here. To check it, in the SQL
    Editor: `select prosrc like '%old.modified_at <= now_ms%' from pg_proc where proname = 'sync_lww';` answers true.
  - **Stuck page, fixed:** links from outside, tapped notes and shared pages wait until no page is moving (`settle.ts`, `app/+native-intent.ts`).
  - **"…" ending in two dots, fixed without new fonts:** Android's text view measures the "…" in its own font and without the phone's text size, from
    the outer text's `fontSize`. `T` with `numberOfLines` now wears a larger size outside and its true size inside (`DOTS` in `ui/parts.tsx`). A bare
    `Text` with `numberOfLines` doesn't have this: use `T`.
  - **Centred serif titles** could lose their last word (a friend's name did): they take the full width now.
- **A full pass over the app (2026-12-22; sent in What's new 27, with the long-novels fix below).** All of it is JavaScript.
  - **New:** Bring your books (`src/app/import.tsx`, `src/lib/importBooks.ts`, `importFile.ts`): Goodreads' and StoryGraph's CSV, with dates, stars and
    reviews; a book that is free here is matched to the free one. Your shelves sort, have a find box from 15 books, and a move has Undo.
  - **Sudar:** asks after the book being read, is proud on the day one is finished, and has its own notes among the reminders.
  - **Logic put right:** a book finishes only when read to its end (not by a jump); a changed goal keeps past days; percent and pages agree; articles
    show the same minutes in the list and when open; You and Downloads give the same storage; an article saved twice says so.
  - **Reader:** sentences no longer end at "Mrs.", an initial or "No. 7" (`vendor/foliate-js/tts.js`, marked "Story Heart"); `src/lib/smallWords.ts`
    holds the small words WordNet lacks ("he" was helium).
  - **Looks:** serif titles lost their last word on Android (tight letter spacing: `title`, `section` and a quote's words are at 0 now); a slider moves only for a sideways drag or a tap; clock digits are right on the celebration, App lock and a zoomed PDF page
    (`LayerStatus`); notices stand above the mini player on the tabs; the shelf switch in the dark and at 200% text.
  - **Speed:** book lists load only in a quiet moment (`inQuiet` in `start.ts`), search keeps each book's text, page turns are saved less often.
  - **Fixed since (`DOTS` in `ui/parts.tsx`):** a shortened name ended in two dots.
  - **Fixed since (`settle.ts`):** a book's page (`entry`) stayed on top of everything and couldn't be closed. It took two outside links within a moment
    of each other (the reader left 0.3 s after a link opened it, then a link 0.5 s after a Back): react-native-screens 4.30.1 losing count
    mid-transition. Ordinary and hurried taps never did it (tried 11 ways). Try it again after the next library update.
  - **Server, run 2026-12-22: `supabase/sync2.sql`.** A phone whose clock is ahead blocks other phones' changes; this stops that. One function, no rows
    changed. Ask Inigo, then paste it into the SQL Editor.
  - **Tested on the emulator:** every page, the everyday actions, the finishing rule both ways, backup, the dark look, 200% text and Tamil. **Not
    tested:** a real phone, signing in and sync, Friends between two accounts, the celebration's and App lock's clock colour on screen.
- **1.0.3 tested, store pictures remade, one fault found and fixed (2026-12-22; the fix sent in What's new 27, nothing put on Play).**
  - **The real 1.0.3 bundle** (split APKs made by bundletool, signed with the debug key) on the emulator: updates over an older copy and keeps the
    diary, a first install and the welcome, reader, volume keys, picture books, PDF, sharing a link, audiobook with its media controls, backup saved
    and restored, the update address and channel. Not tested: a real phone, signing in, Friends with two accounts, Tamil read aloud, the dark
    look and 200% text on this build.
  - **The fault: long Tamil Wikisource novels could fail to download.** Ponniyin Selvan (295 chapters) stopped with "didn't send it just now". After
    exactly 200 pages Wikisource answers 429 with `Retry-After` (16 s), so every book of over 200 chapters failed for everyone; `wikisource.ts` waited 1.5 and 3 s, gave up and lost every chapter. Now
    every chapter waits as long as Wikisource asks (up to 60 s, eight times), and a try that fails keeps its chapters, so Try again goes on from
    there. It is in 1.0.3 and every version since What's new 10. **Fixed by What's new 27 over the air.**
  - **Store pictures:** eight phone pictures and the feature graphic in `store/graphics` (see `store/listing.md`), drawn by `render.py`. To put
    them on Play: `..\Tools\expo\play_listing_images.py`, after asking. The friends shots came from a test-only copy with made-up friends; never publish from it.
  - **Seen, small, not changed:** on Friends, "Want to read" breaks over two lines on a card in Sent to you; in Library's Your books the shelf
    board starts after the first (audiobook) tile.

- **1.0.3 built on this PC and production applied for (2026-12-21).** Expo's free Android builds were used up until 1 January, so the Play
  bundle was made locally: a fresh short copy `C:\shp` (robocopy as above, `npm ci`, `npx expo prebuild -p android --clean --no-install`, the
  cmake lines in `settings.gradle`, and in `AndroidManifest.xml` the meta-data
  `expo.modules.updates.UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY` = `{"expo-channel-name":"production"}`, which EAS adds for the
  production profile; never in app.json), `./gradlew :app:bundleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64`, then
  `python -I ../Tools/expo/resign_build.py credentials.json dist/storyheart-1.0.3.aab`. The key came from `eas credentials` (production,
  Download to credentials.json); `credentials.json` and `credentials/` stay out of git. Checked: one signer, the upload key `04b94ca6…8c29883f`,
  four ABIs, all four local modules in the dex, the production channel header, What's new 26 inside and no made-up friends. Runtime
  `f2c7115f` (in `assets/fingerprint`), added to `ota-apps.json` for preview and production. Play notes: `..\Tools\expo\play-notes\story-heart-1.0.3.txt`.
  Production access was applied for at 19:22 with Inigo's OK (answers in store/play-console.md section 6); Google emails the result. **Answer 2026-12-22: 14 more days of testing, apply again from 2027-01-05** (why, and what to do differently: the same section).

- **Sent 2026-12-20 (What's new 26, `7c4aea3`; production groups 41b1100f and de944521): Friends on Home, quick picture books, Sudar put right.**
  - **Friends on Home** (Inigo: "just like in watch heart"): a Friends icon at the top with how many are new (`FriendsButton`), and one row of
    covers below Your shelves (`FriendsLately`): books sent first, then finished, being read and reviewed, with the friend's face and stars; a tap opens
    `LatelySheet` (what they said, reactions, reply, Want to read). It is kept and shown from the first frame (`keptUserId` in `sync.ts`). No friends, no
    row. The greeting drops the name, then goes, when the line has no room. Seen with made-up friends, not with two real accounts.
  - **Picture books' turns** (Inigo: "a bit slow"): each page is a section of its own, opened only after the slide, so the picture came a second late on
    a phone. With `ahead` on the paginator, the pages on either side are drawn beforehand and slide in (`#drawAhead`, `#takeAhead`). Picture books
    only; an ordinary book's pages came out the same to the pixel. On the emulator the picture is there during the slide; not yet timed on Inigo's phone.
  - **Sudar** (Inigo: the flame off its crown, the tail missing on story cards, "look for the issue in all the poses", "the tail should not look detached"):
    in every pose the flame stood left of the tuft, and proud's, giggle's, hug's, listen's, leap's and run's tails began in the wrong place. Corrected in
    `tools/sudar/make.py` (`HEAD`, `RIG`, and `LOW`: a fan stays above the ground). Check a change with every pose at 1, 4 and 9 tails.
- **Asked for 2026-12-20, not started:** instant notes from friends (needs Firebase and a new build): START-HERE.md's Open work, 6.

- **Sent 2026-12-20 (What's new 25, `b8b23ea`; production groups 99834075 and 4187e117; site `4869097`): modern Tamil books' covers come at once.** Inigo's phone showed plain brown
  boxes on Tamil novels: 281 FreeTamilEbooks covers came full size from the Internet Archive, 8.6 s each (median of 14). Now small copies
  (9.9 MB, 33 KB each) in the site's `covers/` as `ft-<id>.webp`, made by `make_covers.py tamil` (run it after `make_freetamil.py`), and
  `src/lib/tamilCovers.json` holds each one's colour, which fills its place while it loads and lights the book's page. `catalog.ts` falls back to the
  Archive's address for a book with no copy yet. New covers always go on the site before the update that names them. Online they take about 0.4 s.
  Tested in the emulator from a local copy, at 0.6 s and 5 s of delay. The comic's covers (peppercarrot.com, 1 to 4 s) were left as they are.

- **Production release planned for 2026-12-21, with the picture books, Little libraries and painted covers IN (Inigo, 2026-12-20).**
  Put online 2026-12-20 with Inigo's OK: the code (`c7c2320`), the 36 books (GitHub release `picture-books`, made with `--latest=false`, so
  `releases/latest` is still v1.0.2 and the site's APK link works), and the site with its 563 covers and new privacy page (site `ab7eabd`). Every book and cover
  was downloaded again and matched; a test build with the real addresses opened a book from GitHub.
  **Sent over the air 2026-12-20 (What's new 24, `4e0dd6c`; preview groups 196c8dce and 9608471e, production bcb4778b and 9cbf4a9f)**; every file downloaded
  as a phone does and checked. Inigo tries it on a real phone first (page turns). **Left for the production release:** Play's own steps, and a new build only
  if wanted (1.0.2 gets this update by itself; a fresh install opens the older look until it has fetched it), each with Inigo's OK.
  Never mark the `picture-books` release as latest or delete it: the app reads its books from there. A book changed later is
  uploaded over the old one (`gh release upload picture-books --clobber`); phones that have it keep their copy.
  A local test build after changing only a JSON file needs `gradlew :app:createBundleReleaseJsAndAssets --rerun assembleRelease`, or it keeps the old one.

- **Built 2026-12-20, sent in What's new 24: 18 children's picture books, each in English and Tamil.** Inigo said to build the first 18 so the
  look can be approved before the rest (160 Tamil and 362 English are open to us). In the release by Inigo's choice, 2026-12-20.
  - Made by `tools/library/make_picturebooks.py` (its docstring has the steps; run `epub`, then `list`) from the choices, covers, descriptions
    and Tamil corrections in `picturebooks.json`; `picturebooks-work/` (ignored by git, 42 MB of books) is the only copy of the results
    and source PDFs. Every word was proofread in both languages. One line cut off in the Tamil Jadav was finished from the English, and Arya's
    "Punjab" made Haryana as in the English.
  - App: ids `pb-en-…` and `pb-ta-…`, `picturebooks.json` (addresses, titles; `base` moves the books with one update) and
    `pictureCovers.json` (cover colours). One book per story, with English and தமிழ் buttons on its page (Inigo's ask): `other` on a
    `Book` is its edition in the other language, and lists show the English one unless Tamil is asked for.
  - Reader: `fitPage` in `reader/main.js` fits each page of a picture book (body class `picture-page`) to the screen: the picture gives way
    first, then the type, else the words run on; long title words are never broken; a note card keeps its tint (`--card`).
  - Found on the emulator and fixed, for every book: the page fonts are unpacked once and shared (they were read again with each chapter), and
    a picture a hair wider than its page no longer adds an empty screen (`vendor/foliate-js/paginator.js`). A turn shows the next page about
    35 ms after its slide on this PC; the emulator, without a graphics chip, takes 1 to 2 s. **Check page turns on a real phone.**
  - Checked 2026-12-20: every page of all 36 books, and on the emulator the dark and light looks, 200% text, Tamil books off, Search, the shelf's page, both
    Little libraries, reading, and Listen (it marks the words and turns the pages). Picture books always turn by pages (no Turn by in Type and page): a page that fits the
    screen can't be scrolled to the next. A book page's Tamil title is sized so its longest word stays whole (`titleSize`). **Left: page turns on a real phone.**
  - Licence: CC BY 4.0, from Pratham Books' open channel on Kolibri (131e543dbecf5776bb13cfcfddf05605), never from StoryWeaver's site, which
    gives files only to signed-in readers. The last page credits everyone and says what was changed. Leave out the Readalong videos (NonCommercial).
  - Hosting: GitHub release downloads (a book from one was opened in the app on the emulator), covers on the site. GitHub Pages allows 1 GB a site; all
    522 books would be about 0.6 GB. Next choice if ever needed: Cloudflare R2.

- **Built and sent 2026-12-20 (What's new 24): ten more Little libraries, 17 in all (19 with the two of picture books).** Inigo approved the books.
  Every newly added file was downloaded once and opens. Best to listen to: one reader throughout, 4.67 stars or more from
  listeners on the Internet Archive (not judged by ear). Short reads: all under an hour by word count. Home and Library
  each show six a day, not the same six (`todaysLibraries`; the order of `COLLECTIONS` mixes them), Library those with most
  of a kind when one is chosen (`librariesWith`), and the head opens `little-libraries.tsx`, all of them. A collection has
  a `lang`: with Tamil off its Tamil ones go. `FACES` in `catalog.ts` holds the card covers' titles, so Home doesn't load the
  libraries at start: change it with `COLLECTIONS`.
  Fixed with it: FreeTamilEbooks names books "title – kind – author"; `ftTitle` keeps the title, and about 20 books both
  Tamil sources have, hidden by those names, are listed once (still found by id, for diaries).
  The card lost its big count (nine on every card) for one line, "9 books, 5 to listen to", so titles have room. In each
  shelf, books whose designed covers share a colour stand apart. Checked in test55 (its covers point at this PC too, as
  test54's): light, dark, a kind chosen, Tamil off, 200% text. Not tried on a real phone.
  Noticed, not done: a designed cover sets long Tamil titles very small (பெரும்பாணாற்றுப்படை), as `fitTitle` in cover.tsx counts every sign
  as a full letter; measuring the font would let them grow, but must never break a word.

- **Built 2026-12-20, published and sent in What's new 24: painted covers on the classics.** Inigo chose covers first from
  START-HERE.md's suggestions, and the app's website as their home. 544 library books (16 of the 20 most read, 50 of the
  first 100) wear Standard Ebooks' covers (CC0): 527 pictures, 18.6 MB, in `..\Sites\Story Heart\covers`, the 39 best
  known also in the app (1.1 MB). `tools/library/make_covers.py` makes everything (`covers.ts`, `realCovers.json`,
  `coverFiles.ts`), by the rules in `covers.json`. Kept out: 34 whose painter died after 1955, or isn't known and the
  painting is under 120 years old (The Count of Monte Cristo, Gatsby, The Wind in the Willows, the Burroughs books: Standard
  Ebooks vouches for the US only); eight with a nude or a title spelt another way (`never`); volumes of a set. These keep
  their designed covers. LibriVox's own covers were turned down (homemade, every style); an audiobook wears its book's.
  A book's page names the painting and painter (`coverCredit`). The painting's colour lights the page, player and quotes.
  Fixed with it: the percent on Your shelves stood on the title (now a bar under the book); the bookmark lay over the
  cover (now behind it, `behind` on `Book3D`); dark paintings made a grey panel by day (`lift` in book/[id].tsx).
  An older bug too: a long last word was dropped from a book page's title (The Inspector-General read "The"). Checked in
  test54, light, dark and offline (a cover that can't load shows the designed one). test54's covers point at this PC
  (10.0.2.2:8093), so without that server it shows designed covers; never give that APK to anyone. After installing a test
  over another, clear `cache/image_manager_disk_cache`: bundled pictures are cached by number and come up swapped.
  **To send, after Inigo's OK, in this order:** commit `..\Sites\Story Heart` and run `publish_heartapps.py`, check a cover
  opens at heartapps.github.io/story-heart/covers/, then the OTA. The other way round, readers see designed covers.

- **Sent 2026-12-20 (What's new 23, 0dc1846; production groups ae7994cf and 38dd0c00):** Inigo saw an empty speech bubble over Sudar on the streak page (flame out). The page
  picked his tap lines with `% 5`, but `sudarCheers` gives four lines while the flame is out, so the fifth tap showed
  nothing. It now uses the list's own length, and `Says` draws nothing for an empty line.

- **Sent 2026-12-20 (What's new 22, cae79f8; production groups 5ffc8601 and 7e6512c0):** Inigo found the shelf cards easy to miss (no fill, below Up next and the feeds), Home's
  order illogical, and Sudar's touch too excited for his character. Home is now three bands (see the comment at the top of
  `src/app/(tabs)/index.tsx`): Yours (Continue, the streak card, `YourShelves`, Up next), New today (feeds, Today's first
  line, Friends lately), To discover (picks, audiobooks, key ideas, little libraries). `YourShelves`: a Your shelves head,
  three cubbies on `C.card` with an edge (the count, the shelf's mark, its newest covers standing on a plank, blank spines
  when empty) and the year's goal card under them (the old Your reading section at the foot is gone); an empty diary shows
  StartDiary there. Feed tiles got the card edge. Sudar's manner (`boop` in sudar.tsx): a shy, warm kit; one small
  gesture a tap, warmer while taps come within 4 s (look up toward the finger, bob hello, hide a blush), bashful after
  five (ducks, flame shrinks), stroked he leans in with his shy face, held 550 ms he hugs his heart (the love pose, kept
  loaded like the shy face); asleep or out he only stirs. No hop or sparks on a tap any more (kept for the goal and the
  relight). Also `START-HERE.md`: the handoff for working from another account (Inigo asked for it).

- **Sent 2026-12-19 (What's new 21, bc59158; production groups f5f27d75 and a6565643):** StoryLines share looks and a calmer Home. Inigo asked why Home had two quote
  cards (Today's first line and Line of the day, with a line as the app opens too) and chose to keep Today's first
  line only: Line of the day moved to the top of the StoryLines page. Inigo also asked for a choice of look when sharing a
  line: Share now shows the picture first, with the six quote-block colours and Paper or Night (`ShareStep`).
  Inigo found the line on launch clunky: a recording showed its slide losing most frames (the share picture, a cover
  and Sudar's layers, was drawn as the sheet opened) and closing was a cut. Now the picture is drawn only for Share,
  sheets can slide away (`leaving` on `SheetBackdrop`/`SheetPressable`, `SHEET_OUT`), and the line waits 1.2 s after
  the splash. Also fixed: four modern books (The Alchemist, The Road, Cosmos, East of Eden) were linked by title to
  other writers' library books, so Read it opened the wrong one (sent in 19); `make_storylines.py` now checks the writer.
  Every bottom sheet popped up whole rather than rising: a 60 fps recording showed Android shows a Modal's window
  200 to 300 ms after it mounts, after the slide had run. Sheets now sit in `SheetModal` (motion.tsx), and
  `SheetBackdrop`/`SheetPressable` wait for its `onShow` (then two frames) before they move.
  StoryLines' search, shelves and note stay under the top bar (Inigo): `Page`'s `pinned` (the list starts under the
  bar, back button in the strip above, and the pinned part is its sticky header; a see-through overlap caught taps) and `toTop` (Back to top, after a screen).
  You → Languages (Inigo: for global users): Tamil books (`langs`; `booksIn` in catalog.ts for Library, Search, a
  shelf in full, a book page's similar books; Home's picks already followed it) and Tamil lines (`tamilLines`,
  `lineLangs`; StoryLines' shelves, search, For you, Line of the day, the opening line and Quotes' door).

- **Sent over the air on 2026-12-18 (What's new 20, production groups 0d569d30 and b91fd182):** cards raised to the streak
  card's surface (`C.card` with a `C.line` edge; the band only for section bands and quiet fills, DESIGN.md) and pages in a
  clearer order (Downloads, Goal, Streak, You). Checked in test40, light and dark.
- **Sent over the air on 2026-12-18 (What's new 19, `dfb3982`; production groups 385eb23f and 44354ad2):** StoryLines, the bank of lines from books: 999 lines (913 English from about 250
  books, 86 Tamil), modelled on Watch Heart's ReelLines, by a side session on 2026-12-18. Inigo's choices: English and
  Tamil, all four parts (the page from Quotes, keep a line into your quotes, Line of the day on Home, a line as the app
  opens, off in You under Look), named StoryLines. Then Inigo asked for about a thousand lines, modern books too (a line
  from a library book can be read here; a modern book's can't, it shows its real Open Library cover), lines that
  follow the reader (the For you shelf, and Line of the day and the opening line, by their own books and streak), and
  a designed picture to share (`LineStory`: the line in its colour block, then the book's cover and Sudar on the
  shelf). Lines come from `..\Tools\expo\story-lines` (README there; `years.json` corrects Open Library's years,
  covers checked by eye on a contact sheet); a kept line is a quote with `bank`, not counted for badges. Also in 19:
  the design-review fixes 021 to 027 (committed before it). Premium isn't on sale, so StoryLines is free for now.

- **Sent over the air on 2026-12-18 (What's new 18, QA 175, `82c2f97`):** the badges as award shields in laurel wreaths after Inigo's
  reference, drawn by `tools/badges/shield.py` (shares `draw()` with `flat.py`, which made What's new 17's flat
  badges), packed by `pack.py`; Sudar's smoke as its own rising layer (`wisp-smoke`, `wisp-smokesad`, lifted off by
  colour in `tools/sudar/make.py`; `Smoke` and `Puff` in `sudar.tsx`); Sudar large on Home's streak card (148); his
  touch redone (squash, lean, spring, laughing face kept loaded and aligned by the feet); the relight once the reader is
  back (`place` on `Sudar`, `sudar-out` in the kv-store). Seen on the emulator: see QA 175.
- **Sent over the air on 2026-12-18 (What's new 17, QA 174, `afbce8d`):** the badges, flat with Sudar on each, after Inigo's reference
  (a reading programme's badge sheet), drawn by `tools/badges/flat.py` and `render.mjs` (no Blender; the medallion
  scripts `medallion3d.py`, `medallion.py`, `real.py`, `directions.py`, `concepts2.py` remain as the rounds before),
  packed by `pack.py` (backs per family and step, shines per family), 94 pictures in `assets/badges`; `badge3d.tsx`
  (still, live, the badge sheet), `badgeWatch.tsx` (books, hours, quotes badges as won). Also Sudar's head flame moved
  from his right ear's base to his crown in every pose (`HEAD` in `tools/sudar/make.py`, `sudarRig.ts`). Seen on the
  emulator in test33. Not seen: the celebration's badge, a badge popping up as won, feel on a phone. Gotcha: a local
  build reuses expo-image's cache for pictures with unchanged names; clear the app's cache (adb root) to see new ones.
- **Sent over the air on 2026-12-18 (What's new 16, QA 173, `1412fb7`):** Sudar the nine-tailed fire fox (painted layers,
  tails that grow, a flame that emotes, smoke when a streak goes out), the 3D book, Reveal's turn, nine books in each
  Little library, justified reading text, and the bug, memory and smoothness pass. Groups: preview `531cf37b` (1.0.1)
  and `28ae0ed7` (1.0.2), production `97728601` (1.0.1) and `5675e674` (1.0.2). Seen on the emulator (test27): Home
  and Streak with the smoking head, the giggle, What's new, and every mood and 1 to 9 tails in the web preview. Not
  seen yet: a lit Sudar on a phone, the light look, the celebration and a tail growing in, TalkBack on Sudar, the feel
  of the hop and the book's drag on a real phone.
- **Sent over the air on 2026-12-18 (What's new 15, `3609564`):** New episodes come much sooner (QA 170) and the design
  review's 20 findings (QA 171 and 172; `design-baseline.json`, which the next review compares itself with). Groups:
  preview `133f36a4` (1.0.1) and `a704aeb4` (1.0.2), production `b0b81beb` (1.0.1) and `c9a3a52e` (1.0.2). Checked: a
  local x86 build on the preview channel found it, downloaded it, restarted into it and opened four pages. Not seen yet:
  a real phone, TalkBack, and a friend's page and a thread signed in.
- **Runtimes:** 1.0.1 is `be5afcf2`, 1.0.2 (versionCodes 8 to 11) is `b01c84d8`. `Tools\expo\ota-apps.json` lists both
  since 2026-12-18; before that it had only 1.0.1's, so an update would have missed every 1.0.2. After each new build,
  add its runtime there. The released APK has ARM code only and can't open on the x86 emulator.
- **The icon's heart in the flame's orange (2026-12-10), with the next build:** `scripts/make-icons.mjs` (heart
  `#FF6B2C`, cover `#9E3A12`); the splash's mark now fits inside the circle Android shows, and the splash's backgrounds
  are the page's colours (app.json). Native, so it reaches phones only with a new build, not over the air (the JS of
  the bug pass can still go over the air). Copies updated: `Tools\heart-apps\icons\story-heart.png` and the site
  draft's `assets/icon.png` and `favicon.png` (uncommitted there). Still to remake: `store/graphics/feature-graphic.png`
  (older look and icon). `design/icon-launcher.png` shows the new icon in the emulator's app drawer.
- **1.0.2 builds started (2026-12-10), for the new icon and splash:** EAS preview APK versionCode 8 (build
  `8150d6f0`) and production bundle versionCode 9 (build `8172899b`), from `8915da3` plus the version bump. Not yet
  released anywhere: to go out, the GitHub release, F-Droid's repo (README's release-day steps) and Play (by hand).
  **1.0.2 (10) on Play's closed testing (2026-12-10):** EAS build `a1065344` from `44a8f90` (with What's new 14, Same
  as phone after Light), sent to `alpha` with `play_upload.py` (notes `play-notes/story-heart-1.0.2.txt`; its upload
  now waits up to 15 minutes for Play's answer, as a 91 MB bundle timed out). In Google's review. **1.0.2 (11) released
  (2026-12-11)** on GitHub (`v1.0.2`, `storyheart.apk` and `storyheart-1.0.2.apk`) and F-Droid's repo (index
  re-signed, 1.0.1 archived), from EAS preview build `6b8e8685` at `f82d5f7`; same signing key and permissions as 1.0.1.
- **Articles tab (QA.md 168), What's new 13:** `(tabs)/articles.tsx` (moved from `app/articles.tsx`, same `/articles`
  route), five tabs; Library's Articles shelf removed. **Logo everywhere (2026-12-10):** the new icon on the published
  sites (home page, the four other sites' footers, Story Heart's site and favicon), the F-Droid listing (metadata icon
  and feature graphic, index re-signed), the README's hero; `store/graphics/feature-graphic.png` remade from
  `feature-graphic.html`. **Play's listing updated (2026-12-10)** in Play Console (Claude in Chrome): the new icon,
  feature graphic and the seven new screenshots, in order; the icon and feature graphic labelled as made with AI
  (Inigo's choice), the screenshots not. Checked by the API: all nine match `store/graphics`. The API key may upload
  but not commit listing changes (403), so listing changes go through Play Console.
- **Feeds on Home (QA.md 166), What's new 11:** `FromYourFeeds` in src/ui/articles.tsx, under Up next: unread Read
  later pages, then followed feeds' newest unread items; drawn only when there's something. Library's Articles now
  above Net Library. A tab of its own for Articles was left as Inigo's call.
- **Tamil books built on the phone (QA.md 165), What's new 10:** Tamil Wikisource books no longer download from
  ws-export (slow, and down with 503s on 2026-12-10). `wikisource.ts` builds them from ta.wikisource.org's API into
  one HTML file (books/<id>.epub still, told apart by its first bytes: `isZipBook`); `wsEpub` stays as the
  catalogue's record and `wsPageOf` reads the page back from it. Books downloaded before keep their EPUB.
- **Bug and polish pass (QA.md 164), What's new 9, published:** tabs switch first and the capsule slides after
  (`TabFace` lights each tab as the capsule passes); `usePull` always gives a refresh control (switched on or off), so a
  late section's pull to refresh no longer rebuilds the page at the top; `fromFollowed` shows what has come after
  2.5 s and redraws as late feeds answer; `QuoteStory` redrawn in the quote's colour block; narrow collection cards and
  summary tiles fit at larger text. Checked on the emulator at text size 1.3.
- **Warm and bold (QA.md 162), What's new 8, published over the air (aad657c):** the new look from `design/fresh/F.html`, built into
  the theme (`C.onFlame`, `C.stage`, `C.cream`, `BLOCKS`), the tab bar, `TabPage`'s `headline`, Home (Continue card,
  streak card, Up next), Library's collection blocks, Podcasts' genre blocks, `QuoteCard` and the player (`Wave` in
  `track.tsx`). Then a book's page (a soft panel in the cover's colour, the title's last word in orange italic, a row of
  numbers, orange Read and outlined Listen), the streak page (Ember and the run on a dark hero card, this week as
  rounds, the week's minutes in tiles) and the reader's bars (orange place slider, Read aloud and Highlight). Checked
  day and night on the emulator (`design/fresh/F-built.png`, `F-built-2.png`). A book's own chapter headings keep the
  book's style (the mockup's orange italic heading would mean changing the page script). Then the motion
  signatures (QA.md 163, DESIGN.md Motion): the sliding tab capsule, `Grow` on a book's cover (its page fades in now),
  `LiveBar` on the player's playhead, `growUp` and `popIn` for the streak, `FanCover` on colour cards.
- **The Thirukkural's key ideas (QA.md 161), not yet in an APK:** `keyideas/meaning.json`'s `thirukkural-ta` has a third
  paragraph quoting each idea's kural and a `try`, like the English books.
- **More with friends (QA.md 155-158), not yet built into an APK or tried with two accounts:** `supabase/friends2.sql`
  (run it after friends.sql; on the server, seen 2026-12-20: `friends_extra` answers; this machine's Supabase connection reaches only Mentor Heart's
  project) adds books sent to a friend (`recommendations`), reading together (`read_together`), goals together
  (`circles`, `circle_members`), reply threads (`entry_replies`), shared quotes (a quote's own `shared`) and the
  episode being listened to (`listening`, off unless switched on), all through security-definer functions, and
  `friends_extra()` brings them in the same round as the rest. The app: `src/ui/together.tsx` (Sent to you, Reading
  together, Goals together, For you), `app/thread.tsx`, `app/goal-together.tsx`, Send to a friend and Read together on
  a book's pages, Reply on reviews, Quotes on a friend's page, `percentOfFriend` (progress was shown as 0-100 of a 0-1
  number). Invites share `invite.html?code=` on the site (`..\Sites\Story Heart\invite.html`, Watch Heart's page;
  not published), which opens `storyheart://friends?code=`. The SQL is on the server now (2026-12-06; checked signed out: every function there,
  each refused without an account). Notes from friends (QA.md 159, Inigo chose a background check over push):
  `friendNotes.ts`, defined from `index.ts`, registered by `FriendNotesKeeper` in the layout while the switch is on
  and the reader is signed in; `expo-background-task` and `expo-task-manager` are the two new packages (their plugin
  touches only iOS, so `C:\sh` needed only `npm install`, no prebuild).
- **Final pass before release (QA.md 143), test APK `dist/storyheart-1.0.1-test14.apk`:** Net Libraries take the
  reader's own name (`askName`), collections count their books, Your books splits by kind (by file type), first loads
  show a bar (`ui/progress.tsx`), Home's shelves are one card, Downloads leaves out Read later. Podcasts' background
  work cut down: episodes counted as a feed streams, kept feeds held in memory, shows read behind the page every 6 h,
  and feeds' own 3000 px covers swapped once for Apple's sized copy. Not yet on a real phone. A signature look
  (beyond black, white and grey) is waiting on Inigo's choice.
- **A look of its own (QA.md 144), test APK `dist/storyheart-1.0.1-test15.apk`:** Inigo chose all three: Ember (the
  flame with a face, on Home, the streak page, the celebration and empty pages), book-colour washes on Home, Library
  and Quotes, and wooden planks under covers. Home's shelves are back to the three counters with covers peeking (Inigo
  found the one-card version worse). DESIGN.md records all of it.
- **Reminder about the book being read (QA.md 145), test APK `dist/storyheart-1.0.1-test16.apk`:** the next 14 days'
  notes are set ahead (DATE triggers; Android may deliver within an hour of the time, as before), each naming the book
  on Reading touched last, its percent and a nudge to finish it ("Listen" when the player's last audiobook is that
  book); none on a day already read; a tap opens `/entry/[id]`. `reminderBook` (on) keeps it plain when off, and so does App lock (PLAN.md). Tried on
  the emulator by moving its clock to the next evening: the note came and its tap opened the book.
- **Feeds counted, more feeds, lighter Articles, Podcasts and Quotes (QA.md 152-154), test APK
  `dist/storyheart-1.0.1-test21.apk`:** `FeedBadge` takes `n`; `POPULAR` has Business and Sport apart; `keptSoon` in
  podcasts.ts spreads the kept-feed reads; Podcasts' grid, Quotes after eight cards and Articles' Popular wait for
  `Later`. The Hermes sampling profiler isn't in release builds, so pauses were found with a throwaway build logging
  each JavaScript pause and when each file loads (files load in a few ms; the cost was drawing and reading).
- **Smoother start, faster shelves, a calmer streak (QA.md 149-151), test APK `dist/storyheart-1.0.1-test20.apk`:**
  measured with a throwaway build logging every JavaScript pause over 50 ms. The tab bar's prefetch now waits for an
  idle screen and goes one tab at a time; `kind/[tag]` draws three rows until settled; `Segmented` is in parts.tsx; the
  root Stack makes the reader, book, entry, kind and player pages singular; the celebration waits out the reader.
  Still slow on first load (emulator): Library's catalogue (about 0.4 s), and something around Podcasts and Quotes'
  first draw (about 1 and 1.5 s).
- **Two ways to sign out (QA.md 148), test APK `dist/storyheart-1.0.1-test19.apk`:** Account's Sign out opens a
  choice, as in Watch Heart: keep everything, or remove everything. `signOut(true)` syncs first and stops if anything
  is still unsent; `src/lib/wipe.ts` (loaded only then, to keep it out of the sync/player import cycle) clears the
  phone and restarts the app on the welcome.
- **Covers on Library's counts (QA.md 147), test APK `dist/storyheart-1.0.1-test18.apk`:** the four Free library
  cards are a 2×2 grid of `PartCard`s in `library.tsx`, each with three covers of its part tipped at its foot (the ids
  come from `libraryCounts`, hand-picked books first) instead of icons.
- **Counts, pages and a lighter Home (QA.md 146), test APK `dist/storyheart-1.0.1-test17.apk`:** Library counts its
  free books by source (`libraryCounts`) and on each shelf; Net Library cards show a count (`serverCount.ts`, once a
  day; OPDS only when the catalogue says, via totalResults or a single page). What's new, Credits and What you like are
  pages. You's Daily reading is a menu (it used to reset `onboarded`). Ember opens the book being read. Ember and the
  flame stop animating after a few sways.
- **Player, sync and calmer pages (QA.md 142), test APK `dist/storyheart-1.0.1-test12.apk`:** the player is a
  `transparentModal` closed by a pull down (a `PanResponder` driving a Reanimated value: there is no gesture library;
  adding react-native-gesture-handler would let it run on the UI thread). Read later, feeds and Summaries progress
  sync. Wikipedia summaries removed. Not yet on a real phone.
- **Podcasts imported in bulk (QA.md 141), test APK `dist/storyheart-1.0.1-test11.apk`:** feeds go through a lane of
  six in `podcasts.ts` (`inLane`; `show` jumps the queue, `showLater` for lists and auto-download), are streamed with an
  XHR and cut at 100 episodes (`feedStart`; Megaphone ignores Range and sends whole files), and `knownStore` redraws
  Your podcasts and a folder as covers and genres come. `usePull` stops its spinner after 8 s on every page. Checked on
  the emulator with 45 chart shows from an OPML; not yet on a real phone.
- **Follows kept, folders, summaries, auto-download (QA.md 133 to 139), test APK `dist/storyheart-1.0.1-test10.apk`:**
  the start-up tidy-up had been deleting the shows followed (and imported shows' names) at every start; fixed in
  `tidy.ts`, but a phone that lost them gets them back only by sync or a new import. Folders use `genreOf` (Apple's top
  genres). New episodes download by themselves when the reader turns it on in Downloads (`autoDownload.ts`, the local
  module `modules/network-kind`); it runs while the app is open (15 s after start, on return after an hour, after a
  follow, after pull to refresh in Podcasts), not with the app closed. 47 key-ideas summaries with a Try this per idea.
  Not yet seen on a real phone: auto-download over real Wi-Fi, and how smooth it all feels there.
- **Designed covers as pictures (QA.md 132), test APK `dist/storyheart-1.0.1-test9.apk`:** small covers show one of
  99 bundled pictures (`assets/covers/shapes/`, made by `node scripts/make-cover-shapes.mjs` from `src/ui/coverShapes.ts`;
  run it again after changing a shape or the palette); big ones draw the same paths. The Audiobooks shelf's first fling
  went from about 12% janky frames to 8.5%; the rest is the tiles' text and views.
- **Polish, smoothness and listening (QA.md 124 to 131), test APK `dist/storyheart-1.0.1-test8.apk`:** smart rewind on
  resume (`rewindFor` in `player.ts`: 5, 15 or 30 s back after 1 min, 15 min or 1 h away); the sleep timer fades out
  over its last 8 s (`fadeOut`, `endFade`) and has 5 and 10 minutes; the mini player's line runs smoothly (`Hairline`)
  and its stop cross fades; the solid foot reaches behind the mini player (the tab bar's `Fade`, `PageMini`); `fitTitle` is cached and long
  shelves (`kind/[tag]`) draw five rows to start; Search's kinds all have icons; the About badge, the toast and the
  Quotes example keep to black, white and grey; a book with nothing to read offers no Read. Still to check on a phone:
  the fade and rewind by ear.
- **Pending items done (QA.md 121 to 123), test APK `dist/storyheart-1.0.1-test7.apk`:** a heard episode always plays
  from the start, and Mark heard now marks what's paused in the mini player too (`markHeard`, `putPlaces`, `play`,
  `toggle` in `player.ts`); streamed audio starts after 1 s of sound (`scripts/patch-expo-audio.mjs`, run by npm's
  postinstall; on EAS too, as it runs `npm install`); saved articles keep their own pictures (`withPictures` in
  `articles.ts`), and pictures no longer cut the reader's parts (`sectionsOf` in `reader/documents.js`). Still to check
  on a phone: how much sooner streaming starts on mobile data (the emulator's fast connection shows no difference).
- **Start, splash and key ideas (QA.md 118 to 120):** the libraries load one at a time well
  after start, and a single library book or cover no longer builds its whole library; the splash fades in 0.2 s and,
  through `plugins/withAppearanceAtStart.js`, is drawn in the look the reader chose (native: it needs a prebuild);
  key ideas show "Who it's for" and end each idea "In one line" (all 178 written), their marks in the cover's
  brighter colour in the dark look (`markOf` in `ui/cover.tsx`). Test APK `dist/storyheart-1.0.1-test6.apk`; on the
  emulator (phone light, app Dark) the splash is dark and a cold start's first frame comes in about 1.05 s. Its
  What's new lacks the two lines added after it was built.
- **Inigo's notes of 2026-12-05, second batch (QA.md 99 to 112), in the working tree:** profile (name, photo, bio,
  sharing), Friends (`supabase/friends.sql`, `friends.ts`, `ui/friends.tsx`, `friends`, `friend/[id]`), key ideas of
  30 books (`keyIdeas.ts`, `keyideas/*.json`, `ideas/[id]`), streak effects and badges (`streakFx.tsx`), shelf filters,
  smoother pages (`Settled`), loading feedback, `tidy.ts`, the email logo, What's new lines. **Done by Inigo on 2026-12-05:**
  `supabase/friends.sql` run, and the new `email-templates/code.html` pasted in. Checked from outside: all 14 functions
  and 4 tables exist, and each refuses signed-out callers (42501).
  **Seen on the emulator** (test5, `dist/storyheart-1.0.1-test5.apk`): the photo picker (no permission asked, the
  square crop, the photo on You and Home), name and Home's greeting, Summaries, the ideas reader (swipe, Listen, which
  stops on close, Continue), key ideas adding minutes, the celebration (Day 17 after the daily goal went from 20 to 15,
  so earlier days counted; the emulator's demo now has 15), the Streak page's badges, Friends signed out, the reader's
  labels in Pages and Scroll (no overlap), the Audiobooks shelf's filters, switches, spoken button names. Drive C has
  under 4 GB free. **Still to check on a phone:** Friends with two accounts (after friends.sql), opening a large book
  of your own, the celebration's motion at full speed.
- **Inigo's notes of 2026-12-05 (phone test of test2): done, in commits `8db27cd`, `2e24d01` and the Articles commit
  after them (none pushed, nor `eaf1fc0`).** Test APK `dist/storyheart-1.0.1-test3.apk` (arm64 and x86_64,
  debug-signed). QA.md 87 to 98 say what each fix was and what was seen on the emulator. In short:
  - Found-book pages: one "Put it on a shelf", descriptions from the other source when one has none; the author opens
    Search with their name; "Chosen for you" opens all the picks; your own books open in the reader from their page.
  - Stop clears Android's media card (the player is released; checked with `dumpsys notification`); the mini player
    has back 10 and on 30; solid strips under the phone's buttons everywhere; the tab capsule's empty flash is gone.
  - Your podcasts in genre folders (`foldersOf`, `FolderCard`: one show's artwork whole, two or three leant one on
    another, four as a mosaic; `podcast-folder`); a show's page and an episode in the player sit on their artwork,
    blurred (`Backdrop` in `ui/podcast.tsx`).
  - The Type and page sheet, with a live preview.
  - **Summaries** from Wikipedia (`summary.ts`, `summary.tsx`, `summaries.tsx`; 46 popular books checked).
  - **Articles** (`articles.ts`, `shareIntake.ts`, `modules/share-intake`, `src/app/articles.tsx`, `ui/articles.tsx`):
    Android's share sheet sends a page's address; it is fetched once (the app's own user agent), its scripts and styles
    dropped, its lead picture fetched into a data: address, marked with the date and time saved, and kept as an `ar-`
    book (`.html`); the reader runs Readability on it (hidden screen-reader text removed first) and heads it with the
    title, site, writer, date and picture. Read later lists unread and read, with minutes and progress; long-press to
    mark read or delete (with Undo). Feeds: any site's RSS or Atom (found from any of its pages), items kept on the
    phone half an hour, opening one keeps its page for a week unless saved; `POPULAR` lists 32 feeds in 8 topics,
    each checked on 2026-12-05 to read and to give whole articles to the app (Ars Technica, Nature, ESPNcricinfo and
    others refuse apps or give teasers, so aren't offered). Library has an Articles shelf.
  - Not reproduced: the freeze after pull to refresh, now also with six shows followed (refresh, then switching tabs
    at once). If it comes back on the phone, note how many shows and what was on screen.
  - Done since (QA.md 121 to 123): streaming's first seconds, a heard episode starting at 0:26, articles' pictures.
  Inigo's aim for 1.0.1: one app for everything read and heard, easy to find your way in, polished and smooth.

- **Inigo's notes of 2026-12-04 (QA.md 56 to 63), in the working tree for 1.0.1:** the foot under the tab bar is fully
  solid; play starts sooner (book pages fetch their LibriVox recording, kept on the phone once heard; `warm` in
  `player.ts` finds a file's address past its redirects ahead, as archive.org's chain alone costs about 1.7 s; the last
  thing playing is loaded paused 2.5 s after start, off the lock screen until it plays); Stop in the player's tools and
  a cross on the paused mini player; Audiobooks on Home, in Library (row, chip, See all at `/kind/audio`) and Search;
  Search's "In your libraries" (`librarySearch.ts`), and every catalogue page keeps its search; the reader's pinch for
  type size, sliding page turns (foliate's `animated`, off with reduce motion), and volume keys as the media volume
  while reading aloud (`setMediaVolume` in `modules/volume-keys`). The logo, which Inigo found religious, is replaced
  (QA.md 65): after rounds 4 to 12 in `design/icon-ideas/` (signals, the family's style, book with headphones, a
  Play search of about 200 icons, then fresh ideas) Inigo chose round 12's idea 2, an open book with a sound wave
  rising from it whose bars make a heart. `scripts/make-icons.mjs` draws it (adaptive mark at 0.66); the notification
  glyph (a whole heart over the book) is `story()` in `Tools\expo
otification-icons.mjs`; the feature graphic's
  icon, the site draft's icon and favicon, and `assets/story-heart.png` on the Kural, Mentor, Prompt and Watch Heart
  sites (committed there, not pushed) and `Tools\heart-apps\icons\story-heart.png` all show it. It is native: it
  reaches phones with the next APK.
- **Pending work, done on 2026-12-03 ("do pending").**
  - **Keep-alive and backup:** `supabase/schema.sql` gains `ping()` (returns 1, open to signed-out callers; already run
    on the project), because the tables are closed to them. In the backups repo (`Prompt Heart\backups`, private
    inigo-code/prompt-heart-backups), `keepalive.yml` pings Story Heart too and `backup-story-heart.yml` makes a
    nightly encrypted backup once the `STORY_HEART_DB_URL` secret is set. Inigo pushed it; a manual keep-alive run
    passed for all three projects. Inigo added `STORY_HEART_DB_URL`; the first backup run passed
    (2 users, 3 records; one encrypted artifact, kept 30 days).
  - **EAS:** Inigo ran `eas init`: the project is `@inigojo/story-heart` (id `bb341369-…541f`, in app.json with the
    update URL `u.expo.dev/<id>`, so release builds now check for over-the-air updates). Its init also wrote three
    Android permissions and an expo-navigation-bar setting into app.json; they were left out, as the plugins add them
    at build time. Both Supabase values are EAS variables for preview and production.
  - **Phone build 42** (C:\sh, with `.env.local`): the keys are in the bundle and You shows Sign in. A locked PDF
    says "This PDF is locked with a password, and Story Heart can't open locked files." Build 41's bundling hung for
    45 minutes with no CPU use (several Metro servers were running); stopping it and building again took 2 minutes.
    Not checked on the emulator: signing in (its diary is the demo one, which would join a real account) and the
    fingerprint lock (it would need a screen lock on the shared emulator). Check both on a real phone.
  - **Graphics:** `store/graphics/feature-graphic.png` (1024 × 500, five Standard Ebooks covers) and
    `store/graphics/screenshots/01-07.png` (1080 × 2160, the demo diary, 07 the reader). The site's reading row now
    shows the reader (`assets/screens/reader.webp`).
  - **F-Droid:** `Heart Apps\Story Heart F-Droid` has its keystore, config, store text, graphics and README
    (fingerprint `5FDE0E7C…471B`); nothing published. Its planned address is heartapps.github.io/story-heart/fdroid/repo,
    which `publish_heartapps.py` doesn't carry yet.
  - **Site:** before release it says "Coming soon" (the repo is private, so its release links were 404s); the privacy
    policy is effective 3 December 2026, since sign-in emails link to it. `Sites\Story Heart` is now a local git repo
    (no remote), and `Tools\publish_heartapps.py` has `"Story Heart": "story-heart"` in PARTS; the dry run builds.
    Inigo published it on 2026-12-03: https://heartapps.github.io/story-heart/ and its privacy, delete-account and
    F-Droid pages answer.
  - **Project Madurai:** Inigo sent the email (`store/project-madurai-email.md`).
  - **apps.json:** done on release day (see Live).

- **Accounts: the Supabase project (2026-12-03).** Inigo made the third Supabase account; the project **Story Heart**
  (ref `fnklfdbvxwcnfhulvezh`, Sydney, Free) has the schema, email codes of six digits, and its URL and publishable key
  in `.env.local` (gitignored), and sends codes through Resend with Story Heart's own email
  (`supabase/email-templates/code.html`, in both templates). What's left is at the top of `supabase/SETUP.md`: the keys
  go into EAS after `eas init`, then the podcast function and the keep-alive. The first run with real keys found two bugs, both fixed: the web preview's storage
  lacked the asynchronous calls the sign-in keeps its session with (`storage.web.ts`), and a refused address said
  "That code isn't right" (`plainly` in `sync.ts` now tells sending from checking). Checked with the keys: without
  signing in, `records` and `delete_my_account` both refuse. Checked in the web preview: a code goes out, and a
  wrong one says so. Then Inigo signed in on two previews: the diary went up, a server-side change came down, and a
  fresh preview got the whole diary. That found a third bug: newer Supabase projects grant the API roles nothing on new
  tables, so the first sync failed; `schema.sql` now revokes all and grants exactly select, insert and update on
  `records` and select on `entitlements` to signed-in readers (already run on the project). Not yet checked on a phone. Port 8081 is often another session's Kural Heart Metro, so `.claude/launch.json`'s web
  preview now uses 8084.

- **New rule (2026-12-02): everything stays in the app.** Every book, comic, audiobook and episode Story Heart offers is
  read, watched or heard inside it, never handed to another app, store or browser (PRODUCT.md principle 6; what it
  means per kind of content is in PLAN.md section 2). Already applied: podcast charts keep only shows with an open RSS
  feed, episodes without their own audio or video are left out, and a show locked to one platform says so on its page.

- **Done (2026-12-02, "Do everything"):** (a) the FREE tags under covers became shelf planks and a round audiobook
  mark; (b) the library's featured cards are open-book spreads; (c) milestone 1's diary: `src/lib/diary.ts`,
  `src/lib/booksearch.ts` (Open Library, then Google Books; ISBNs too), search lists free books, then any book, then
  Add by hand (`add`); the shelf sheet (`src/ui/diary.tsx`, `chooseShelf`), a page per tracked book (`entry/[id]`:
  shelf, a draggable progress bar or page number, dates), My shelves (`shelf`), Continue and shelf counters on Home,
  the book page's Save and ribbon wired to the diary. Checked in the web preview only: this container blocks
  openlibrary.org and Google Books answers 429, so search showed the dev demo books. Check real search and covers on a
  phone. Still to come: moving the diary to SQLite tables (PLAN.md section 6). Scanning a paper book's barcode, kept as an
  option then, was built on 2026-12-27 (see Open work).

- **In progress (2026-12-02): make it Story Heart's own.** Inigo: "Don't copy things as it is from the reference apps,
  build your own version of it and don't fail to be creative." The references stay as lessons, not templates. Plan, in
  order: (1) the streak becomes a shelf of days, not Duolingo's flame screen: the celebration opens a book, and each
  day read is a spine on a shelf, coloured by the book read; (2) the streak page becomes a bookshelf calendar; (3) the
  tab bar becomes Story Heart's own; (4) "first lines": Home's hero and each book page lead with the book's opening
  line, and saving drops a bookmark ribbon onto the cover; (5) labels and tags lifted from Apple Books ("More to
  explore", the FREE tag) are replaced; (6) podcasts get their own "on air" look. `git log` shows what landed.
  Landed: all six, plus real podcast charts (`src/lib/podcasts.ts`: Apple's public charts by country and genre, Apple
  lookup and search, episodes from each show's RSS feed; `chart` and `podcast-search` pages). Not yet checked against
  live Apple data: this cloud container blocks Apple's hosts, so the preview shows the demo shows; check on a phone.
  Still to redo in our own way: the FREE tags under covers (`books.tsx`), the library's featured cards.

- **In progress (2026-12-02, Inigo's requests):** (1) good animations, from Mobbin references; (2) streak animations
  after Duolingo (celebration screen, streak page with calendar); (3) the reader's features after Moon+ Reader (into
  PLAN.md section 3 for milestone 3); (4) podcast lists built in (top shows, top episodes, categories, curated lists),
  after Spotify, Pocket Casts and Apple Podcasts, fed by the Podcast Index through a Supabase edge function. If this is
  unfinished, `git log` shows what landed; carry on from the first item without a commit.
  Landed: (1) and (2) (`src/lib/progress.ts`, `src/ui/celebrate.tsx`, `src/ui/flame.tsx`, `src/app/streak.tsx`, the
  collapsing titles, tab bounce, carousel), (3) in PLAN.md section 3, (4) (`src/lib/podcasts.ts`,
  `supabase/functions/podcasts`, the Podcasts tab and `show/[id]`). To make podcasts live: Inigo creates the Supabase
  project and a Podcast Index key, sets PODCAST_INDEX_KEY and PODCAST_INDEX_SECRET as function secrets, deploys the
  function, and puts its URL in app.json `extra.podcastsUrl`. Long-press the streak on Home in a development build to
  see the celebration.

- Milestone 0, still to check: the development build on the emulator (`KuralHeart_API36` or a Story Heart AVD) and a
  phone; then gate 4.
- Copy from the PC folder `Heart Apps\Story Heart` what isn't here yet: `design/icon-ideas/`, `design/directions/`
  (the A/B/C boards and PNGs), `design/notification-preview.png`. The icon set, `scripts/make-icons.mjs` and
  `design/directions/make_premium.py` are already here and match the PC copies.
- The notification icon was rendered from the `story()` glyph in `Tools\expo\notification-icons.mjs`; rerun that
  script to confirm it matches.
- The free books on the home and in the library come from `src/lib/catalog.ts`, a hand-picked shelf of nineteen real
  books (thirteen English, six Tamil). Milestones 3 and 4 replace it with the built catalogue; check its Tamil titles and facts (Inigo).
- English covers load from standardebooks.org; this cloud container can't reach it, so its previews show printed
  covers. Check real covers on a phone.
- Taps on Listen, goals and a Tamil book's Read show "comes in a later update" toasts until their milestones.
- What's new is id 2 for 1.0.1 (1.0.0, pulled back, had id 1).
- On the web, expo-sqlite needs a wasm asset and cross-origin isolation; the preview uses `storage.web.ts` instead, and
  the diary rides on it.
- **Milestone 2 done (2026-12-02):** finishing a book opens "You finished it" (`src/ui/log.tsx`: stars in halves, a
  review, start and finish days); a book's page shows Your thoughts, its quotes and the diary with earlier readings
  and "Read it again"; quotes are kept with page and note (`quote` page, `src/ui/quote.tsx`) and the Quotes tab lists,
  searches and filters them by book. Checked in the web preview. The diary stays one kv-store value until milestone 9
  (PLAN.md section 6). Sharing a quote as a card waits for milestone 8's story images.
- **Milestone 3, first half done (2026-12-02):** the reader spike chose foliate-js (PLAN.md section 2, "The reader
  spike"), and the English books read in the app. Read free on a book page downloads its EPUB (Standard Ebooks; Project
  Gutenberg for Self-Help and As a Man Thinketh) into the app's own storage (`src/lib/downloads.ts`, `bookFiles.ts`;
  the web preview uses the browser's cache) and opens the reader (`src/app/read/[id].tsx`): pages or scroll, taps at the
  sides turn and the middle brings the controls, paper, sepia, night and black, type from 78% to 200%, serif or sans,
  three spacings, even edges, contents, a place slider, "min left in chapter" and hours left in the book. Reading puts
  the book on Reading, keeps its place (`src/lib/positions.ts`), moves its progress, counts minutes for the day and the
  streak, and on the last pages finishes it and asks once for the rating. A selected line becomes a quote ("Keep this
  line"). The book page says "Continue · 34%" and "On this phone · 912 KB · Remove"; Home's Continue card opens the
  reader. Checked in the web preview only (Pride and Prejudice, Jane Eyre, and a Tamil Wikisource EPUB at 200%).
  Still to check on a phone: the WebView bridge and fonts, Alice (18.6 MB with Tenniel's pictures, the largest), the
  Gutenberg links (gutenberg.org answered 503 to this PC), airplane mode, and the merged manifest (react-native-webview
  and expo-asset were added; neither should add a permission). Rebuild the page with `node scripts/make-reader.mjs`
  after changing `reader/main.js`.
- **Review before the first build (2026-12-02):** every screen walked at 360 x 780 for text, cut-offs, sizes, colour,
  fonts, logic and duplicates, plus an AI-look check (the unslop skill, in polish mode: DESIGN.md is the direction).
  Fixed: long section titles ran off the screen (`SectionHead` now wraps); fixed heights around text became
  `minHeight` everywhere, so nothing clips at 200% text; text fields pick the Tamil partner font as you type
  (`inputFont` in `theme.ts`); one shared slider (`src/ui/track.tsx`); You's numbers were placeholders and now count
  books read, minutes and the streak; quotes kept in the reader read "Chapter I", not "page I"; the quote page had two
  save buttons (one now, "Keep" in the header); the progress page's pages field squeezed its text into a thin column;
  the welcome's buttons pressed against its text on a 780-tall screen (it scrolls now); the streak calendar has its own
  weekday row; the chart's fallback country is the phone's, not India; the reader marks choices in ink, not orange;
  "Titlepage" reads "Title page"; the Home and chart flames no longer flicker (only the streak page and the celebration
  do); the reader's page script is pinned by its hash in the content policy. What's new gained a line for the reader.
  Kept on purpose: About's "A HEART APP" pill (PRODUCT.md), the springs, the flame's gradient (the mark) and the quote
  slip's thread of colour (DESIGN.md). Still to check on a phone: the same at 200% text in Tamil, and whether Android's
  own selection menu in the reader (Copy, Share, Web search) breaks "everything stays in the app".
- **First local APK (2026-12-02):** built from the short copy `C:\sh` (release, arm64 and x86_64, debug-signed) into
  `dist/storyheart-0.1.0-local.apk` and checked on the emulator (`KuralHeart_API36`, `-gpu host`). Works on the phone:
  the reader's WebView bridge, its fonts, downloading a book into the app, paging by taps, "min left in chapter", and
  Tamil at 200% text (nothing clips). The merged manifest asks only for INTERNET, VIBRATE and ACCESS_NETWORK_STATE.
  Fixed on the phone: the welcome's fan of covers collapsed into one stack (Rise's entering animation replaced the
  fan's transform; the tilt now sits on an outer view), Home's Reveal lost its sparkles icon, shelf counters wrap
  instead of cutting "Reading" short at large text, and foliate's paginator leaves the first 10px of a touch alone so
  a resting finger can select (vendor README). A long press selects (checked by
  hand on the emulator). Android put its own menu on the selection (Copy, Share,
  Select all, Web search and other apps), which broke "everything stays in the app": the reader's WebView now passes
  `menuItems={[]}`, so no menu shows and "Keep this line" is the one thing to do with a selection. Then the dictionary
  (Inigo chose offline plus Wiktionary, 2026-12-02): Look up beside Keep this line opens a sheet; English from Open
  English WordNet 2025 (CC BY 4.0) in `assets/dictionary/en.db` (19.9 MB, about 8 MB in the APK, copied to the phone's
  storage on first use), with irregular forms and simple endings (walked, studies, stopped); Tamil and anything missing
  from English Wiktionary (CC BY-SA). Checked in the web preview (Wiktionary, English and Tamil), and on the emulator
  with its network off through a startup probe in a build copy: the first look-up, copy
  included, took 172 ms, later ones about 20 ms; walked, mice, "Chaise," and happiest found walk, mouse, chaise and
  happy, and an unknown word offline gets "needs the internet". The part of speech an ending shows leads (walked opens
  on walk the verb). Then the whole thing on the emulator: long-press "place", Look up, the WordNet sheet. A long press
  only selects when it lands on a word: on a space or a comma Chromium leaves an invisible caret and nothing happens
  (that was why adb's presses seemed never to select, and likely why a press with the emulator's mouse did nothing).
  `reader/main.js` now takes the nearest word on the line then (on `contextmenu`, with `Intl.Segmenter`); such a word
  has no drag handles, a press on the word itself still gets Chromium's own selection with handles. To inspect the
  reader on a phone build: set `webviewDebuggingEnabled` in a build copy, `adb forward tcp:9333
  localabstract:webview_devtools_remote_<pid>`, then DevTools' JSON list at 127.0.0.1:9333.
- **Reader basics (2026-12-03):** bookmarks (`src/lib/bookmarks.ts`, by CFI; the page script says which mark is on
  the page by comparing CFIs with the page's start and end), a ribbon button in the top bar, a small ribbon on the
  page, and Contents with a Bookmarks tab (go to, remove). The screen stays on while reading and for five minutes
  after the last page turn or tap (expo-keep-awake). Volume keys turn pages on Android (down is forward), with a
  switch in the Type sheet; a local Expo module, `modules/volume-keys`, catches the keys in the activity, only
  while the reader asks it to (`src/lib/volumeKeys.ts`). Time left in the chapter and the book is the reader's own
  pace (`src/lib/pace.ts`): each page turned forward weighs foliate's estimate against the real time, skimming and
  breaks left out, over the last two hours of reading, used after five minutes of it. The library's source is
  decided (PLAN.md section 2, "The English library's source"): Gutenberg's catalogue file, once gutenberg.org
  answers again and its terms are read; Standard Ebooks' full catalogue is for paying patrons only.
- **English library (2026-12-03):** 5,000 English books from Project Gutenberg, most read first, in the Library
  ("Most read this month" and every shelf, each opening in full on `kind/[tag]`), search (with "Show all") and book
  pages. `tools/library/make_gutenberg.py` builds `src/lib/gutenberg.json` (1.5 MB) from Gutenberg's RDF catalogue
  (`rdf-files.tar.bz2`, 127 MB, from the gutenberg.pglaf.org mirror, catalogue of 2026-11-15): English books whose
  every contributor died by 1955 (EU and India as well as the US), editions folded together, illustrated EPUB 3 up to
  8 MB else the text-only one. 35,613 books qualified. Book pages say Gutenberg's summary is written by machine.
  Hand-picked books that Gutenberg also has are left out of its list (same title and author's last name).
  Gutenberg's terms (read 2026-12-03 from the Internet Archive's copies of Oct and Nov 2026, as gutenberg.org was
  down): the catalogue may be used freely; the main site is for people, so apps must not fetch book files from it,
  and Story Heart downloads every Gutenberg book from the mirror (`pgEpub` in `catalog.ts`), sending `USER_AGENT`;
  naming Gutenberg as the source is fine, books must stay free and unaltered with their licence inside (they do).
  The licence reads "Public domain, with the Project Gutenberg License". To refresh: download the catalogue from the
  mirror again (ask Inigo first), rerun the script, and check a sample. Checked on the emulator (2026-12-03, local
  APK): Dracula downloads from the mirror and opens (the web preview can't, as the mirror sends no CORS header). The
  Library first took over 3 s to answer; now its shelves are horizontal FlatLists (`BookRow`, `src/ui/books.tsx`), the
  shelves below the first two draw a frame later, and `warmLibrary()` (`_layout.tsx`) reads the catalogue 3 s after
  start, so the tab draws in about 240 ms. Still to check: the Library on a real mid-range phone, and a sample of
  books opening in the reader. Not yet: the year a book first came out (the
  catalogue doesn't say), and real covers (designed ones are drawn from each book's id).
- **Highlights (2026-12-03):** "Highlight" on a selection keeps the line in Quotes with its CFI and a colour
  (`Quote.cfi`, `Quote.color`; five tints in `HIGHLIGHTS`, `src/reader/look.ts`, the last one used in
  `reader.highlight`), drawn by foliate's overlayer (`reader/main.js`: the `highlights` command, `draw-annotation`,
  `show-annotation`). A bar on the highlight changes its colour, adds a note (the quote page, note focused) or removes
  it with Undo; Contents has a Highlights tab in book order (`compareCfi`); a highlight's quote page has the colour
  dots and "Read it in the book" (`/read/<id>?at=<cfi>`). Checked in the web preview (Pride and Prejudice, Paper and
  Night, after a reload) and on the emulator (2026-12-03: make, tap, recolour, remove and Undo; readable on Paper,
  Sepia and Black). Android's WebView reports a `relocate` at the same place just after a tap, so the reader closes
  an open highlight only when the CFI changes.
- **Search in a book (2026-12-03):** the search button in the reader's top bar opens a page in the book's colours
  (`src/reader/search.tsx`): typing searches after a pause (from two letters), the places come in chapter by chapter
  with the words around each, case and accents ignored. Picking one goes there and leaves a bar to step through them
  (the counter opens the list again, X ends it); foliate outlines every place in the page's ink. The page script
  (`search` and `clear-search` in `reader/main.js`) runs foliate's `view.search`, stops at 500 places ("add a word"),
  and a newer search stops the one running. Pride and Prejudice: 73 places for "Netherfield" in under a second on a
  PC; Dracula on the emulator: 16 places in about 3 s. Checked in the web preview and on the emulator (Black). An
  excerpt starts at its own text node, so a word just before an inline tag can be missing from it.
- **Downloads and storage (2026-12-03):** You, Downloads and storage opens `downloads`: the free books on the phone
  (newest or largest first) with size, date and how far read, their total, the room left on the phone
  (`freeSpace()` in `bookFiles.ts`; the web preview doesn't show it), Remove per book and "Remove N finished books".
  Removing (here and on the book page) goes through `removeLater` in `downloads.ts`: the book leaves the list at once
  and its file 6.5 s later, so the toast's Undo brings it back; opening it meanwhile keeps it. Checked on the emulator
  (sort, remove, Undo, the file still there after) and in the web preview (the file gone after the Undo window). Not
  yet tried: "Remove finished books" with a finished book on the phone.
- **FreeTamilEbooks, 2026-12-05:** 348 modern Tamil books (377 kept of 907; 29 more are the same books as Wikisource's,
  matched by title, and the Wikisource copy stays), from `src/lib/freetamil.json` (ids `ft-<site id>`, built by
  `python -I tools/library/make_freetamil.py`, a few hours, resumable through `tools/library/freetamil-cache.json`).
  Each licence is read from the EPUB itself: 174 public domain (CC0, many of them nationalised writers), 150 CC BY-SA,
  14 CC BY, 10 CC BY-ND; 435 NonCommercial and 64 with no licence named are left out. A sample of eight public-domain
  ones each said CC0 or Public Domain outright. They download from the Internet Archive when opened (no CORS there,
  so not in the web preview). Checked on the emulator: see QA.md 85.
- Milestone 3 is done, bar a check on a real mid-range phone (Library speed, search speed in a long book).
- **Milestone 4, the Tamil library (2026-12-03):** 506 proofread nationalised books from Tamil Wikisource
  (`src/lib/tamil.json`, ids `ta-<page id>`, built by `python -I tools/library/make_tamil.py`, a few minutes, polite to
  the API), validated books first, each with its kind and tags from Wikisource's categories, its year and printed
  pages, and a plain line about it. They download from Wikisource's EPUB export (`wsEpub` in `catalog.ts`; 4 to 11 s
  to build, about 4 MB because of embedded fonts). The six hand-picked Tamil books read now too: Kalki's three novels,
  Thirukkural and Silappathikaram from Wikisource (no longer Project Madurai), and Bharati's Kannan Pattu (கண்ணன்
  பாட்டு) in place of "Bharathiyar Kavithaigal", which Wikisource has no single page for (Inigo: check the line about
  it). Checked on the emulator: Kannan Pattu downloads, opens, and reads unclipped at 200% on Paper and Black. The
  designed covers now take Tamil letters as wider, as "கண்ணன்" broke mid-word on a cover. Not in yet: Project
  Madurai (needs its coordinators' permission) and Tamil Virtual Academy's PDFs (with the page viewer, milestone 7).
  The web preview can't download Tamil books (the export sends no CORS header); phones can.
- **Milestone 5, audiobooks and read-aloud (2026-12-03):** 1,815 library books have a LibriVox recording
  (`src/lib/librivox.json`, by `python -I tools/library/make_librivox.py`: Gutenberg books by the text link LibriVox
  gives, hand-picked ones by title and author; a solo reading wins over a group one). Listen on a book's page fetches
  its sections (`src/lib/librivox.ts`) and plays them in the one player (`src/lib/player.ts`, expo-audio): background
  play, the lock screen and notification (expo-audio's media session), the place kept per recording, speed, a sleep
  timer (minutes or the end of a part), parts to jump to, minutes for the day and the streak, the diary's progress,
  and the log sheet when the last part ends. `player` is the full page; `src/ui/miniPlayer.tsx` sits over the tab bar.
  Books without a recording, and Read aloud in the reader's bottom bar, use the phone's voice (`src/reader/aloud.tsx`,
  expo-speech): foliate splits the page into sentences (`aloud` commands in `reader/main.js`), each is lit as it's said
  and the pages turn with it, at five speeds; Tamil books use a Tamil voice, and say so plainly when the phone has none.
  Media3's FFmpeg extension (WMA, APE): not added, LibriVox is MP3 and the few MB aren't worth it yet. Read aloud
  doesn't yet carry on with the screen off or show on the lock screen (the WebView must stay awake); the reader keeps
  the screen on while it reads.
- **Milestone 6, podcasts (2026-12-03):** episodes play in the same player (`episodePlayable` in `src/lib/episodes.ts`),
  from the phone when downloaded (`episodeFiles.ts`, files in the app's own storage) and streamed otherwise; each row
  shows minutes left or Heard, and downloads or removes with one button. A show's page plays its latest and lists its
  downloaded episodes with no connection. The Podcasts tab opens with Your shows and New from your shows (the feeds of
  followed shows, cached two hours). Search takes a show's RSS link too (`addFeed`), private feeds with a name and key
  in the link sent as a sign-in; such a show's id is `rss-<hash>`. Downloads lists episodes, with Remove heard
  episodes. Not yet: trending by language from the Podcast Index (`supabase/functions/podcasts` is written; it needs
  Inigo's Supabase project and the Index key and secret, milestone 9), automatic downloads of new episodes, Wi-Fi only,
  video episodes shown in the player, chapters and transcripts.
- **Milestone 7, your own books and libraries (2026-12-03):** `mine` (Your books, from the Library's sources row and
  You) adds files from the phone (`File.pickFileAsync`, no permission) and folders (`Directory.pickDirectoryAsync`,
  Android's folder access; looked through each time the page opens). Each book is copied into the app's storage
  (`src/lib/mybooks.ts`, ids `my-<hash>`) and reads in the same reader: EPUB and KEPUB, MOBI, AZW and AZW3 without DRM,
  FB2 and FBZ, and CBZ and CBT comics (CBT is read from its TAR blocks in `reader/main.js`). The first time one opens,
  it takes its own title, author, language and cover. PDF, DjVu, CBR, CB7, TXT, DOCX and the rest say plainly that
  they come later. Your libraries (`server-add`, `server/[id]`, `src/lib/servers.ts`): OPDS catalogues
  (`src/lib/opds.ts`: shelves, pages, OpenSearch, the best kind of file first, Basic sign-in) and Audiobookshelf
  (`src/lib/abs.ts`: sign in, libraries, search, books by chapter in the player, ebooks to Your books). Passwords live
  in the secure store (expo-secure-store). Places go back: Audiobookshelf's every 30 s and on pause
  (`/api/me/progress`), and it starts from the server's place when that's newer; Kavita's as pages turn
  (`src/lib/serverSync.ts`, Kavita's section index as its page). The player now plays chapters inside one file
  (`Track.start`). `plugins/withHomeServers.js` lets Android use plain HTTP and the reader's own certificates; the app
  allows plain HTTP only for home-network addresses (`isHome`), with a warning. Checked: an OPDS test catalogue in the
  web preview (shelves, pages, search link, covers with sign-in, the PDF note, download, open, own cover); on the
  emulator: three files picked at once, a MOBI that took its own title, author and cover, CBZ and CBT comics (shown as
  "Page 1 of 3"), a watched folder through Android's folder access, and a stand-in Audiobookshelf over home HTTP
  (sign-in, chapters in the player, its place sent on pause, its ebook downloaded and read). Not checked
  against a real Kavita, Calibre-Web or Audiobookshelf: only against a stand-in server written from their API docs.
  Not yet: PDFs and DjVu (pdf.js), CBR and CB7 (libarchive), TXT, DOCX, ODT, RTF and Markdown, free comics, Komga's
  and Kavita's own APIs beyond progress, OPDS 2, and Android's local-network permission (it applies from target SDK 37;
  Expo 58 targets 36).
- **Milestone 8, goal, statistics, Recap and the reminder (2026-12-03):** minutes are now kept by kind (reading,
  audiobooks, podcasts: `kinds` in `src/lib/progress.ts`; days from before count as reading). `src/lib/stats.ts` works
  out a week, month or year on the phone: time by kind, books and pages finished (earlier readings of a book count),
  days read, the longest run. `goal` (the yearly goal: a ring, a pace line that never scolds, presets, the books
  finished this year), `stats` (a chart by day or month in the interface's greys), `recap` (a month or year as a 9:16
  picture coloured by the book that led it; a quiet month says so, with no zeros) and `reminder` (once a day at the
  reader's time, off by default, asks for the notification permission only when turned on, never names a book;
  `src/lib/reminder.ts`, set again each time the app opens). The Recap is shared through Android's share sheet
  (react-native-view-shot and expo-sharing in `src/lib/shareImage.ts`; the web preview says to share from the phone).
  Home's goal row and You's rows open them. New permissions: POST_NOTIFICATIONS and RECEIVE_BOOT_COMPLETED (from
  expo-notifications; the reminder is inexact, so no exact-alarm permission). Not yet: Premium's extra Recap designs
  and the detailed statistics (speed, genres, year against year), and a direct Instagram Stories button (the share
  sheet already offers Stories).
- **Milestone 9, account and sync (2026-12-03), waiting on Inigo's Supabase project:** `src/lib/supabase.ts` (null
  until `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set; the app then says accounts open
  later), `src/lib/sync.ts` (Watch Heart's model in one `records` table: a JSON row per record, newer write wins,
  tombstones; each store offers its records with `syncable` and marks changes with `touch`; up a few seconds after a
  change, at most twice a minute, then down; on opening and coming back), `account` (sign in with an emailed six-digit
  code, no password; sync status; sign out keeps the diary; Delete account, said plainly first, through
  `delete_my_account()`), and You's card shows the account. Synced: shelves, quotes, positions, bookmarks, places in
  free audiobooks and episodes (not Audiobookshelf's, which that server keeps), minutes (one row per phone and day, so
  phones add up), the goal and the daily minutes. The Premium flag reads `entitlements` (written only by the server;
  nothing on sale in version 1; `usePremium`). `supabase/schema.sql` and `supabase/SETUP.md` are Inigo's steps (project,
  email code template, keys, keep-alive, the public delete-account page). Checked with a two-phone test against an
  in-memory stand-in for `records` that follows the schema's rules (the scratchpad, not in the repo): first sign-in
  joins a diary, both directions, tombstones, newer wins, per-phone minutes, sign out. Not checked against a real
  Supabase (no account was created). Decided: the diary stays one kv value per store rather than moving to SQLite tables
  (PLAN.md section 6): sync needs only per-record change marks, and the tables can come when a diary grows large.

- **Milestone 10, polish and the quality gate (2026-12-03):** App lock (`lock`, `src/lib/lock.ts`,
  `src/ui/lockGate.tsx`): the phone's fingerprint, face or screen lock (expo-local-authentication, Watch Heart's fix
  for the prompt lost while the app comes back), asked before turning it on or off, locking again after at once, 1, 5
  or 30 minutes away; with no screen lock on the phone it never locks the reader out. Backup (`backup`,
  `src/lib/backup.ts`): the diary's stores as one JSON file saved into a folder the reader picks (Android's picker, no
  storage permission) and opened again with a plain count and Replace; this phone's own settings (lock, reminder) stay,
  and sync starts over as a first sync so the newer copy of each record wins. Pushed pages now have a solid bar that
  fades in over scrolling content (DESIGN.md), the status-bar strip always solid. Expo 58.1.1. The reminder's
  status-bar icon is the story flame's silhouette (`assets/notification-icon.png`, from Tools'
  `expo/notification-icons.mjs`), no longer the launcher's monochrome. Chips have a 48 dp touch area. Checked: no raw
  error reaches the screen (the one `e.message` maps to plain states), typecheck and lint.
  On the emulator (build 31, with a test PIN): App lock turns on and off behind the PIN, doesn't lock right after its
  own prompt, locks at a cold start and on coming back, asks by itself, Back doesn't pass it, and unlocking returns to
  the same page. Backup saved to a picked folder (Android refuses the Download folder itself; its picker says so
  and offers a new folder), a book file picked by mistake gets a plain line, and Replace brought back the saved goal
  after a change, kept the lock on and restarted. The new pages, the lock screen and the chips hold at 200% text.
  Milestone 8 there too (build 30): the goal ring, Recap's share sheet with its 9:16 picture, the reminder's
  permission, and the reminder itself at 9 pm (clock moved forward): "A few pages?", the flame icon, no book named,
  the next day's already set. Found and fixed on the way: the backup picker's result shape (it read nothing); the
  backup page's line about an account now shows only once accounts are on.
  Not checked here: a real Supabase, a Kavita or Calibre-Web server, a phone with a fingerprint reader.
  The rest of the quality gate (playbook stage 7), done the same day:
  - Checks: typecheck, lint and expo-doctor (20 of 20) pass.
  - Reduced motion: every animation already follows the phone's setting (Reanimated's `ReduceMotion.System`), and
    the reader doesn't animate page turns.
  - TalkBack: a scan finds no tappable thing without a label or text.
  - Contrast: the quiet grey `C.mute` fell short of AA (2.7:1). It is now `#6F6F74` (4.5:1 on the page and the band),
    and the reader's four themes got the same check and fix.
  - Offline, on the emulator with no network: every network page says so plainly. Charts and your libraries now have
    Try again. Podcast search tells no connection from nothing found. An Audiobookshelf that doesn't answer no longer
    says it wants signing in again.
  - Worst case, in the preview (240 books, long and unbroken titles, Tamil, a 400-day streak, a goal of 9,999) and on
    the emulator at 200% text, fixed:
    - Home's reading card said "Start a streak today" during a streak. It now names the streak.
    - Progress shows 100% only when a book is finished (`percentOf`), and page numbers are grouped.
    - Two finished books could share a list key on the goal and Stats pages; the reader's lists were fixed the same way.
    - Long quotes stop at twelve lines in lists.
    - The shelf tiles' labels and counts shrink rather than break a word.
    - The Continue card's progress line no longer runs into Update.
    - You's account card wraps its heading, and hides Sign in until accounts open.
    - A shelf with no books says so.
    - Solid status-bar strips now sit over a Library shelf and the player.
  - Own books: comics added before the title fix get their name back from the original file. The diary's copy of an
    own book's title now follows it.
  - Left as Android does it: a single word too long for a narrow tile breaks at a letter.

- **Milestone 7's remaining formats, and release preparation (2026-12-03):** Your books now open PDFs and documents.
  - PDFs: Android's own PdfRenderer, in a local module (`modules/pdf-pages`, `src/lib/pdf.ts`), draws each page to a
    picture in the cache at the screen's width; `src/reader/pdf.tsx` is a scrolling reader of those pictures (the
    pages near the screen only), with its place (`page:N`), progress, minutes, the end of the book, volume keys, a
    double tap for the page at twice the size, and its cover from its first page. A locked or damaged PDF says so
    plainly. Not pdf.js: it is about 1.5 MB and would need `blob:` scripts in the reader's page, which would also let a
    book's own scripts run. No new permissions (merged manifest checked).
  - Documents: `reader/documents.js` turns text (chapters found, Tamil அத்தியாயம் too), Markdown, web pages, Word
    (DOCX: headings, bold and italic, lists, tables, pictures), OpenDocument and RTF into a book for the same reader,
    split at the headings that repeat. Scripts, forms, frames, styles and anything that would reach the network are
    removed; only links inside the file and pictures inside it stay. A title and author come only from the file itself
    (or a lone top heading). Older Word (.doc) asks to be saved as .docx.
  - Still "not yet", on purpose: CBR (unRAR's licence isn't free software, which F-Droid needs), CB7 (a rare format that
    needs a 7-Zip library), DjVu (djvu.js, large), CHM, LIT, ACSM and KFX.
  - Fixed while testing: a short document asked "You finished it" on its second page (a file of two or three
    locations met the "last location" rule; that rule now needs a book of 40 or more), an English file with one Tamil
    line was laid out as Tamil (now by which letters lead), an own book's diary entry had no cover (the entry now takes
    it once made), and when Android's web view crashed the reader couldn't open a book again until a restart (it now
    gets a fresh page and reopens the book at its place; Try again does the same for own books).
  - Over-the-air updates: the app had no update check. `src/ui/updates.tsx` checks at launch and on coming back (Kural
    Heart's model), offers a restart when an update is ready, and You has an Updates switch. Both stay hidden until
    `eas init` gives `app.json` its `updates.url`.
  - Release preparation, local only: `store/listing.md` (Play listing within Play's limits), `store/play-console.md`
    (every Play Console answer from the code, Data safety with and without sign-in, the media-playback declaration),
    and the site in `Heart Apps\Sites\Story Heart` (home, privacy policy, delete account, an F-Droid page to finish on
    release day). Not published, no repositories created (playbook gate 9: Inigo approves the site text first). Its
    six phone screenshots are made from a demo diary of public-domain books on the emulator (Home, a diary page, a
    library book page, the player, Your books, November's Recap); a reader page is still to take, and the Play
    feature graphic and phone screenshots (Play wants 2:1 at most, the emulator is taller) are still to make. Story Heart isn't in
    `Tools\heart-apps\apps.json` yet, so the other apps and sites don't list it.
  - Checked on the emulator (builds 35 to 40), with one test file of each kind (public-domain text): each opens, with
    its chapters and contents; a web page's script, styles, form, frame, remote picture and outside link are gone and
    its own link stays; Word's bold, list and Tamil; RTF's italic, accents, dash and Tamil; titles and authors from the
    files; the PDF's pages, zoom, cover, place after closing and the end of the book; a Tamil text file in Tamil's
    taller lines; and the reader coming back after its web view process was killed. Not checked: a locked PDF, a large
    PDF on a slow phone, and the update check (no `updates.url` yet).

## Decisions

See PLAN.md section 15. Since then: the look was redone from Mobbin references and built (2026-12-02; PLAN.md section 2).
**No licence (2026-12-04, Inigo: "Keep it unlicensed"):** the public repo is all rights reserved, as the other Heart
Apps are; the README says so. Don't call Story Heart open source anywhere, and leave F-Droid's License unset (Unknown).
