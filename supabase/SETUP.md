# Accounts and sync setup (Supabase, free plan)

Story Heart works fully without this; the diary then stays on the phone, and You says accounts open later. These
steps turn on accounts and sync, on the third Supabase account (PLAN.md section 15). About 15 minutes, once. Nothing
here was done for you: the project, its keys and the email sender are yours to create.

**Where it stands (2026-12-03).** The project is made: **Story Heart**, ref `fnklfdbvxwcnfhulvezh`, region
ap-southeast-2 (Sydney), Free plan, in the org "boss's Org". Done: step 1, step 2 (checked: both tables have RLS on with
one policy each, and `delete_my_account` is security definer and closed to anon), step 3 (OTP length set to 6, from
the default 8; custom SMTP through Resend, entered by Inigo; [email-templates/code.html](email-templates/code.html) in
both templates with its subject), and the local half of step 4 (`.env.local`). A code sent from the web preview to
Resend's test address `delivered@resend.dev` went out, which left an unconfirmed test user of that address in
Authentication, Users. Then Inigo signed in on two web previews (`localhost:8084` and `127.0.0.1:8084`, two separate
storages): the diary went up, a change made on the server came down, and the second preview got the whole diary. That
run found that this project granted the API roles nothing on the new tables; schema.sql now grants exactly what's
needed (the grants were run here). Step 4's EAS half is done too (project `@inigojo/story-heart`; both values in preview and production).
Still to do: step 5, (step 6 is done: the keep-alive pings this
project, and the nightly backup's first run passed on 2026-12-03).

## 1. Create the project

1. Sign in to Supabase with the third account → **New project**.
2. Name `story-heart`, a strong database password (keep it in your password manager; the app never needs it), the same
   region as Prompt Heart's and Watch Heart's projects. Plan: **Free**.

## 2. Create the tables

**SQL Editor → New query**, paste all of [schema.sql](schema.sql), **Run**. It's safe to run again. It makes:

- `records`: every synced record as one JSON row, each reader's own (Row Level Security), newer write wins.
- `entitlements`: Premium, for version 1.1; readers can read their own row and never write it.
- `delete_my_account()`: the app's Delete account.

Then [sync2.sql](sync2.sql), **Run**: a steadier sync when a phone's clock is wrong (run 2026-12-22).

Then [friends3.sql](friends3.sql), **Run**: favourites and badges on friends' pages, comments, cheers and people you may know (run 2026-12-22).

Then [friends4.sql](friends4.sql), **Run**: Report and Block (run 2026-12-22). It replaces some of friends.sql's, friends2.sql's and friends3.sql's functions, so run it again after any of those.

Then another query: paste all of [friends.sql](friends.sql), **Run** (also safe to run again). It makes Friends and
profile photos:

- the `avatars` storage bucket (private; each reader writes only their own folder, and friends can read it);
- `invite_codes`, `friendships`, `invite_attempts` (ten wrong codes an hour at most) and `entry_reactions`;
- the functions the app calls: `my_invite_code`, `redeem_invite`, `remove_friend`, `my_friends`, `friend_shelf`,
  `friends_feed`, `book_friends`, `react_entry` and `reactions_to_me`. They show a friend only what that friend shares
  (Friends → What friends see), and never anyone else's records. Without this query the app works as
  before, and Friends says it can't be reached.

## 3. Sign-in by emailed code

The app signs in with a six-digit code sent by email (no passwords).

1. **Authentication → Sign In / Providers → Email**: Email on, **Confirm email** on, **Email OTP Length** 6.
2. **Authentication → Emails → SMTP Settings → Enable custom SMTP**, with Prompt Heart's Resend setup (the domain is
   already verified): sender `no-reply@mail.tosstheworld.org`, sender name `Story Heart`, host `smtp.resend.com`,
   port `465`, username `resend`, password a Resend API key.
3. **Authentication → Emails → Templates**: in **Magic Link** and **Confirm signup**, make the code the message, for
   example subject `Your Story Heart code: {{ .Token }}` and a body that shows `{{ .Token }}` large, with a line
   saying it expires in an hour and can be ignored if they didn't ask. Story Heart's is
   [email-templates/code.html](email-templates/code.html): paste it into both, with the subject from its first lines.
   It shows the logo from the site (`heartapps.github.io/story-heart/assets/icon.png`): paste it again after any
   change to the file (the logo came in on 2026-12-05).
4. **Authentication → Rate Limits**: leave the defaults.

## 3b. Continue with Google

Google's page answers with a signed note (an ID token) that Supabase checks. There is no redirect through Supabase and
**no client secret** anywhere; `src/lib/googleAuth.ts` says how it works. Until step 3 the app doesn't show the button.

**Where it stands (2026-12-29).** Steps 1 to 3 are done, with Inigo's yes: project `story-heart-519205` under
inigo@tosstheworld.org, In production, client ID
`878153310891-5s0mo9uu0hqcdneiitou020ilg59b8oj.apps.googleusercontent.com` (public), and Google on in Supabase. The site is live with `google.html`, and a real sign-in
worked on the emulator the same day. The app went over the air the same day. Step 5 was sent for review the same day, so nothing is left.

1. **Google Cloud → Google Auth Platform**, in a project of its own (its name is what people see), under
   inigo@tosstheworld.org beside Watch Heart's:
   - **Branding**: app name `Story Heart`, home page `https://heartapps.github.io/story-heart/`, privacy policy
     `https://heartapps.github.io/story-heart/privacy.html`, authorised domain `heartapps.github.io`.
   - **Audience**: External, then **Publish app** (in "Testing" only listed people can sign in).
   - **Data access**: only `openid` and `.../auth/userinfo.email`.
   - **Clients → Create client → Web application**: authorised redirect URI
     `https://heartapps.github.io/story-heart/google.html` exactly, nothing else.
2. **Supabase → Authentication → Sign In / Providers → Google**: turn it on and put the client ID under **Client IDs**.
   Leave the secret empty and **Skip nonce check** off (the check is what makes a stolen answer useless).
3. Put the client ID in `GOOGLE_CLIENT_ID` in `src/lib/google.ts`.
4. Publish the site first (it has `google.html`, and the privacy and account deletion wording), then the app.
5. Play Console → App content → Data safety: add **OAuth** to the ways an account is made.

## 4. Connect the app

**Project Settings → API Keys**: copy the **Project URL** and the **publishable** key (`sb_publishable_…`). Both are
public by design; Row Level Security keeps each reader's rows private. Never put the secret (`service_role`) key in
the app.

For EAS builds and updates, from the project folder (ask before running `eas init` if the project has no EAS id yet):

```bash
npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value https://YOUR-REF.supabase.co --environment preview --environment production --visibility plaintext --non-interactive
npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value sb_publishable_YOUR_KEY --environment preview --environment production --visibility plaintext --non-interactive
```

For the web preview and local builds, put the same two lines in `.env.local` (gitignored):

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

You → Sign in then emails a code, and the account page shows the sync.

## 5. The podcast function (Podcast Index)

`functions/podcasts` holds the Podcast Index key and secret so they never ship in the app. Deployed 2026-12-23 from the
dashboard's editor, JWT verification off (readers needn't sign in; it answers two narrow questions and nothing else).
Inigo saved `PODCAST_INDEX_KEY` and `PODCAST_INDEX_SECRET` in Edge Functions > Secrets the same day; without them it answers 503.
After a change to the file: paste it in the function's Code tab and deploy again. The app asks it for
search only (`moreShows` and `tamilStories` in `src/lib/podcasts.ts`, from What's new 39); its trending list is thin in Tamil and isn't used.

## 6. Keep the free project awake, and back it up

Free projects pause after a week without activity. The private repo inigo-code/prompt-heart-backups does both:

- `.github/workflows/keepalive.yml` reads `rest/v1/rpc/ping` once a day. Story Heart's tables are closed to
  signed-out callers, so `schema.sql` gives it a `ping()` that returns 1 and touches no data.
- `.github/workflows/backup-story-heart.yml` makes a nightly encrypted backup (the diary rows, Premium, the schema and
  the accounts) with the repo's `BACKUP_PASSPHRASE`. It needs one secret of its own, `STORY_HEART_DB_URL`: in this
  project, **Connect → Session pooler**, with the database password filled in, pasted into the repo's **Settings →
  Secrets and variables → Actions**. Until then each run says so and stops without failing.

## 7. The public delete-account page

Google Play needs a web page that explains how to delete an account, besides Delete account in the app (You → Account
→ Delete account). Add one to Story Heart's site: what is deleted (the account and every synced record), what stays (the
diary on the phone), and that the reader can also email the support address to have it deleted.

## 8. News from friends at once (push) - done but for the build

[friends5.sql](friends5.sql) does the server's part: when a friend reacts, comments, replies, cheers, sends a book or asks
for something, it sends the reader's phones a notification through Expo's push service, using `pg_net` (it turns that
extension on). It also repairs reactions, which stopped with an error until it. Its checks are in
`tools/server-test/run.mjs`. The phone's part needs Firebase Cloud Messaging, once (Inigo):

1. **SQL Editor → New query**, paste all of `friends5.sql`, **Run**. Done 2026-12-23.
   Later, the same with `friends7.sql` (a new friend, and a yes to reading together, told at once). Done 2026-12-25; the app works without it too.
2. [console.firebase.google.com](https://console.firebase.google.com) → **Add project** (`story-heart`, Analytics off). Done 2026-12-23, in Inigo's inigo.tnlk Google account beside Watch Heart's and Mentor Heart's; free Spark plan, Gemini off too.
3. **Add app → Android**, package `com.inigocode.storyheart`. Download `google-services.json` into the Story Heart folder
   (`.gitignore` keeps it out of this public repo). Skip the console's "Add Firebase SDK" step. Done 2026-12-23.
4. **Project settings → Service accounts → Generate new private key**. That file is secret: never commit it. Run
   `npx eas-cli@latest credentials`, Android, production, **Google Service Account → Manage your Google Service Account Key
   for Push Notifications (FCM V1)**, upload it, then delete the file. Done 2026-12-23 (on expo.dev).
5. `app.config.js` puts the file in the build when it's there (and lets the permission push needs back in);
   for builds on EAS give
   them the file: `npx eas-cli@latest env:set --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json
   --visibility secret --environment preview --environment production`.
6. A new build, with its new runtime added to `..\Tools\expo\ota-apps.json`. Done 2026-12-23: 1.0.4, runtime `cc65938e`.
7. (The page is live since 2026-12-23.) Before that build goes out, the privacy page (its "Notes from friends" line says there is no push service) and Play's
   Data safety answers (device or other IDs, collected, for app functionality, not shared). The new line for the page:

   > **Notes from friends,** if you turn them on, arrive the moment a friend does something. For that your phone gets an
   > address from Google's Firebase Cloud Messaging, kept with your account and used for nothing else; the note goes to it
   > through Expo's push service. It says who did what, with the book's name and the start of a comment; keep book names
   > off your lock screen, or App lock on, and it says only that there's something new. Turn the notes off, sign out or
   > delete your account, and the address is deleted. A phone without Google's services asks your account
   > every few hours instead.

Until all of this is done nothing breaks: a phone that can't get a push address keeps asking every few hours.

## 9. Premium (server side and keys done 2026-12-23; hidden)

1. Done: `supabase/premium.sql` run in the SQL editor (tested on this computer: `node tools/server-test/run.mjs`).
2. Done: `supabase/functions/revenuecat-webhook` deployed with JWT verification off. It checks its own password, and answers 503 until that is set.
3. Done: in RevenueCat (project `2214b9e5`) > Integrations > Webhooks, "Supabase entitlements", production and sandbox, Authorization left empty.
4. Done 2026-12-23 (the function answers 401 without the password): Inigo ran `powershell -ExecutionPolicy Bypass -File supabase\premium-keys.ps1`, which sets the password in both places. In RevenueCat press **Edit** beside the box before pasting; Send Test Event should give 200.
   Afterwards (2026-12-23): `-Password` replaces only that password. The function also needs `grant select, insert, update on public.entitlements to service_role` (in `premium.sql`, run the same day): without it every sale answers 500.
5. Only when Premium goes on sale: the same script with `-SwitchOn`. From then on every update shows Premium in copies from Play.

## How sync works

- A change on the phone marks its record; the marked records go up a few seconds later (at most twice a minute), and
  then whatever changed on the other phones comes down. It also syncs when the app opens and when it comes back.
- The newer write wins, by each phone's clock. A deletion goes up as a tombstone, so the other phones delete it too.
- Minutes are kept per phone and day (`2026-12-03@phone`), so two phones used on the same day add up.
- Synced: shelves and reviews, quotes and highlights, places in books, bookmarks, places in free audiobooks and
  episodes, minutes, the yearly goal and the daily minutes. Never sent: book and audio files, the reader's own
  servers and their passwords, places in their Audiobookshelf books (that server keeps them), and settings.
- The first sign-in on a phone that already has a diary joins the two: for each record, the newer copy wins.
- Signing out keeps everything on the phone. Delete account removes the account and every row on the server.
