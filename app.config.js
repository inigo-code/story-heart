// app.json holds the whole config; this only adds Firebase, for news from friends the moment it happens (src/lib/push.ts,
// supabase/SETUP.md section 8). Its file is kept out of the public repo (.gitignore), so it comes from:
//   * the EAS environment variable GOOGLE_SERVICES_JSON (a secret file variable in preview and production), on EAS's
//     build servers, which only get what git tracks; or
//   * google-services.json in this folder, for builds on this computer and `expo config`.
// A build with neither still works, with the background check instead (src/lib/friendNotes.ts).
/* global __dirname */
const fs = require('node:fs');
const path = require('node:path');

const LOCAL = './google-services.json';
// app.json leaves this permission out of the app. Push can't arrive without it, so it comes back with the file.
const RECEIVE = 'com.google.android.c2dm.permission.RECEIVE';

module.exports = ({ config }) => {
  const file = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(path.join(__dirname, LOCAL)) ? LOCAL : null);
  if (!file) return config;
  const { blockedPermissions = [], ...android } = config.android;
  return { ...config, plugins: [...(config.plugins ?? []), './plugins/withQuietFirebase'], android: { ...android, blockedPermissions: blockedPermissions.filter((p) => p !== RECEIVE), googleServicesFile: file } };
};
