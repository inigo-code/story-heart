import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { cheerFor } from './growth';
import { NAMELESS, firstOf } from './names';
import { pushed, syncPush } from './push';
import { settings } from './settings';
import { storage } from './storage';

// Notes from friends, off until the reader turns them on (Friends, at its foot): every few hours, when Android lets it,
// the phone asks the account what friends did (the same question the Friends page asks) and, when something is new,
// shows one note, at most one a day. Made on the phone like the reading reminder: no push server, no tokens, nothing
// new leaves the phone. Android chooses when it runs (WorkManager), so a note can come hours after the friend acted.
// Where the phone has a push address the server tells it at once instead (push.ts), and this check has nothing to do.
// The task is defined from index.ts, so Android can run it with the app closed; what it needs loads only when it runs.

export const FRIEND_TASK = 'story-heart-friend-notes';
const CHANNEL = 'friends';
const KEY = 'friendNotesTold';
const EVERY = 4 * 60; // minutes

/** `asks`: the goals together already told of. An ask waits until it's answered, so its time can't say it's new. */
type Told = { at: number; day: string; asks?: string[] };

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

function told(): Told {
  try {
    return { at: 0, day: '', ...(JSON.parse(storage.getItemSync(KEY) ?? '{}') as Partial<Told>) };
  } catch {
    return { at: 0, day: '' };
  }
}

/** Ask what friends did, and show one note when something is new. Never throws. */
export async function checkFriends(): Promise<void> {
  // A phone the server tells at once (push.ts) has nothing to ask.
  if (!settings().friendNotes || pushed()) return;
  const t = told();
  if (t.day === today()) return;
  const [{ refreshFriends, newsOf, friendsState, lastSeen }, Notifications, { entry }, { namesBook }] = await Promise.all([import('./friends'), import('expo-notifications'), import('./diary'), import('./reminderNotes')]);
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await refreshFriends();
  const since = Math.max(t.at, lastSeen());
  const news = newsOf(friendsState()).filter((n) => (n.kind === 'circle' ? !t.asks?.includes(n.circle.id) : n.at > since));
  if (!news.length) return;
  const name = (id: string) => firstOf(friendsState().friends.find((f) => f.id === id)?.name || NAMELESS);
  const who = (n: (typeof news)[number]) => (n.kind === 'comment' ? firstOf(n.comment.name) : n.kind === 'ask' ? n.ask.name : name(n.user));
  const line = (n: (typeof news)[number]): string => {
    switch (n.kind) {
      case 'react':
        return `${name(n.user)} reacted ${n.emoji} to ${entry(n.entryId)?.book.title ?? 'your book'}`;
      case 'reply':
        return `${name(n.user)} replied: “${n.reply.body.slice(0, 80)}”`;
      case 'rec':
        return `${name(n.user)} sent you ${n.rec.book.title}`;
      case 'together':
        return `${name(n.user)} asks you to read ${n.together.book.title} together`;
      case 'circle':
        return `${name(n.user)} asks you into ${n.circle.name}`;
      case 'comment':
        return `${who(n)} commented on ${n.comment.title ?? 'a book'}: “${n.comment.body.slice(0, 80)}”`;
      case 'cheer':
        return n.about === 'hello' ? `${name(n.user)} says hello` : `${name(n.user)} cheered ${cheerFor(n.about)}`;
      case 'ask':
        return `${n.ask.name} asks to be friends`;
      case 'joined':
        return `${name(n.user)} is your friend now`;
    }
  };
  // The lock screen stays plain when the reader keeps it so (the reminder's choice, and always under App lock).
  const plain = !namesBook();
  const title = news.length === 1 && !plain ? who(news[0]!) : 'From your friends';
  const body = plain ? (news.length === 1 ? 'Something new from a friend.' : `${news.length} new things from your friends.`) : news.length === 1 ? line(news[0]!) : `${line(news[0]!)}, and ${news.length - 1} more.`;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Notes from friends', importance: Notifications.AndroidImportance.DEFAULT });
  await Notifications.scheduleNotificationAsync({ content: { title, body, data: { to: 'friends' } }, trigger: { channelId: CHANNEL } });
  try {
    storage.setItemSync(KEY, JSON.stringify({ at: Math.max(since, ...news.filter((n) => n.kind !== 'circle').map((n) => n.at)), day: today(), asks: friendsState().extra.circles.filter((c) => c.status === 'asked').map((c) => c.id) } satisfies Told));
  } catch {
    // Told again next time.
  }
}

/** Defined once, at the entry, for Android to call with the app closed. */
export function defineFriendTask() {
  if (Platform.OS === 'web' || TaskManager.isTaskDefined(FRIEND_TASK)) return;
  TaskManager.defineTask(FRIEND_TASK, async () => {
    try {
      await checkFriends();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/** Ask Android to run the check every few hours while the notes are on and the reader is signed in; else stop it. */
export async function syncFriendNotes(signedIn: boolean, onPush?: (now: boolean) => void) {
  if (Platform.OS === 'web') return;
  void syncPush(signedIn).then(() => onPush?.(pushed()));
  try {
    const on = settings().friendNotes && signedIn;
    const registered = await TaskManager.isTaskRegisteredAsync(FRIEND_TASK);
    if (on && !registered) await BackgroundTask.registerTaskAsync(FRIEND_TASK, { minimumInterval: EVERY });
    if (!on && registered) await BackgroundTask.unregisterTaskAsync(FRIEND_TASK);
  } catch {
    // A nicety: the app carries on without it.
  }
}
