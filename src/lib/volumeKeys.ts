import { requireOptionalNativeModule } from 'expo';
import { useEffect, useRef } from 'react';

// The volume keys turn the reader's pages on Android (modules/volume-keys). Elsewhere, and in the web preview, nothing.

type VolumeKeys = {
  setEnabled(on: boolean): void;
  /** Older builds lack it. */
  setMediaVolume?(on: boolean): void;
  addListener(name: 'onKey', listener: (e: { key: 'next' | 'prev' }) => void): { remove(): void };
};

const native = requireOptionalNativeModule<VolumeKeys>('VolumeKeys');

/** While `on`, the volume keys set the media volume (the voice reading aloud), even between its sentences. */
export function useMediaVolume(on: boolean) {
  useEffect(() => {
    if (!native?.setMediaVolume || !on) return;
    native.setMediaVolume(true);
    return () => native.setMediaVolume?.(false);
  }, [on]);
}

/** While `on`, volume down calls `onKey('next')` and volume up `onKey('prev')`, and the volume stays put. */
export function useVolumeKeys(on: boolean, onKey: (key: 'next' | 'prev') => void) {
  const handler = useRef(onKey);
  useEffect(() => {
    handler.current = onKey;
  });
  useEffect(() => {
    if (!native || !on) return;
    native.setEnabled(true);
    const sub = native.addListener('onKey', (e) => handler.current(e.key));
    return () => {
      sub.remove();
      native.setEnabled(false);
    };
  }, [on]);
}
