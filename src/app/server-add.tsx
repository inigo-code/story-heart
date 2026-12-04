import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';

import { libraries, signIn } from '@/lib/abs';
import { SignIn, feed } from '@/lib/opds';
import { addServer, hostOf, isHome, removeServer, tidyUrl, unsafe, type ServerKind } from '@/lib/servers';
import { tick } from '@/ui/motion';
import { Button, Chip, Page, T } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';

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
  const field = [{ minHeight: 52, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, color: C.ink }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null];
  const typed = (v: string) => [...field, inputFont(F.sans, 16, v)];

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
    const s = await addServer({ kind, name: name || hostOf(address), url: address, user, secret: pass });
    try {
      if (kind === 'opds') await feed(s);
      else {
        if (!(await signIn(s.url, user, pass))) throw new SignIn();
        if (!(await libraries(s)).length) throw new Error('no books');
      }
      router.replace({ pathname: '/server/[id]', params: { id: s.id } });
    } catch (e) {
      removeServer(s.id);
      setProblem(
        e instanceof SignIn
          ? 'The name or password wasn’t right.'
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
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: GUTTER, marginTop: 4 }}>
        <Chip label="Catalogue (OPDS)" on={kind === 'opds'} onPress={() => setKind('opds')} />
        <Chip label="Audiobookshelf" on={kind === 'abs'} onPress={() => setKind('abs')} />
      </View>
      <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, marginTop: 12 }}>
        {kind === 'opds'
          ? 'For Kavita, Calibre-Web, Calibre’s content server, Komga, COPS and Ubooquity. Kavita’s address holds its key, so it needs no password.'
          : 'Your Audiobookshelf server’s address, and the name and password you sign in with.'}
      </T>
      <View style={{ gap: 10, paddingHorizontal: GUTTER, marginTop: 18 }}>
        <TextInput
          value={url}
          onChangeText={setUrl}
          placeholder={kind === 'opds' ? 'Address, like https://books.example.com/opds' : 'Address, like https://abs.example.com'}
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          accessibilityLabel="Address"
          style={typed(url)}
        />
        <TextInput value={name} onChangeText={setName} placeholder="A name for it (if you like)" placeholderTextColor={C.mute} selectionColor={C.flame} accessibilityLabel="Name" style={typed(name)} />
        <TextInput value={user} onChangeText={setUser} placeholder={kind === 'opds' ? 'Name to sign in (if it asks)' : 'Name to sign in'} placeholderTextColor={C.mute} selectionColor={C.flame} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Name to sign in" style={typed(user)} />
        <TextInput value={pass} onChangeText={setPass} placeholder="Password" placeholderTextColor={C.mute} selectionColor={C.flame} secureTextEntry autoCapitalize="none" accessibilityLabel="Password" style={typed(pass)} />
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
