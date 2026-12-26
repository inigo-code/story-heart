# Story Heart: start here

A handoff for carrying on Story Heart from another Claude account, written on 2026-12-20. It assumes nothing from the
earlier account's memory, chats or connectors. Read it first, then `CLAUDE.md` (the code map and rules),
`HANDOFF.md` (the running log: newest first under Open work), `PRODUCT.md`, `PLAN.md` and `DESIGN.md`.

## What it is

Story Heart is a diary for everything you read and listen to (books, audiobooks, podcasts, articles), with a free
library of public-domain and openly licensed English and Tamil books, an in-app reader and player, a reading streak
kept by Sudar the nine-tailed fire fox, badges, friends, and StoryLines (about a thousand lines from books). It is
one of Inigo's Heart Apps (Android, Expo). It belongs to Inigo's charity. Free, with an optional Premium, on
sale in the Play copy since What's new 40.

## Where it stands (2026-12-25)

- **1.0.7 (versionCode 16, commit `3f2b9b5`, What's new 51, runtime `02da23fa`):** the barcode scanner. On Play's internal test only since 2026-12-27; the closed test follows once Inigo has tried it on real books (planned 1 or 2 January, before the production application on 5 January). Not pushed yet (HANDOFF.md, Open work).
- **Version, 2026-12-25 evening:** 1.0.6 (versionCode 15, What's new 50, commit `8a80b79`, the same runtime as 1.0.5) is the latest native build, on Play's closed test (track `alpha`) in 1.0.5's place. Not on GitHub or F-Droid.
- **Before it:** 1.0.5 (versionCode 14, What's new 47, commit `f6a975b`, runtime `570cb695223942f396e4be631c2931edf56c24f5`), made on this PC in `D:\shp` and put on Play's closed test (track `alpha`) that day with Inigo's yes. It isn't on GitHub or F-Droid. Over the air, all six runtimes in `ota-apps.json` have What's new 50 (`bef8dea`, sent the same day). Build notes: HANDOFF.md, top of Open work.
- **Before it:** 1.0.4 (versionCode 13, What's new 35), made on this PC in `C:\shp` from commit `7779dc5` on
  2026-12-23, runtime `cc65938e`. Its APK is on GitHub (`v1.0.4`, latest) and in the F-Droid repo; its bundle, `dist\storyheart-1.0.4.aab`, stayed on
  Play's internal test; 1.0.5 took its place on the closed test.
  Production access was refused on 2026-12-22 (apply again from 2027-01-05 22:31, `store/play-console.md`).
- **Over the air:** everything since 1.0.2 went out as `eas update`s.
  Runtimes: 1.0.1 is `be5afcf2`, 1.0.2 is `b01c84d8`, 1.0.3 is `38e6635c`, 1.0.4 is `cc65938e`, 1.0.5 and 1.0.6 are `570cb695` (the first 1.0.3, `f2c7115f`, was never given to anyone). All are listed in `..\Tools\expo\ota-apps.json`. What's new 25
  (commit `b8b23ea`) went out on 2026-12-20; What's new 26 (commit `7c4aea3`) the same night; What's new 27
  (commit `e45abee`) on 2026-12-22, and What's new 28 (commit `5addcff`) the same evening, and What's new 29 (commit `46a8878`) after it, to all three; and What's new 30 (commit `56b9973`) the same day; and What's new 31 (the comics reader, commit `6ddfecb`) and What's new 32 (superhero comics, commit `3322f73`), then What's new 33 (Articles on Feeds, commit `d6a3ec7`), that night; What's new 34 (Little Nemo, Mimi & Eunice, picture books, summaries, the blank-app fix; commit `04a3fa4`) on 2026-12-23; What's new 35 went out inside 1.0.4; What's new 36 (friends' liked books, and all of 35 for older versions; commit `3fbf35c`) on 2026-12-23, to all five runtimes; What's new 37 (faces for the famous writers; commit `485cb24`) the same day; What's new 38 (58 more picture books; commit `c6a6d5c`) that evening; What's new 39 (more podcasts; commit `e3f3e78`) and What's new 40 (Premium on sale; commit `3338d79`) the same night; the next update is What's new 41.
- **Working tree:** branch `main` at `inigo-code/story-heart` (public, all rights reserved, no licence: never call it
  open source). Another session may push to it too: `git pull --ff-only` before work, push after (when Inigo says so).

## Where things live on this PC

| What | Path |
|---|---|
| The app (this repo) | `C:\Users\Inigo\Desktop\Projects\Heart Apps\Story Heart` |
| Shared Heart Apps tools (no git, the only copy) | `..\Tools` (its README). For Story Heart: `expo\ota.py`, `expo\ota-apps.json`, `expo\ota-log.json`, `expo\story-lines\` (StoryLines' pipeline), `expo\play-notes\`, `expo\problem-report\`, `heart-apps\apps.json` |
| F-Droid repo | `..\Story Heart F-Droid` |
| Site draft (not published) | `..\Sites\Story Heart` |
| Short copy for local Android builds | `C:\sh` (Windows path limits; see Build) |
| Built APKs and bundles | `dist\` (not in git) |
| Inigo's master playbook for any app | `..\Inigo's Playbook.md` |
| Shared Heart Apps notes | `C:\Users\Inigo\.claude\heart-apps.md` and the memory index `C:\Users\Inigo\.claude\projects\C--\memory\MEMORY.md` (on this PC, readable from any account; `story-heart-project.md` there has the full history) |

## Accounts and services (no secrets here)

Inigo makes every account and holds every password. Never create an account, never print a key. Check what this
account can reach before planning work that needs it:

- **GitHub:** `gh auth status` (owner `inigo-code`). Commits must be by `Inigo <270059847+inigo-code@users.noreply.github.com>`,
  with no Claude co-author line: `git -c user.name=Inigo -c user.email=270059847+inigo-code@users.noreply.github.com commit ...`.
- **Expo / EAS:** project owner `inigojo`, slug `story-heart`. `npx eas-cli whoami`. Channels `development`, `preview`,
  `production`. Runtime policy `fingerprint`.
- **Supabase:** the project "Story Heart" on Inigo's third Supabase account (sync, friends, the Podcast Index edge
  function). The app's two public values are in `.env.local` and EAS env, not in git. Schema: `supabase/*.sql`,
  `supabase/SETUP.md`. A daily keep-alive ping lives in the private `prompt-heart-backups` repo.
- **Google Play Console:** `com.inigocode.storyheart`, managed by Inigo. Upload key SHA-256 `04b94ca6…8c29883f`.
- **Canva:** Sudar was painted in Canva's AI on the charity's Canva; the masters are in `design/sudar/masters`
  (provenance in its README). The art pipeline from there is local (`tools/sudar/make.py`).

## How Inigo works (follow exactly)

- **Ask first** before pushing, publishing, `eas build`, `eas update`/OTA, `eas init`, or creating any account. An OK
  covers only the action it answered.
- **Every update shows What's new:** bump `WHATS_NEW.id` in `src/lib/whatsNew.ts` and write its lines in plain words.
- **Quality:** "Make things with the utmost quality and beauty." Compare every visual with the best reference at the
  size it will really be seen, and redo it until nothing is weaker. Nothing may look odd or out of place: new parts take
  their colours, light, line weight, spacing and wording from the app. Check on the emulator, dark and light.
- **Design rules** (`DESIGN.md`, "warm and bold"): colours only from `C` (never hex in screens); cards are `C.card` with a
  1 px `C.line` edge (`C.band` only for section bands and quiet fills); the flame's orange for what you can press; no
  blue that stands out; fonts only from `F` (never `fontWeight`); sizes from the type scale (lint enforces it); Tamil
  through `T`/`fontFor`, never clipped at 200% text.
- **Content rules:** only books with a clear licence, source and licence shown; never a book behind Premium; everything
  is read, watched or heard inside the app (no "open in", store or browser links for content).
- **Privacy:** nothing leaves the phone unless the reader signs in; no ads, analytics or tracking.
- Screenshots use demo data and public-domain books. Never write film or book quotes out in bulk in a chat reply
  (the content filter kills the turn); StoryLines' lines come only from its scripts.
- Keep `HANDOFF.md` current after each piece of work (newest entry on top of Open work), and `CLAUDE.md`'s code map when
  a file's role changes.
- Talk to Inigo in plain words, without code terms. He often works from his phone over Remote Control.

## Build, test, release

```bash
npm ci
npm run typecheck && npm run lint
npx expo start --web            # quick look at 360 x 780 (not for feel)
```

**Local test APK** (x86_64 for the emulator, arm64 for a phone):

1. Mirror the source to the short copy, from PowerShell (robocopy's exit code 1 means "copied", not failure):
   `robocopy "<repo>\src" "C:\sh\src" /MIR`. Add `assets` when pictures changed. For a full copy see HANDOFF.md
   "How to build" (never give `/XD` the project's full `android` path with `/MIR`; it deletes `C:\sh\android`).
2. `cd /c/sh/android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=x86_64,arm64-v8a -q` (run it in the
   background; about 3 to 6 minutes).
3. Copy `C:\sh\android\app\build\outputs\apk\release\app-release.apk` to `dist\storyheart-1.0.1-testNN.apk`, then
   `adb install -r`. Number test builds on from the last one in `dist\` (test53 at handoff).

After a change to a library list alone (`gutenberg.json` and the like), delete
`C:\sh\android\app\build\generated\assets\react\release\index.android.bundle` first.

**Emulator checks:** package `com.inigocode.storyheart`. Open a page by deep link:
`adb shell am start -a android.intent.action.VIEW -d "storyheart://story-lines" com.inigocode.storyheart` (also
`profile`, `library`, `streak`, `shelf`). From Git Bash, prefix `uiautomator` calls with `MSYS_NO_PATHCONV=1`. Judge
motion from a 60 fps recording (`adb shell screenrecord`, then `ffmpeg -vf fps=60` and a contact sheet), not by eye.
Leave the emulator as you found it (dark look, Tamil on).

**Over the air:** `python -I -X utf8 ..\Tools\expo\ota.py story-heart "What's new NN: ..."` (after Inigo's OK). It
publishes to both runtimes on preview and production and records groups in `ota-log.json`. Never add
`updates.requestHeaders` to app.json (it changes the fingerprint and the update reaches no phone).

**Native release** (needed for anything native; 1.0.2 already carries the icon of 2026-12-10): `eas build -p android --profile
preview` (APK for GitHub and F-Droid, ARM only) and `--profile production` (Play bundle), after Inigo's OK. Bump and
commit versionCode, add the new runtime to `ota-apps.json`, write Play notes in `..\Tools\expo\play-notes\`, make the
GitHub release (`storyheart.apk`), update the F-Droid repo, then the sites.

## Code you should know

`CLAUDE.md` maps every file. The parts most worked on lately:

- **Home** `src/app/(tabs)/index.tsx`: three bands. Yours (Continue, the streak card with Sudar, Your shelves with
  the year's goal, Up next), New today (feeds, Today's first line, friends lately), To discover (picks, audiobooks,
  key ideas, six of the Little libraries).
- **Sudar** `src/ui/sudar.tsx`: painted layers (`assets/sudar`, rig `sudarRig.ts`, both made by
  `tools/sudar/make.py`), a pose and head flame per mood, 1 to 9 tails from reading days (`growth.ts`), the smoke of
  a broken streak and the relight (`place`), and his manner on touch (`boop`, the hug). He rests when still (a still
  page draws no frames); keep it that way.
- **StoryLines** `src/lib/storyLines/` and `src/ui/storyLines.tsx`; `lines.ts` is generated by
  `..\Tools\expo\story-lines` (README there), never typed by hand.
- **Badges** `src/ui/badge3d.tsx`, rules and names in `src/lib/growth.ts` and `badges.ts`, pictures by `tools/badges/studio`.
- **Favourites** `src/lib/favs.ts`, `src/ui/favs.tsx`. **Comments, cheers, asks** in `src/lib/friends.ts` (need `supabase/friends3.sql`).
- **Server SQL** is tried first with `node tools/server-test/run.mjs`.
- **Sheets:** every bottom sheet uses `SheetModal` + `SheetBackdrop` + `SheetPressable` (`src/ui/motion.tsx`). Android
  shows a Modal's window 200 to 300 ms late; the sheet starts moving on `onShow`.
- **Pages:** `Page` in `src/ui/parts.tsx` (`list` for long lists, `pinned` for a search that stays under the bar,
  `toTop` for Back to top).
- **Generated files, never edit by hand:** `src/reader/page.ts`, `src/ui/iconGlyphs.ts`, `src/ui/sudarRig.ts`,
  `src/ui/badgeArt.ts`, `src/ui/coverShapes`' pictures, `src/lib/storyLines/lines.ts`, the library JSONs.

## Gotchas learned the hard way

- Don't run plain `npx prettier` on a file: it rewrites the whole file (double quotes, 80 columns). If you must, use
  `--single-quote --print-width 200 --bracket-same-line` on your own file only.
- Lint rejects reading a ref's `.current` during render and font sizes off the scale (11.5, 13, 14, 15, 16, 18, 20, 23,
  27, 32, 40, 48, 56, 104, 150).
- Reanimated 4: `.get()`/`.set()`, `scheduleOnRN` (not `runOnJS`); `lift` in theme.ts is a style object (`...lift`).
- A FlatList with a header counts sticky header indices from 1.
- A local build keeps expo-image's cache for pictures whose names didn't change: clear the app's data to see new art.
- Icon names follow Material's, drawn from Solar (`tools/fonts/make_icon_fonts.py`, `MAP`). `translate` draws a radio
  mast in this set; it's still used next to Tamil literature in Search and the welcome screen.

## Open work, roughly in order

1. **Real-phone checks** never done on hardware: Sudar's feel, the relight, sheets rising, the 3D book's drag, friends
   with two accounts (`supabase/friends2.sql`), auto-download over real Wi-Fi, TalkBack on Sudar and badges.
2. **Friends' comments, cheers, badges and favourites are on** since `supabase/friends3.sql` was run on 2026-12-22 (privacy page published before it).
   Not yet tried between two real accounts. Report and Block are built (What's new 28) and on since Inigo ran `supabase/friends4.sql` on 2026-12-22. They were needed before Play production (HANDOFF.md, top of Open work). `supabase/sync2.sql` was run by Inigo on 2026-12-22.
3. **Play:** production access applied for 2026-12-21; on 2026-12-22 Google asked for 14 more days of testing (apply again from 2027-01-05, `store/play-console.md` section 6); when Google says yes, 1.0.3's bundle goes to production (ask Inigo first). The feature
   graphic and eight phone pictures (`store/graphics`) were sent to Play for review 2026-12-23.
4. **Premium:** on sale since 2026-12-23 (What's new 40), in Play copies only; the first test purchases worked the same day and reach the account (HANDOFF.md, top of Open work), a running one and its renewal included (2026-12-24). Inigo's plan is in `..\Premium plan.md` (one-time, monthly and yearly, patron badges, RevenueCat,
   Play only). It overrides PLAN.md's older Premium lines.
5. **More free sources** (the list under "Free sources to add" below), and a way for NonCommercial books.
6. **Instant notes from friends:** done 2026-12-23, in the 1.0.4 build (HANDOFF.md; `supabase/SETUP.md` section 8). `friendNotes.ts` stays for phones with no push address.
7. **Friends on Home: built and sent 2026-12-20 (What's new 26; HANDOFF.md, top of Open work).** Left out: Watch Heart's People you might know, which needs
   suggestions from the server; Story Heart's friends are by invite only. Ask Inigo first.
8. Smaller: the diary moving to SQLite tables (PLAN.md section 6); the `translate` icon glyph; the next design review compares itself with `design-baseline.json`.

## Suggested next (2026-12-20)

Inigo asked what the app needs next: original covers, more summaries, more free content, the mascot as the icon, more
books in Little libraries. These were the suggestions, with the numbers as they stood. **Inigo chose covers, then
shelves (both built 2026-12-20, see HANDOFF.md's Open work); the rest isn't decided: ask which to start.**

Where the content stands: 15,000 English books (`gutenberg.json`, the classics with painted covers, the rest with designed
ones: `covers.ts`), 506 Tamil Wikisource and 377 FreeTamilEbooks books, 5,711
LibriVox audiobooks, Pepper&Carrot (47), MiniFantasyTheater, Little Nemo, Mimi & Eunice and 55 superhero comics, 80 key-idea summaries over 8 themes
(`src/lib/keyideas/*.json`), 38 Little libraries of up to 9 books each (`COLLECTIONS` in `catalog.ts`).

1. **Original covers: done 2026-12-20** (HANDOFF.md). Standard Ebooks' paintings on the classics, on our own site, the best
   known in the app. LibriVox's own covers were looked at and turned down (homemade, square, every style); an audiobook
   wears its book's painting.
2. **More shelves, not bigger ones: done 2026-12-20** (HANDOFF.md), 7 to 17. Inigo's rule is under 10 books a Little
   library. A children's shelf can follow once item 3 is in.
3. **Children's books from StoryWeaver** (Pratham, an Indian charity): **the first 18 built and sent 2026-12-20
   (What's new 24)** (HANDOFF.md, top of Open work). Then all 160 Tamil ones with their English editions.
4. **Summaries in batches of about 20,** reviewed by Inigo, toward about 150: the most-searched non-fiction first, in
   Story Heart's own words (never a summary service's text), plus summaries of library classics with "Read the whole
   book" under them.
5. **Store graphics with Sudar, then Play production** (Open work 3): the feature graphic and phone
   screenshots in the current look, Sudar big where there's room. This is the gate to new readers.

Also suggested:

- **Keep the launcher icon** (the book with a heart of sound bars). A painted fox with flames turns to mush at icon size,
  the heart ties Story Heart to the other Heart Apps, and a new icon needs a native build. Put Sudar where he can be big
  instead: store graphics and the splash. (Inigo had turned down earlier redraws of Sudar as flat vectors, which an
  icon would need.)
- **A real-phone pass** (Open work 1): ten minutes on Inigo's phone settles Sudar's feel and the sheets.
- **Reminders in Sudar's voice** (`src/lib/reminderNotes.ts`): "My flame's getting low…" rather than a plain nudge.
- **A home-screen widget (built 2026-12-23, waits for a new build)** with the streak and Sudar (on the Premium list; native work, so it rides a build).
- **Premium in 1.1** (Open work 4), so the app earns for the charity.

Suggested order: StoryWeaver, summaries, then store graphics and Play production; the phone
pass whenever Inigo has ten minutes.

## Free sources to add (pending, 2026-12-20)

Inigo asked which other free sources the app could carry. Listed from what was known on 2026-12-20, **not yet checked:
confirm each licence and the site's own terms before building**, and show every book's source and licence in the app as
the rest of the library does. The rules that decide a source: a clear licence; it can be read or heard inside the app;
no lending schemes or copyrighted books; and, for now, no NonCommercial licences (see the next section).

Best fits, in the order suggested:

1. **StoryWeaver** (Pratham, an Indian charity): thousands of illustrated children's books in English, Tamil and many
   other Indian languages, CC BY 4.0 (first 18 built 2026-12-20, see HANDOFF.md). Fills the library's biggest gap (children, picture books).
2. **Standard Ebooks:** about a thousand public-domain classics (CC0), better typeset than Gutenberg's and with real
   cover art. Use their EPUB in place of Gutenberg's where both have a book; check their terms for bulk downloads.
3. **More Tamil:** **Project Madurai** (Tamil classics; keep each book's header page; PLAN.md says Inigo meant to write
   to its coordinators first, and emails rarely get answers, so decide without waiting on one) and the **Tamil Virtual
   Academy**'s nationalised books (PDFs; the app reads PDFs).
4. **More children's books:** **African Storybook** (CC BY) and **Bloom Library** (many CC BY; check each book).
5. **A learning shelf:** **OpenStax** textbooks (CC BY 4.0, PDF) and **Wikibooks** (CC BY-SA).

Good, with care:

6. **Comics (Inigo, 2026-12-22: expand them, superheroes included, long series rather than single issues; under way: HANDOFF.md).** Pepper&Carrot is all there is of it (39 English, 8 Tamil).
   - **MiniFantasyTheater (done 2026-12-22)**, David Revoy's second comic: 83 short strips, CC BY-SA 4.0 (said on peppercarrot.com's licence page, with "AI
     derivation prohibited"), each panel its own 1280 px picture (`0_sources/miniFantasyTheater/low-res/panels/en_081a_...jpg`), so it suits a phone.
   - **Little Nemo in Slumberland (60 Sundays done 2026-12-23; the rest have caricatures)** (Winsor McCay, died 1934; public domain): Wikimedia Commons has 249 different Sundays of 1906 to 1911 at 1500 px
     wide or more, about 218 MB, by year (`Category:Little Nemo in Slumberland, 1908`). Whole newspaper pages: beautiful, but the words need zoom,
     so cut them into rows or panels. Look at each: leave out those with racist caricatures (the Imp). 1905 and 1910's second half are missing.
   - **NASA's First Woman**, a modern graphic novel: issue 1 (44 pages, 81 MB) and 2 (52 pages, 96 MB) as PDFs on Commons, public domain (PD NASA); and
     the **Apollo 12 comic book** (46 pages). NASA's rule: nothing may suggest it endorses the app, and its logo isn't ours to use. Make them smaller.
   - **Mimi & Eunice (156 strips done 2026-12-23)** (Nina Paley, CC BY-SA 3.0, said on mimiandeunice.com's About): 563 posts, three-panel strips 1800 px wide. For grown-ups, some on
     politics and religion: pick by hand, about 100 to 150.
   - **Krazy Kat** (George Herriman, died 1944; public domain): 48 pages on Commons, 1916 on, mixed quality; same cutting as Little Nemo.
   - **Superhero comics of the 1940s** (Inigo asked, 2026-12-22): many weren't renewed in the USA, so are free there, and India follows: the International
     Copyright Order 1999, paragraph 7, "The term of copyright in a work shall not exceed that which is enjoyed by it in its country of origin"
     (copyright.gov.in). A few countries (Germany, by an old treaty with the USA) may not. Whole books on Wikimedia Commons and the Internet Archive, "PD US
     not renewed": the Green Turtle in Blazing Comics (19 pages; Chu F. Hing), Amazing-Man (no. 5, 70 pages, and more; not in the
     renewals list, so unconfirmed). Not the Black Terror: Exciting Comics and America's Best Comics were renewed, as were Startling Comics and the Fighting
     Yank. Check each issue's renewal, and read every page first:
     wartime issues often draw Japanese people as racist caricatures. Never those whose names or heroes are still a company's: Superman, Batman, Captain Marvel
     (Whiz Comics), Blue Beetle (DC); Daredevil (Marvel); Steel Sterling, the Shield (Archie); Buck Rogers; Green Hornet. A hero's name stays out of
     the store listing and icons.
   - **Long series** (Inigo wants many issues, not single ones, 2026-12-22). On the Internet Archive, and with no renewals found in the University of
     Pennsylvania's list (onlinebooks.library.upenn.edu/cce/firstperiod.html). Different issues held, and those from 1946 on (issue numbers used as
     the cut-off, not each date checked): Forbidden Worlds 82 / 82 (1951 on, spooky and fantasy), Feature Comics 109 / 46, Modern Comics 55 / 54, Smash Comics
     82 / 24, Crack Comics 54 / 21, Hit Comics 44 / 15: 426 / 242 in all. The last five are Quality Comics; DC later took over heroes in them
     (Blackhawk, Doll Man, Kid Eternity), so decide on the names first. Crime Does Not Pay (56) is also unrenewed but too violent. Police, Target,
     Blue Bolt, Adventures into the Unknown, Cat-Man, Space Adventures: many issues held, but not in that list, so unconfirmed. Fiction House
     (Planet, Jungle, Jumbo, Wings, Fight) is unrenewed, but few scans turned up there. The uploaders' "CC BY" labels prove nothing.
     Pages come singly, so nothing needs hosting: https://archive.org/download/<id>/page/n<number>_w1200.jpg, about 0.5 MB each; 12 pages took 22 s, four
     at a time. No issue has been read through yet: look over every page before it goes in.
   - **The Junior Disease Detectives** (CDC, 60 pages, public domain): a modern one for young readers.
   - Not taken: CISA's graphic novels (archived, American election politics); the Internet Archive's Tamil comics (Lion, Muthu, Rani: still in copyright). No openly licensed Tamil comic found.
   - Not settled: **Digital Comic Museum** and **Comic Book Plus** (no clear terms found on reusing their scans). Wuffle's site is gone.
7. **Indian writers in English on Wikisource** (Tagore's translations, Sarojini Naidu, Toru Dutt; CC BY-SA
   transcriptions), where Gutenberg lacks them.
8. **The Conversation** as a suggested feed in Articles (CC BY-ND: whole articles, unchanged).
9. **A bigger English library: done 2026-12-22** (HANDOFF.md): 15,000 books. About 19,000 more pass the same rules (`TOP` in make_gutenberg.py), if ever wanted.

Leave out: anything NonCommercial while it's undecided (xkcd, MIT OpenCourseWare, many LibreTexts and open-access
academic books), the Internet Archive's and Open Library's lending (copyrighted books), and sites of scans with no
clear rights. Free Tamil audiobooks remain scarce beyond LibriVox, so the phone's read-aloud stays the Tamil audio.

## NonCommercial books: options (pending, Inigo to choose)

Why they're out: a CC NonCommercial licence limits the *use*, not the price of the item. Story Heart gives every book
free, but the app sells Premium, so a writer could say the books serve "commercial advantage". The licence alone doesn't
settle it either way. PLAN.md, `tools/library/make_freetamil.py` and the comment above `FtRow` in `catalog.ts` record the
cautious rule: NonCommercial left out while Premium is sold.

What it costs: FreeTamilEbooks (the Kaniyam Foundation) has **435 NonCommercial books** left out (and 64 with no
licence named), against the 377 the app carries: taking them would more than double the modern Tamil books.

Asking permission by email is **not a way**: Inigo's emails almost never get replies. The routes left:

1. **The reader adds the catalogue themselves (the cleanest).** Story Heart is already a reader for catalogues the reader
   adds (Net Library, OPDS; `src/lib/sources.ts` suggests addresses only, never content). If FreeTamilEbooks (or
   another source with NonCommercial books) offers an OPDS catalogue, list it among Net Library's suggestions: the
   reader adds it and browses everything there, as in any reading app, and Story Heart doesn't distribute the books
   itself. Check whether such a catalogue exists and works with `opds.ts`. Its books then aren't in the free library,
   StoryLines or Home's picks, only in that Net Library.
2. **A public request instead of an email:** an issue or post where the source works in public (for FreeTamilEbooks,
   the Kaniyam Foundation's public code or forum pages, if they have them) is more likely to be answered and leaves a
   record anyone can see. Worth one try; build nothing on it until there's a clear yes in writing.
3. **Carry them on the charity's standing:** the books are never sold, the app belongs to a charity, and Premium sells
   only features. Arguable, not certain. If Inigo chooses this, show each book's NonCommercial licence plainly, say in
   About that any book is taken down on request, and keep NonCommercial books out of Premium-only places.
4. **Keep them out** (as now): no risk, least Tamil.

Suggested: route 1 first (no permission needed), with route 2 tried once alongside.

