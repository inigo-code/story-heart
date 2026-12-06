# Story Heart design

Built 2026-12-02 from the direction drawn from Mobbin references (`design/fresh/D.png`, `E.png`): what Apple Books,
Blinkist, Headway and Audible share. It replaced Endpapers, which Inigo found short of the premium bar. Code tokens live
in `src/ui/theme.ts`; change both together.

## The idea

Covers lead and lend their colour; the interface itself is black, white and grey; titles are big; each screen has one
hero. Calm and expensive, never busy.

## Colour

| Name | Hex | Use |
| --- | --- | --- |
| Ink | `#111111` | Text, primary buttons (black pills), chosen chips |
| Ink 2 / Mute | `#6B6B70` / `#9C9CA2` | Secondary text / placeholders, chevrons |
| Line / Outline | `#EAE8E4` / `#E2E0DC` | Hairlines / outlined controls |
| Page | `#FFFFFF` | Every page |
| Band | `#F5F3F0` | Soft section bands, grouped rows, search fields |
| Press | `#EFEEEC` | Pressed rows, the open tab's capsule |
| Flame | `#F2843A` | The brand's only colour: the streak, the day's ring, the active source, What's new dots |
| Free | `#1F7A4D` | Reserved for "free" marks |

Rules:
- **Colour comes from books.** A book's page, its hero card and (later) its player take the cover's colour (`tintOf`).
  Home, Library and Quotes are washed from the top in the colour of the book being read (Quotes: the book chosen, else
  the newest quote's), fading into the page before the first section ends (`BookGlow`, `TabPage`'s `tint`; chosen
  2026-12-05). It scrolls away; the bars stay solid.
- The interface never adds colour of its own beyond the flame (and Ember, who is the flame). No gradients on text, no
  glows, no purple.
- Bars over scrolling content are solid (the book page's top bar is in the book's colour). The floating tab bar
  stands on the page's own colour rising from the foot of the screen, so nothing scrolls visibly under it or under the
  phone's navigation buttons.

### Dark

Same as the phone by default, or always light or dark (You > Look > Appearance; a change restarts the app, as the
colours are set when it starts: `SCHEME`, `DARK` and `C` in `src/ui/theme.ts`). Still black, white and grey, as
Apple Books has it at night: the page near black, lifted surfaces a step lighter.

| Name | Light | Dark | Use |
| --- | --- | --- | --- |
| Ink / Ink 2 / Mute | `#111111` / `#6B6B70` / `#6F6F74` | `#F2F2F2` / `#A6A6AB` / `#94949A` | Text, chosen chips |
| Page / Band / Card | `#FFFFFF` / `#F5F3F0` / `#FFFFFF` | `#0B0B0C` / `#18181A` / `#1D1D20` | Page, soft bands, cards and light buttons |
| On ink | `#FFFFFF` | `#111111` | Type on an ink chip or button (it turns light at night) |
| Deep | `#111111` | `#222225` | What stays dark at night too: the tab bar, mini player, toast, account card |
| White | `#FFFFFF` | `#FFFFFF` | Type on a book's colour, a picture or the flame |

The reader's page follows the app (Paper by day, Night when the app is dark) until the reader picks a theme.

## Type

Static cuts per weight (`tools/fonts/make_fonts.py`); never set `fontWeight`.
- **Newsreader** (serif): page titles at 36 (Display), section heads at 23 and book titles at 27 (Title), quotes and
  reading text (Regular, Italic).
- **Inter**: the interface (Regular, Medium, SemiBold, Bold; Display for numbers).
- **Bricolage Grotesque** and **DM Sans**: the designed covers' titles and authors, and the hero cards' titles.
- **Noto Sans Tamil** and **Noto Serif Tamil** are the Tamil partners, chosen by script (`fontFor`), with lines 1.3 times
  taller. Tamil never clips at 200%.

## Covers

- Real cover art when a book has it; when it hasn't, or the art can't load, a **designed cover** like a new paperback:
  one strong colour, one big shape (arches, rings, bolt, sun, stripes, dots, waves, petals, grid), a big title and the
  author in small capitals. Catalogue books have chosen ones; any other book gets one from its title (`artFor`), the
  same every time.
- Every cover has a spine shade and a book's shadow; the title is never broken mid-word.

## Layout and components

- Page: a big serif title at the top left (`TabPage`), round 40dp header buttons (`RoundButton`, white with a hairline,
  or soft glass on a coloured page; the reader passes its page's own colours as `tone`), side gutter 22.
- Tab bar: a floating ink pill with four equal places (Home, Library, Podcasts, Quotes), each an icon with its name
  under it. The open tab's filled icon sits in a near-white capsule (58 by 32) and its name turns near-white; every tab
  keeps its place, so nothing moves between tabs. No search in the bar: Library, Podcasts and Quotes each have their own. Profile and settings sit behind the round button at the top of Home.
- Sections: serif head with a chevron when it opens more, an optional grey line under it; some sit on the soft band.
- Covers in rows run off the right edge, each standing on a shelf plank. Nothing is drawn over a cover (real covers
  print their title anywhere): an audiobook shows headphones before the author's name under it.
- Sliders: one `Track` (`src/ui/track.tsx`), an ink rail with a knob that glides to where it is let go; the progress
  page and the reader's place slider (in the page's colours) both use it.
- Text never sits in a fixed height: chips, pills, fields, rows and cards take `minHeight`, so they grow with the
  phone's text size up to 200% (Tamil included). Only the tab bar's labels hold their size.
- Hero cards: today's free book and the library's featured books are wide cards in the book's colour, the cover tipped
  or standing on the right, a white "Read free" pill and a glass listen button.
- Collections: white cards with the books stacked on the right (Apple Books' "More to Explore").
- Icons: Solar (480 Design), Linear at rest and Bold when chosen or filled, each in one tone. (The Duotone sets were
  tried: their half-strength parts read as a play button half lit, so they went.) A new icon name goes into `MAP` in
  `tools/fonts/make_icon_fonts.py`.
- Chips: outlined with an icon, black with a check when chosen. Buttons: black pills (52, 40 small), white on colour,
  glass on colour, outlined.
- Book page (Apple Books): the page in the cover's colour, the cover, serif title, author with a chevron, a "Book" card
  with Save and Read free, an "Audiobook" or "Read aloud" card, then a white sheet with About, the facts and more books.
- Onboarding (Headway): a fan of covers on the band, one sentence, then one question a screen with big answers.

## Story Heart's own signatures

The reference apps are lessons, never templates (Inigo, 2026-12-02: "Don't copy things as it is from the reference
apps, build your own version of it and don't fail to be creative"). What is Story Heart's alone:
- **First lines.** Home's hero is "Today's first line": only a free book's opening sentence, and "Which book is it?";
  Reveal swings the cover in. Every book page shows its first line in italic on the book's colour.
- **A shelf of days.** The streak is books, not fire: the celebration is reading by lamplight (a book opens and turns
  its pages, the story flame rises from its gutter, "Day 4" in the serif, and the day drops onto this week's shelf as a
  spine). The streak page is a bookcase calendar: each week a shelf, each day read a spine, taller for longer.
- **The icon** is the book that sounds: an open book in the flame's orange with cream pages, and rising from it a
  sound wave whose rose bars make a heart, on warm near-black (`scripts/make-icons.mjs`, chosen 2026-12-04).
- **The story flame** was the first icon; it stays the streak's flame everywhere.
- **Ember** (`src/ui/ember.tsx`, chosen 2026-12-05) is that flame with a face: Story Heart's companion, as Duolingo has
  its owl. Moods: glad (today's goal met), waiting (not yet), curious (begun), cheer (the celebration), asleep (no
  streak; grey). The blush on its cheeks is the first flame's heart. It sways and blinks now and then, and speaks in
  one line on Home under the title, in a bubble that opens the streak. It stands on the streak page, rises in the
  celebration and greets an empty page (`Empty` without its own picture). Never in a list, never more than once a
  screen; the small streak flames (Home's badge, friends) stay plain.
- **Shelves are wood.** Covers stand on planks seen from the front: a lit top edge, the plank's face and a shadow under
  it (`PLANK`, `C.plankLip`, `C.plankShade`), in every row and grid of covers, the streak's bookcase and the empty
  diary; covers have a spine down their left edge.
- **The ink tab bar:** one ink pill, a name under every icon; the open tab's icon sits in a near-white capsule
  (the same near-white as a chosen chip at night), and no tab moves. Search is in the tabs, not the bar.
- **A bookmark ribbon** drops onto a cover when the book goes on a shelf.
- **Three books for three shelves.** Putting a book on a shelf opens a sheet where Want to read, Reading now and Read
  it stand as three cloth-bound books of different heights on a plank; they rise in one by one, and the chosen one
  lifts and turns ink with its mark in the flame's orange. Search's add button springs into that shelf's mark.
- **Continue** cards take the book's colour, with a white bar that fills as the card arrives; the three shelves on
  Home are counters in the serif with the newest covers peeking over their foot; an empty diary is three blank spines
  leaning on a plank and "What are you reading?".
- **Progress** is a big serif percent and a bar the reader drags (or a page number typed); reaching the end moves the
  book to Read and opens "You finished it": five stars in halves that spring as they fill, a word for the rating ("I
  really liked it"), the review in the serif, and the days it was started and finished.
- **Quotes are slips of paper:** warm paper (`C.paper`), a thread of the book's colour down the left edge, a big
  opening mark in that colour, the line in the serif and the reader's note in italic. A quote is written straight onto
  its slip. On the Quotes tab the books' covers along the top narrow the list to one book.
- **The reader** keeps out of the way: four pages (Paper, Sepia, Night, Black), the chapter above and "min left in
  chapter" and the percent below in quiet type; a tap in the middle brings round buttons in the page's colours, the
  place slider and Contents and Type and page sheets in the page's colours too. What is chosen there is marked in the
  page's ink, never the flame's orange. A selected line offers "Highlight" (a black pill with a dot of the colour used last): the line is drawn in
  that colour on the page and goes onto a slip in Quotes, and a bar opens on it in the page's colours with five colour
  dots (the chosen one ringed in ink), Note and Remove; a tap on a highlight opens the same bar. Highlight colours
  (yellow, green, blue, pink, orange) are the reader's own ink, like a highlighter pen: they appear only on the page,
  in that bar, as a thin thread in Contents' Highlights tab and as dots on a highlight's quote page, never elsewhere in
  the interface. The slip in Quotes keeps the book's colour; a selected word or short phrase also offers
  "Look up", a sheet in the page's colours: the word in the serif, its pronunciation, each part of speech with numbered
  senses, an example in italic, a few other words for it, and the source and licence at the foot. A long press that
  lands between words takes the nearest one. Android's own selection menu (Share, Web search) never shows. A ribbon
  among the round buttons marks the page (outlined, then solid), and a small solid ribbon sits at the right of the
  chapter line while the page holds one; Contents has a second tab, Bookmarks, each with its chapter, percent and
  first words. Time left is in the reader's own pace once they have read for five minutes.
- **Designed covers** for books and podcast artwork that have none: a strong colour, one shape, a title band.
- **On air:** a chart's number one is a big card in its colour with the flame; the rest rank in the serif, the top
  three in the flame's orange; Follow is a plus that springs into a tick.

## Motion

Quick and quiet, as the best single-purpose apps are. Covers and cards sink under the finger in 100 ms and come back
without a wobble; choices give a light haptic tick. Pages open with the phone's own transition, all alike (the reader
fades in, searches fade over, the player rises); tabs switch at once. Sheets slide up over a page that dims. Pages
opened many times a day are simply there; sections rise into place (50 ms apart) only on occasions: the welcome, a
recap, a streak. Springs settle without bouncing, except a little on the reader's own acts (a rating's stars, a book
landing on a shelf, Follow). Progress bars flow. A turned page in the reader slides over in 300 ms. All of it follows reduce motion. The web preview skips the rise (it
leaves stale layers there).

## Don't

Emoji, gradient text, glows, eyebrow labels above headings, colour that doesn't come from a book or the flame,
see-through bars over text, browser-default controls.
