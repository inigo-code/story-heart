# Story Heart design

**Warm and bold**, built 2026-12-10 (`design/fresh/F.html`, `F.png`). Inigo found the black, white and grey look
(direction D, from Apple Books, Blinkist, Headway and Audible; built 2026-12-02) too common, turned down three more
sketches, and picked 18 reading, audiobook and podcast designs on Dribbble (5, 7, 12, 13, 14, 15, 18, 19, 24, 26, 27,
28, 30, 31, 33, 34, 35, 36 on the board of 36). This is what they share, in Story Heart's own words. Code tokens live in
`src/ui/theme.ts`; change both together.

## The idea

Covers are the heroes, shown big. Warm paper by day and a warm near-black stage for listening. One orange, the streak
flame's, for everything you can press. Bright colour blocks for collections, podcast genres and kept quotes. Big serif
titles with one orange italic word. A sound wave to scrub. Bold and warm, never grey.

## Colour

| Name | Light | Dark | Use |
| --- | --- | --- | --- |
| Ink / Ink 2 / Mute | `#1C1712` / `#6F665C` / `#716659` | `#F6EFE6` / `#B3A595` / `#9C8F80` | Text, chosen chips |
| Page / Band / Card | `#FBF6EE` / `#F4ECE0` / `#FFFFFF` | `#15110D` / `#1E1813` / `#241D17` | Warm paper, soft bands, cards |
| Line / Outline / Press | `#ECE3D5` / `#E0D3C0` / `#EFE5D6` | `#2E261F` / `#3D332A` / `#2E261F` | Hairlines, outlined controls, pressed |
| On ink | `#FBF6EE` | `#15110D` | Type on an ink chip |
| Deep | `#1C1712` | `#2A221B` | What stays dark at night too: the tab bar, mini player, toast |
| Flame | `#FF6B2C` | `#FF6B2C` | Everything you can press (buttons, play, the open tab), progress, the streak |
| On flame | `#1C1712` | `#1C1712` | Type and icons on the flame (white on orange is too faint) |
| Stage / Stage 2 | `#15110D` / `#241D17` | `#0F0C09` / `#241D17` | Listening and the hero card: the player, Continue |
| Cream / Cream 2 | `#F6EFE6` / `#B3A595` | the same | Type on the stage |
| White | `#FFFFFF` | `#FFFFFF` | Type on a book's colour or a picture |

The colour blocks (`BLOCKS`): sunflower `#FFC93C`, tomato `#FF5A3C`, cobalt `#2F5BEA` (cream type), lilac `#CDB9FF`,
mint `#8FE3B5`, pink `#FFB8CB`, each with near-black type unless noted. They ground collections, podcast genres and
kept quotes, never text panels or buttons.

Rules:
- **Continue with Google** (Account) is the one button in another's colours: Google's rules allow only its own, light and
  dark. Its size, pill shape and type are `Button`'s, and "or use your email" follows between two hairlines.
- **Orange means press.** A filled button, the play button, the open tab, the way on in a card: orange with
  near-black type. Chosen chips are ink. Progress and the streak are orange too.
- **Covers carry their own colour.** A book's page still takes the cover's colour (`tintOf`); tab pages don't (the
  wash of the book being read, `BookGlow`, went with this look).
- No gradients on text, no purple, no emoji. Bars over scrolling content are solid; the floating tab bar stands on the
  page's own colour rising from the foot of the screen.

### Dark

Same as the phone by default, or always light or dark (You > Look > Appearance; a change restarts the app, as the
colours are set when it starts: `SCHEME`, `DARK` and `C` in `src/ui/theme.ts`). The same warmth at night: the page a
warm near black, lifted surfaces a step lighter. The reader's page follows the app (Paper by day, Night when the app
is dark) until the reader picks a theme.

## Type

Static cuts per weight (`tools/fonts/make_fonts.py`); never set `fontWeight`.
- **Newsreader** (serif): page titles at 40 (Display), a tab's title in two parts with the second in the flame's
  italic (`TabPage`'s `headline`: "Free to *read.*", "Lines you *kept.*"), section heads at 23 and book titles at 27 (Title), quotes and
  reading text (Regular, Italic).
- **Inter**: the interface (Regular, Medium, SemiBold, Bold; Display for numbers).
- **Bricolage Grotesque** and **DM Sans**: the designed covers' titles and authors, and the hero cards' titles.
- **Thirteen steps:** 11.5, 13, 14, 15, 16, 18, 20, 23, 27, 32, 40, 48, 56. Most text takes a role (`T v="…"`): small 11.5,
  meta 13, control 14 (chips, small buttons), body and label 15, card titles and fields 16, reading 18, sections and
  numbers 23, titles 27, display 40. Lint warns at any other size. Only drawings go past it (the streak's number,
  covers, shared pictures).
- **Noto Sans Tamil** and **Noto Serif Tamil** are the Tamil partners, chosen by script (`fontFor`), with lines 1.3 times
  taller. Tamil never clips at 200%.

## Covers

- The classics wear a painting (Standard Ebooks' covers, `tools/library/make_covers.py`): one family, the title on a dark
  band, each painting named on its book's page. While one loads, its place holds the painting's own colour; the page,
  player and quotes around a book take that colour (`refTint`, `toneOf`). No nudes, and never one cover on several
  volumes of a set. LibriVox's covers were looked at and turned down (homemade, square, every style).
- Real cover art when a book has it; when it hasn't, or the art can't load, a **designed cover** like a new paperback:
  one strong colour, one big shape (arches, rings, bolt, sun, stripes, dots, waves, petals, grid), a big title and the
  author in small capitals. Catalogue books have chosen ones; any other book gets one from its title (`artFor`), the
  same every time.
- Every cover has a spine shade and a book's shadow; the title is never broken mid-word.

## Layout and components

- Page: a big serif title at the top left (`TabPage`), round 40dp header buttons (`RoundButton`, white with a hairline,
  or soft glass on a coloured page; the reader passes its page's own colours as `tone`), side gutter 22.
- Tab bar: a floating ink pill with five equal places (Home, Library, Articles, Podcasts, Quotes), each an icon with its name
  under it. The open tab sits in an orange capsule, its filled icon and name in near-black; every tab keeps its place,
  so nothing moves between tabs. No search in the bar: Library, Podcasts and Quotes each have their own. You sits behind the round button at the top of Home, and Settings behind the gear at the top of You.
- Corners (`R`): 6 thumbnails, 10 small tiles, 14 fields, 18 cards, 22 wide cards, 26 sheets, 36 a page's coloured panel;
  buttons, bars and rounds are pills.
- Sections: serif head with a chevron when it opens more, an optional grey line under it; some sit on the soft band.
- **Cards** (tiles, grouped rows, info boxes, empty states) are one surface: `C.card` with a 1 px `C.line` edge, white
  with a warm edge by day and a step lighter at night, as Home's streak card. The band is only for whole-width section
  bands and quiet fills (search fields, chips, rails, icon wells), never a card: on the page it differed by about 7%
  and the cards read as faint (Inigo, 2026-12-18).
- **Order on a page:** what there is to see comes first, the settings for it last (Downloads' new-episode settings
  after the episodes; the goal's books before changing it; the streak's month before its badges; on You nothing to
  set at all: Settings is its own page, behind the gear and at the foot of You, 2026-12-22).
- Covers in rows run off the right edge, each standing on a shelf plank. Nothing is drawn over a cover (real covers
  print their title anywhere): an audiobook shows headphones before the author's name under it.
- Sliders: one `Track` (`src/ui/track.tsx`), an ink rail with a knob that glides to where it is let go; the progress
  page and the reader's place slider (in the page's colours) both use it.
- Text never sits in a fixed height: chips, pills, fields, rows and cards take `minHeight`, so they grow with the
  phone's text size up to 200% (Tamil included). Only the tab bar (icons
  and names) and the player's tool names hold their size, as their places can't grow.
- Hero cards: today's free book is a wide card in the book's colour, the cover tipped
  or standing on the right, a white "Read free" pill and a glass listen button.
- Collections: white cards with the books stacked on the right (Apple Books' "More to Explore").
- Icons: Solar (480 Design), Linear at rest and Bold when chosen or filled, each in one tone. (The Duotone sets were
  tried: their half-strength parts read as a play button half lit, so they went.) A new icon name goes into `MAP` in
  `tools/fonts/make_icon_fonts.py`.
- Chips: outlined with an icon, ink with a check when chosen. Buttons: orange pills with near-black type (52, 40
  small), white on colour, glass on colour, outlined in ink. An orange button that can't be pressed yet loses its orange:
  the pressed tone with Ink 2 type, so its name can still be read.
- Book page: a soft panel in the cover's colour at the top with the cover standing half out of it, the serif title with
  its last word in the flame's italic, the author with a chevron, up to three facts in serif numbers (parts, hours, year),
  then Read free and Listen side by side, the first line, About, the facts and more books, all on the page's own ground.
- Fields (`Field`): the name above in Ink 2, always in sight; the empty field may hold a short hint ("If you like").
- Rows (`Row`): in a `Group` they sit in from its edge; on a bare page their icons start on the page's text edge.
- Loading: the shape of what is coming (`Shimmer`), never a bare spinner on an empty page. A spinner is for a button or
  a row already there.
- Long lists (`Page`'s `list`) draw only the rows near the screen.
- Onboarding (Headway): a fan of covers on the band, one sentence, then one question a screen with big answers.

## Story Heart's own signatures

The reference apps are lessons, never templates (Inigo, 2026-12-02: "Don't copy things as it is from the reference
apps, build your own version of it and don't fail to be creative"). What is Story Heart's alone:
- **First lines.** Home's hero is "Today's first line": only a free book's opening sentence, and "Which book is it?";
  Reveal swings the cover in. Every book page shows its first line in italic on the book's colour.
- **A shelf of days.** The streak is books, not fire: the celebration is reading by lamplight (a book opens and turns
  its pages, the story flame rises from its gutter, "Day 4" in the serif, and the day drops onto this week's shelf as a
  spine). The streak page is a bookcase calendar: each week a shelf, each day read a spine, taller for longer.
- **The icon** is the book that sounds: an open book with cream pages and a deep burnt cover, and rising from it a
  sound wave whose bars make a heart in the flame's orange (the app's one orange; rose until 2026-12-10), on warm
  near-black (`scripts/make-icons.mjs`, chosen 2026-12-04). The splash shows it in a dark round on the page's own
  colour (`#FBF6EE` by day, `#15110D` at night).
- **The story flame** was the first icon; it stays the streak's flame everywhere.
  It never stands for the app: a Recap, a shared line and the lock screen carry the mark's own small tile (`ui/mark.tsx`).
  A Recap of a quiet month is a warm dark card with Sudar asleep in both looks, never an unlit grey flame.
- **Sudar** (`src/ui/sudar.tsx`) is Story Heart's companion, as Duolingo has its owl: since 2026-12-18 a nine-tailed
  fox kit of flame named சுடர், the flame of a lamp, for reading by lamplight in Tamil and English alike. It was Ember
  before, the flame with a face (2026-12-05), then a fox in code and in 3D, which Inigo found amateurish and not cute;
  he asked for the painted chibi style of his reference sheet, a nine-tailed fox, a name, touch, and the app's colours
  only. Painted (the painting and its parts: see `tools/sudar`), in the app's orange with cream, dark socks and ear
  tips, gold in its eyes and flames; no purple, no pink. Painted in Canva's AI
  (design `DAHeCgxEzbI`), enlarged 4x with Real-ESRGAN's anime model, kept at 2048 px in `design/sudar/masters`; its oranges are turned 6 deg toward `C.flame` when the app's pictures
  are made (the painting is 12 deg yellower; Inigo, 2026-12-18);
  Inigo turned down a flat, outline-free redraw (2026-12-18) and kept the painting. Layers: a pose, the head flame
  (it shows the feeling), and the tails, which rise from the hips and curl up, two paintings alternating (a wide fan
  that looked like wings was turned down). Each mood is a pose and a flame: glad (wave, joy), waiting (sit, calm),
  curious (read), cheer (leap), proud (a badge or a new tail, which grows in), love (hug), listen, sad, giggle (a tap),
  asleep (curled up; a reader who hasn't begun), out (a smoking head: only when a streak has gone out). Never in a list, never more than once a
  screen; the small streak flames (Home's badge, friends) stay plain. The head flame sits on the crown's tuft between
  the ears (its anchors were on the right ear's base until 2026-12-18). The smoke of a streak gone out is a layer of its
  own (lifted off the painting by `tools/sudar/make.py`): it sways where it leaves the tuft and puffs drift up and thin
  away, for as long as it shows (Inigo: "The smoke on the sudar's head is not moving"). On Home's streak card he is
  large (148), beside the count and what he says (Inigo: "Sudar is very small on the home screen"). Touched (Inigo: "User
  interaction with sudar animation is very bad"), he squashes as the finger lands, leans after it as it moves, and let
  go he springs up stretched, lands squashed with a wobble, tails wagging and flame flaring, with a landing tick; his
  laughing face comes in at the top of the hop with no fade, at his own size and standing where he stood, kept loaded
  so it never flashes blank; stroked rather than tapped he wriggles and laughs without the hop. Once the reader is
  back (Inigo: "when the user gets active again or hit the daily goal, the smokey head should light up again flamey
  with an animation"), each place that can show the smoke (Home, the streak page, the goal's celebration; `place` on
  `Sudar`) lights him again once, the next time it shows him lit after the smoke was seen anywhere (`sudar-out` in the
  kv-store lists the places still owed): the smoke for a second, an ember glowing up at his tuft, then at once his lit
  pose with the flame springing up from nothing in a flare, the body crouching and springing, sparks and a tick; in
  the celebration his hops come after. The streak page shows him curious, lit, once there is reading today.
- **Sudar grows, the weeks count, the badges stay** (`src/lib/growth.ts`, all worked out from the days read and the
  diary, so nothing new is kept or synced):
  - *Tails.* Sudar starts with one tail and grows another as reading days add up (days the daily goal was met, in
    all, not only in a row): at 3, 7, 15, 30, 60, 100, 200 and 365 days. Nine tails take a year of reading days, as the
    legend's fox takes centuries. A tail once grown is never lost (`progress.ts` keeps the most there have been). The
    celebration shows a new tail growing; tapped, Sudar says how far the next one is.
  - *Days in a row:* the streak, as before.
  - *Weeks in a row:* a week (Monday to Sunday) counts once the daily goal is met on three of its days, and the run
    carries on through the open week as the streak does through today. It gives a reader who can't read every day a
    run of their own; the streak page says what this week still needs.
  - *Badges are things from a reader's world* (2026-12-22). Metal medallions (rejected four times), flat badges with
    Sudar and laurel shields all came before; of the shields Inigo said "Badges are not attractive". What was dull was that
    every badge was the same shape with another number on it. Now each of the 40 is its own small object, and a family
    grows as Sudar does: a matchlight becomes a candle, a clay lamp, a lantern, up to a crown of flame (days in a row);
    a sprout becomes a blossom tree (weeks); one book becomes a castle of books; headphones a gold record; a pencil a
    treasure chest. The sixth family is surprises (`SPECIAL` in `growth.ts`): a two hour day, a first friend, a book read
    again, books in two languages, ten reviews, 500 pages, five picture books, the year's goal.
    Solid, glossy, softly lit from the top left on a coloured tile, in the app's own colours, path traced
    (`tools/badges/studio`). One not yet won is the same object in plain clay, so it's a thing to look forward to and
    never a grey ghost.
    The rims are painted, never metal (2026-12-24, after Bosco on Watch Heart's 3D and Inigo's "Make everything fit, no
    clashes"): clay, paper, sunflower, flame, then ink with sunflower studs. Polished chrome was the one thing on the app's
    paper, wood and book cloth that shone, and it took the eye from the object. The objects are the ones Inigo approved.
  - *Where they are:* on planks, three to a shelf, like the books (`BadgeShelf`). The Badges page (`badges`) opens with the
    reader's title (New reader to Legend of the library, by how many are won), then "Closest to you", then every family.
    The streak page shows the latest three and the next one. On a profile (yours or a friend's) they stand in a case
    (`BadgeCase`): dark in both looks, a lamp behind each one won, dark wood under them, names below, never overlapping. A tap picks a badge up (`openBadge`): it spins, tilts
    under the finger, and says when it was won, or what's left. Up to three can be worn on the profile.
  - *Won once, kept:* the growing families are worked out from the diary, so a run that ends keeps what it won. A surprise is
    kept the day it's won (`src/lib/badges.ts`). Away from the streak they're shown as they're won, never over a book or
    the player; a crowd arriving with a diary is told of in one line.
- **Favourites** (`favs.ts`, `ui/favs.tsx`): four books, six authors, four podcasts and a line, chosen by hand and shown on You
  and on a friend's page. Books stand on a plank, authors are round photos (letters without one), the line is a quote.
- **Friends can say something** (needs `supabase/friends3.sql`; until it's on the server none of this is drawn):
  comments on a book are for all of its reader's friends, and the page says who reads them; a private word keeps its own
  page (`thread`). A cheer is one tap, said once. People you may know shows only friends of friends who switched "Can be
  found" on, and a "Not now" is never told to the one who asked.
- **Shelves are wood.** Covers stand on planks seen from the front: a lit top edge, the plank's face and a shadow under
  it (`PLANK`, `C.plankLip`, `C.plankShade`), in every row and grid of covers, the streak's bookcase and the empty
  diary; covers have a spine down their left edge.
- **The ink tab bar:** one ink pill, a name under every icon; the open tab sits in an orange capsule, and no tab
  moves. Search is in the tabs, not the bar.
- **A bookmark ribbon** slips out from between the pages at the book's foot when it goes on a shelf, hanging below the
  cover and never over it.
- **Three books for three shelves.** Putting a book on a shelf opens a sheet where Want to read, Reading now and Read
  it stand as three cloth-bound books of different heights on a plank; they rise in one by one, and the chosen one
  lifts and turns ink with its mark in the flame's orange. Search's add button springs into that shelf's mark.
- **Continue** is Home's hero: the cover big on the stage, the title in the serif, an orange bar that fills as the
  card arrives and an orange Continue. Under it the streak card: Sudar, the days in a row in big numerals and this
  week's minutes as orange bars, then Up next (the Want to read covers); the three shelves on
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
- **The home-screen widget** is Continue made small: the dark stage by day and at night, the cover at full height on the left, the title in the serif, an
  orange bar with how far, and Sudar standing on it beside his words on the streak. Smaller, it keeps the cover, Sudar, the title and the bar. With nothing being
  read Sudar stands larger, or sleeps over "Read to wake Sudar". Nothing on it moves or asks to be pressed: the whole card opens the book.
- **A comic's cover made here** (strips and Sundays that never had one): one panel filling the top, and the cream band with the series' name in the display serif and its number in brown.
- **Designed covers** for books and podcast artwork that have none: a strong colour, one shape, a title band.
- **On air:** a chart's number one is a big card in its colour with the flame; the rest rank in the serif, the top
  three in the flame's orange; Follow is a plus that springs into a tick.

## Motion

Quick and quiet in the everyday, with a few signature moves where warm and bold wants life (the apps Inigo picked
all have them). Covers and cards sink under the finger in 100 ms and come back without a wobble; choices give a light
haptic tick. Pages open with the phone's own transition (the reader fades in, searches fade over, the player rises).
Sheets slide up over a page that dims. Pages opened many times a day are simply there; sections rise into place (50 ms
apart) only on occasions: the welcome, a recap, a streak, a book's page. Springs settle without bouncing, except a
little on the reader's own acts (a rating's stars, a book landing on a shelf, Follow) and the signatures below.
Progress bars flow. A turned page in the reader slides over in 300 ms. All of it follows reduce motion. The web
preview skips the rise (it leaves stale layers there).

The signatures:

- **The tab capsule slides** to the tab tapped, a 260 ms spring with a little give (one solid orange capsule under the
  bar's five places; it never changes size).
- **A book's cover grows into its page:** the page fades in (220 ms) while the cover rises from smaller and below and
  settles with a small bounce (`Grow`, started as the page's transition begins); the title, numbers and buttons rise
  after it.
- **The player's playhead is alive:** three cream bars on it bounce out of step while sound plays (`LiveBar` in
  `track.tsx`); the wave itself stays still, so nothing else works every frame.
- **The streak counts:** Home's streak card counts up and its week's bars grow from their feet once per launch,
  after the splash has gone (`growUp`); the streak page counts its number up and pops each day read this week in turn
  (`popIn`). Home's week runs Monday to Sunday, as the streak page's does, its spines standing on a shelf line: a
  day missed is a low stub, a day to come bare shelf (so a quiet week still reads as a shelf waiting).
- **Colour cards fan out** under the finger: their covers spread and the middle one lifts, and gather when let go
  (`FanCover` in `books.tsx`).
- **The book is a book:** on a book's page the cover has its thickness, the page edges on one side and the spine in
  its own deep colour on the other (`Book3D`). It arrives turned to show its pages and settles face on with a little
  give; drag it sideways and it turns in the hand, harder the further it goes, and springs back when let go. Each face
  turns about the edge it shares with the cover, so they meet exactly on Android.
- **Today's first line is a book face down:** its back, a question mark where the title will be; Reveal turns it over
  in 3D, lifted a little at the turn as a hand turns a book.
- **Sudar answers a touch** (see the signatures above).
- **A purchase is thanked with a small scene** (`ui/purchase.tsx`), on the lamplit night in either look, one for each
  thing sold: Monthly, a moon that waxes to full; Yearly, a tree through its seasons; Once, a gold heart sealed on a
  book; Supporter, a clay lamp lit by Sudar's spark; Patron, a brass lamp's five flames, one by one; Grand Patron, all
  fifteen of the great lamp in a cascade, with gold falling; a chai, poured, its steam a heart. The page's light grows
  with the scene, the words come after it, and the button is there from the start. The objects are the badges' family,
  from the same studio. With motion turned down each shows its finished picture at once.

## Don't

Emoji, gradient text, eyebrow labels above headings, cool greys, colour beyond the books, the flame and the blocks,
see-through bars over text, browser-default controls, white type on orange.
