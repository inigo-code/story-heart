// Publishes an over-the-air update that the installed builds will take.
//
// The released builds are EAS builds (eas.json sets each one's channel), made from app.json as it is, so a plain
// `eas update` computes the same runtime fingerprint (1.0.0: d5de2385). Don't add updates.requestHeaders to app.json,
// even for a moment: the header is part of the fingerprint, and the update would go to a runtime no phone has. Local
// debug builds in C:\sh don't take updates.
//
//   node scripts/ota.mjs "What changed"              both channels: preview (GitHub, F-Droid), then production (Play)
//   node scripts/ota.mjs "What changed" preview      one channel
//
// Heart Apps\Tools\expo\ota.py does the same with checks (python ota.py story-heart "What changed").
// The export goes to .expo/ota (ignored by git), not eas's default dist/.
//
// Only for JavaScript changes: after a native change (a library, a plugin, app.json, a font), make new builds instead.

import { spawnSync } from 'node:child_process';

const [message, only] = process.argv.slice(2);
if (!message) {
  console.error('Usage: node scripts/ota.mjs "message" [preview|production]');
  process.exit(1);
}
const channels = only ? [only] : ['preview', 'production'];
const win = process.platform === 'win32';
const run = (args) => spawnSync('npx', args, { stdio: 'inherit', shell: win }).status;

for (const channel of channels) {
  console.log(`\n${channel}: publishing for the builds that listen on it`);
  if (run(['eas-cli', 'update', '--channel', channel, '--environment', channel, '--platform', 'android', '--input-dir', '.expo/ota', '--message', win ? JSON.stringify(message) : message]) !== 0) {
    process.exit(1);
  }
}
