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
- The interface never adds colour of its own beyond the flame. No gradients on text, no glows, no purple.
- Bars over scrolling content are solid (the book page's top bar is in the book's colour).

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
  or soft glass on a coloured page), side gutter 22.
- Tab bar: a floating white pill with four tabs (Home, Library, Podcasts, Quotes), the open one in a grey capsule with a
  filled icon, and search as its own round button beside it. Profile and settings sit behind the round button at the
  top of Home.
- Sections: serif head with a chevron when it opens more, an optional grey line under it; some sit on the soft band.
- Covers in rows run off the right edge, each with an outlined FREE tag and a headphones mark for an audiobook.
- Hero cards: today's free book and the library's featured books are wide cards in the book's colour, the cover tipped
  or standing on the right, a white "Read free" pill and a glass listen button.
- Collections: white cards with the books stacked on the right (Apple Books' "More to Explore").
- Chips: outlined with an icon, black with a check when chosen. Buttons: black pills (52, 40 small), white on colour,
  glass on colour, outlined.
- Book page (Apple Books): the page in the cover's colour, the cover, serif title, author with a chevron, a "Book" card
  with Save and Read free, an "Audiobook" or "Read aloud" card, then a white sheet with About, the facts and more books.
- Onboarding (Headway): a fan of covers on the band, one sentence, then one question a screen with big answers.

## Motion

Covers and cards sink a little under the finger and spring back; sections rise into place once, 70 ms apart; choices
give a light haptic tick. All of it follows reduce motion. The web preview skips the rise (it leaves stale layers there).

## Don't

Emoji, gradient text, glows, eyebrow labels above headings, colour that doesn't come from a book or the flame,
see-through bars over text, browser-default controls.
