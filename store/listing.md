# Google Play listing

A draft for Inigo to read (playbook gate 10). Paste into Play Console → Grow users → Store presence → Main store
listing. Default language: **English (India), en-IN**. Release notes go between `<en-IN>` and `</en-IN>`.

**On Play (read 2026-12-23):** the feature graphic and the eight phone pictures below were sent for review that day. The full description's numbers (15,000 classics, 5,700 audiobooks) were sent for review the same day, with Inigo's yes; the words on Play are otherwise the same as these. The short description lost its “free” the same day, also with Inigo's yes: Play warns that a price word there can keep an app out of its promotions.
The upload key may not change the store page (403): use Play Console in Chrome.

## App name (30 max)

Story Heart

## Short description (80 max; one sentence, no full stop, not repeating the feature graphic)

A diary for everything you read and hear, with books, audiobooks and podcasts

## Full description (4000 max)

Story Heart is a diary for everything you read and listen to. Keep your shelves, your place and the lines that stay with you, and find something to read in a free library of English and Tamil books, audiobooks and podcasts. Everything plays and reads inside the app.

Your reading diary
• Put any book on your shelves (To read, Reading, Read it), free or not: search by title, author or ISBN, or add it by hand
• Keep your page or percentage, the days you started and finished, half-star ratings and a review
• Read a book again and keep both readings
• Quotes: type a line from a paper book, or highlight it in the reader in five colours with a note

A free library
• 15,000 English classics, chosen from Project Gutenberg's most read
• Over 500 Tamil books that Tamil Nadu made free, proofread by Tamil Wikisource's volunteers
• Hand-picked shelves, and a first line from a book each day to guess
• Every book shows where it comes from and its licence

A reader made for long reading
• Pages that turn like a book, or one long scroll
• Your size, spacing, margins and four page colours: paper, sepia, night and black
• Tamil set in its own typeface with room for every letter, even at the largest text size
• Look up any word in the dictionary, without the internet for English
• Search inside the book, bookmarks, contents, and time left at your own pace
• Turn pages with the volume keys

Listen
• 5,700 free audiobooks read by LibriVox volunteers
• Any book read aloud in your phone's own voice, a sentence lit at a time, in English or Tamil
• Podcasts: the charts, search, follow shows, see new episodes first, download for the road, or add a show by its link
• One player with the screen off, lock-screen controls, your speed and a sleep timer

Your own books
• EPUB, PDF, Kindle files without DRM, FB2, comics (CBZ, CBT), Word, OpenDocument, RTF, text and Markdown from your phone or a folder you choose
• Your own libraries: Kavita, Calibre-Web, Komga and other OPDS catalogues, and Audiobookshelf, with your place sent back to them

A habit, gently
• Minutes a day, a streak, and a goal for the year
• Statistics for the week, month and year
• Recap: your month or year as a picture for your story
• A reading reminder at your time, if you want one

Friends, if you want them
• Add friends by your invite code: no public profiles, no search for people, never your contacts
• See their shelves and reviews, react, send them a book, read one together or share a goal
• You choose what they see

Private by default
• No ads, no analytics, no tracking
• No account needed: your diary stays on your phone
• Sign in with your email only if you want your diary on your other phones, or friends
• App lock with your fingerprint, face or screen lock, and backups to a file you keep

Story Heart is free, with an optional Premium later; no book is ever behind it. Made by one person, Inigo.

## Category and contact

- App category: **Books & Reference**
- Tags (up to 5, whichever Play offers): Books, Reading, Audiobooks, Podcasts, Literature
- Email: inigo@tosstheworld.org
- Website: https://heartapps.github.io/story-heart/
- Privacy policy: https://heartapps.github.io/story-heart/privacy.html

## Graphics (in `graphics/`)

**Current pictures (2026-12-30):** eight screenshots and the feature graphic, made in `Heart Apps/Tools/store-pictures` (see its README), uploaded through Play Console, without the AI label (Inigo, 2026-12-30). What follows describes the earlier set.

| Play Console field | File | Size | State |
|---|---|---|---|
| App icon | `icon-512.png` | 512 × 512 | Made (`scripts/make-icons.mjs`) |
| Feature graphic | `feature-graphic.png` | 1024 × 500 | Remade 2026-12-22: Sudar reading on a shelf beside two painted covers, on the sunflower block, with the line “Every story you read and hear, in one place.” Source `feature-graphic.html`; `python -I store/graphics/render.py` draws it and the phone pictures. **Not on Play yet** |
| Phone screenshots | `screenshots/01.png` to `08.png` | 1080 × 1920 | Remade 2026-12-22, a line over a real screen on the app's colour blocks: your shelves with Sudar, Little libraries, a picture book in English and Tamil, Type and page, the player with Sudar, quotes, the streak, friends. Source `phone.html`, the screens in `screens/` (a made-up reader, made-up friends, public-domain and openly licensed books), Sudar from `sudar.py`. No “free”, price, rank or “install” in the pictures (Play's rules). **Not on Play yet**; the README and the site still use the older plain shots |

## Release notes for the first production release (500 max)

Story Heart is here: a diary for everything you read and listen to. Keep your shelves, places, reviews and quotes; read 15,000 English classics and 500 Tamil books free; listen to 5,700 LibriVox audiobooks, any book in your phone's voice, and podcasts; open your own EPUB, PDF, Kindle, Word and comic files and your home libraries. A goal, a streak, statistics and a Recap to share. No ads, no tracking, no account needed.
