import createIconSet from '@expo/vector-icons/createIconSet';

import glyphs from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialIcons.json';

// Material Icons in their rounded cut (filled) and outlined cut, from Google's material-design-icons (Apache 2.0).
// The two share Material Icons' code points, so one glyph map serves both. A selected tab or a pressed state is
// rounded and filled; everything at rest is outlined, as on the approved board.

export const Rounded = createIconSet(glyphs, 'MaterialIconsRound-Regular', require('../../assets/fonts/MaterialIconsRound-Regular.otf'));
export const Outlined = createIconSet(glyphs, 'MaterialIconsOutlined-Regular', require('../../assets/fonts/MaterialIconsOutlined-Regular.otf'));

export type IconName = keyof typeof glyphs;

/** An outlined icon as a letter, to set inside a line of text: one text view instead of a row of views. */
export const ICON_FONT = 'MaterialIconsOutlined-Regular';
export const glyph = (name: IconName) => String.fromCodePoint(glyphs[name]);
