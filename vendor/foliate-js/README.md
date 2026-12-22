# foliate-js (vendored)

The engine inside Story Heart's reader: it opens EPUB, KEPUB, MOBI, AZW3, FB2, FBZ and CBZ and lays them out in pages.

- Source: https://github.com/johnfactotum/foliate-js, commit `78914aef4466eb960965702401634c2cb348e9b1` (2026-05-01).
  The npm package of the same name is someone else's; don't install it.
- Licence: MIT (`LICENSE`), by John Factotum.
- `vendor/zip.js`: zip.js by Gildas Lormeau, BSD-3-Clause. `vendor/fflate.js`: fflate by Arjun Barrett, MIT.
- Changed: `paginator.js`, small edits marked "Story Heart" (the third: a picture a hair wider than its page adds no empty one): a touch has to move 10px before it turns into a page
  swipe, so a finger resting on a word can still select it on a phone. And one larger: with the `ahead` attribute (picture books), the
  sections on either side are drawn beforehand and slide in as the page turns.
- Changed: `tts.js`, one edit marked "Story Heart": a sentence doesn't end at "Mrs.", an initial or "No. 7".
- Copied unchanged: `view.js`, `epub.js`, `epubcfi.js`, `fixed-layout.js`, `overlayer.js`,
  `progress.js`, `mobi.js`, `fb2.js`, `comic-book.js`, `search.js`, `text-walker.js`, `vendor/`.
- Ours: `pdf.js` is a stub: PDFs open in Story Heart's own page viewer (`src/reader/pdf.tsx`, Android's PdfRenderer), not here. Documents (text, Markdown, web pages, Word, OpenDocument, RTF) are made into books by `reader/documents.js`, outside this folder.
- Left out: the demo reader, `ui/`, `opds.js`, `dict.js`, `footnotes.js`, `quote-image.js`, the tests, pdf.js.

To update: copy the same files from a newer commit, note the commit here, run `node scripts/make-reader.mjs`, and read
a book in the web preview and on a phone.
