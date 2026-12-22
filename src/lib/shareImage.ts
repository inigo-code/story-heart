import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

// A view as a story-sized picture (1080 by 1920), handed to Android's share sheet (Instagram Stories, WhatsApp, the
// gallery). The picture is made on the phone and goes only where the reader sends it.

/** Resolves to false when the phone can't share (the reader is told plainly). */
export async function shareView(view: RefObject<ComponentRef<typeof View> | null>, title: string): Promise<boolean> {
  if (!view.current || !(await Sharing.isAvailableAsync())) return false;
  const uri = await captureRef(view, { format: 'png', width: 1080, height: 1920, result: 'tmpfile' });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title });
  return true;
}

/** A comic's page (a data: address of a JPEG), handed to the share sheet as a file named after the comic. */
export async function sharePicture(data: string, title: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  const name = title.replace(/[^\p{L}\p{M}\p{N} ]+/gu, ' ').trim().slice(0, 60) || 'Comic';
  const f = new File(Paths.cache, `${name}.jpg`);
  if (f.exists) f.delete();
  await f.write(data.slice(data.indexOf(',') + 1), { encoding: 'base64' });
  await Sharing.shareAsync(f.uri, { mimeType: 'image/jpeg', dialogTitle: title });
  return true;
}
