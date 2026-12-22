import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { libraries, signIn } from '@/lib/abs';
import { SignIn, feed } from '@/lib/opds';
import { hostOf, isHome, tidyUrl, tryServer, unsafe, type ServerKind } from '@/lib/servers';
import { tick } from '@/ui/motion';
import { Button, Chip, Field, Page, T, type FieldRef } from '@/ui/parts';
import { C, GUTTER } from '@/ui/theme';

// Add one of the reader's own libraries: a catalogue (OPDS: Kavita, Calibre-Web, Calibre, Komga, COPS, Ubooquity) or
// an Audiobookshelf server. It's tried before it's kept, and a plain line says what went wrong. The password goes to
// the phone's secure store.

export default function AddLibrary() {
  const router = useRouter();
  const [kind, setKind] = useState<ServerKind>('opds');
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [trying, setTrying] = useState(false);
  const [problem, setProblem] = useState('');
  const nameField = useRef<FieldRef>(null);
  const userField = useRef<FieldRef>(null);
  const passField = useRef<FieldRef>(null);

  const save = async () => {
    if (!url.trim() || trying) return;
    tick();
    setTrying(true);
    setProblem('');
    const address = tidyUrl(url);
    if (unsafe(address)) {
      setTrying(false);
      setProblem('Plain http:// works only for servers on your home network. For one on the internet, use its https:// address.');
      return;
    }
    try {
      const s = await tryServer({ kind, name: name || hostOf(address), url: address, user, secret: pass }, async (t) => {
        if (kind === 'opds') return feed(t);
        if (!(await signIn(t.url, user, pass))) throw new SignIn();
        if (!(await libraries(t)).length) throw new Error('no books');
      });
      router.replace({ pathname: '/server/[id]', params: { id: s.id } });
    } catch (e) {
      setProblem(
        e instanceof SignIn
          ? user.trim()
            ? 'The name or password wasn’t right.'
            : 'This library asks for a name and password. Fill them in below the address.'
          : kind === 'opds'
            ? 'No catalogue answered at that address. Check it’s the OPDS address (Kavita shows it in your user settings), and that the phone can reach the server.'
            : 'No Audiobookshelf answered there, or it has no book library. Check the address and that the phone can reach it.',
      );
    } finally {
      setTrying(false);
    }
  };

  return (
    <Page title="Add a library">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER, marginTop: 4 }}>
        <Chip label="Catalogue (OPDS)" on={kind === 'opds'} onPress={() => setKind('opds')} />
        <Chip label="Audiobookshelf" on={kind === 'abs'} onPress={() => setKind('abs')} />
      </View>
      <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 12 }}>
        {kind === 'opds'
          ? 'For Kavita, Calibre-Web, Calibre’s content server, Komga, COPS and Ubooquity. Kavita’s address holds its key, so it needs no password.'
          : 'Your Audiobookshelf server’s address, and the name and password you sign in with.'}
      </T>
      <View style={{ gap: 16, paddingHorizontal: GUTTER, marginTop: 20 }}>
        <Field
          label="Address"
          hint={kind === 'opds' ? 'https://books.example.com/opds' : 'https://abs.example.com'}
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          accessibilityLabel="Address"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => nameField.current?.focus()}
        />
        <Field label="What to call it" hint="If you like" ref={nameField} value={name} onChangeText={setName} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => userField.current?.focus()} />
        <Field
          label="Name to sign in"
          hint={kind === 'opds' ? 'If it asks' : undefined}
          ref={userField}
          value={user}
          onChangeText={setUser}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passField.current?.focus()}
        />
        <Field
          label="Password"
          hint={kind === 'opds' ? 'If it asks' : undefined}
          ref={passField}
          value={pass}
          onChangeText={setPass}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={() => void save()}
        />
      </View>
      {/^http:\/\//i.test(tidyUrl(url || 'x')) && url.trim() && isHome(tidyUrl(url)) ? (
        <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 12 }}>
          This address isn’t encrypted. That’s fine on your home Wi-Fi; away from home, use the server’s https:// address.
        </T>
      ) : null}
      {problem ? (
        <T v="body" color={C.ink} style={{ paddingHorizontal: GUTTER, marginTop: 14 }}>
          {problem}
        </T>
      ) : null}
      <Button label={trying ? 'Trying it…' : 'Add'} icon="check" style={{ marginHorizontal: GUTTER, marginTop: 20 }} onPress={save} disabled={!url.trim()} busy={trying} />
      <T v="small" color={C.mute} style={{ paddingHorizontal: GUTTER, marginTop: 12 }}>
        Story Heart talks only to this server. The password is kept in your phone’s secure storage, never in backups.
      </T>
    </Page>
  );
}
