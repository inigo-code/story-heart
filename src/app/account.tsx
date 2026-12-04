import { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';

import { removeMyPhotos } from '@/lib/profile';
import { accountsOn, deleteAccount, sendCode, signOut, syncNow, useSync, verifyCode } from '@/lib/sync';
import { Rise, tick } from '@/ui/motion';
import { Button, Group, Icon, Page, T } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// The optional account: sign in with a code sent to an email address (no password to remember), and the diary, quotes,
// places, bookmarks, minutes and goals follow the reader to their other phones. Signing out keeps everything on this
// phone. Deleting the account removes every row it holds from the server, and says so first.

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
  const field = [{ minHeight: 52, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, color: C.ink }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null];
  const valid = /^\S+@\S+\.\S+$/.test(email.trim());

  const send = async () => {
    if (!valid || busy) return;
    tick();
    setBusy(true);
    setProblem('');
    const p = await sendCode(email);
    setBusy(false);
    if (p) setProblem(p);
    else setSent(true);
  };
  const verify = async () => {
    if (code.trim().length < 6 || busy) return;
    tick();
    setBusy(true);
    setProblem('');
    const p = await verifyCode(email, code);
    setBusy(false);
    if (p) setProblem(p);
    else {
      setSent(false);
      setCode('');
      toast('Signed in. Your diary is syncing.', undefined, 'cloud-done');
    }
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
            and your podcasts: the shows you follow, what you’ve heard and where you stopped, and Up next. Books and audio
            files, your own servers and their passwords stay on each phone.
          </T>
        </Rise>

        <Rise i={2} style={{ marginTop: 24 }}>
          <Group>
            <Button
              kind="quiet"
              label="Sign out"
              icon="logout"
              style={{ justifyContent: 'flex-start', borderRadius: 0, height: 56 }}
              onPress={async () => {
                tick();
                await signOut();
                toast('Signed out. Your diary stays on this phone.', undefined, 'logout');
              }}
            />
          </Group>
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
          Have your diary on all your phones. We email you a six-digit code; there’s no password to remember. Without an
          account, everything stays on this phone, and that’s fine too.
        </T>
      </Rise>
      <Rise i={1} style={{ gap: 10, paddingHorizontal: GUTTER, marginTop: 20 }}>
        <TextInput
          value={email}
          onChangeText={(v) => (setEmail(v), setSent(false))}
          placeholder="Your email address"
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          accessibilityLabel="Email address"
          style={[...field, inputFont(F.sans, 16, email)]}
          onSubmitEditing={send}
        />
        {sent ? (
          <TextInput
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))}
            placeholder="The code from the email"
            placeholderTextColor={C.mute}
            selectionColor={C.flame}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            accessibilityLabel="Code from the email"
            style={[...field, inputFont(F.sansDisplay, 22, code), { letterSpacing: 4 }]}
            onSubmitEditing={verify}
          />
        ) : null}
      </Rise>
      {sent ? (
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
            <Button label={busy ? 'Signing in…' : 'Sign in'} icon="login" disabled={code.trim().length < 6} busy={busy} onPress={verify} />
            <Button small kind="quiet" label="Send a new code" onPress={send} disabled={busy} />
          </>
        ) : (
          <Button label={busy ? 'Sending…' : 'Email me a code'} icon="mail-outline" disabled={!valid} busy={busy} onPress={send} />
        )}
        <T v="small" color={C.mute} style={{ textAlign: 'center', marginTop: 6 }}>
          Your email is used only to sign in. No ads, no tracking, never sold.
        </T>
      </Rise>
    </Page>
  );
}
