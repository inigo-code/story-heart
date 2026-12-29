import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { joinFields, joinMap } from './joins';
import type { Join } from './joins';
import { removePhotoFile } from './profilePhoto';
import { storage } from './storage';
import { supabase } from './supabase';
import { onSynced, syncable, touch, userId } from './sync';

// The reader's profile: a name, a line about them, a photo, and what friends may see. It lives on the phone and works
// without an account (Home greets by name, the photo is the You button). Signed in, it syncs like the diary (one record,
// `profile:me`) and the photo goes to the private "avatars" bucket, in the account's own folder, where only friends can
// see it (supabase/friends.sql).

export type Sharing = {
  /** Friends see the books on your shelves and how far you are. */
  shelves: boolean;
  /** Friends see your ratings' words: reviews. */
  reviews: boolean;
  /** Friends see your minutes and streak. */
  minutes: boolean;
  /** Friends see the episode you're listening to (off until turned on). */
  listening: boolean;
  /** Friends see your favourites: books, authors, podcasts and your line. */
  favourites: boolean;
  /** Friends see your liked books (off until turned on). */
  likes: boolean;
  /** Friends see the badges you've won. */
  badges: boolean;
  /** Friends of your friends can find you by name and ask to be friends (off until turned on). */
  findable: boolean;
};

export type Profile = {
  name: string;
  bio: string;
  /** The photo on this phone (a file in the app's own folder), or null. */
  photo: string | null;
  /** Where the photo is in the account's storage, once sent. */
  photoPath: string | null;
  sharing: Sharing;
  updatedAt: number;
};

const SHARING: Sharing = { shelves: true, reviews: true, minutes: true, listening: false, favourites: true, likes: false, badges: true, findable: false };
const EMPTY: Profile = { name: '', bio: '', photo: null, photoPath: null, sharing: SHARING, updatedAt: 0 };
const KEY = 'profile';
const BUCKET = 'avatars';
const photos = Platform.OS !== 'web';

let value: Profile = load();
const listeners = new Set<() => void>();

function load(): Profile {
  try {
    const raw = storage.getItemSync(KEY);
    if (!raw) return EMPTY;
    const p = JSON.parse(raw) as Partial<Profile>;
    return { ...EMPTY, ...p, sharing: { ...SHARING, ...p.sharing } };
  } catch {
    return EMPTY;
  }
}

function save(next: Profile, changed = true) {
  const was = shared();
  value = next;
  try {
    storage.setItemSync(KEY, JSON.stringify(value));
  } catch {
    // Kept for this session.
  }
  listeners.forEach((l) => l());
  if (changed) touch('profile', 'me', was);
}

export const profile = () => value;

export function useProfile(): Profile {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => value,
    () => value,
  );
}

/** Change the name, line or what's shared. */
export function setProfile(patch: Partial<Pick<Profile, 'name' | 'bio' | 'sharing'>>) {
  save({ ...value, ...patch, name: (patch.name ?? value.name).slice(0, 40), bio: (patch.bio ?? value.bio).slice(0, 160), updatedAt: Date.now() });
}

/** A new photo (from pickProfilePhoto), or null to take it off. Sent to the account at once when signed in. */
export async function setPhoto(uri: string | null) {
  const old = value.photo;
  // Not sent until it's uploaded: the account keeps the old one meanwhile.
  save({ ...value, photo: uri, photoPath: null }, uri === null);
  if (old && old !== uri) removePhotoFile(old);
  if (uri) await sendPhoto().catch(() => {});
}

/** The photo, uploaded when there is one not yet sent and an account to send it to. */
async function sendPhoto() {
  const user = userId();
  if (!supabase || !user || !photos || !value.photo || value.photoPath) return;
  const path = `${user}/avatar-${Date.now()}.jpg`;
  const bytes = await new File(value.photo).bytes();
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  save({ ...value, photoPath: path, updatedAt: Date.now() });
  // Older photos in the account's folder aren't needed any more.
  await removeMyPhotos(path).catch(() => {});
}

/** The account's photos removed from its storage, but `keep` (before deleting the account: keep none). */
export async function removeMyPhotos(keep: string | null = null) {
  const user = userId();
  if (!supabase || !user) return;
  const { data, error } = await supabase.storage.from(BUCKET).list(user);
  if (error) throw error;
  const old = (data ?? []).map((f) => `${user}/${f.name}`).filter((p) => p !== keep);
  if (old.length) await supabase.storage.from(BUCKET).remove(old);
}

type Shared = { name: string; bio: string; photoPath: string | null; sharing: Sharing };
const shared = (): Shared => ({ name: value.name, bio: value.bio, photoPath: value.photoPath, sharing: value.sharing });

/** A photo from the account (another phone's) brought to this one. */
async function fetchPhoto(path: string) {
  if (!supabase || !photos) return;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 120);
  if (error || !data) return;
  const file = await File.downloadFileAsync(data.signedUrl, new File(Paths.document, `profile-${Date.now()}.jpg`));
  if (value.photoPath !== path) return removePhotoFile(file.uri);
  const old = value.photo;
  save({ ...value, photo: file.uri }, false);
  if (old && old !== file.uri) removePhotoFile(old);
}

syncable('profile', {
  read: (id) => (id === 'me' ? shared() : undefined),
  apply: (id, data) => {
    if (id !== 'me' || !data) return;
    const d = data as Partial<Shared>;
    const path = d.photoPath ?? null;
    const photoChanged = path !== value.photoPath;
    // A photo picked here and not sent yet stays (it goes up after this sync).
    const keepLocal = !!value.photo && !value.photoPath;
    const next: Profile = {
      ...value,
      name: d.name ?? value.name,
      bio: d.bio ?? value.bio,
      sharing: { ...SHARING, ...d.sharing },
      photoPath: keepLocal ? null : path,
      photo: keepLocal ? value.photo : photoChanged && !path ? null : value.photo,
    };
    if (!keepLocal && photoChanged && !path && value.photo) removePhotoFile(value.photo);
    save(next, false);
    if (!keepLocal && photoChanged && path) fetchPhoto(path).catch(() => {});
  },
  // A profile made before signing in counts as old, so an account's own profile wins on a new phone, unless this one
  // has been filled in (then it joins the account).
  all: (): Record<string, number> => (value.updatedAt ? { me: 1 } : {}),
  // Each thing friends may see is its own choice, too.
  join: (base: Shared | undefined, mine: Shared, theirs: Shared, newer) => joinFields(base, mine, theirs, newer, { sharing: joinMap<boolean>() as unknown as Join<Sharing> }),
});

onSynced(() => {
  sendPhoto().catch(() => {});
});

