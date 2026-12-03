// The web preview has no folder picker; backups are saved and opened in the app on the phone.

type Backup = { app: 'story-heart'; version: 1; at: number; data: Record<string, unknown> };

export async function saveBackup(): Promise<string | null> {
  return null;
}

export async function pickBackup(): Promise<{ backup?: Backup; books?: number; quotes?: number; at?: number; why?: string } | null> {
  return null;
}

export async function restoreBackup(_b: Backup) {}
