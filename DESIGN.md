# Story Heart design: Endpapers

Approved at gate 3 (2026-12-02) from the premium board, `design/directions/make_premium.py` (run it to see
`a-endpapers-premium.html`: the Shelf, a book page, the Tamil reader and the read-aloud player). That board is the
source of truth; this file writes its rules down. Code tokens live in `src/ui/theme.ts`; change both together.

## The idea

The printed paper inside a hardback. Real covers, room to breathe and one indigo. The bar is Apple Books (big real
covers, space, calm serif titles), Spotify and Audible (colour taken from each book) and Headway (soft colour panels).
Never like Kural Heart (palm leaf, clay), a bookshop, dark and moody, or plain.

## Colour

| Name | Hex | Use |
| --- | --- | --- |
| Ink | `#17192B` | Text, the scrubber, the toast |
| Ink 2 | `#4B4E64` | Secondary text, meta lines |
| Mute | `#7C7F92` | Inactive tabs, small labels |
| Hair | `#E7E6E1` | Hairlines and dividers |
| Page | `#FAF9F6` | The app's ground |
| Card | `#FFFFFF` | Cards, the reader's light page |
| Indigo | `#24307C` | The one interface colour: buttons, the active tab, links, the goal |
| Indigo soft | `#ECEEF8` | Tonal buttons, the active tab's pill, the goal panel |
| Madder | `#A9303A` / soft `#F6E9E6` | A book colour; chapter labels in the reader; bookmarks |
| Turmeric | `#E2A11B` / soft `#FBEFD3` | The block print's dots; highlights in the reader; the quote mark |
| Leaf | `#2C6C4D` | "Free" on a book page |

Rules:
- **One indigo.** Every control is indigo. Madder, turmeric and leaf belong to books, never to buttons.
- **Each book's colour tints its card and its player** (the Continue card is madder soft for a madder book; the player
  fades from that tint into the page).
- No gradient text, no glows, nothing see-through over text, no purple gradients.

## Type

Four families, cut static per weight (`tools/fonts/make_fonts.py`); never set `fontWeight`.
- **Source Serif 4** for titles and reading: Display (600, opsz 40) for page titles, Heading (600, opsz 20) for
  sections and cards, Regular for reading text, Italic for a Tamil title's romanised line.
- **Figtree** for the interface (400, 500, 600, 700).
- **Noto Serif Tamil** and **Noto Sans Tamil** are their Tamil partners. Tamil strings switch family by script
  (`fontFor`), and Tamil lines are 1.3 times taller so vowel signs never clip. Test every Tamil screen at 200%.
- Scale (dp): page title 32, book title 25, section 20, card title 19, reading 17.5 on 28, body 15, meta 13, tab 12.

## Covers

- A book with cover art shows it (English classics use Standard Ebooks' public-domain art).
- A book without one (most free Tamil books) gets a **printed cover**: a fine two-colour lotus block print, cut as a
  half-drop repeat, with a white title plate in a double hairline frame, title in Noto Serif Tamil, author below a rule.
- Every cover has a spine shade and a book's shadow (2 dp corners at the spine, 5 at the fore-edge).
- The block print appears **only** on printed covers and as the endpaper behind a book's page. Never on bars or
  backgrounds.

## Layout and components

- Side gutter 18; page titles at the top left in the display serif with up to two icon actions (search, account).
- Cards: white, radius 18, a soft offset shadow. Panels (Continue, the goal, empty states): tinted, radius 20-22, no
  shadow. No nested cards; no coloured side borders.
- Buttons are pills, 48 high (40 small): fill indigo, tonal indigo soft, outline hairline. Icons are Material, rounded
  weight, one set.
- Tabs: Shelf, Library, Podcasts, Quotes, You. An 80 dp bar on the page colour with a hairline above; the active tab
  has a 60 x 32 indigo-soft pill and indigo label.
- Book page: the book's block print as an endpaper fading down behind the cover, title centred, a three-figure row
  (parts, language, Free), description, source line, and **Read pinned at the bottom** beside Listen and Save.
- Reader: white, sepia or dark page; a slim progress line and "Page 3 of 14 · 11 min left in chapter" at the foot;
  chapter label in madder; highlights in turmeric soft; "Saved to Quotes" toast with Undo.
- Player: large cover, title and chapter, a scrubber, back 10 and forward 30 around a 74 dp indigo play button, then
  Speed, Sleep, Chapters and Text.
- Year goal: "18 of 30 books in 2026", "12 to go", and a dot per month sized by minutes; an empty month is a soft ring,
  never a zero.

## First day and home (the Headway and Blinkist bar, 2026-12-02)

Inigo found milestone 0's empty states far behind Headway and Blinkist. What those apps do, and Story Heart now does:
- **Never an empty first day.** A three-step welcome (the endpaper with a fan of free books; kinds of book as chips;
  minutes a day), nothing to sign up for. It never asks for a language: every language shows, and the library's
  language pills narrow it. The home then opens on real free books.
- **For every reader and listener.** English leads where one language must come first; Tamil books are one shelf among
  many, never the whole app. Picks follow what the reader said they like.
- **Home (Shelf):** date and greeting; today's ring (minutes read and listened against the daily minutes) with the week
  as seven days, a missed day an empty circle; a start card tinted by the book's colour with Read and Listen; "Picked
  for you" covers; collections as tinted cards with three covers fanned; the year's goal. Once the diary has books,
  Continue takes the start card's place.
- **Library:** search field, language pills (All, தமிழ், English), featured books as large paging cards on their own
  block print, collections, rows by language, "Listen free" with a headphones badge on covers that have audiobooks, and
  the sources' credit at the foot.
- **Book page:** endpaper fading into the page, a 156 dp cover, title, romanised title in italic, author in indigo, the
  three-figure row, about, tags, source and licence, more by the author, Read pinned at the bottom.
- **Covers you can press sink a little** (scale 0.97, a spring) and sections rise into place once, in order (70 ms
  apart). Both follow the phone's reduce-motion setting. Choices give a light haptic tick.
- **Icons:** Material Icons in their outlined cut at rest, the rounded filled cut when selected (tabs, chosen options).
- No eyebrow labels: context goes in the meta line under a title.

## Motion

Press feedback, native slides, sheets that follow the finger, a calm fill for the goal. Page turns are a plain slide.
Everything is still under reduced motion.

## Don't

Emoji in the interface, gradient text, glows, eyebrow labels above headings, browser-default dropdowns, the block print
as decoration, more than one accent on a control.
