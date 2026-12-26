import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

const native = requireOptionalNativeModule<{ hasCamera(): boolean }>('BookScan');

/** Whether this phone can scan: not in the web preview (but for its look), a build before 1.0.7, or with no camera. */
export const canScan = (() => {
  if (Platform.OS === 'web') return __DEV__;
  try {
    return !!native?.hasCamera();
  } catch {
    return false;
  }
})();
