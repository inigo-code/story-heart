// Selecting text: Android draws the two handles and the caret in its own teal unless the app's theme names a colour.
// They take the flame's orange, as everything you can press does (`C.flame` in src/ui/theme.ts, the same in both looks).
const { withAndroidColors, withAndroidStyles, AndroidConfig } = require('expo/config-plugins');

const FLAME = '#FF6B2C';
const NAME = 'flameHandles';

module.exports = function withFlameHandles(config) {
  config = withAndroidColors(config, (c) => {
    c.modResults = AndroidConfig.Colors.assignColorValue(c.modResults, { name: NAME, value: FLAME });
    return c;
  });
  return withAndroidStyles(config, (c) => {
    const parent = AndroidConfig.Styles.getAppThemeGroup();
    // Both names: AppCompat's own controls read the first, the system's (the reader's page is one) the second.
    for (const name of ['colorControlActivated', 'android:colorControlActivated']) {
      c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, { add: true, parent, name, value: `@color/${NAME}` });
    }
    return c;
  });
};
