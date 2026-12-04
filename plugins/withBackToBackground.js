// Back on the first screen puts Story Heart in the background, as podcast and reading apps do, instead of closing it:
// Android 12 and later were meant to do this for a root activity, but through React Native's back handling the
// activity finishes, so the next open starts from the splash and every page draws again (QA.md 73). The template's
// invokeDefaultOnBackPressed is replaced with one that moves the task back whenever it can, on every version.
const { withMainActivity } = require('expo/config-plugins');

const BODY = `override fun invokeDefaultOnBackPressed() {
      // Story Heart (plugins/withBackToBackground.js): stay open in the background, as on Android 12 and later.
      if (!moveTaskToBack(false)) {
          super.invokeDefaultOnBackPressed()
      }
  }`;

module.exports = function withBackToBackground(config) {
  return withMainActivity(config, (c) => {
    const src = c.modResults.contents;
    if (src.includes('withBackToBackground')) return c;
    const start = src.indexOf('override fun invokeDefaultOnBackPressed()');
    if (start < 0) throw new Error('withBackToBackground: invokeDefaultOnBackPressed not found in MainActivity');
    // The method ends at the brace that closes its body.
    let depth = 0;
    let end = -1;
    for (let i = src.indexOf('{', start); i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}' && --depth === 0) {
        end = i + 1;
        break;
      }
    }
    c.modResults.contents = src.slice(0, start) + BODY + src.slice(end);
    return c;
  });
};
