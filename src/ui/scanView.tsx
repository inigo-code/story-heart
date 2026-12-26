import { requireNativeView } from 'expo';
import type { ComponentType } from 'react';
import { Platform, View, type ViewProps } from 'react-native';

import { canScan } from '@/lib/canScan';

import { C } from './theme';

// The camera's picture in a window (modules/book-scan), reading barcodes while `active`. Only where `canScan` is true.

type Props = ViewProps & {
  active: boolean;
  torch: boolean;
  onCode: (e: { nativeEvent: { code: string } }) => void;
  /** Whether the camera has a light to turn on. */
  onLight: (e: { nativeEvent: { has: boolean } }) => void;
  onTrouble: () => void;
};

/** The web preview has no camera: a plain ground in its place. */
function NoCamera({ style }: Props) {
  return <View style={[style, { backgroundColor: C.deep }]} />;
}

export const ScanView: ComponentType<Props> = Platform.OS === 'web' || !canScan ? NoCamera : requireNativeView<Props>('BookScan');
