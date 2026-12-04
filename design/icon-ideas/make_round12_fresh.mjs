// Round 12: drawn fresh. Book, audiobook and podcast in one idea each, in Story Heart's flame orange, cream pages and
// the rose heart.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { Resvg } = createRequire('C:/Users/Inigo/Desktop/Projects/Heart Apps/Story Heart/package.json')('@resvg/resvg-js');

const O1 = '#ffa060', O2 = '#F2843A', O3 = '#c75d1f', O4 = '#8f3e12';
const P1 = '#FBF3E2', P2 = '#eadcc3', P3 = '#cdb998';
const R1 = '#FF5C79', R2 = '#FF4D6D', R3 = '#d63558';
const BG = `<defs><radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#2b2420"/><stop offset="1" stop-color="#120f0e"/></radialGradient></defs><rect width="512" height="512" rx="112" fill="url(#bg)"/>`;

/** The heart curve, x = 16 sin³t, y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t, centred on (cx, cy), s pixels a unit. */
const heartPts = (cx, cy, s, n = 120) => Array.from({ length: n }, (_, i) => {
  const t = (i / n) * Math.PI * 2;
  return [cx + s * 16 * Math.sin(t) ** 3, cy - s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
});
const heartPath = (cx, cy, s) => 'M' + heartPts(cx, cy, s).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
const heart = (cx, cy, s, fill = R2) => `<path d="${heartPath(cx, cy, s)}" fill="${fill}"/>`;
/** The heart's top and bottom at x, from its curve. */
const heartSpan = (cx, cy, s, x) => {
  const pts = heartPts(cx, cy, s, 2000);
  let top = Infinity, bot = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    if ((ax - x) * (bx - x) <= 0 && ax !== bx) {
      const y = ay + ((x - ax) / (bx - ax)) * (by - ay);
      top = Math.min(top, y); bot = Math.max(bot, y);
    }
  }
  return [top, bot];
};
const gloss = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.62}" transform="rotate(-35 ${x} ${y})" fill="#fff" opacity=".42"/>`;
const rad = (d) => (d * Math.PI) / 180;
const arc = (cx, cy, r, a, b) => {
  const p = (t) => [cx + r * Math.sin(rad(t)), cy - r * Math.cos(rad(t))];
  const [x0, y0] = p(a), [x1, y1] = p(b);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};
const line = (ds, c, w) => `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ds.map((d) => `<path d="${d}"/>`).join('')}</g>`;

// 1. Pages that sound: a book seen from its open edge, covers either side, and its pages are a sound wave in the
// shape of a heart.
const pagesThatSound = () => {
  const cx = 256, cy = 236, s = 9.4, n = 19, x0 = 146, x1 = 366, bw = (x1 - x0) / n;
  let bars = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + bw * (i + 0.5);
    let [t, b] = heartSpan(cx, cy, s, x);
    if (!isFinite(t)) continue;
    t -= 4; b += 4;
    const w = bw - 3.5;
    bars += `<rect x="${(x - w / 2).toFixed(1)}" y="${t.toFixed(1)}" width="${w.toFixed(1)}" height="${(b - t).toFixed(1)}" rx="${w / 2}" fill="${R2}"/>`;
    bars += `<rect x="${(x - w / 2).toFixed(1)}" y="${t.toFixed(1)}" width="${(w * 0.45).toFixed(1)}" height="${(b - t).toFixed(1)}" rx="${w * 0.22}" fill="${R1}"/>`;
  }
  return `${BG}
  <rect x="112" y="392" width="288" height="26" rx="13" fill="${O4}" opacity=".55"/>
  <path d="M136 92h240a20 20 0 0 1 20 20v284a20 20 0 0 1-20 20H136a20 20 0 0 1-20-20V112a20 20 0 0 1 20-20z" fill="${P1}"/>
  ${Array.from({ length: 30 }, (_, i) => `<rect x="${128 + i * 8.6}" y="106" width="2.4" height="296" fill="${P2}"/>`).join('')}
  <rect x="98" y="78" width="34" height="352" rx="8" fill="${O2}"/><rect x="98" y="78" width="12" height="352" rx="6" fill="${O1}"/>
  <rect x="380" y="78" width="34" height="352" rx="8" fill="${O3}"/><rect x="402" y="78" width="12" height="352" rx="6" fill="${O2}"/>
  ${bars}`;
};

// 2. A book that sounds: an open book, and rising from it a sound wave whose bars make a heart.
const bookThatSounds = () => {
  const cx = 256, cy = 168, s = 8.4, n = 17, x0 = 112, x1 = 400, bw = (x1 - x0) / n;
  let bars = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + bw * (i + 0.5);
    let [t, b] = heartSpan(cx, cy, s, x);
    if (!isFinite(t)) continue;
    const w = bw - 5;
    bars += `<rect x="${(x - w / 2).toFixed(1)}" y="${(t - 3).toFixed(1)}" width="${w.toFixed(1)}" height="${(b - t + 6).toFixed(1)}" rx="${w / 2}" fill="${R2}"/>`;
  }
  return `${BG}
  ${bars}
  <path d="M256 330C204 302 140 296 88 308V420C140 408 204 414 256 442C308 414 372 408 424 420V308C372 296 308 302 256 330Z" fill="${O3}"/>
  <path d="M256 316C208 290 150 284 102 294V402C150 392 208 398 256 424Z" fill="${P1}"/>
  <path d="M256 316C304 290 362 284 410 294V402C362 392 304 398 256 424Z" fill="${P2}"/>
  ${line(['M132 328C168 320 204 324 234 338', 'M132 360C168 352 204 356 234 370', 'M278 338C308 324 344 320 380 328', 'M278 370C308 356 344 352 380 360'], P3, 9)}`;
};

// 3. The heart microphone: a podcast microphone whose head is a heart, on a stand of books, sound either side.
const heartMic = () => {
  const cx = 256, cy = 156, s = 7.4;
  const grille = Array.from({ length: 9 }, (_, i) => `<rect x="150" y="${80 + i * 17}" width="212" height="5" fill="${R3}" opacity=".55"/>`).join('');
  return `${BG}
  ${line([arc(cx, cy, 136, 238, 302), arc(cx, cy, 168, 242, 298), arc(cx, cy, 136, 58, 122), arc(cx, cy, 168, 62, 118)], P1, 15)}
  <path d="M200 200V226a56 56 0 0 0 112 0V200" fill="none" stroke="${O3}" stroke-width="16" stroke-linecap="round"/>
  <rect x="246" y="280" width="20" height="62" rx="6" fill="${O3}"/>
  <defs><clipPath id="hm"><path d="${heartPath(cx, cy, s)}"/></clipPath></defs>
  ${heart(cx, cy, s)}<g clip-path="url(#hm)">${grille}</g>
  ${gloss(cx - 58, cy - 46, 13)}
  <rect x="134" y="338" width="244" height="40" rx="12" fill="${O2}"/><rect x="134" y="362" width="244" height="16" rx="8" fill="${O3}"/><rect x="352" y="344" width="22" height="28" rx="6" fill="${P1}"/>
  <rect x="110" y="376" width="292" height="46" rx="13" fill="${P1}"/><rect x="110" y="404" width="292" height="18" rx="9" fill="${P2}"/>
  <rect x="110" y="376" width="34" height="46" rx="13" fill="${O3}"/><rect x="368" y="376" width="34" height="46" rx="13" fill="${O3}"/>`;
};

// 4. The story that talks: a speech bubble that is an open book, a heart rising from its gutter.
const storyThatTalks = () => `${BG}
  <path d="M120 112h272a50 50 0 0 1 50 50v150a50 50 0 0 1-50 50H226l-74 60 14-60h-46a50 50 0 0 1-50-50V162a50 50 0 0 1 50-50z" fill="${O2}"/>
  <path d="M70 252h372v60a50 50 0 0 1-50 50H226l-74 60 14-60h-46a50 50 0 0 1-50-50z" fill="${O3}"/>
  <path d="M256 236C218 214 168 208 122 216V318C168 310 218 316 256 338Z" fill="${P1}"/>
  <path d="M256 236C294 214 344 208 390 216V318C344 310 294 316 256 338Z" fill="${P2}"/>
  ${line(['M148 248C176 242 210 246 234 258', 'M148 276C176 270 210 274 234 286', 'M278 258C302 246 336 242 364 248', 'M278 286C302 274 336 270 364 276'], P3, 7)}
  ${heart(256, 168, 4.4)}${gloss(238, 152, 9)}
  ${line([arc(256, 170, 70, 300, 330), arc(256, 170, 70, 30, 60)], P1, 9)}`;

const V = {
  'Pages that sound': pagesThatSound,
  'A book that sounds': bookThatSounds,
  'The heart microphone': heartMic,
  'The story that talks': storyThatTalks,
};

const names = Object.keys(V);
names.forEach((n, i) => writeFileSync(`r12-${i + 1}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${V[n]()}</svg>`));
const COLS = 4, CELL = 420, W = COLS * CELL + 40, H2 = 520 + 20;
let board = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H2}" viewBox="0 0 ${W} ${H2}"><rect width="${W}" height="${H2}" fill="#0f0e10"/>`;
names.forEach((n, i) => {
  const x = 40 + i * CELL, y = 40;
  board += `<svg x="${x}" y="${y}" width="340" height="340" viewBox="0 0 512 512">${V[n]()}</svg>`;
  [[72, 0], [48, 90], [28, 154]].forEach(([s, dx], j) => {
    board += `<clipPath id="c${i}${j}"><circle cx="${x + dx + s / 2}" cy="${y + 390}" r="${s / 2}"/></clipPath><g clip-path="url(#c${i}${j})"><svg x="${x + dx}" y="${y + 390 - s / 2}" width="${s}" height="${s}" viewBox="0 0 512 512">${V[n]()}</svg></g>`;
  });
  board += `<text x="${x}" y="${y + 470}" font-family="Segoe UI, Arial" font-size="22" fill="#e8e3dc">${i + 1}. ${n}</text>`;
});
board += '</svg>';
writeFileSync('board-r12.png', new Resvg(board, { font: { loadSystemFonts: true } }).render().asPng());
console.log('ok');
