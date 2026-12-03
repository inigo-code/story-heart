// The web preview can't ask for a fingerprint; App lock is for the phone (the preview lets it through in development).

export type LockSupport = 'ok' | 'no-screen-lock' | 'unsupported';
export type AuthResult = 'ok' | 'cancelled' | 'locked-out' | 'failed';

export async function lockSupport(): Promise<LockSupport> {
  return __DEV__ ? 'ok' : 'unsupported';
}

export async function authenticate(_reason: string): Promise<AuthResult> {
  return __DEV__ ? 'ok' : 'failed';
}
