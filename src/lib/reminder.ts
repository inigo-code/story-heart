import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { Linking } from 'react-native';

import { onDiary, readingNow } from './diary';
import { onProgress, progressNow } from './progress';
import { PLAIN, namesBook, noteFor } from './reminderNotes';
import { settings } from './settings';

// The reading reminder, off until the reader turns it on: one note a day at their time, made on the phone (no server
// sends it). It names the book being read and how far along it is, to see it through to the end (Inigo, 2026-12-05:
// "asking them to complete the book/audiobook as an encouragement"), unless the reader keeps the lock screen plain
// (`reminderBook`). A day whose reading is already done gets none.
// The next two weeks are set ahead, each day's own note, and set again whenever the app opens, the diary moves or the
// day's minutes change, so the book and the percent are the latest. After two weeks away the notes stop by
// themselves. A tap opens the book's page in the diary, with Continue on it.

const CHANNEL = 'reminder';
const DAYS = 14;

/** Whether the phone lets the app show notifications, asking the first time. */
export async function allowReminders(): Promise<'yes' | 'no' | 'blocked'> {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return 'yes';
  if (!now.canAskAgain) return 'blocked';
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted ? 'yes' : asked.canAskAgain ? 'no' : 'blocked';
}

/** The phone's settings page for Story Heart, where notifications can be allowed again. */
export const openPhoneSettings = () => Linking.openSettings();

let running: Promise<void> = Promise.resolve();

/** Set the next two weeks' notes from the settings and the diary: none when off. Never throws; one at a time. */
export function syncReminder(): Promise<void> {
  running = running.then(setNotes, setNotes);
  return running;
}

async function setNotes() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const s = settings();
    if (!s.reminderOn) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reading reminder', importance: AndroidImportance.DEFAULT });
    const book = namesBook() ? readingNow()[0] : undefined;
    const { streak, done } = progressNow();
    const now = new Date();
    for (let i = 0; i < DAYS; i++) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, Math.floor(s.reminderMinutes / 60), s.reminderMinutes % 60);
      if (at.getTime() <= now.getTime() + 60_000) continue;
      // Today already read: no note today.
      if (i === 0 && done) continue;
      const day = at.getDate();
      // The streak is named only where it's known: today (unread, so it runs to yesterday), and tomorrow when today is
      // done. The notes are set again as soon as the reader reads, so later days catch up then.
      const run = i === 0 || (i === 1 && done) ? streak : 0;
      const note = book ? noteFor(book, day, run) : PLAIN[day % PLAIN.length]!;
      await Notifications.scheduleNotificationAsync({
        content: { title: note.title, body: note.body, data: note.book ? { entry: note.book } : {} },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      });
    }
  } catch {
    // The reminder is a nicety: the app carries on without it.
  }
}

/** Open what a note was about: the book, or Friends. */
function opened(r: Notifications.NotificationResponse | null) {
  const data = r?.notification.request.content.data as { entry?: string; to?: string } | undefined;
  if (data?.entry) router.push({ pathname: '/entry/[id]', params: { id: data.entry } });
  // A note from friends (friendNotes.ts).
  else if (data?.to === 'friends') router.push('/friends');
}

/** At start (after the splash): set the notes, keep them current, and open a tapped note's book. */
export function startReminder() {
  syncReminder();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const later = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (settings().reminderOn) syncReminder();
    }, 3000);
  };
  const offDiary = onDiary(later);
  const offProgress = onProgress(later);
  const tap = Notifications.addNotificationResponseReceivedListener(opened);
  Notifications.getLastNotificationResponseAsync()
    .then((r) => {
      opened(r);
      if (r) Notifications.clearLastNotificationResponseAsync().catch(() => {});
    })
    .catch(() => {});
  return () => {
    offDiary();
    offProgress();
    tap.remove();
    if (timer) clearTimeout(timer);
  };
}
