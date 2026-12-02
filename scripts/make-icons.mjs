// Renders Story Heart's icons from the story flame mark (picked at gate 2, 2026-12-02): a flame with a rose heart at
// its core, rising from an open book, on plum.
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

const ROSE = '#FF4D6D', CREAM = '#FBF3E2', CREAM2 = '#F1E3C6', INK = '#C9B48E';

// The mark is drawn in a 1024 box; its bounds are x 216-808, y 140-884, so its centre is (512, 512).
const FLAME = 'M512 692 C412 688 338 612 338 500 C338 420 376 362 418 312 C420 360 440 392 470 404 '
  + 'C452 316 476 226 540 140 C560 230 650 290 680 400 C704 486 690 600 616 656 C586 678 552 690 512 692 Z';
const INNER = 'M512 676 C446 672 400 622 400 552 C400 476 452 430 488 378 C504 354 516 326 526 296 '
  + 'C540 360 604 408 620 478 C640 566 596 668 512 676 Z';
const HEART = 'M512 652 C452 606 402 566 402 512 C402 472 430 444 466 444 C486 444 502 454 512 470 '
  + 'C522 454 538 444 558 444 C594 444 622 472 622 512 C622 566 572 606 512 652 Z';
const COVER = 'M512 694 C420 646 300 640 216 662 L216 852 C300 830 420 836 512 884 C604 836 724 830 808 852 '
  + 'L808 662 C724 640 604 646 512 694 Z';
const COVER_TOP = 'M216 662 C300 640 420 646 512 694 C604 646 724 640 808 662';
const SPARKS = [[382, 236, 13], [650, 196, 10], [700, 300, 8]];

const MARK = `
  <defs><linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD66E"/><stop offset="1" stop-color="#F2843A"/></linearGradient></defs>
  <g fill="#FFD66E">${SPARKS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
  <path d="${FLAME}" fill="url(#fl)"/>
  <path d="${INNER}" fill="#FFE7A3"/>
  <path d="${HEART}" fill="${ROSE}"/>
  <ellipse cx="452" cy="488" rx="22" ry="13" transform="rotate(-38 452 488)" fill="#fff" opacity=".35"/>
  <path d="${COVER}" fill="#B97A1E"/>
  <path d="M512 680 C424 634 312 628 234 648 L234 834 C312 814 424 820 512 866 Z" fill="#E9D9B8"/>
  <path d="M512 680 C600 634 712 628 790 648 L790 834 C712 814 600 820 512 866 Z" fill="#DCC9A3"/>
  <path d="M512 666 C428 622 322 614 250 634 L250 818 C322 798 428 806 512 850 Z" fill="${CREAM}"/>
  <path d="M512 666 C596 622 702 614 774 634 L774 818 C702 798 596 806 512 850 Z" fill="${CREAM2}"/>
  <g stroke="${INK}" stroke-width="18" stroke-linecap="round" fill="none">
    <path d="M296 700 C350 688 404 694 454 716"/><path d="M296 760 C350 748 404 754 454 776"/>
    <path d="M570 716 C620 694 674 688 728 700"/><path d="M570 776 C620 754 674 748 728 760"/>
  </g>`;

// One shape for the themed (monochrome) icon and the notification glyph: the flame with the heart cut out, sitting on
// the book's silhouette with its gutter cut, and a gap between flame and book.
export const SILHOUETTE = (fill) => `
  <defs><mask id="mono" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
    <rect width="1024" height="1024" fill="black"/>
    <g fill="white">${SPARKS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 6}"/>`).join('')}</g>
    <path d="${FLAME}" fill="white"/>
    <path d="${HEART}" fill="black"/>
    <path d="${COVER_TOP}" fill="none" stroke="black" stroke-width="64"/>
    <path d="${COVER}" fill="white"/>
    <path d="M512 700 L512 884" stroke="black" stroke-width="34"/>
  </mask></defs>
  <rect width="1024" height="1024" fill="${fill}" mask="url(#mono)"/>`;

// The background: plum, with a warm glow where the flame sits. `s` is the mark's scale, so the glow follows it.
const ground = (s) => `
  <defs><radialGradient id="bg" cx="50%" cy="40%" r="80%"><stop offset="0" stop-color="#3b1d4a"/><stop offset="1" stop-color="#170a22"/></radialGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#F2843A" stop-opacity=".34"/><stop offset="1" stop-color="#F2843A" stop-opacity="0"/></radialGradient></defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="512" cy="${512 + (440 - 512) * s}" r="${420 * s}" fill="url(#glow)"/>`;

const at = (s, body) => `<g transform="translate(512 512) scale(${s}) translate(-512 -512)">${body}</g>`;
// The full square icon (icon.png, the Play icon) shows the mark at 0.86; the adaptive foreground keeps it inside the
// safe zone (a circle of 66/108 of the layer, radius 313 px), which 0.69 does for the book's far corners.
const FULL = 0.86, ADAPTIVE = 0.69;

const svg = (body, vb = 1024) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}">${body}</svg>`;
const render = (body, px) => new Resvg(svg(body), { fitTo: { mode: 'width', value: px } }).render().asPng();
function out(rel, size, body) {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, render(body, size));
  console.log(rel);
}

const full = ground(FULL) + at(FULL, MARK);
out('assets/icon.png', 1024, full);
out('assets/android-icon-background.png', 1024, ground(ADAPTIVE));
out('assets/android-icon-foreground.png', 1024, at(ADAPTIVE, MARK));
out('assets/android-icon-monochrome.png', 1024, at(ADAPTIVE, SILHOUETTE('#000')));
out('assets/splash-icon.png', 1024, `<clipPath id="c"><circle cx="512" cy="512" r="512"/></clipPath><g clip-path="url(#c)">${full}</g>`);
out('assets/favicon.png', 48, full);
out('store/graphics/icon-512.png', 512, full);
writeFileSync(join(root, 'design', 'story-heart-icon.svg'), svg(full) + '\n');
console.log('design/story-heart-icon.svg');

// --preview <png>: the icon big, as a launcher would mask it (circle and squircle, from the adaptive layers), at 48 and
// 24 px on light and dark, and the themed icon, to check by eye.
const p = process.argv.indexOf('--preview');
if (p > 0) {
  const img = (body, x, y, px, clip = '') => `<image x="${x}" y="${y}" width="${px}" height="${px}" ${clip} href="data:image/png;base64,${render(body, px).toString('base64')}"/>`;
  const adaptive = ground(ADAPTIVE) + at(ADAPTIVE, MARK);
  // A launcher shows the middle 72 of the 108 dp layers, so crop to that before masking.
  const crop = (px) => `<g transform="translate(${-px / 4} ${-px / 4}) scale(1.5)">`;
  const masked = (x, y, px, shape) => `<clipPath id="m${x}"><${shape}/></clipPath><g clip-path="url(#m${x})" transform="translate(${x} ${y})">`
    + `<g transform="scale(1.5) translate(${-px / 6} ${-px / 6})"><image width="${px}" height="${px}" href="data:image/png;base64,${render(adaptive, px).toString('base64')}"/></g></g>`;
  void crop;
  const r = 140;
  const sheet = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1240" height="560">
    <rect width="1240" height="560" fill="#f6f1e7"/>
    ${img(full, 40, 40, 480)}
    ${masked(560, 40, 280, `circle cx="${560 + r}" cy="${40 + r}" r="${r}"`).replace(`<clipPath id="m560"><circle cx="${560 + r}" cy="${40 + r}" r="${r}"/>`, `<clipPath id="m560"><circle cx="${r}" cy="${r}" r="${r}"/>`)}
    ${masked(880, 40, 280, `rect width="280" height="280" rx="84"`)}
    <rect x="560" y="360" width="320" height="80" fill="#efece5"/><rect x="880" y="360" width="320" height="80" fill="#121212"/>
    ${img(full, 584, 376, 48)}${img(full, 652, 388, 24)}${img(full, 904, 376, 48)}${img(full, 972, 388, 24)}
    <rect x="560" y="450" width="640" height="80" fill="#2b2b2f"/>
    ${img(at(ADAPTIVE, SILHOUETTE('#E8DEF8')), 584, 458, 64)}${img(at(ADAPTIVE * 1.4, SILHOUETTE('#fff')), 672, 478, 24)}${img(at(ADAPTIVE * 1.4, SILHOUETTE('#fff')), 712, 470, 40)}
  </svg>`;
  writeFileSync(process.argv[p + 1], new Resvg(sheet).render().asPng());
  console.log('wrote', process.argv[p + 1]);
}
