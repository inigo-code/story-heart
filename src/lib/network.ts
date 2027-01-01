import { requireOptionalNativeModule } from 'expo';

// The phone's connection (modules/network-kind): none, mobile data or another that may cost, or Wi-Fi.

type NetworkKind = { kind(): 'none' | 'metered' | 'unmetered' };
const net = requireOptionalNativeModule<NetworkKind>('NetworkKind');

/** The connection: unknown in the web preview or an older build. */
export function connection(): 'none' | 'metered' | 'unmetered' | 'unknown' {
  try {
    return net?.kind() ?? 'unknown';
  } catch {
    return 'unknown';
  }
}
