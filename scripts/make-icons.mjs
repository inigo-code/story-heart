// Renders Story Heart's icons from its mark (chosen 2026-12-04, design/icon-ideas/round12-fresh.png, idea 2): an open
// book, and rising out of it a sound wave whose bars make a heart. Book, audiobook and podcast in one shape: the heart
// in the flame's orange (C.flame, the one orange of the app's warm and bold look, 2026-12-10; it was rose before), the
// book's cover a deeper burnt brown so the two stay apart, cream pages, on a warm dark ground.
// Usage: node scripts/make-icons.mjs [--preview <png>]
// Writes assets/icon.png, the adaptive foreground, background and monochrome, splash-icon.png, favicon.png,
// store/graphics/icon-512.png and design/story-heart-icon.svg (the full icon as one SVG).
// The notification icon (assets/notification-icon.png) is made with the other Heart Apps' in
// Heart Apps/Tools/expo/notification-icons.mjs, so they stay distinct.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// resvg: this app's own once it has node_modules, until then Kural Heart's.
const from = existsSync(join(root, 'node_modules', '@resvg', 'resvg-js')) ? root : join(root, '..', 'Kural Heart');
const { Resvg } = createRequire(join(from, 'package.json'))('@resvg/resvg-js');

const ROSE = '#FF6B2C', COVER = '#9E3A12', PAGE = '#FBF3E2', PAGE2 = '#eadcc3', LINES = '#cdb998';

// The mark is drawn in a 512 box, bounds x 88-424, y 67-442, centre (256, 255), and set into the 1024 box at twice
// that size, centred.
const HEART = { cx: 256, cy: 168, s: 8.4 };
/** The heart curve x = 16 sin³t, y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t, round (cx, cy), s px a unit. */
const heartPts = ({ cx, cy, s }, n) => Array.from({ length: n }, (_, i) => {
  const t = (i / n) * Math.PI * 2;
  return [cx + s * 16 * Math.sin(t) ** 3, cy - s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
});
/** Where the heart's edge is at x: its top and bottom. */
function heartSpan(x) {
  const pts = heartPts(HEART, 2000);
  let top = Infinity, bot = -Infinity;
  pts.forEach(([ax, ay], i) => {
    const [bx, by] = pts[(i + 1) % pts.length];
    if ((ax - x) * (bx - x) <= 0 && ax !== bx) {
      const y = ay + ((x - ax) / (bx - ax)) * (by - ay);
      top = Math.min(top, y);
      bot = Math.max(bot, y);
    }
  });
  return [top, bot];
}
// The sound wave: 17 rounded bars across the heart's width, each as tall as the heart is there.
const BARS = (() => {
  const n = 17, x0 = 112, x1 = 400, bw = (x1 - x0) / n, w = bw - 5;
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + bw * (i + 0.5);
    const [t, b] = heartSpan(x);
    if (isFinite(t)) out.push({ x: x - w / 2, y: t - 3, w, h: b - t + 6 });
  }
  return out;
})();
const bars = (fill) => BARS.map((b) => `<rect x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${b.w.toFixed(1)}" height="${b.h.toFixed(1)}" rx="${(b.w / 2).toFixed(1)}" fill="${fill}"/>`).join('');
const BOOK = 'M256 330C204 302 140 296 88 308V420C140 408 204 414 256 442C308 414 372 408 424 420V308C372 296 308 302 256 330Z';
const LEFT = 'M256 316C208 290 150 284 102 294V402C150 392 208 398 256 424Z';
const RIGHT = 'M256 316C304 290 362 284 410 294V402C362 392 304 398 256 424Z';
const PAGE_TOP = 'M102 294C150 284 208 290 256 316C304 290 362 284 410 294';
const into1024 = (body) => `<g transform="translate(512 512) scale(2) translate(-256 -255)">${body}</g>`;

const MARK = into1024(`
  ${bars(ROSE)}
  <path d="${BOOK}" fill="${COVER}"/>
  <path d="${LEFT}" fill="${PAGE}"/>
  <path d="${RIGHT}" fill="${PAGE2}"/>
  <g fill="none" stroke="${LINES}" stroke-width="9" stroke-linecap="round">
    <path d="M132 328C168 320 204 324 234 338"/><path d="M132 360C168 352 204 356 234 370"/>
    <path d="M278 338C308 324 344 320 380 328"/><path d="M278 370C308 356 344 352 380 360"/>
  </g>`);

// One shape for the themed (monochrome) icon: the bars, a gap, then the book's silhouette with its gutter cut.
export const SILHOUETTE = (fill) => `
  <defs><mask id="mono" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
    <rect width="1024" height="1024" fill="black"/>
    ${into1024(`${bars('white')}
      <path d="${PAGE_TOP}" transform="translate(0 -4)" fill="none" stroke="black" stroke-width="26" stroke-linejoin="round"/>
      <path d="${BOOK}" fill="white"/><path d="${LEFT}" fill="white"/><path d="${RIGHT}" fill="white"/>
      <path d="M256 322V438" stroke="black" stroke-width="14"/>`)}
  </mask></defs>
  <rect width="1024" height="1024" fill="${fill}" mask="url(#mono)"/>`;

// The ground: warm near-black, lighter where the heart sits.
const GROUND = `
  <defs><radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#2b2420"/><stop offset="1" stop-color="#120f0e"/></radialGradient></defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>`;

const at = (s, body) => `<g transform="translate(512 512) scale(${s}) translate(-512 -512)">${body}</g>`;
// The full square icon (icon.png, the Play icon) shows the mark at 0.96; the adaptive foreground keeps it inside the
// safe zone (a circle of 66/108 of the layer, radius 313 px), which 0.66 does for the book's corners.
const FULL = 0.96, ADAPTIVE = 0.66;

const svg = (body, vb = 1024) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}">${body}</svg>`;
const render = (body, px) => new Resvg(svg(body), { fitTo: { mode: 'width', value: px } }).render().asPng();
function out(rel, size, body) {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, render(body, size));
  console.log(rel);
}

const full = GROUND + at(FULL, MARK);
out('assets/icon.png', 1024, full);
out('assets/android-icon-background.png', 1024, GROUND);
out('assets/android-icon-foreground.png', 1024, at(ADAPTIVE, MARK));
out('assets/android-icon-monochrome.png', 1024, at(ADAPTIVE, SILHOUETTE('#000')));
// The splash: Android 12 and later show only the middle two thirds of the picture, in a circle (radius 341 of 1024).
// Drawn to the edge, the book's ends were cut off; the dark round now is that circle, the mark inside it as on the
// adaptive icon.
out('assets/splash-icon.png', 1024, `<clipPath id="c"><circle cx="512" cy="512" r="341"/></clipPath><g clip-path="url(#c)">${GROUND + at(ADAPTIVE, MARK)}</g>`);
out('assets/favicon.png', 48, full);
out('store/graphics/icon-512.png', 512, full);
writeFileSync(join(root, 'design', 'story-heart-icon.svg'), svg(full) + '\n');
console.log('design/story-heart-icon.svg');

// --preview <png>: the icon big, as a launcher masks it (circle and squircle, from the adaptive layers), at 48 and
// 24 px on light and dark, and the themed icon, to check by eye.
const p = process.argv.indexOf('--preview');
if (p > 0) {
  const img = (body, x, y, px) => `<image x="${x}" y="${y}" width="${px}" height="${px}" href="data:image/png;base64,${render(body, px).toString('base64')}"/>`;
  const adaptive = GROUND + at(ADAPTIVE, MARK);
  // A launcher shows the middle 72 of the 108 dp layers, so it is scaled by 1.5 round the centre before masking.
  const masked = (x, y, px, shape) => `<clipPath id="m${x}"><${shape}/></clipPath><g transform="translate(${x} ${y})" clip-path="url(#m${x})">`
    + `<g transform="scale(1.5) translate(${-px / 6} ${-px / 6})"><image width="${px}" height="${px}" href="data:image/png;base64,${render(adaptive, px).toString('base64')}"/></g></g>`;
  const r = 140;
  const themed = at(ADAPTIVE * 1.5, SILHOUETTE('#E8DEF8'));
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="560">
    <rect width="1240" height="560" fill="#f6f1e7"/>
    ${img(full, 40, 40, 480)}
    ${masked(560, 40, 280, `circle cx="${r}" cy="${r}" r="${r}"`)}
    ${masked(880, 40, 280, 'rect width="280" height="280" rx="84"')}
    <rect x="560" y="360" width="320" height="80" fill="#efece5"/><rect x="880" y="360" width="320" height="80" fill="#121212"/>
    ${img(full, 584, 376, 48)}${img(full, 652, 388, 24)}${img(full, 904, 376, 48)}${img(full, 972, 388, 24)}
    <rect x="560" y="450" width="640" height="80" fill="#2b2b2f"/>
    <circle cx="616" cy="490" r="32" fill="#3d3a48"/>${img(themed, 584, 458, 64)}
  </svg>`;
  writeFileSync(process.argv[p + 1], new Resvg(sheet).render().asPng());
  console.log('wrote', process.argv[p + 1]);
}
