import { requireOptionalNativeModule } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { namesBook } from './reminderNotes';
import { settings } from './settings';
import { storage } from './storage';
import { supabase } from './supabase';

// News from friends the moment it happens: with "Notes from friends" on, this phone gives the server its push address (an
// Expo push token, carried by Google's Firebase Cloud Messaging), and supabase/friends5.sql sends a notification when a
// friend does something. A phone that can't get an address (no Google services, a build without Firebase, or the server
// without friends5.sql) keeps the check every few hours (friendNotes.ts).

const KEY = 'pushToken';
/** Named in each push by the server. Android shows its name in the app's notification settings. */
const CHANNEL = 'friends-now';

type Kept = { token: string; plain: boolean; day: string };

function kept(): Kept | null {
  try {
    return JSON.parse(storage.getItemSync(KEY) ?? 'null') as Kept | null;
  } catch {
    return null;
  }
}
const keep = (k: Kept | null) => {
  try {
    if (k) storage.setItemSync(KEY, JSON.stringify(k));
    else storage.removeItemSync(KEY);
  } catch {
    // Asked for again next time.
  }
};

/** The first build that carries Firebase; older ones get this code over the air without it. */
const FIRST = 13;
export const canPush = () => Platform.OS === 'android' && Number(requireOptionalNativeModule<{ nativeBuildVersion?: string }>('ExpoApplication')?.nativeBuildVersion ?? 0) >= FIRST;

/** Whether the server tells this phone at once, so it needn't ask. */
export const pushed = () => !!kept();

const projectId = () => (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;

/** Give the server this phone's address while the notes are on and the reader is signed in, else take it back. At each
 * start, and as the switches change; the server is asked at most once a day while nothing has changed. Never asks for
 * permission, and never throws. */
export async function syncPush(signedIn: boolean): Promise<void> {
  if (Platform.OS === 'web' || !supabase) return;
  try {
    if (!settings().friendNotes || !signedIn) return await dropPush();
    const Notifications = await import('expo-notifications');
    if (!(await Notifications.getPermissionsAsync()).granted) return await dropPush();
    const plain = !namesBook();
    const day = new Date().toDateString();
    const had = kept();
    if (had && had.plain === plain && had.day === day) return;
    const id = projectId();
    if (!id) return;
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'From your friends', importance: Notifications.AndroidImportance.HIGH });
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    const { error } = await supabase.rpc('save_push_token', { token, plain });
    // Switched off, or signed out, while the server was being asked.
    if (!settings().friendNotes || !(await supabase.auth.getSession()).data.session) return await dropPush(token);
    // A network failure keeps the address the server already has; a server without friends5.sql has none.
    if (!error) keep({ token, plain, day });
    else if (error.code === 'PGRST202' || error.code === '42883') keep(null);
  } catch {
    // No Google services or no network: the check every few hours goes on.
  }
}

/** Take the address back: before signing out, and when the notes are turned off. If the server can't be reached the
 * phone gives the address up itself, so nothing sent to it arrives. */
export async function dropPush(token = kept()?.token): Promise<void> {
  keep(null);
  if (!token || !supabase) return;
  const told = await supabase.rpc('drop_push_token', { token }).then(
    (r) => !r.error,
    () => false,
  );
  if (!told) await import('expo-notifications').then((n) => n.unregisterForNotificationsAsync()).catch(() => {});
}
