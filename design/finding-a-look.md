# Finding an app's look: the Heart Apps way

How to choose a design style for any Heart App: from where to look, through a numbered board of real designs, to
your own screens. This file holds no app's colours or fonts. Each app ends up with its own look, chosen the same way.

Story Heart's redesign (December 2026) is the worked example. It shows what was done, not what to copy. Its own result
is in Story Heart's `DESIGN.md`.

---

## 1. When to start

Start when the app looks right but common, like many other apps. For Story Heart, Inigo put it in one line: "it
looks like a common app." Write the problem down in one line first. That line is what every round is checked
against.

---

## 2. The sources

Use all you can reach. Each one shows something the others miss. Mobbin and Uizze need a connector (Mobbin is
paid). **When either is missing, use the free sources in their place** (the second table): the look can be found
from free sources alone.

| Source | How to reach it | What it's good for | How Story Heart used it |
| --- | --- | --- | --- |
| **Mobbin** | Connector (Inigo connects it) | Real, shipped apps, screen by screen and flow by flow. Shows how the best apps in the field are built. | Round 2: Apple Books, Blinkist, Headway and Audible. They gave the structure (Home, book page, streak, onboarding). |
| **Uizze** | Connector (`find_ui_references`, `get_ui_flow`) | Real apps found by kind, with whole flows. | Reading and audio apps. They mostly looked like the app already did, which showed why it felt common. One editorial site (Muuto) stood out. |
| **Dribbble** | Browser: tag pages such as `dribbble.com/tags/free-app`, plus searches for the app's kind | Concept designs: bold ideas, colour, type. They are not tested apps. | About 200 reading, audiobook and podcast shots, narrowed to a numbered board of 36. Inigo picked 18, and the look came from those. |
| **Threads, #designthreads, Top tab** | Browser. Inigo signs in himself; Claude never does. | What designers save and like right now: trends, type pairings, colour, characters. | Habit characters, print-style layouts, rich colour, tactile controls. They fed round 3. |
| **Google Play** | Browser: search the app's category | What the field's icons already look like, so a new icon doesn't repeat them. | About 200 icons searched. Six audiobook apps already put a book in headphones, and several are orange tiles with sound waves. |
| **Awesome DESIGN.md** | `Projects\Reference\awesome-design-md` (84 DESIGN.md files from real sites) | How real products write down a design system, as a model for the app's own `DESIGN.md`. | Ready to use for writing up the result. |
| **Google Fonts, icon sets** | Web | Type and icons once the look is chosen. Pick open licences only (OFL, MIT). | Newsreader, Inter, Bricolage Grotesque and DM Sans, plus Noto Tamil. Icons: Solar. |
| **No references at all** | Claude's own ideas | A fresh round when the references pull everything towards the same answer. | Icon round 12 used no references, and it is the icon now. |

**Free sources, for when Mobbin or Uizze aren't there.** Mobbin and Uizze show shipped apps screen by screen. These
give the same view for free:

| Free source | How to reach it | What it stands in for |
| --- | --- | --- |
| **Google Play and the App Store listings** | Browser: the top five to ten apps of the kind, and their screenshots | Mobbin's shipped screens (store screenshots are the apps' own best screens) |
| **The apps themselves** | Install the top three to five on the emulator, use them, and take screenshots | Mobbin's flows: Home, a detail page, the main task, onboarding |
| **Behance** | Browser: case studies of apps of the kind | Uizze's whole flows, with the designer's reasons |
| **Pinterest** | Browser: boards for the app's kind and mood | More concepts and moods, like Dribbble |
| **Figma Community** | Browser: free UI kits of the kind | How screens and components fit together |
| **Dribbble, Threads, Google Play icons, Awesome DESIGN.md, Google Fonts** | As in the table above | All free already |

Screenshots of other apps are for looking at only. They never go into the app, its site or its store listing.

A warning from Dribbble: much of a shot's "wow" comes from the poster around the phone (giant type, a coloured
backdrop), not from the app screen itself. Judge the screen.

Keep everything as reference only. These are other designers' work. They teach a feel, and the app's own screens
are drawn new.

---

## 3. The steps

### Step 1: Gather widely

Collect about 200 designs from the sources above, limited to apps of the same kind (for Story Heart: reading,
audiobook and podcast apps). Save full-size images, not thumbnails: open each shot's own page.

### Step 2: Narrow to a numbered board of about 36

- Keep the strongest: the most liked or saved, and the ones with a clear idea.
- Keep variety, so that every direction gets a fair chance.
- Drop shots that are only a poster, and drop near-duplicates.
- **Group them into about four looks of around nine each, and number them straight through** (1 to 36, never a new 1
  per group). Story Heart's groups were:

  | Numbers | Look |
  | --- | --- |
  | 1–9 | Bold and graphic |
  | 10–16 | Dark and moody |
  | 17–26 | Warm and bookish |
  | 27–36 | Colourful and playful |

- Lay them out as one HTML page: a grid, a big number on each card, a heading for each group, and the source under
  each card. Open it in the Browser pane so Inigo can scroll it, and say how to get it back if the tab is reloaded.

### Step 3: Ask for numbers

Ask one question: **"Which numbers do you like, and what is it about them: the colour, the type, the layout or the
mood?"** Inigo answers with a list. Story Heart's was:

> 5, 7, 12, 13, 14, 15, 18, 19, 24, 26, 27, 28, 30, 31, 33, 34, 35, 36

That is 18 of 36, from all four groups. A pick across groups is normal: the look is what the picks share, not one
group.

### Step 4: Read the picks

Open every pick full size and note it against the same few points:

| Point | What to note |
| --- | --- |
| Colour temperature | Warm, cool or neutral. Paper, white or dark. |
| Accent | How many accent colours there are, and what they are used for. |
| Colour blocks | Are flat bright blocks used, and where? |
| Type | Serif or sans for titles, how big they are, italic, mixes. |
| Imagery | Covers or photos big or small, and what they stand on. |
| Layout | Density, cards, rows, one big thing per screen. |
| Controls | Pills, round buttons, tab bar style, special controls such as a wave to scrub. |
| Mood | One word. |

Count across all the picks. **Whatever more than half share becomes a rule.** What only a few share becomes an
option or a signature. Name the look in two or three words. Story Heart's picks shared these, and the name became
"warm and bold":

- warm orange or amber on dark or cream
- big bold titles
- covers shown big
- bright colour blocks
- one loud colour for what you press
- a sound wave to scrub

Then list what the new look breaks in the current `DESIGN.md`. For Story Heart it broke the rule of "black, white
and grey". That list goes to Inigo with the board.

### Step 5: Draw the app's own screens in the look

- Draw them as one HTML board (`design/fresh/<letter>.html`), using the app's real fonts, icons and content (for
  covers, posters and names, use demo data and public-domain works).
- Cover the screens people see most: Home, the main lists, a detail page, the "doing" screen (reader, player,
  editor), and any habit or streak screen. Story Heart drew eight.
- Render it to a PNG with headless Edge or Chrome and look at it before showing it. Fix overlaps and anything
  that doesn't fit.
- Add each app's own signatures (section 5), so the result is not any of the references.
- Show the picture and the page. Ask one question: build it, or change something first?

### Step 6: Build it in order

1. Rewrite `DESIGN.md` for the new look first, so the rules lead the code.
2. Tokens: colours (light and dark), type, radii and spacing, in one theme file. Screens never hold a colour of their
   own.
3. Build Home, check it on the emulator and send a screenshot before going on.
4. Then the tab bar, the detail page, the doing screen, and the rest.
5. Check day and night, and at 100% and 200% text size. Save the proof shots next to the board
   (`<letter>-built.png`).

### Step 7: Ship it everywhere

- What's new lines.
- New screenshots from demo data: README, the app's site, the Heart Apps home page card, F-Droid and Play.
- The feature graphic.
- The icon, if the look changes it.

---

## 4. When a round is turned down

That is normal, and it is useful: each "no" narrows what's wanted. Story Heart's rounds:

| Round | What it was | Sources | Result |
| --- | --- | --- | --- |
| 1 | Endpapers, Name label, Reading line | Claude's own ideas | "Short of the premium bar" |
| 2 | D: shipped apps' structure, black, white and grey | Mobbin | Built, then later found too common |
| 3 | A paper and ink, B grainy glow, C a character's world: Home, then four more screens each | Dribbble, Uizze, Threads trends | "Not liking the three" |
| 4 | Numbered board of 36 real designs, 18 picked | Dribbble (about 200 narrowed to 36) | The picks' shared traits became F, built |

The lesson: Claude's own sketches drawn from trends (round 3) missed. A board of real designs that Inigo picked by
number hit at once. **Go to the numbered board early.** Draw directions only after the picks.

When Inigo says no without a reason, ask what he does not like: the colour, the type, the layout or the mood. Then
change that and keep the rest.

---

## 5. Keep each app its own

Inigo's rule (2026-12-02): "Don't copy things as it is from the reference apps, build your own version of it and
don't fail to be creative." Before drawing, decide for the app:

1. **The accent**, taken from the app's icon.
2. **The hero** on Home: the one thing the person picks up again.
3. **A material or metaphor** from the app's own world (for Story Heart: wooden shelves and paper slips).
4. **A companion or mascot**, or none.
5. **One or two signature moves** in motion.
6. **Its voice:** how titles read and what the first screen says.

The references set the feel. These six make it this app.

---

## 6. The icon, the same way

1. Search about 200 icons in the app's Play category and note what is taken (Story Heart: books in headphones,
   orange tiles with waves).
2. Draw numbered rounds of three or four ideas each, as one board (`design/icon-ideas/roundN.png`), and ask for a
   number.
3. Show the family: the new icon beside the other Heart Apps' icons.
4. If the rounds keep circling, draw a round with no references.
5. Show the chosen icon on a phone (the launcher, the emulator's app drawer) before making the full set.

Story Heart took 12 rounds. Inigo chose idea 2 of the no-reference round.

---

## 7. Starting it for another app

Ask Claude something like this:

> This app looks common. Find its look the Heart Apps way (Story Heart's `design/finding-a-look.md`): gather about
> 200 designs of <kind of app> from Dribbble, Threads and the other free sources (and Mobbin and Uizze if they're
> connected), make a numbered board of about 36 in four looks, and I'll pick numbers.

What Inigo does: connect Mobbin and Uizze if he wants them (without them, the free sources are used), sign in to
Threads in the Browser pane, and pick numbers.

Checklist:

- [ ] The problem in one line
- [ ] About 200 references of the app's kind, from every source within reach (the free ones at least)
- [ ] A board of about 36, numbered straight through, in about four looks, open in the Browser pane
- [ ] Inigo's numbers, and what he likes about them
- [ ] The traits table, the look's name, and what it breaks in `DESIGN.md`
- [ ] The app's own six decisions (section 5)
- [ ] An HTML board of the app's main screens in the look, rendered and checked
- [ ] Inigo says build
- [ ] `DESIGN.md` rewritten, tokens, Home first, then the rest
- [ ] Day and night, 100% and 200% text, proof shots
- [ ] What's new, screenshots everywhere, feature graphic, icon if needed

---

## 8. Story Heart's files, for reference

| What | Where |
| --- | --- |
| Rounds 1 and 2 | `design/directions/`, `design/fresh/A`–`D.html` and `.png` |
| The built direction and its proof | `design/fresh/F.html`, `F.png`, `F-built.png`, `F-built-2.png` |
| What each round was | `design/fresh/README.md`, `PLAN.md` |
| The icon rounds | `design/icon-ideas/round*.png`, `make_round*.mjs` |
| The result, written down | `DESIGN.md` |
| Why, row by row | `QA.md` row 162 |
