import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { Resvg } = createRequire('C:/Users/Inigo/Desktop/Projects/Heart Apps/Story Heart/package.json')('@resvg/resvg-js');

const ROSE = '#FF4D6D', CREAM = '#FBF3E2', DARK = '#171412', INK = '#1E1A17', FLAME = '#F2843A';
const HEART = 'M512 652 C452 606 402 566 402 512 C402 472 430 444 466 444 C486 444 502 454 512 470 C522 454 538 444 558 444 C594 444 622 472 622 512 C622 566 572 606 512 652 Z';
const heart = (cx, cy, k, fill = ROSE) => `<path d="${HEART}" fill="${fill}" transform="translate(${cx} ${cy}) scale(${k}) translate(-512 -548)"/>`;
const bg = (c) => `<rect width="1024" height="1024" fill="${c}"/>`;
const rad = (d) => (d * Math.PI) / 180;
/** An arc of radius r round (cx, cy), from angle a to b in degrees (0 = up, clockwise). */
const arc = (cx, cy, r, a, b) => {
  const p = (t) => [cx + r * Math.sin(rad(t)), cy - r * Math.cos(rad(t))];
  const [x0, y0] = p(a), [x1, y1] = p(b);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};
const strokes = (paths, c = CREAM, w = 40) => `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${paths.map((d) => `<path d="${d}"/>`).join('')}</g>`;
// An open book in one line: its two pages' tops meeting at the spine, and its foot.
const bookLine = (y = 700, c = CREAM, w = 40, s = 1) => {
  const L = 512 - 280 * s, R = 512 + 280 * s, h = 120 * s;
  return strokes([
    `M${L} ${y} C${512 - 190 * s} ${y - 44 * s} ${512 - 80 * s} ${y - 34 * s} 512 ${y + 14 * s} C${512 + 80 * s} ${y - 34 * s} ${512 + 190 * s} ${y - 44 * s} ${R} ${y}`,
    `M${L} ${y} L${L} ${y + h} C${512 - 190 * s} ${y + h - 40 * s} ${512 - 80 * s} ${y + h - 30 * s} 512 ${y + h + 18 * s} C${512 + 80 * s} ${y + h - 30 * s} ${512 + 190 * s} ${y + h - 40 * s} ${R} ${y + h} L${R} ${y}`,
    `M512 ${y + 14 * s} L512 ${y + h + 18 * s}`,
  ], c, w);
};

const V = {
  'S1  The heart sends': () => `${bg(DARK)}${heart(512, 470, 1.15)}
    ${strokes([arc(512, 470, 200, 235, 305), arc(512, 470, 290, 238, 302), arc(512, 470, 200, 55, 125), arc(512, 470, 290, 58, 122)])}
    ${bookLine(700)}`,
  'S2  Heart as the signal\'s dot': () => `${bg(DARK)}${heart(512, 560, 1.0)}
    ${strokes([arc(512, 600, 190, -42, 42), arc(512, 600, 290, -42, 42), arc(512, 600, 390, -42, 42)])}
    ${bookLine(720)}`,
  'S3  Signal from the book': () => `${bg(DARK)}
    ${strokes([arc(512, 640, 150, -45, 45), arc(512, 640, 250, -45, 45), arc(512, 640, 350, -45, 45)])}
    ${heart(512, 600, 0.62)}
    ${bookLine(690)}`,
  'S4  Only heart and signal': () => `${bg(DARK)}${heart(512, 530, 1.5)}
    ${strokes([arc(512, 530, 250, 238, 302), arc(512, 530, 350, 242, 298), arc(512, 530, 250, 58, 122), arc(512, 530, 350, 62, 118)], CREAM, 44)}`,
  'S5  Fewer, heavier lines': () => `${bg(DARK)}${heart(512, 560, 1.2)}
    ${strokes([arc(512, 600, 230, -42, 42), arc(512, 600, 350, -42, 42)], CREAM, 56)}
    ${bookLine(730, CREAM, 56)}`,
  'S6  S2 in light': () => `${bg(CREAM)}${heart(512, 560, 1.0)}
    ${strokes([arc(512, 600, 190, -42, 42), arc(512, 600, 290, -42, 42), arc(512, 600, 390, -42, 42)], INK)}
    ${bookLine(720, INK)}`,
};

const names = Object.keys(V);
names.forEach((n, i) => writeFileSync(`s${i + 1}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${V[n]()}</svg>`));
const COLS = 3, CELL = 470, W = COLS * CELL + 40, H = 2 * 560 + 30;
let board = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#F5F1EA"/>`;
names.forEach((n, i) => {
  const x = 50 + (i % COLS) * CELL, y = 40 + Math.floor(i / COLS) * 560;
  board += `<clipPath id="r${i}"><rect x="${x}" y="${y}" width="360" height="360" rx="82"/></clipPath><g clip-path="url(#r${i})"><svg x="${x}" y="${y}" width="360" height="360" viewBox="0 0 1024 1024">${V[n]()}</svg></g>`;
  [[88, 0], [56, 104], [36, 176]].forEach(([s, dx], j) => {
    board += `<clipPath id="s${i}${j}"><circle cx="${x + dx + s / 2}" cy="${y + 420}" r="${s / 2}"/></clipPath><g clip-path="url(#s${i}${j})"><svg x="${x + dx}" y="${y + 420 - s / 2}" width="${s}" height="${s}" viewBox="0 0 1024 1024">${V[n]()}</svg></g>`;
  });
  board += `<text x="${x}" y="${y + 500}" font-family="Segoe UI, Arial" font-size="24" fill="#222">${n.replace('  ', '. ')}</text>`;
});
board += '</svg>';
writeFileSync('board-s.png', new Resvg(board, { font: { loadSystemFonts: true } }).render().asPng());
console.log('ok');
