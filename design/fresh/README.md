# Fresh directions (stage 3, round 2)

Inigo found Endpapers short of the premium bar on covers, colour, type and layout, and asked to start fresh
(2026-12-02). Three directions, each with its own cover system for books with no art:

- `A.html`: Paperback. Bold flat colour, one big geometric shape per cover, Bricolage Grotesque, black buttons.
- `B.html`: Clothbound. Book cloth, foil title, ruled frame and ornament; Instrument Serif, hairlines, one vermilion.
- `C.html`: Picture book. One drawn object per book on its own colour; pages take the book's colour; Plus Jakarta Sans.
- `D.html`: From the references (Mobbin: Apple Books, Blinkist, Headway, Audible). Covers lead and lend their colour; the
  interface is black, white and grey; big serif titles; floating pill tab bar with round search; the flame orange only for
  the streak and the day's ring; Paperback covers for books without art.

Open the HTML in a browser (fonts load from Google Fonts), or render with `node shot.js A B C` (Playwright).
Book data is real public-domain and nationalised titles; reading progress is demonstration data.
- `E.html`: Your own libraries in direction D: Library with a chip per source (the free library, Kavita,
  Audiobookshelf), the "Add a library" sheet, and Podcasts. Podcast names are demonstration data.
- `F.html`: Warm and bold (2026-12-10), after Inigo found D and three later sketches too common and picked 18 reading,
  audiobook and podcast designs on Dribbble. Covers big; warm paper by day and a warm near-black stage for listening;
  the flame's orange for everything pressable; bright colour blocks for collections, podcast genres and quotes;
  Newsreader titles with an orange italic word; a sound wave to scrub. Uses the app's own fonts, Solar icons and
  bundled covers, so open it through the `design` server in `.claude/launch.json`, not as a file.
- `F-built.png`: F as built (What's new 8), from the emulator: day on top (Home, Library, Podcasts, Quotes), night
  below (Home, Podcasts, Quotes, the player).
- `F-built-2.png`: the second round: a book's page by day and at night, the streak page by day and at night, and the
  reader's bars.
