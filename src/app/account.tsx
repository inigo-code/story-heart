import { useState } from 'react';
import { Linking, View } from 'react-native';

import { GOOGLE_CLIENT_ID, clearGoogle, googleFailed, startGoogle, useGoogle } from '@/lib/google';
import { removeMyPhotos } from '@/lib/profile';
import { REVIEW_EMAIL, accountsOn, deleteAccount, sendCode, signInReview, signOut, syncNow, useSync, verifyCode } from '@/lib/sync';
import { GoogleButton } from '@/ui/googleButton';
import { Rise, tick } from '@/ui/motion';
import { Button, Field, Group, Icon, Page, T } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// The optional account: sign in with Google, or with a code sent to an email address (no password to remember), and the diary, quotes,
// places, bookmarks, minutes and goals follow the reader to their other phones. Signing out keeps everything on this
// phone, or (the reader's choice) takes it all off and starts the app afresh. Deleting the account removes every row
// it holds from the server, and says so first.

const ago = (at: number | null) => {
  if (!at) return 'Not yet';
  const m = Math.round((Date.now() - at) / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  return new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

export default function Account() {
  const sync = useSync();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const google = useGoogle();
  const valid = /^\S+@\S+\.\S+$/.test(email.trim());
  // Play's reviewers sign in with a password (see REVIEW_EMAIL); everyone else gets a code.
  const review = email.trim().toLowerCase() === REVIEW_EMAIL;

  const send = async () => {
    if (!valid || busy) return;
    if (review) return setSent(true);
    tick();
    setBusy(true);
    setProblem('');
    clearGoogle();
    const p = await sendCode(email);
    setBusy(false);
    if (p) setProblem(p);
    else setSent(true);
  };
  const verify = async () => {
    if ((review ? !code : code.trim().length < 6) || busy) return;
    tick();
    setBusy(true);
    setProblem('');
    const p = review ? await signInReview(code) : await verifyCode(email, code);
    setBusy(false);
    if (p) setProblem(p);
    else {
      setSent(false);
      setCode('');
      toast('Signed in. Your diary is syncing.', undefined, 'cloud-done');
    }
  };
  /** Google's page opens in the browser, and its answer comes back through a link (app/+native-intent.ts). */
  const withGoogle = async () => {
    tick();
    setProblem('');
    try {
      await Linking.openURL(startGoogle());
    } catch {
      googleFailed();
    }
  };
  const leave = async (removing: boolean) => {
    tick();
    setBusy(true);
    setProblem('');
    // Removing restarts the app on a fresh phone; nothing after it runs unless the changes couldn't be sent first.
    const p = await signOut(removing);
    setBusy(false);
    setLeaving(false);
    if (p) setProblem(p);
    else toast('Signed out. Your diary stays on this phone.', undefined, 'logout');
  };
  const remove = async () => {
    tick();
    setBusy(true);
    // The photo is in storage, which the account's deletion doesn't reach.
    await removeMyPhotos().catch(() => {});
    const p = await deleteAccount();
    setBusy(false);
    setDeleting(false);
    if (p) setProblem(p);
    else toast('Your account is deleted. Your diary is still on this phone.', undefined, 'delete-outline');
  };

  if (!accountsOn) {
    return (
      <Page title="Account">
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          Accounts open in a later update. Until then, everything you keep stays on this phone.
        </T>
      </Page>
    );
  }

  if (sync.email) {
    return (
      <Page title="Account">
        <Rise i={0} style={{ marginHorizontal: GUTTER, borderRadius: R.hero, backgroundColor: C.deep, padding: 20, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name={sync.state === 'error' ? 'cloud-off' : 'cloud-done'} size={22} color={C.white} filled />
            <T v="label" color={C.white} numberOfLines={1} style={{ flex: 1 }}>
              {sync.email}
            </T>
          </View>
          <T v="meta" color="rgba(255,255,255,0.72)">
            {sync.state === 'syncing' ? 'Syncing…' : sync.state === 'error' ? (sync.problem ?? 'Not synced. Try again in a moment.') : `Synced ${ago(sync.at).toLowerCase()}`}
          </T>
          <Button small kind="light" label="Sync now" icon="sync" style={{ alignSelf: 'flex-start', marginTop: 12 }} disabled={sync.state === 'syncing'} onPress={() => (tick(), syncNow())} />
        </Rise>

        <Rise i={1}>
          <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 16 }}>
            Your shelves, quotes, places in books and recordings, bookmarks, minutes and goals sync with your other phones,
            and your podcasts: the shows you follow, what you’ve heard and where you stopped, and Up next, and your Net
            Libraries, without their passwords. Books and audio files stay on each phone.
          </T>
        </Rise>

        <Rise i={2} style={{ marginTop: 24 }}>
          {leaving ? (
            // Two ways out, as in Watch Heart: the account keeps its copy either way.
            <View style={{ paddingHorizontal: GUTTER, gap: 10 }}>
              <T v="label">Sign out?</T>
              <T v="body" color={C.ink2}>
                Your account keeps your diary either way: sign in again to get it back. Books and episodes on this phone, your
                own books and your Net Libraries aren’t in the account, so removing takes them too.
              </T>
              <Button label="Sign out, keep everything on this phone" icon="logout" disabled={busy} style={{ marginTop: 4 }} onPress={() => leave(false)} />
              <Button kind="outline" label={busy ? 'Removing…' : 'Sign out and remove everything'} icon="delete-outline" disabled={busy} onPress={() => leave(true)} />
              <Button kind="quiet" label="Stay signed in" disabled={busy} onPress={() => setLeaving(false)} />
            </View>
          ) : (
            <Group>
              <Button
                kind="quiet"
                label="Sign out"
                icon="logout"
                style={{ justifyContent: 'flex-start', borderRadius: 0, height: 56 }}
                onPress={() => (tick(), setProblem(''), setLeaving(true))}
              />
            </Group>
          )}
        </Rise>

        <Rise i={3} style={{ paddingHorizontal: GUTTER, marginTop: 28, gap: 10 }}>
          {deleting ? (
            <>
              <T v="label">Delete your account?</T>
              <T v="body" color={C.ink2}>
                This deletes your account and everything synced to it, from Story Heart’s server, for good. Your diary stays
                on this phone. If you ever subscribe to Premium, cancel it in Google Play first: deleting the account doesn’t.
              </T>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <Button label={busy ? 'Deleting…' : 'Delete for good'} icon="delete-forever" style={{ flex: 1 }} disabled={busy} onPress={remove} />
                <Button kind="outline" label="Keep it" style={{ flex: 1 }} onPress={() => setDeleting(false)} />
              </View>
            </>
          ) : (
            <Button small kind="quiet" label="Delete account" icon="delete-outline" style={{ alignSelf: 'flex-start' }} onPress={() => (tick(), setDeleting(true))} />
          )}
          {problem ? <T v="body">{problem}</T> : null}
        </Rise>
      </Page>
    );
  }

  return (
    <Page title="Sign in">
      <Rise i={0}>
        <T v="body" color={C.ink2} style={{ paddingHorizontal: GUTTER }}>
          {GOOGLE_CLIENT_ID ? 'Have your diary on all your phones. Sign in with Google, or with a code we email you.' : 'Have your diary on all your phones. We email you a code to sign in.'}
        </T>
      </Rise>
      {GOOGLE_CLIENT_ID && !sent ? (
        <Rise i={1} style={{ paddingHorizontal: GUTTER, marginTop: 20, gap: 12 }}>
          <GoogleButton busy={google.busy} disabled={busy} onPress={withGoogle} />
          {google.problem ? <T v="body">{google.problem}</T> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
            <T v="meta" color={C.ink2}>
              or use your email
            </T>
            <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
          </View>
        </Rise>
      ) : null}
      <Rise i={1} style={{ gap: 16, paddingHorizontal: GUTTER, marginTop: 20 }}>
        <Field
          label="Your email address"
          hint="name@example.com"
          accessibilityLabel="Your email address"
          value={email}
          onChangeText={(v) => (setEmail(v), setSent(false))}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          onSubmitEditing={send}
        />
        {sent && review ? (
          <Field label="Password" value={code} onChangeText={setCode} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" onSubmitEditing={verify} />
        ) : sent ? (
          <Field
            label="The code from the email"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            style={[inputFont(F.sansDisplay, 23, code), { letterSpacing: 4 }]}
            onSubmitEditing={verify}
          />
        ) : null}
      </Rise>
      {sent && !review ? (
        <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 10 }}>
          {`We sent a code to ${email.trim()}. It can take a minute; check the spam folder too.`}
        </T>
      ) : null}
      {problem ? (
        <T v="body" style={{ paddingHorizontal: GUTTER, marginTop: 12 }}>
          {problem}
        </T>
      ) : null}
      <Rise i={2} style={{ paddingHorizontal: GUTTER, marginTop: 18, gap: 8 }}>
        {sent ? (
          <>
            <Button label={busy ? 'Signing in…' : 'Sign in'} icon="login" disabled={review ? !code : code.trim().length < 6} busy={busy} onPress={verify} />
            {review ? null : <Button small kind="quiet" label="Send a new code" onPress={send} disabled={busy} />}
          </>
        ) : (
          <Button label={busy ? 'Sending…' : review ? 'Next' : 'Email me a code'} icon="mail-outline" disabled={!valid || google.busy} busy={busy} onPress={send} />
        )}
      </Rise>
    </Page>
  );
}
