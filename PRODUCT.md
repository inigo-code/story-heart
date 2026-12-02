# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

A web version follows version 1, the way Watch Heart has watchheart.in.

## Users
- **Readers of any age** (students, teachers and anyone who reads), on their own Android phones, from mid-range up. Each day they read or listen to a book, in the app or on paper, play a podcast episode, save a line they liked, and now and then rate and review a finished book (confirmed 2026-12-02).
- **Tamil readers**, at home and abroad, who want Tamil classics and nationalised books free on their phone (confirmed 2026-12-02).
- **Students and teachers** are the first audience: Inigo's own students and colleagues, reached through his website and Seyalyst (confirmed 2026-12-02).
- **Friends** of a reader see only what that reader chooses to share, from version 1.1 (confirmed 2026-12-02).

## Product Purpose
A diary for everything you read and listen to, with a free library inside it. It keeps what you read, what you thought, and the lines that stayed with you, on a shelf that looks like your own. It also lets you download free books and audiobooks, in English and Tamil, and read or listen to them in the app, and the diary keeps track of that reading by itself. Podcasts sit beside the audiobooks, so the app covers everything a reader reads and listens to (confirmed 2026-12-02). Success: after a week a reader feels proud of what they've read (confirmed 2026-12-02); after a year their Recap tells them something true about their reading.

## Positioning
Built to be better than the apps readers use now (confirmed 2026-12-02):
- **Goodreads:** dated, cluttered, and owned by Amazon.
- **StoryGraph:** busy, with paid extras.
- **Bookly:** pushes subscriptions.

Story Heart is free at its core, with no ads and no tracking. An optional **Premium** subscription adds extras for readers who want more and helps pay for the servers. The diary, the free books and audiobooks, the reader, podcasts and sync are never behind the paywall (confirmed 2026-12-02). It works offline, keeps your diary private by default, and finds Indian and Tamil books as well as English ones. No other diary app gives you a free library of Tamil and English books and audiobooks that you can read and track in one place, and it also reads from the reader's own Kavita, Ubooquity or Audiobookshelf server. It is one of Inigo's Heart Apps, a sister to Watch Heart (films and series) and Kural Heart (the Thirukkural).

## Operating Context
- Used in short bursts: on a bus, before sleep, between classes. Often on patchy mobile data, so everything works offline first and syncs when it can.
- An account is optional. Without one the diary lives on the phone; signing in adds sync between devices and, later, friends and the web version (confirmed 2026-12-02).
- English interface (en-IN). Tamil and other Indian-language titles, authors and quotes must display and search correctly (confirmed 2026-12-02).
- A public Heart App: Google Play, a GitHub APK, Inigo's own F-Droid repo and its own site at heartapps.github.io (confirmed 2026-12-02).
- Book data comes from free sources: **Open Library** (open data, no key) first, with **Google Books** as the fallback for Indian and Tamil titles (confirmed 2026-12-02).
- The free library offers only public-domain or openly licensed books (confirmed 2026-12-02):
  - **English:** Project Gutenberg and Standard Ebooks (EPUB), and LibriVox audiobooks.
  - **Tamil:** Tamil Wikisource (including the nationalised books the Tamil Virtual Academy donated), Project Madurai, and the Tamil Virtual Academy's nationalised books.
  - Every source's terms are read at stage 5, and Project Madurai is asked for permission first, as its homepage requests.
- Downloads are saved on the phone, so a downloaded book or episode reads and plays with no connection.
- Podcasts come from the **Podcast Index** (a free, open directory) and each show's own RSS feed, in any language, including Tamil shows (confirmed 2026-12-02).
- Premium is sold through **Google Play Billing** in the Play build and is tied to the reader's account, so signing in on the GitHub or F-Droid build unlocks it there too. Inigo sets up the Play payments profile and decides any GST registration (confirmed 2026-12-02).
- Backend: Supabase free plan with row-level security on every table, on a **third Supabase account** that Inigo creates (confirmed 2026-12-02).

## Capabilities and Constraints
Version 1 (confirmed 2026-12-02):
- Search for a book (title, author or ISBN) and add it; add one by hand when no source has it.
- **A free library:** browse and search free books and audiobooks in English and Tamil, then download them to the phone.
- **An ebook reader** for EPUB and the sources' text, with font size, light, sepia and dark pages, Tamil fonts that never clip, bookmarks, and highlights that save straight to Quotes. PDFs (some Tamil nationalised books are scans) open in a page viewer.
- **An audiobook player** with background play, lock-screen controls, speed, a sleep timer and chapter jumps.
- **Listen to any downloaded ebook** with the phone's own text-to-speech, including Tamil when the phone has a Tamil voice. This covers the scarcity of free Tamil audiobooks.
- **Podcasts:** search and follow shows, new episodes on the shelf, stream or download, the same player as audiobooks (speed, sleep timer, background play), and minutes listened counted in the Recap. A show can also be added by its RSS link, private feeds included (requested 2026-12-02).
- **Your own libraries** (requested 2026-12-02): connect a library server the reader runs or uses, and read and listen from it like the free library, with the diary tracking it by itself:
  - **Any OPDS catalogue:** Kavita, Ubooquity, Calibre-Web, Calibre's content server, Komga and others; browse, search and download or open EPUB, PDF and CBZ comics.
  - **Kavita**, through its own API as well, so reading progress goes back to the server.
  - **Audiobookshelf:** its audiobooks, podcasts and ebooks, streamed or downloaded, in the same player, with listening progress going back to the server.
  - **Your own files:** open EPUB, PDF, CBZ and audiobook files (MP3, M4B) from the phone.
- **YouTube playlists as shows** (requested 2026-12-02): follow a YouTube playlist or channel by its link, and its videos arrive with the podcasts. They play in YouTube's own player inside the app, with minutes counted and the place remembered. See PLAN.md for what YouTube's terms allow.
- **Premium, ready but not on sale:** the account and data are built for it from day one, and it goes on sale in version 1.1. It has a monthly and a yearly plan with a free trial, is bought in the app, and is restored on any phone by signing in. What it adds and its price are in PLAN.md's decisions table.
- **Tracking by itself:** reading in the app moves the book to Reading, updates progress, counts minutes read and listened, and on the last page asks for a rating.
- A shelf with three states: want to read, reading, read. Show progress (page or percent) while reading.
- Rate and review a finished book, with the dates started and finished, and re-reads.
- Save quotes: a line, its page, and an optional note.
- A yearly reading goal.
- A Recap (month and year), including minutes read and listened and the languages read, as a 1080 x 1920 story image, shared through Instagram Stories or any app, like Watch Heart.
- A gentle reading reminder, off by default.
- Settings, app lock, JSON backup, Trash with undo, What's new, Report a problem, and the Heart Apps list, all reused from the other Heart Apps.

Waits for version 1.1 or later:
- Premium on sale (1.1).
- Friends and the web version (1.1).
- A "currently reading" home-screen widget.
- Barcode scanning to add a book.
- More Indian languages in the library.

Out of scope:
- Selling books, affiliate links and ads.
- In the free library: copyrighted books, paid stores and any source that isn't clearly public domain or openly licensed. Story Heart never hosts, sells or shares books. What a reader opens from their own server or files stays theirs, between the phone and that server.
- Downloading YouTube videos, playing them as audio only in the background, or removing their ads: YouTube's terms forbid it, and Google Play removes apps that do it.
- Charging for the free books themselves. Premium sells app features, never the library's books.
- Ads, in any version, free or Premium.
- Public profiles that strangers can browse.
- AI features (Heart Apps keep their own F-Droid repos, which still holds).

## Brand Commitments
- Name: **Story Heart**, one of Inigo's Heart Apps (confirmed 2026-12-02; it replaced the working title Read Heart once the app took in audiobooks and podcasts, since books, audiobooks and podcasts are all stories). The About screen carries the "A HEART APP" chip and links to https://heartapps.github.io/.
- Package `com.inigocode.storyheart`. It is permanent once uploaded to Play, so it gets a last check at stage 2.
- No ads, no tracking. Contact: inigo@tosstheworld.org.
- Story Heart is the first Heart App with a paid option. The Heart Apps sites and listings must say "free, with an optional Premium", never just "free".
- A look of its own, "library and paper", clearly different from Watch Heart's cinema style and Kural Heart's leaf and lamp. Proposed at stage 3; Inigo has no references to match (confirmed 2026-12-02).

## Evidence on Hand
- No users, reviews or download figures yet. Don't invent any.
- Watch Heart's code proves the diary, lists, Recap, sharing, sync and friends patterns. Story Heart adapts them rather than inventing new ones.

## Product Principles
1. Logging a book takes seconds: search, tap, done. Reading one from the library logs itself. Everything else is optional.
2. Private by default: nothing leaves the phone unless the reader signs in, and nothing is shared unless they choose to.
3. Free means free: everything a reader needs works without paying. Premium is a thank-you with extras, and the app never nags.
4. Your shelf, not a feed: the home screen is the reader's own books, never other people's activity or suggestions to buy.
5. Calm and bookish over gamified: goals and Recaps encourage, but never shame a slow month.

## Accessibility & Inclusion
Readers vary in comfort with English. Use plain, short words. Tamil text must never clip at large font sizes. Use large tap targets for one-handed use. Covers always carry text alternatives, and everything works with TalkBack. The reader and player follow the system font size, and listening is offered wherever reading is.
