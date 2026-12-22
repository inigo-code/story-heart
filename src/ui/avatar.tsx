import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { initials } from '@/lib/profile';

import { Icon, T } from './parts';
import { C, F, fontFor } from './theme';

// A person's face: their photo, else the first letters of their name, else a quiet figure. Round, on the band.

export function Avatar({ uri, name, size = 40, ring, solid }: { uri?: string | null; name?: string; size?: number; ring?: string; /** Initials on ink, to read over a cover. */ solid?: boolean }) {
  const letters = initials(name ?? '');
  const border = ring ? { borderWidth: Math.max(2, size / 22), borderColor: ring } : null;
  // A photo that can't be had leaves the letters.
  const [lost, setLost] = useState<string | null>(null);
  if (uri && lost !== uri)
    return (
      <View style={[{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: C.band }, border]}>
        <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" transition={160} recyclingKey={uri} onError={() => setLost(uri)} accessibilityIgnoresInvertColors />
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
