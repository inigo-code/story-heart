// A tap on a friend's news (src/lib/push.ts) opens what it's about, however the app starts. Android often closes an app nobody
// is using and keeps its place in the recents: the window then starts again from the tap it was first opened by, and the new tap
// follows a moment later. The old one is taken out here, so it isn't answered twice; the new one, which expo dropped when it came
// before the app had loaded, is kept by patches/expo+58.1.1.patch.
const { withMainActivity } = require('expo/config-plugins');

const AT = '    super.onCreate(null)';
const OLD = `    // withKeptTaps: brought back by Android or from the recents, so what it was first opened by has been answered.
    if (savedInstanceState != null || (intent.flags and android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) {
      intent = android.content.Intent(intent).apply { removeExtra("google.message_id") }
    }
`;

module.exports = function withKeptTaps(config) {
  return withMainActivity(config, (c) => {
    if (c.modResults.contents.includes('withKeptTaps')) return c;
    if (!c.modResults.contents.includes(AT)) throw new Error('withKeptTaps: super.onCreate(null) not found in MainActivity');
    c.modResults.contents = c.modResults.contents.replace(AT, OLD + AT);
    return c;
  });
};
