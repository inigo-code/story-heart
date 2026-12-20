# Story Heart: start here

A handoff for carrying on Story Heart from another Claude account, written on 2026-12-20. It assumes nothing from the
earlier account's memory, chats or connectors. Read it first, then `CLAUDE.md` (the code map and rules),
`HANDOFF.md` (the running log: newest first under Open work), `PRODUCT.md`, `PLAN.md` and `DESIGN.md`.

## What it is

Story Heart is a diary for everything you read and listen to (books, audiobooks, podcasts, articles), with a free
library of public-domain and openly licensed English and Tamil books, an in-app reader and player, a reading streak
kept by Sudar the nine-tailed fire fox, badges, friends, and StoryLines (about a thousand lines from books). It is
one of Inigo's Heart Apps (Android, Expo). It belongs to Inigo's charity. Free, with an optional Premium planned for
1.1.

## Where it stands (2026-12-20)

- **Version:** 1.0.2 (versionCode 11) is the latest native build. GitHub release `v1.0.2`, its own F-Droid repo,
  and Play's closed test (track `alpha`, versionCode 10). Play production needs 12 testers for 14 days first.
- **Over the air:** everything since 1.0.2 went out as `eas update`s. The latest is What's new 21 (commit `bc59158`).
  Runtimes: 1.0.1 is `be5afcf2`, 1.0.2 is `b01c84d8`. Both are listed in `..\Tools\expo\ota-apps.json`.
- **Working tree:** branch `main` at `inigo-code/story-heart` (public, all rights reserved, no licence: never call it
  open source). Another session may push to it too: `git pull --ff-only` before work, push after (when Inigo says so).
- **In progress at handoff:** What's new 22. Home is in a clearer order with Your shelves under the streak, and Sudar
  answers touch as a shy, warm kit (see Open work).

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
- **Expo / EAS:** project owner `inigojo`, slug `story-heart`. `npx eas whoami`. Channels `development`, `preview`,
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
   `adb install -r`. Number test builds on from the last one in `dist\` (test51 at handoff).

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

**Native release** (needed for anything native, e.g. the new icon from 2026-12-10): `eas build -p android --profile
preview` (APK for GitHub and F-Droid, ARM only) and `--profile production` (Play bundle), after Inigo's OK. Bump and
commit versionCode, add the new runtime to `ota-apps.json`, write Play notes in `..\Tools\expo\play-notes\`, make the
GitHub release (`storyheart.apk`), update the F-Droid repo, then the sites.

## Code you should know

`CLAUDE.md` maps every file. The parts most worked on lately:

- **Home** `src/app/(tabs)/index.tsx`: three bands. Yours (Continue, the streak card with Sudar, Your shelves with
  the year's goal, Up next), New today (feeds, Today's first line, friends lately), To discover (picks, audiobooks,
  key ideas, little libraries).
- **Sudar** `src/ui/sudar.tsx`: painted layers (`assets/sudar`, rig `sudarRig.ts`, both made by
  `tools/sudar/make.py`), a pose and head flame per mood, 1 to 9 tails from reading days (`growth.ts`), the smoke of
  a broken streak and the relight (`place`), and his manner on touch (`boop`, the hug). He rests when still (a still
  page draws no frames); keep it that way.
- **StoryLines** `src/lib/storyLines/` and `src/ui/storyLines.tsx`; `lines.ts` is generated by
  `..\Tools\expo\story-lines` (README there), never typed by hand.
- **Badges** `src/ui/badge3d.tsx`, pictures by `tools/badges/shield.py` and `pack.py`.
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

1. **What's new 22 (in progress at handoff):** Home's new order and the Your shelves cubbies; Sudar's shy manner on
   touch (look up, bob hello, a blush, bashful when tapped and tapped, leans in when stroked, hugs his heart when held).
   Check test51 on the emulator, dark and light, then ask Inigo before pushing and sending it.
2. **Real-phone checks** never done on hardware: Sudar's feel, the relight, sheets rising, the 3D book's drag, friends
   with two accounts (`supabase/friends2.sql`), auto-download over real Wi-Fi, TalkBack on Sudar and badges.
3. **A native build 1.0.3** to carry the icon change of 2026-12-10, then its runtime into `ota-apps.json`.
4. **Play:** remake the feature graphic and screenshots in the current look and icon (`store/graphics`); move from the
   closed test to production once 12 testers have had it 14 days.
5. **Premium in 1.1:** Inigo's plan is in `..\Premium plan.md` (one-time, monthly and yearly, patron badges, RevenueCat,
   Play only). It overrides PLAN.md's older Premium lines.
6. Smaller: the diary moving to SQLite tables (PLAN.md section 6); Podcast Index trending (the edge function needs its
   secret, set by Inigo); a signature look for black, white and grey parts waits on Inigo's choice; the `translate`
   icon glyph; the next design review compares itself with `design-baseline.json`.
