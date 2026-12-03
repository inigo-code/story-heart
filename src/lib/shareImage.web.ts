import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

// The web preview has no share sheet for pictures; the Recap is shared from the phone.

export async function shareView(_view: RefObject<ComponentRef<typeof View> | null>, _title: string): Promise<boolean> {
  return false;
}
