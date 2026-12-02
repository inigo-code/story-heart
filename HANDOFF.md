# Story Heart handoff

## Start here

Read `PRODUCT.md` (the brief), `PLAN.md` (the plan, decisions and milestones), `DESIGN.md` (the Endpapers look) and
`CLAUDE.md` (how to work here), and Heart Apps\Inigo's Playbook.md.

## Live

Nothing yet. Milestone 0 (the skeleton) is in this repo; no build has been made or published.

## How to build, test and release

```bash
npm ci
npm run typecheck && npm run lint
npx expo start --web        # the web preview; check at 360 x 780
npx expo prebuild -p android --clean --no-install
```

Local Android builds follow Kural Heart's CLAUDE.md (a short copy at C:\sh, the cmake staging lines). EAS builds need
`eas init` first: there is no EAS project id in app.json yet.

## Open work

- Milestone 0, still to check: the development build on the emulator (`KuralHeart_API36` or a Story Heart AVD) and a
  phone; then gate 4.
- Run `eas init` (Inigo) to create @inigojo/story-heart, then add `extra.eas.projectId` and `updates.url` to app.json.
- Copy from the PC folder `Heart Apps\Story Heart` what isn't here yet: `design/icon-ideas/`, `design/directions/`
  (the A/B/C boards and PNGs), `design/notification-preview.png`. The icon set, `scripts/make-icons.mjs` and
  `design/directions/make_premium.py` are already here and match the PC copies.
- Add Story Heart to `Tools\heart-apps\apps.json` and run sync_heart_apps.py, so `src/lib/heartAppsList.ts` is generated
  again rather than hand-written. Decide the Heart Apps card's line: the others say "nothing to buy", which isn't true
  of Story Heart.
- The notification icon was rendered from the `story()` glyph in `Tools\expo\notification-icons.mjs`; rerun that
  script to confirm it matches.
- Icons use @expo/vector-icons' Material Icons; the board drew Material Symbols Rounded. Swap in the rounded set
  (bundled font or SVGs) before release.
- On the web, expo-sqlite needs a wasm asset and cross-origin isolation; the preview uses `storage.web.ts` instead.
  Milestone 1's diary database needs a web plan (or the web preview shows demo data).
- Milestone 1: diary search (Open Library, Google Books) and add; the shelf.

## Decisions

See PLAN.md section 15. Since then: gate 3 approved look A, Endpapers made premium (2026-12-02).
