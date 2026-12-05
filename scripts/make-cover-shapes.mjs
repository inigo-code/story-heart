// Renders the designed covers' grounds and shapes (src/ui/coverShapes.ts: 9 shapes in 11 colourings) as small PNGs
// in assets/covers/shapes/, and writes src/ui/coverPictures.ts, which requires them. Small covers show these pictures:
// a picture is decoded away from the screen's thread and drawn from memory, where react-native-svg drew every cover
// afresh as a shelf scrolled. Big covers stay vector, from the same paths.
// Usage: node scripts/make-cover-shapes.mjs   (again after changing coverShapes.ts)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { Resvg } = createRequire(join(root, 'package.json'))('@resvg/resvg-js');
const { KINDS, PALETTE, coverSvg } = await import(pathToFileURL(join(root, 'src', 'ui', 'coverShapes.ts')).href);

// Wide enough for a cover up to 140 dp across on a 3x screen (cover.tsx's PICTURE_UP_TO).
const WIDTH = 420;
const out = join(root, 'assets', 'covers', 'shapes');
mkdirSync(out, { recursive: true });

const lines = [];
let bytes = 0;
for (const kind of KINDS) {
  PALETTE.forEach(([bg, fg], i) => {
    const png = new Resvg(coverSvg(kind, bg, fg, WIDTH), { fitTo: { mode: 'width', value: WIDTH } }).render().asPng();
    writeFileSync(join(out, `${kind}-${i}.png`), png);
    bytes += png.length;
    lines.push(`  '${kind}|${bg}|${fg}': require('../../assets/covers/shapes/${kind}-${i}.png'),`);
  });
}

writeFileSync(
  join(root, 'src', 'ui', 'coverPictures.ts'),
  `// Made by scripts/make-cover-shapes.mjs: don't edit. Each designed cover's ground and shape as a picture, by
// "shape|ground|colour".
export const COVER_PICTURES: Record<string, number> = {
${lines.join('\n')}
};
`,
);
console.log(`${lines.length} pictures, ${Math.round(bytes / 1024)} KB`);
