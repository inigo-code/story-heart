// Draws SVG files to PNG with the app's fonts, for flat.py: node tools/badges/render.mjs <jobs.json>
// Each job is { svg, out, width }.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const fonts = ['Bricolage-Cover', 'Inter-Bold', 'Inter-Display'].map((f) => join(root, 'assets', 'fonts', `${f}.ttf`));
for (const job of JSON.parse(readFileSync(process.argv[2], 'utf8'))) {
  const r = new Resvg(readFileSync(job.svg, 'utf8'), {
    fitTo: { mode: 'width', value: job.width },
    font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Bricolage-Cover' },
  });
  writeFileSync(job.out, r.render().asPng());
}
