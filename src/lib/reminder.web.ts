// The web preview has no reminders; they're set on the phone.

export async function allowReminders(): Promise<'yes' | 'no' | 'blocked'> {
  return 'no';
}

export const openPhoneSettings = () => {};

export async function syncReminder() {}

export function startReminder() {
  return () => {};
}
