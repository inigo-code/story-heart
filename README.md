# Story Heart

<p align="center">
  <a href="../../releases/latest/download/storyheart.apk"><img alt="Download APK" src="https://img.shields.io/badge/Download-Android%20APK-111111?style=for-the-badge&logo=android&logoColor=white"></a>
  <a href="https://heartapps.github.io/story-heart/fdroid.html"><img alt="Get it with F-Droid" src="https://img.shields.io/badge/F--Droid-Add%20the%20repo-1976D2?style=for-the-badge&logo=fdroid&logoColor=white&labelColor=111111"></a>
  <a href="https://heartapps.github.io/story-heart/"><img alt="Website" src="https://img.shields.io/badge/Website-Story%20Heart-F2843A?style=for-the-badge&logo=githubpages&logoColor=white&labelColor=111111"></a>
  <img alt="Version" src="https://img.shields.io/badge/version-1.0.0-111111?style=for-the-badge">
</p>

A diary for everything you read and listen to, with a free library inside it. Keep your shelves, your place, ratings,
reviews and the lines that stayed with you; set a goal for the year and share a Recap. Read 5,000 English classics and
over 500 Tamil books, listen to 1,800 LibriVox audiobooks and any podcast, and open your own books and home libraries.
Everything reads and plays inside the app.

Free, with no ads, no analytics and no tracking. No account is needed: the diary stays on the phone unless you sign in
to keep it on your other phones too. One of Inigo's [Heart Apps](https://heartapps.github.io/).

<p align="center">
  <img src="store/graphics/screenshots/01.png" width="19%" alt="Home">
  <img src="store/graphics/screenshots/02.png" width="19%" alt="A free book">
  <img src="store/graphics/screenshots/07.png" width="19%" alt="The reader">
  <img src="store/graphics/screenshots/04.png" width="19%" alt="The player">
  <img src="store/graphics/screenshots/06.png" width="19%" alt="Recap">
</p>

## Get it

- **APK**: [download the latest](../../releases/latest/download/storyheart.apk) (Android 7 and later, ARM phones), or
  pick a version from [Releases](../../releases).
- **F-Droid**: add Story Heart's own repository from the [F-Droid page](https://heartapps.github.io/story-heart/fdroid.html),
  so new versions arrive like any other update.
- **Google Play**: coming after its closed test.

## What's inside

- **The diary**: three shelves (To read, Reading, Read it) for any book, found by title, author or ISBN or added by hand;
  page or percentage, dates, half-star ratings, reviews, rereadings, and quotes typed or highlighted in five colours.
- **The library**: English classics from Project Gutenberg, Tamil books from Tamil Wikisource, LibriVox audiobooks, and
  podcasts from Apple's charts or any feed. Every book shows its source and its licence.
- **The reader**: EPUB, PDF, Kindle files without DRM, FB2, comics, Word, OpenDocument, RTF, text and Markdown; pages or
  scroll, four page colours, a dictionary (English works offline), search, bookmarks, read aloud, volume-key page turns.
  Tamil is set in its own typeface and never clips, even at the largest text size.
- **Your libraries**: Kavita, Calibre-Web, Komga and other OPDS catalogues, and Audiobookshelf, with your place sent back.
- **A habit**: minutes a day, a streak, a yearly goal, statistics, a Recap picture and a reminder.
- **Private**: app lock, backups to a file you keep, and sign-in by an emailed code only if you want sync.

## Building

Expo SDK 58 and React Native, with Expo Router and EAS. `CLAUDE.md` describes the layout; `PLAN.md` the plan and its
decisions; `DESIGN.md` the look.

```bash
npm install
npm run typecheck && npm run lint
npx expo start --web
```

Sync needs a Supabase project: see `supabase/SETUP.md`. Without its two `EXPO_PUBLIC_` values the app runs fully
offline.

## Credits

- Reading engine: [foliate-js](https://github.com/johnfactotum/foliate-js) by John Factotum, MIT (`vendor/foliate-js`).
- Dictionary: [Open English WordNet](https://en-word.net/), CC BY 4.0, and Wiktionary, CC BY-SA.
- Fonts: Newsreader, Inter, Noto Sans Tamil, Noto Serif Tamil, Bricolage Grotesque and DM Sans under the SIL Open Font
  License; Material Icons under the Apache License 2.0 (`assets/fonts/source/`).
- Books: Project Gutenberg, Tamil Wikisource and LibriVox's volunteers. Podcasts belong to their makers.

## Licence

Story Heart's own code and design are © Inigo, all rights reserved: the source is here to read, not to reuse. The
parts above keep their own licences.
