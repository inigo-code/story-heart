import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';

import { useFriends } from '@/lib/friends';
import { setPhoto, setProfile, useProfile } from '@/lib/profile';
import type { Sharing } from '@/lib/profile';
import { pickProfilePhoto } from '@/lib/profilePhoto';
import { accountsOn } from '@/lib/sync';
import { Avatar } from '@/ui/avatar';
import { openMenu } from '@/ui/menu';
import { Rise, Tap, tick } from '@/ui/motion';
import { Button, Group, Icon, Page, SectionHead, T, Toggle } from '@/ui/parts';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';
import { toast } from '@/ui/toast';

// Your profile: a photo, the name Story Heart greets you by, a line about you, and (with an account) what friends see.
// Kept as it's typed; nothing to save.

const SHARES: { id: keyof Sharing; title: string; sub: string }[] = [
  { id: 'shelves', title: 'Your shelves', sub: 'The books you’re reading, have read and want to read, and your ratings' },
  { id: 'reviews', title: 'Your reviews', sub: 'What you wrote about a book' },
  { id: 'minutes', title: 'Minutes and streak', sub: 'How long you read and listen each day' },
  { id: 'favourites', title: 'Your favourites', sub: 'Books, authors, podcasts and your line' },
  { id: 'likes', title: 'Your liked books', sub: 'Every book you’ve given a heart' },
  { id: 'badges', title: 'Your badges', sub: 'The ones you’ve won, and the ones you wear' },
  { id: 'listening', title: 'What you’re listening to', sub: 'The podcast episode you played last, for three days' },
  { id: 'findable', title: 'Friends of friends can find you', sub: 'They see your name and how many friends you share, and can ask to be friends' },
];

/** What only friends3.sql can show: no switch for it before the server has it. */
const LATER = ['favourites', 'badges', 'findable'];

export default function ProfileEdit() {
  const { more } = useFriends();
  const shares = more ? SHARES : SHARES.filter((s) => !LATER.includes(s.id));
  const router = useRouter();
  const p = useProfile();
  const [name, setName] = useState(p.name);
  const [bio, setBio] = useState(p.bio);
  const [busy, setBusy] = useState(false);
  const field = [{ minHeight: 52, borderRadius: R.md, backgroundColor: C.band, paddingHorizontal: 16, color: C.ink }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null];

  const pick = async () => {
    tick();
    setBusy(true);
    try {
      const uri = await pickProfilePhoto();
      if (uri) await setPhoto(uri);
    } catch {
      toast('That photo couldn’t be used. Try another.', undefined, 'image-not-supported');
    } finally {
      setBusy(false);
    }
  };
  const photoMenu = () =>
    p.photo
      ? openMenu('Profile photo', [
          { icon: 'photo-library', label: 'Choose another', onPress: pick },
          { icon: 'delete-outline', label: 'Remove photo', onPress: () => setPhoto(null) },
        ])
      : pick();

  return (
    <Page title="Your profile">
      <Rise i={0} style={{ alignItems: 'center', marginTop: 4, gap: 10 }}>
        <Tap onPress={photoMenu} accessibilityRole="button" accessibilityLabel={p.photo ? 'Change your photo' : 'Add a photo'} scale={0.96} disabled={busy}>
          <Avatar uri={p.photo} name={name} size={112} />
          <View style={{ position: 'absolute', right: 0, bottom: 0, width: 36, height: 36, borderRadius: R.pill, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: C.page }}>
            <Icon name={busy ? 'hourglass-empty' : 'photo-camera'} size={17} color={C.onInk} filled />
          </View>
        </Tap>
        <Button small kind="quiet" label={p.photo ? 'Change photo' : 'Add a photo'} onPress={photoMenu} disabled={busy} />
      </Rise>

      <Rise i={1} style={{ paddingHorizontal: GUTTER, gap: 8, marginTop: 10 }}>
        <T v="metaM" color={C.ink2}>
          Name
        </T>
        <TextInput
          value={name}
          onChangeText={(v) => {
            setName(v);
            setProfile({ name: v.trim() });
          }}
          placeholder="What should we call you?"
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          autoCapitalize="words"
          autoComplete="name"
          maxLength={40}
          accessibilityLabel="Your name"
          style={[...field, inputFont(F.sans, 16, name)]}
        />
        <T v="metaM" color={C.ink2} style={{ marginTop: 10 }}>
          About you
        </T>
        <TextInput
          value={bio}
          onChangeText={(v) => {
            setBio(v);
            setProfile({ bio: v.trim() });
          }}
          placeholder="A line for your friends: what you love to read"
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          multiline
          maxLength={160}
          accessibilityLabel="About you"
          style={[...field, inputFont(F.sans, 16, bio, 22), { paddingTop: 15, paddingBottom: 15, textAlignVertical: 'top', minHeight: 88 }]}
        />
        <T v="small" color={C.mute}>
          {accountsOn ? 'Your friends see your name, photo and this line. Without an account, they stay on this phone.' : 'Your name and photo stay on this phone.'}
        </T>
      </Rise>

      {accountsOn ? (
        <Rise i={2} style={{ marginTop: 26 }}>
          <SectionHead title="What friends see" sub={more ? 'Each one only while it’s on. A quote goes only when you share it.' : 'Only the friends you add, never anyone else. A quote goes only when you share it.'} />
          <Group style={{ marginTop: 12 }}>
            {shares.map((s, i) => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="bodyM">{s.title}</T>
                  <T v="meta" color={C.ink2}>
                    {s.sub}
                  </T>
                </View>
                <Toggle value={p.sharing[s.id]} onChange={(on) => (tick(), setProfile({ sharing: { ...p.sharing, [s.id]: on } }))} label={s.title} />
              </View>
            ))}
          </Group>
        </Rise>
      ) : null}

      <Rise i={3} style={{ paddingHorizontal: GUTTER, marginTop: 24 }}>
        <Button label="Done" onPress={() => (tick(), router.back())} />
      </Rise>
    </Page>
  );
}
