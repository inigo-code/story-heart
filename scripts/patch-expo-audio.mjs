// Run after every npm install (package.json's postinstall), on this machine and on EAS.
//
// expo-audio's Android player waits for 2.5 s of sound before it starts (ExoPlayer's default), and 5 s after it runs
// dry. For streamed audiobooks and episodes that wait is most of the time between Play and the first word. This makes
// the player start after 1 s of sound, and 2.5 s after running dry, as podcast apps tune it. The rest of ExoPlayer's
// defaults stay. The change is to one block of expo-audio's AudioPlayer.kt; if a new expo-audio moves that block, this
// says so and changes nothing, so the build still works (only the start is slower).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'node_modules/expo-audio/android/src/main/java/expo/modules/audio/AudioPlayer.kt');
const MARK = '// Story Heart: starts sooner';

if (!fs.existsSync(file)) process.exit(0);
const src = fs.readFileSync(file, 'utf8');
if (src.includes(MARK)) process.exit(0);

const eol = src.includes('\r\n') ? '\r\n' : '\n';
const old = /    \.apply \{\r?\n      if \(bufferDurationMs > 0\) \{\r?\n        setLoadControl\([\s\S]*?\.build\(\)\r?\n        \)\r?\n      \}\r?\n    \}\r?\n/;
if (!old.test(src)) {
  console.warn('patch-expo-audio: AudioPlayer.kt has changed; the start buffer is left at its default.');
  process.exit(0);
}
const now = [
  `    .apply { ${MARK}: 1 s of sound to start, 2.5 s after running dry`,
  '      setLoadControl(',
  '        DefaultLoadControl.Builder()',
  '          .setBufferDurationsMs(',
  '            DefaultLoadControl.DEFAULT_MIN_BUFFER_MS,',
  '            if (bufferDurationMs > 0) bufferDurationMs.toInt().coerceAtLeast(DefaultLoadControl.DEFAULT_MIN_BUFFER_MS) else DefaultLoadControl.DEFAULT_MAX_BUFFER_MS,',
  '            1000,',
  '            2500',
  '          )',
  '          .build()',
  '      )',
  '    }',
  '',
].join(eol);
fs.writeFileSync(file, src.replace(old, now));
console.log('patch-expo-audio: the player starts after 1 s of sound.');
