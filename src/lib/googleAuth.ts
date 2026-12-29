import { sha256 } from './sha256';

// Continue with Google (the same as Watch Heart's src/lib/googleAuth.ts; keep the two in step). Google's own page opens
// in the browser and sends its answer to a small page on Story Heart's site (google.html), which hands it to the app.
//
// The answer is a signed note saying "this is the person with this email", made for one sign-in: it carries the hash of
// a one-time secret (`nonce`) that never leaves this phone, and Supabase takes the note only together with
// that secret. So a copy of the note is no use to anyone else, and no client secret is needed anywhere.

export const GOOGLE_RETURN = 'https://heartapps.github.io/story-heart/google.html';

/** What's kept while Google's page is open. */
export type GoogleTry = { state: string; nonce: string; at: number; told?: boolean };

/** Long enough to look up a password, or add an account to the phone. */
const GOOD_FOR_MS = 30 * 60_000;

export function googleTry(secret: () => string, now = Date.now()): GoogleTry {
  return { state: `app.${secret()}`, nonce: secret(), at: now };
}

/** Google's page. It asks for the email address and nothing else. */
export function googleUrl(clientId: string, t: GoogleTry, back = GOOGLE_RETURN): string {
  const q: Record<string, string> = {
    client_id: clientId,
    redirect_uri: back,
    response_type: 'id_token',
    scope: 'openid email',
    state: t.state,
    nonce: sha256(t.nonce),
    // Always the list of accounts, so someone with two can choose.
    prompt: 'select_account',
  };
  return `https://accounts.google.com/o/oauth2/v2/auth?${Object.entries(q)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&')}`;
}

export type GoogleAnswer = { state: string; idToken: string | null; error: string | null };

/** Google's answer in a link back (`storyheart://signed-in?…`); null for any other link. */
export function googleAnswer(link: string): GoogleAnswer | null {
  const q = new Map<string, string>();
  for (const pair of link.slice(link.search(/[?#]/) + 1).split('&')) {
    const i = pair.indexOf('=');
    if (i < 1) continue;
    try {
      q.set(pair.slice(0, i), decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' ')));
    } catch {
      // Half a link: that part is left out, and the rest decides.
    }
  }
  const state = q.get('state');
  const idToken = q.get('id_token') ?? null;
  const error = q.get('error') ?? null;
  return state && (idToken || error) ? { state, idToken, error } : null;
}

/** Whether a link is Google's answer on its way back to the app. */
export const isGoogleLink = (link: string) => /(^|\/)signed-in\?/.test(link);

export const GOOGLE_FAILED = 'Signing in with Google didn’t work. Try again.';
export const GOOGLE_LATE = 'That took too long, so Google’s answer has expired. Try again.';
export const GOOGLE_UNFINISHED = 'Signing in with Google didn’t finish. Try again.';

/** Whether a kept try was cut short a moment ago: Android closed the app behind Google's page, and the answer got lost on
 * the way back in. Said once. */
export const cutShort = (t: GoogleTry, now = Date.now()) => !t.told && now >= t.at && now - t.at < 10 * 60_000;

/** The answer matched to the try it belongs to; null when they changed their mind on Google's page. */
export function matchGoogle(answer: GoogleAnswer, t: GoogleTry | null, now = Date.now()): { token: string; nonce: string } | null {
  if (!t || t.state !== answer.state) throw new Error(GOOGLE_FAILED);
  if (answer.error === 'access_denied') return null;
  if (!answer.idToken) throw new Error(GOOGLE_FAILED);
  if (now - t.at > GOOD_FOR_MS) throw new Error(GOOGLE_LATE);
  return { token: answer.idToken, nonce: t.nonce };
}
