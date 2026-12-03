import Constants from 'expo-constants';
import { Platform } from 'react-native';

// How Story Heart names itself to the services it asks. Project Gutenberg asks every app that downloads its books for
// a user agent with a way to reach the developer; Open Library asks apps to name themselves too. Browsers don't let a
// page set this, so the web preview sends none.

export const USER_AGENT = `StoryHeart/${Constants.expoConfig?.version ?? '0.1'} (+https://inigo-code.github.io/)`;

export const UA: Record<string, string> = Platform.OS === 'web' ? {} : { 'User-Agent': USER_AGENT };
