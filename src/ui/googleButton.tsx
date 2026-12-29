import { Image } from 'expo-image';
import { ActivityIndicator, Pressable } from 'react-native';

import { T } from './parts';
import { DARK, R } from './theme';

// Google's own colours for its button, light and dark: its rules allow no others, so the flame's orange stays out of it
// (developers.google.com/identity/branding-guidelines). Size, shape and type are the app's own Button's.
const LOOK = DARK ? { fill: '#131314', line: '#8E918F', text: '#E3E3E3' } : { fill: '#FFFFFF', line: '#747775', text: '#1F1F1F' };

export function GoogleButton({ onPress, busy, disabled }: { onPress: () => void; busy?: boolean; disabled?: boolean }) {
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={busy ? 'Signing in with Google' : 'Continue with Google'}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => ({
        minHeight: 52,
        paddingVertical: 4,
        paddingHorizontal: 16,
        borderRadius: R.pill,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        backgroundColor: LOOK.fill,
        borderColor: LOOK.line,
        opacity: disabled ? 0.55 : pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}>
      {busy ? <ActivityIndicator size="small" color={LOOK.text} /> : <Image source={require('../../assets/google-g.png')} style={{ width: 20, height: 20 }} contentFit="contain" />}
      {/* On two lines, in the largest text, the words stay beside the logo. */}
      <T v="label" color={LOOK.text} style={{ flexShrink: 1, fontSize: 16 }}>
        {busy ? 'Signing in…' : 'Continue with Google'}
      </T>
    </Pressable>
  );
}
