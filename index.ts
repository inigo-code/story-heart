// The app's entry. Notes from friends' background check is defined here, before the app, since Android can call it with
// the app closed. Then Expo Router.
import { defineFriendTask } from './src/lib/friendNotes';
import 'expo-router/entry';

defineFriendTask();
