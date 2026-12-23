import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { initials } from '@/lib/profile';

import { Icon, T } from './parts';
import { C, F, fontFor } from './theme';

// A person's face: their photo, else the first letters of their name, else a quiet figure. Round, on the band.

export function Avatar({ uri, name, size = 40, ring, solid, portrait }: { uri?: string | null; name?: string; size?: number; ring?: string; /** Initials on ink, to read over a cover. */ solid?: boolean; /** A writer's picture, often tall: kept to its upper part, where the face is. */ portrait?: boolean }) {
  const letters = initials(name ?? '');
  const border = ring ? { borderWidth: Math.max(2, size / 22), borderColor: ring } : null;
  // A photo that can't be had leaves the letters.
  const [lost, setLost] = useState<string | null>(null);
  const [here, setHere] = useState<string | null>(null);
  if (uri && lost !== uri)
    return (
      <View style={[{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: C.band }, border]}>
        {/* The letters until the photo is here, so a slow one never leaves a blank. */}
        {letters && here !== uri ? (
          <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <T style={{ fontFamily: fontFor(F.sansBold, letters), fontSize: size * 0.38, lineHeight: size * 0.5, color: C.ink2 }} maxFontSizeMultiplier={1.2}>
              {letters}
            </T>
          </View>
        ) : null}
        <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" contentPosition={portrait ? { top: '12%', left: '50%' } : 'center'} transition={160} recyclingKey={uri} onLoad={() => setHere(uri)} onError={() => setLost(uri)} accessibilityIgnoresInvertColors />
      </View>
    );
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: solid ? C.ink : C.band, alignItems: 'center', justifyContent: 'center' }, border]}>
      {letters ? (
        <T style={{ fontFamily: fontFor(F.sansBold, letters), fontSize: size * 0.38, lineHeight: size * 0.5, color: solid ? C.page : C.ink2 }} maxFontSizeMultiplier={1.2}>
          {letters}
        </T>
      ) : (
        <Icon name="person" size={size * 0.56} color={solid ? C.page : C.mute} filled />
      )}
    </View>
  );
}
