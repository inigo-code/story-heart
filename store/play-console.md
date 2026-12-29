# Story Heart on Google Play

How to get Story Heart from a bundle to a public release, and the answers for every Play Console form, taken from
what the app's code does (December 2026). If the app changes (a new service, a new library, Premium going on sale),
update these answers and the [privacy policy](https://heartapps.github.io/story-heart/privacy.html) together.

## Before you start

- **Package name:** `com.inigocode.storyheart`. It is permanent once uploaded.
- **Version:** `0.1.0`, versionCode 1 in `app.json`. Set the first public version (1.0.0) before the first bundle.
- **EAS:** the project isn't linked yet. `eas init` adds the project id and the `updates.url` to `app.json`; until
  then the app can't receive over-the-air updates and You hides the Updates row. Then make the bundle with
  `npx eas-cli build -p android --profile production`, or locally as in `CLAUDE.md` with `:app:bundleRelease`.
- **Accounts:** sign-in and sync stay hidden until the Supabase project exists and its two `EXPO_PUBLIC_` values are
  set (`supabase/SETUP.md`). Decide before the first bundle whether 1.0 ships with sign-in. The answers below cover
  both; the lines marked *With sign-in* apply only if it does.
- **New personal developer accounts must run a closed test first**, for every new app: at least **12 testers** opted
  in for **14 days in a row** before Play lets you apply for production. Start it as early as you can.
- **Signing:** the EAS key is the **upload key**; let Play create and keep the **app signing key** (Play App Signing).
  Phones with a GitHub or F-Droid APK can't update to the Play version without uninstalling: tell testers to make a
  backup first (You → Backup), uninstall, install from Play, then open the backup.
- **Version codes:** GitHub APKs and Play bundles share one sequence. Every upload needs a higher one than the last.
- **Over-the-air updates:** publish with `node scripts/ota.mjs "message"` (every channel), never a plain `eas update`,
  and write a new What's new entry each time (`src/lib/whatsNew.ts`).

## Step by step

### 1. Create the app

Play Console → **Home → Create app**.
- App name: **Story Heart**
- Default language: **English (India) – en-IN**
- App or game: **App**. Free or paid: **Free** (Premium, later, is an in-app purchase inside a free app).
- Tick the declarations and **Create app**.

### 2. Set up the app (Dashboard → "Set up your app")

Fill each task with the **App content answers** below. Store settings: category **Books & Reference**, email
`inigo@tosstheworld.org`, website `https://heartapps.github.io/story-heart/`.

### 3. Store listing

Grow users → Store presence → **Main store listing**: paste from `store/listing.md` and upload the graphics in
`store/graphics/` (icon, feature graphic, the six phone screenshots, all from demo data and public-domain books).

### 4. Internal testing (for you)

Test and release → Testing → **Internal testing** → Create new release → **Use Google-generated key** → upload the
bundle → release name `1.0.0 (N)` → notes from `store/listing.md` → testers: your own account → **Start rollout**.
Install from the opt-in link and check: a free book (English and Tamil), an audiobook with the screen off, a podcast,
your own EPUB and PDF, a quote, the reminder, App lock, a backup, and (with sign-in) signing in on two phones.

### 5. Closed testing (12 testers, 14 days)

Testing → **Closed testing** → Create new release → **Add from library** → roll out to India (and wherever testers
are) with an email list or Google Group of at least 12 accounts. Ask testers to keep it installed and use it now and
then; the first closed release goes to Google's review.

### 6. Apply for production

After 14 days, Dashboard → **Apply for production**. Plain answers: testers read free books, listened to audiobooks
and podcasts and kept their diaries; what they found and what changed; who it's for (readers of English and Tamil who
want one private place for everything they read and hear, and a free library inside it).

Sent on 2026-12-21 at 19:22 (Inigo's OK). The form has three steps; each text box takes 300 characters. What was sent:
recruiting: friends and family who read in English or Tamil, on the email list "Heart Apps - Testers" (56), each sent the link with
what to try; ease: Easy; engagement: 10 to 13 installed every day, 7 to 20 December (Play's Statistics); feedback: by the test's
feedback email and in person, about covers, picture-book page turns, Tamil layout and more books, all fixed; audience: adults and
older students reading English or Tamil, and parents reading with children; value: the diary plus the free library inside the app;
installs in year one: 0 to 10K; changes: covers, picture books, Little libraries, friends on Home, Tamil at large text; readiness:
14 days of daily use, every screen checked in both looks, both languages, small phones and 200% text.

**Answer, 2026-12-22 at 22:31: more testing needed.** Google's email gives "possible reasons", not one certain reason: testers not engaged,
or feedback not gathered and acted on through updates. 14 more days with 12 testers from the review: apply again from 2027-01-05, 22:31, at the
earliest. Weak spots of the first try: only two versions went through Play's test (7, then 10 on 2026-12-10), as everything since went over the
air, which Play may not count; testers' use and feedback were written from our notes, not from testers; installs were 10 to 13 a day, on the edge of 12.
Versions put on the closed test since the refusal: 1.0.3 (versionCode 12) on 2026-12-23 and 1.0.5 (versionCode 14) on 2026-12-25, the first there with Premium on sale (testers who aren't licence testers pay for real; Inigo knows). 1.0.6 (versionCode 15) took its place the same evening. 1.0.4 (versionCode 13) stayed on the internal track.

For the second try (Google's guidance, support answer 14151465): a new version through Play's closed test about weekly; testers use many parts of
the app and send private feedback on its Play page (Monitor and improve > Ratings and reviews > Testing feedback) or by email; keep each
tester's words, date and what was changed in a list; well over 12 active; the answers then name real feedback and the version that fixed it.
Never write tester feedback or use from our own notes again.

### 7. Production release

Test and release → **Production** → countries → Create new release → **Add from library** → notes → **Start
rollout** (a staged rollout, such as 20%, then 100%).

### 8. Later updates

- JavaScript-only changes: `node scripts/ota.mjs "message"`, with a new What's new entry.
- Anything native (a new library, an `app.json` plugin, the PDF module): a new bundle with a higher versionCode.
- Keep the GitHub APK, the F-Droid repo and the site in step.

## App content answers

### Privacy policy

https://heartapps.github.io/story-heart/privacy.html

### App access

**All functionality is available without any special access.** No account is needed for anything. *With sign-in:*
signing in only adds sync between phones; a reviewer can sign in with any email address and the code sent to it.
App lock is off unless the person turns it on. Your own libraries (Kavita, Audiobookshelf) need the reader's own
server and aren't part of the app's own content.

### Ads

**No**, the app doesn't contain ads.

### Content rating

As sent 2026-12-23 (a change means the whole questionnaire again, IARC's terms included, so ask Inigo first).
Category: **All other app types**.

- Ratings-relevant content in the app package: **No** (books, comics and podcasts come from online).
- Users interact: **Yes**. Shared content the main content: No. Public nudity or real graphic violence: No. Block: **Yes**.
  Report: **Yes**. Chat moderation: No. Only invited friends: **Yes**.
- Online content: **Yes**. For each of the next, it isn't the app's purpose:
  - Violence: **Yes**; in pictures **Yes** (the 1940s hero comics), gory No, strictly cartoony No; in words **Yes**.
  - Sexual material: **Yes**; in pictures No; in words **Yes** (some classics, podcasts).
  - Language: minor, moderate, discriminatory (old novels) and sexual expletives (podcasts): **Yes**.
  - Drugs: **Yes**; in pictures No; in words **Yes**.
- Age-restricted products: No. Location shared: No. **Digital goods: Yes**, random items No. Cash or crypto rewards: No.
  Browser or search engine: No. Mainly news or educational: No.

Ratings: Brazil 14+, ESRB Teen, PEGI Parental guidance, USK 12+, everywhere else 12+; "Users interact, In-app purchases".

### Target audience and content

- Age groups: **13–15, 16–17 and 18+**. Don't select any group under 13 (Families policy); the privacy policy says
  the app isn't made for children under 13.
- Could the app unintentionally appeal to children? **No**.

### News, government, financial features, health

**No** to all.

### Data safety

**Does your app collect or share any of the required user data types?** Yes.
**Is all of the user data collected by your app encrypted in transit?** Yes (HTTPS throughout; the only plain HTTP is
to the reader's own server on their home network, which they add themselves).
**Do you provide a way for users to request that their data is deleted?** Yes: in the app (You → Account → Delete
your account, *with sign-in*), on the web at https://heartapps.github.io/story-heart/delete-account.html, and
everything on the phone goes with uninstalling.
**Account creation:** *with sign-in*, "My app allows users to create an account" with **email and a one-time code**, and **OAuth** (Continue with Google; ticked and sent for review 29 December 2026);
otherwise "My app does not allow users to create an account".

The live form (seen 2026-12-29) also lists, for friends and profiles: Name, User IDs, Other info, Other in-app messages, Photos and
App interactions. The table below is older; the form is right.

For each type below: **Shared: no**. Open Library, Google Books, Apple, Wiktionary and Expo act for the user when
they ask for something or as service providers, which Google doesn't count as sharing.

| Data type (Play's category) | Collected | Optional? | Processed ephemerally? | Purposes |
|---|---|---|---|---|
| App activity → In-app search history | Yes: the words the reader searches go to Open Library and Google Books (books), Apple and, through Story Heart's own server, the Podcast Index (podcasts) and Wiktionary (a word to look up, when not found in the app's own dictionary). Nothing is kept by Story Heart | Optional | Yes | App functionality |
| Device or other IDs | Yes: Expo's update service receives a random installation ID with each update check (You → Updates turns it off); from 1.0.4 also a push address, kept with the account, while Notes from friends is on | Optional | No | App functionality |
| *With sign-in:* Personal info → Email address | Yes: to send the sign-in code and name the account | Optional | No | Account management |
| *With sign-in:* App activity → Other user-generated content | Yes: reviews, quotes and notes, synced between the reader's phones | Optional | No | App functionality |
| *With sign-in:* App activity → Other actions | Yes: the books on the reader's shelves, places in books and recordings, bookmarks, minutes a day and goals, synced | Optional | No | App functionality |
| Financial info → Purchase history (with What's new 40, Premium: what was bought, when, whether it renews; checked by RevenueCat, kept with the account in Supabase) | Yes | Optional (only if you buy) | No | App functionality |

Not collected: name, location, contacts, messages, payment info (Google Play takes the payment), health, photos, audio, files and
docs (the reader's own books never leave the phone), calendar, web history, crash logs, diagnostics. Report a
problem opens the reader's own email app with a note they can read before sending; nothing is sent by the app.

Downloading a free book, audiobook or episode asks its home (Project Gutenberg, Standard Ebooks, Wikisource, LibriVox
and the Internet Archive, the podcast's own host) for the file, as any download does; covers come from Open Library.
These sites see the phone's address, as for any web request, and no account or ID goes with it.

### Permissions and declarations

From the merged manifest of the release build (check it again after adding any library):
- **Foreground service, media playback** (`FOREGROUND_SERVICE_MEDIA_PLAYBACK`): audiobooks, read-aloud and podcasts
  keep playing with the screen off, with lock-screen controls. Play's declaration: "Media playback: the person
  starts an audiobook, a podcast episode or read-aloud and it continues while the screen is off or another app is
  open; it stops when they pause it or it ends." A short video of starting an audiobook and locking the phone is
  enough for the form.
- **Notifications** (`POST_NOTIFICATIONS`): the optional daily reading reminder and the player's controls.
- **Exact alarms:** not used; the reminder is an inexact daily notification.
- **Biometric** (`USE_BIOMETRIC`): the optional App lock; Android checks it and tells the app only whether it matched.
- **Internet, network state:** the library, podcasts, search and downloads.
- **Storage and media:** none. Files and folders are chosen with Android's own pickers; the broad storage, media,
  microphone, location and contacts permissions are blocked in `app.json`.
- **Camera** (`CAMERA`, from 1.0.7): asked for on the Scan a book page only, to read a paper book's barcode. The pictures
  are read on the phone (ZXing, no Google library) and never kept or sent, so Photos stays "not collected" in Data safety;
  the book's number is looked up like a typed search. The app works without it, and no camera is required to install.
- **Volume keys:** the reader listens to them only while a book is open (a key listener, no permission).
- The whole list in the merged manifest (build 40): `INTERNET`, `ACCESS_NETWORK_STATE`, `FOREGROUND_SERVICE`,
  `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `MODIFY_AUDIO_SETTINGS`, `WAKE_LOCK` (the player), `POST_NOTIFICATIONS`,
  `RECEIVE_BOOT_COMPLETED`, `VIBRATE` (the reminder, set again after a restart), `USE_BIOMETRIC`, `USE_FINGERPRINT`
  (App lock), and Android's own `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`.
