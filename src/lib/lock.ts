import * as LocalAuthentication from 'expo-local-authentication';
import { AppState } from 'react-native';

// App lock: Android's own fingerprint, face or screen lock (PIN, pattern, password). The app never sees any of them;
// Android only says whether the reader passed. Watch Heart's way, with its fix for prompts Android loses.

export type LockSupport = 'ok' | 'no-screen-lock' | 'unsupported';

/** App lock needs a screen lock or biometrics on the phone. */
export async function lockSupport(): Promise<LockSupport> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    return level === LocalAuthentication.SecurityLevel.NONE ? 'no-screen-lock' : 'ok';
  } catch {
    return 'unsupported';
  }
}

export type AuthResult = 'ok' | 'cancelled' | 'locked-out' | 'failed';

// Android can lose a prompt asked for while the app is coming back, then refuse every later one ('app_cancel') until it
// is cleared; a new request while one is open means the open one was lost, so clear it first.
let open = 0;

async function ask(reason: string) {
  if (open > 0) await LocalAuthentication.cancelAuthenticate().catch(() => {});
  open++;
  try {
    const opts = { promptMessage: reason, disableDeviceFallback: false, biometricsSecurityLevel: 'weak' } as const;
    let r = await LocalAuthentication.authenticateAsync(opts);
    if (!r.success && r.error === 'app_cancel' && AppState.currentState === 'active') {
      await LocalAuthentication.cancelAuthenticate().catch(() => {});
      r = await LocalAuthentication.authenticateAsync(opts);
    }
    return r;
  } finally {
    open--;
  }
}

export async function authenticate(reason: string): Promise<AuthResult> {
  try {
    const r = await ask(reason);
    if (r.success) return 'ok';
    if (r.error === 'lockout') return 'locked-out';
    if (r.error === 'user_cancel' || r.error === 'system_cancel' || r.error === 'app_cancel') return 'cancelled';
    return 'failed';
  } catch {
    return 'failed';
  }
}
