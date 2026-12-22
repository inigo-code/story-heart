// The app's entry. Notes from friends' background check is defined here, before the app, since Android can call it with
// the app closed; so is the home-screen widget's handler. Then Expo Router.
import { defineFriendTask } from './src/lib/friendNotes';
import { registerWidgets } from './src/widget/widgets';
import 'expo-router/entry';

defineFriendTask();
registerWidgets();
