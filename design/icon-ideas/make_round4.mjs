import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const root = 'C:/Users/Inigo/Desktop/Projects/Heart Apps/Story Heart/';
let Resvg;
try { ({ Resvg } = createRequire(root + 'package.json')('@resvg/resvg-js')); } catch { ({ Resvg } = createRequire('C:/Users/Inigo/Desktop/Projects/Heart Apps/Kural Heart/package.json')('@resvg/resvg-js')); }

const ROSE = '#FF4D6D', ROSE2 = '#E23A5B', CREAM = '#FBF3E2', CREAM2 = '#F1E3C6', EDGE = '#E2CFA8', FLAME = '#F2843A', FLAME2 = '#D9692A', INKLINE = '#C9B48E';
const HEART = 'M512 652 C452 606 402 566 402 512 C402 472 430 444 466 444 C486 444 502 454 512 470 C522 454 538 444 558 444 C594 444 622 472 622 512 C622 566 572 606 512 652 Z';
// The heart's centre is (512, 548); scale it about there and move it.
const heart = (cx, cy, k, fill = ROSE) => `<path d="${HEART}" fill="${fill}" transform="translate(${cx} ${cy}) scale(${k}) translate(-512 -548)"/>`
  + `<ellipse cx="${cx - 60 * k}" cy="${cy - 62 * k}" rx="${22 * k}" ry="${13 * k}" transform="rotate(-38 ${cx - 60 * k} ${cy - 62 * k})" fill="#fff" opacity=".35"/>`;
const BG = `<defs><radialGradient id="bg" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#2B231D"/><stop offset="1" stop-color="#121010"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#bg)"/>`;

// A: a hardback with the heart on its cover and a ribbon bookmark.
const A = `
<g transform="rotate(-6 512 520)">
  <path d="M600 760 L600 880 L626 852 L652 880 L652 760 Z" fill="${ROSE2}"/>
  <rect x="318" y="222" width="430" height="560" rx="30" fill="${EDGE}"/>
  <rect x="318" y="222" width="418" height="548" rx="30" fill="${CREAM2}"/>
  <clipPath id="cv"><rect x="288" y="200" width="430" height="560" rx="32"/></clipPath>
  <g clip-path="url(#cv)">
    <rect x="288" y="200" width="430" height="560" fill="${FLAME}"/>
    <rect x="288" y="200" width="70" height="560" fill="${FLAME2}"/>
    <rect x="358" y="200" width="8" height="560" fill="#C45B20" opacity=".55"/>
  </g>
  <circle cx="538" cy="452" r="140" fill="${CREAM}"/>
  ${heart(538, 456, 0.98)}
  <rect x="448" y="640" width="180" height="20" rx="10" fill="${CREAM}" opacity=".6"/>
  <rect x="478" y="676" width="120" height="16" rx="8" fill="${CREAM}" opacity=".4"/>
</g>`;

// B: an open book with headphones round it: read and listen, the heart between.
const BOOKC = 'M512 694 C420 646 300 640 216 662 L216 852 C300 830 420 836 512 884 C604 836 724 830 808 852 L808 662 C724 640 604 646 512 694 Z';
const B = `
  <path d="M250 700 C250 410 370 262 512 262 C654 262 774 410 774 700" fill="none" stroke="${CREAM}" stroke-width="40" stroke-linecap="round"/>
  ${heart(512, 488, 1.2)}
  <path d="${BOOKC}" fill="#B97A1E"/>
  <path d="M512 680 C424 634 312 628 234 648 L234 834 C312 814 424 820 512 866 Z" fill="${EDGE}"/>
  <path d="M512 680 C600 634 712 628 790 648 L790 834 C712 814 600 820 512 866 Z" fill="#DCC9A3"/>
  <path d="M512 666 C428 622 322 614 250 634 L250 818 C322 798 428 806 512 850 Z" fill="${CREAM}"/>
  <path d="M512 666 C596 622 702 614 774 634 L774 818 C702 798 596 806 512 850 Z" fill="${CREAM2}"/>
  <g stroke="${INKLINE}" stroke-width="18" stroke-linecap="round" fill="none">
    <path d="M330 700 C370 692 410 696 450 712"/><path d="M330 758 C370 750 410 754 450 770"/>
    <path d="M574 712 C614 696 654 692 694 700"/><path d="M574 770 C614 754 654 750 694 758"/>
  </g>
  <rect x="188" y="588" width="112" height="196" rx="50" fill="${FLAME}"/>
  <rect x="188" y="588" width="40" height="196" rx="20" fill="${FLAME2}"/>
  <rect x="724" y="588" width="112" height="196" rx="50" fill="${FLAME}"/>
  <rect x="796" y="588" width="40" height="196" rx="20" fill="${FLAME2}"/>`;

// C: a little stack of books, the heart resting on top: a shelf of what you've read.
const spine = (x, y, w, h, fill, band) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${fill}"/>`
  + `<rect x="${x + w - 30}" y="${y + 10}" width="18" height="${h - 20}" rx="6" fill="${CREAM}" opacity=".9"/>`
  + `<rect x="${x + 46}" y="${y + h / 2 - 9}" width="${w * 0.36}" height="18" rx="9" fill="${band}"/>`;
const C = `
  ${spine(236, 716, 552, 112, FLAME, CREAM)}
  ${spine(286, 604, 470, 112, CREAM2, INKLINE)}
  ${spine(258, 492, 512, 112, '#4E7F73', CREAM)}
  ${heart(512, 330, 1.25)}`;

const icons = { A, B, C };
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${BG}${body}</svg>`;
for (const [k, b] of Object.entries(icons)) writeFileSync(`${k}.svg`, svg(b));

// The board: each big in a rounded square, then at launcher sizes, with the current icon for comparison.
const W = 1500, H = 640;
const labels = { A: 'A. A book to keep', B: 'B. Read and listen', C: 'C. Your shelf' };
let board = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#F5F1EA"/>`;
Object.entries(icons).forEach(([k, b], i) => {
  const x = 60 + i * 480;
  board += `<clipPath id="r${k}"><rect x="${x}" y="50" width="400" height="400" rx="92"/></clipPath><g clip-path="url(#r${k})"><svg x="${x}" y="50" width="400" height="400" viewBox="0 0 1024 1024">${BG.replace(/id="bg"/, `id="bg${k}"`).replace('url(#bg)', `url(#bg${k})`)}${b.replace(/id="cv"/g, `id="cv${k}"`).replace(/url\(#cv\)/g, `url(#cv${k})`)}</svg></g>`;
  for (const [j, s] of [[0, 96], [1, 64], [2, 40]].entries ? [[0, 96], [1, 64], [2, 40]] : []) {
    const sx = x + [0, 116, 200][j];
    board += `<clipPath id="s${k}${j}"><circle cx="${sx + s / 2}" cy="${520}" r="${s / 2}"/></clipPath><g clip-path="url(#s${k}${j})"><svg x="${sx}" y="${520 - s / 2}" width="${s}" height="${s}" viewBox="0 0 1024 1024">${BG.replace(/id="bg"/, `id="b${k}${j}"`).replace('url(#bg)', `url(#b${k}${j})`)}${b.replace(/id="cv"/g, `id="c${k}${j}"`).replace(/url\(#cv\)/g, `url(#c${k}${j})`)}</svg></g>`;
  }
  board += `<text x="${x}" y="612" font-family="Segoe UI, Arial" font-size="26" fill="#222">${labels[k]}</text>`;
});
board += '</svg>';
writeFileSync('board.svg', board);
const png = new Resvg(board, { font: { loadSystemFonts: true } }).render().asPng();
writeFileSync('board.png', png);
console.log('ok');
