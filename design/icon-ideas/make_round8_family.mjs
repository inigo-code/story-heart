// Round 8: signals drawn the way the other Heart Apps icons are: one solid object in two shades of its colour, the
// rose heart in a dark ringed circle like Still Heart's lens, a light dot on the heart, on the family's warm dark glow.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { Resvg } = createRequire('C:/Users/Inigo/Desktop/Projects/Heart Apps/Story Heart/package.json')('@resvg/resvg-js');

const ROSE = '#FF4D6D', BONE = '#F3EEE7', NIGHT = '#121110';
const VIOLET = { top: '#9d87ff', band: '#8169ec', deep: '#5b45b8', ring: '#ddd4ff', inner: '#1c1530', innerRing: '#3e2f78' };
const FLAME = { top: '#ff9a52', band: '#f2843a', deep: '#c0571c', ring: '#ffd8b8', inner: '#2a1608', innerRing: '#77391a' };
const TEAL = { top: '#4fd1b5', band: '#33b79b', deep: '#1f7f6c', ring: '#c4f3e8', inner: '#0e221d', innerRing: '#1f5a4d' };

const H = 'M256 382C176 320 138 274 138 224C138 184 169 154 208 154C229 154 246 164 256 182C266 164 283 154 304 154C343 154 374 184 374 224C374 274 336 320 256 382Z';
const glow = `<defs><radialGradient id="glow" cx="50%" cy="42%" r="72%"><stop offset="0" stop-color="#2a2622"/><stop offset="1" stop-color="#131110"/></radialGradient></defs><rect width="512" height="512" rx="112" fill="url(#glow)"/>`;
const rad = (d) => (d * Math.PI) / 180;
const pt = (cx, cy, r, t) => [cx + r * Math.sin(rad(t)), cy - r * Math.cos(rad(t))];
/** An arc round (cx, cy), from angle a to b in degrees (0 = up, clockwise). */
const arc = (cx, cy, r, a, b) => {
  const [x0, y0] = pt(cx, cy, r, a), [x1, y1] = pt(cx, cy, r, b);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};
const strokes = (ds, c, w) => `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round">${ds.map((d) => `<path d="${d}"/>`).join('')}</g>`;
/** Still Heart's lens: a dark disc, a light ring, a tinted inner disc and the heart with its light dot. */
const lens = (cx, cy, r, P) => {
  const k = r / 207;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${NIGHT}"/>
  <circle cx="${cx}" cy="${cy}" r="${r - r * 0.043}" fill="none" stroke="${P.ring}" stroke-width="${(r * 0.086).toFixed(1)}"/>
  <circle cx="${cx}" cy="${cy}" r="${r * 0.79}" fill="${P.inner}"/>
  <circle cx="${cx}" cy="${cy}" r="${r * 0.79}" fill="none" stroke="${P.innerRing}" stroke-width="${(r * 0.05).toFixed(1)}"/>
  <path transform="translate(${cx} ${cy + 2}) scale(${k.toFixed(3)}) translate(-256 -262)" d="${H}" fill="${ROSE}"/>
  <circle cx="${cx - 75 * k}" cy="${cy - 82 * k}" r="${(19 * k).toFixed(1)}" fill="${BONE}" opacity=".85"/>`;
};
/** Frame Heart's sparkle: a four-point star. */
const sparkle = (cx, cy, s, c) =>
  `<path d="M${cx} ${cy - s}Q${cx + 0.16 * s} ${cy - 0.16 * s} ${cx + s} ${cy}Q${cx + 0.16 * s} ${cy + 0.16 * s} ${cx} ${cy + s}Q${cx - 0.16 * s} ${cy + 0.16 * s} ${cx - s} ${cy}Q${cx - 0.16 * s} ${cy - 0.16 * s} ${cx} ${cy - s}Z" fill="${c}"/>`;
/** An antenna with a ball and the signal it sends. */
const antenna = (x0, y0, x1, y1, P) => `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="${P.deep}" stroke-width="12" stroke-linecap="round"/>
  <circle cx="${x1}" cy="${y1}" r="14" fill="${P.ring}"/>
  ${strokes([arc(x1, y1, 32, -68, -22), arc(x1, y1, 56, -66, -24), arc(x1, y1, 32, 22, 68), arc(x1, y1, 56, 24, 66)], BONE, 11)}`;
/** A hardback standing up: pages on its right edge, a darker spine and foot, a bar under its lens. */
const hardback = (P, { x = 112, y = 132, w = 270, h = 290, lensR = 92, lensY } = {}) => {
  const ly = lensY ?? y + h * 0.45;
  const cx = x + 22 + (w - 22) / 2;
  return `<rect x="${x + 24}" y="${y + 12}" width="${w}" height="${h - 16}" rx="22" fill="${BONE}"/>
  ${[0.25, 0.42, 0.59, 0.76].map((f) => `<rect x="${x + w + 10}" y="${y + 18 + (h - 30) * f}" width="12" height="5" rx="2.5" fill="#d8cdbd"/>`).join('')}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="28" fill="${P.top}"/>
  <path d="M${x} ${y + h * 0.72}h${w}v${h * 0.28 - 28}a28 28 0 0 1-28 28H${x + 28}a28 28 0 0 1-28-28z" fill="${P.band}"/>
  <path d="M${x + 28} ${y}h14v${h}h-14a28 28 0 0 1-28-28V${y + 28}a28 28 0 0 1 28-28z" fill="${P.deep}"/>
  ${lens(cx, ly, lensR, P)}
  <rect x="${cx - 50}" y="${y + h - 46}" width="100" height="16" rx="8" fill="${P.deep}"/>`;
};

const radio = (P) => `${glow}
  ${antenna(386, 172, 424, 92, P)}
  <rect x="76" y="168" width="360" height="252" rx="46" fill="${P.top}"/>
  <path d="M76 322h360v52a46 46 0 0 1-46 46H122a46 46 0 0 1-46-46z" fill="${P.band}"/>
  ${lens(206, 294, 100, P)}
  <rect x="338" y="196" width="66" height="104" rx="16" fill="${NIGHT}"/>
  ${[0, 1, 2, 3, 4].map((i) => `<rect x="${i % 2 ? 358 : 350}" y="${210 + i * 18}" width="${i % 2 ? 26 : 42}" height="5" rx="2.5" fill="${P.ring}" opacity=".75"/>`).join('')}
  <rect x="347" y="244" width="48" height="6" rx="3" fill="${ROSE}"/>
  <circle cx="371" cy="356" r="28" fill="${P.deep}"/><circle cx="371" cy="356" r="10" fill="${P.ring}"/>`;

const V = {
  'Story radio': () => radio(VIOLET),
  'A book that plays': () => `${glow}
    ${antenna(322, 134, 360, 66, VIOLET)}
    ${hardback(VIOLET, { x: 124, y: 130, w: 244, h: 300, lensR: 86 })}`,
  'Book on air': () => `${glow}
    ${strokes([arc(256, 262, 176, 236, 304), arc(256, 262, 214, 240, 300), arc(256, 262, 176, 56, 124), arc(256, 262, 214, 60, 120)], BONE, 16)}
    ${hardback(VIOLET, { x: 132, y: 118, w: 236, h: 288, lensR: 82 })}`,
  'Headphones on a book': () => `${glow}
    <path d="M110 300V236a146 146 0 0 1 292 0V300" fill="none" stroke="${VIOLET.deep}" stroke-width="28" stroke-linecap="round"/>
    ${hardback(VIOLET, { x: 140, y: 150, w: 222, h: 276, lensR: 78 })}
    ${[86, 370].map((x) => `<rect x="${x}" y="246" width="56" height="116" rx="24" fill="${NIGHT}" stroke="${VIOLET.ring}" stroke-width="7"/><rect x="${x + 14}" y="264" width="28" height="80" rx="12" fill="${VIOLET.deep}"/>`).join('')}`,
  'Open book, heart on air': () => `${glow}
    ${strokes([arc(256, 196, 126, 236, 304), arc(256, 196, 160, 240, 300), arc(256, 196, 126, 56, 124), arc(256, 196, 160, 60, 120)], VIOLET.top, 17)}
    ${lens(256, 196, 94, VIOLET)}
    <path d="M256 340C204 312 140 306 88 318V430C140 418 204 424 256 452C308 424 372 418 424 430V318C372 306 308 312 256 340Z" fill="${VIOLET.deep}"/>
    <path d="M256 326C208 300 150 294 102 304V412C150 402 208 408 256 434Z" fill="${BONE}"/>
    <path d="M256 326C304 300 362 294 410 304V412C362 402 304 408 256 434Z" fill="#e2d9cb"/>
    ${strokes(['M132 338C168 330 204 334 234 348', 'M132 370C168 362 204 366 234 380', 'M278 348C308 334 344 330 380 338', 'M278 380C308 366 344 362 380 370'], '#c9bca8', 9)}
    ${sparkle(424, 104, 30, BONE)}${sparkle(452, 168, 14, VIOLET.top)}`,
  'Story radio, other colours': () => radio(TEAL),
  'A book that plays, in flame': () => `${glow}
    ${antenna(322, 134, 360, 66, FLAME)}
    ${hardback(FLAME, { x: 124, y: 130, w: 244, h: 300, lensR: 86 })}`,
};

const names = Object.keys(V);
names.forEach((n, i) => writeFileSync(`r8-${i + 1}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${V[n]()}</svg>`));
const COLS = 4, CELL = 420, W = COLS * CELL + 40, H2 = 2 * 520 + 30;
let board = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H2}" viewBox="0 0 ${W} ${H2}"><rect width="${W}" height="${H2}" fill="#0f0e10"/>`;
names.forEach((n, i) => {
  const x = 40 + (i % COLS) * CELL, y = 40 + Math.floor(i / COLS) * 520;
  board += `<svg x="${x}" y="${y}" width="340" height="340" viewBox="0 0 512 512">${V[n]()}</svg>`;
  [[72, 0], [48, 90], [28, 154]].forEach(([s, dx]) => {
    board += `<svg x="${x + dx}" y="${y + 390 - s / 2}" width="${s}" height="${s}" viewBox="0 0 512 512">${V[n]()}</svg>`;
  });
  board += `<text x="${x}" y="${y + 470}" font-family="Segoe UI, Arial" font-size="23" fill="#e8e3dc">${i + 1}. ${n}</text>`;
});
// The family beside them, for comparison.
const fam = ['still-heart', 'frame-heart', 'rush-heart'].map((f) => readFileSync(`C:/Users/Inigo/Desktop/Projects/Heart Apps/Tools/hearts/${f}.svg`, 'utf8').replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''));
const fx = 40 + 3 * CELL, fy = 40 + 520;
fam.forEach((f, j) => { board += `<svg x="${fx + (j % 2) * 175}" y="${fy + Math.floor(j / 2) * 175}" width="160" height="160" viewBox="0 0 512 512">${f}</svg>`; });
board += `<svg x="${fx + 175}" y="${fy + 175}" width="160" height="160" viewBox="0 0 512 512">${V['Story radio']()}</svg>`;
board += `<text x="${fx}" y="${fy + 430}" font-family="Segoe UI, Arial" font-size="20" fill="#9a948c">1 beside Still, Frame and Rush Heart</text>`;
board += '</svg>';
writeFileSync('board-r8.png', new Resvg(board, { font: { loadSystemFonts: true } }).render().asPng());
console.log('ok');
