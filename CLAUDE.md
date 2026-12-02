# Story Heart

A diary for everything you read and listen to, with a free library of English and Tamil books, audiobooks and
podcasts. Free, with an optional Premium (on sale from 1.1). Read `PRODUCT.md` (who it is for, brand rules), `PLAN.md`
(the plan, milestones, decisions), `DESIGN.md` (the Endpapers look) and `HANDOFF.md` (where things stand) before
changing anything. It follows Heart Apps\Inigo's Playbook stage by stage.

Built like the other Heart Apps: Expo (SDK 58), React Native, Expo Router, EAS builds and `eas update` over the air.

## Layout

- `index.ts`: the entry.
- `src/app/`: the routes. `(tabs)/` holds Shelf (`index`), Library, Podcasts, Quotes and You; pushed pages: `about`.
- `src/lib/`: no UI. `settings.ts` (one kv-store value), `storage.ts` (expo-sqlite kv-store; `storage.web.ts` for the
  web preview), `whatsNew.ts`, `heartAppsList.ts`, `problemReport.ts` and `problemLog.ts` (master copies in
  Heart Apps\Tools\expo\problem-report).
- `src/ui/`: `theme.ts` (Endpapers tokens `K`, book tones, fonts `F`, `fontFor`, type scale, radii), `parts.tsx` (text,
  icons, buttons, rows, page frames, empty states), `cover.tsx` (real and printed covers, the lotus block print),
  `toast.tsx`, `whatsNew.tsx`.
- `assets/fonts/`: static cuts made by `tools/fonts/make_fonts.py` from `assets/fonts/source/` (variable fonts, OFL).
- `scripts/make-icons.mjs`: the launcher, adaptive, splash, favicon and Play icons from the story flame.
  `scripts/ota.mjs`: over-the-air updates per channel.
- `design/`: `directions/make_premium.py` (the approved board), `story-heart-icon.svg`, `icon-preview.png`.
- `plugins/withOptionalHardware.js`: shared by all Heart Apps (master in `..\Tools\expo\`); keep it last in app.json.
- `store/graphics/`: Play graphics.

## Commands

```bash
npm run typecheck && npm run lint
npx expo start --web
python -I tools/fonts/make_fonts.py
node scripts/make-icons.mjs --preview design/icon-preview.png
```

Local APKs: as in Kural Heart's CLAUDE.md (a short copy, the cmake staging lines in `android/settings.gradle`). Ask
before running `eas build`, `eas update` or `eas init`.

## Rules

- Follow `DESIGN.md`: one indigo for every control; book colours only tint their own book; the block print only on
  printed covers and the book page's endpaper; cards a soft offset shadow, panels flat and tinted.
- Fonts are separate families per weight (`F`); never set `fontWeight`. Tamil text goes through `T` or `fontFor`, so it
  gets the Noto Tamil partner and taller lines. Tamil must never clip at 200% text size.
- Offer only books whose licence is clear, show every book's source and licence, and never put a book behind Premium.
- Private by default: nothing leaves the phone unless the reader signs in. No ads, analytics or tracking SDKs. The
  Podcast Index secret lives only in a Supabase edge function.
- Permissions: `app.json` blocks what the app must not ask for. Check the merged manifest after adding a library.
- No technical text on screen; never show a source's or server's error.
- Every update shows What's new: bump `WHATS_NEW.id` in `src/lib/whatsNew.ts` and write its lines.
- Use demo data and public-domain books for every screenshot. Never print keys.
- Commits as `Inigo <270059847+inigo-code@users.noreply.github.com>`, with no Claude co-author line. Ask before pushing,
  publishing or creating any account.
