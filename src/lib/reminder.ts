import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Linking } from 'react-native';

import { settings } from './settings';

// The reading reminder: one gentle notification a day at the reader's time, off until they turn it on. It never names
// a book (the lock screen is for anyone to see), and it's made on the phone: no server sends it. Android keeps it
// across restarts; the app sets it again each time it opens, so a changed time always holds.

const CHANNEL = 'reminder';

const LINES = [
  { title: 'A few pages?', body: 'Ten minutes with a story keeps the flame lit.' },
  { title: 'Story time', body: 'Pick up where you left off, or listen for a while.' },
  { title: 'Your story is waiting', body: 'A chapter, an episode, a few pages. All of it counts.' },
];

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

/** Set the day's reminder from the settings: cancel it when off, (re)schedule it when on. Never throws. */
export async function syncReminder() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const s = settings();
    if (!s.reminderOn) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reading reminder', importance: AndroidImportance.DEFAULT });
    const line = LINES[new Date().getDate() % LINES.length]!;
    await Notifications.scheduleNotificationAsync({
      content: { title: line.title, body: line.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, channelId: CHANNEL, hour: Math.floor(s.reminderMinutes / 60), minute: s.reminderMinutes % 60 },
    });
  } catch {
    // The reminder is a nicety: the app carries on without it.
  }
}
