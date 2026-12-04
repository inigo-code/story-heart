import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { Resvg } = createRequire('C:/Users/Inigo/Desktop/Projects/Heart Apps/Story Heart/package.json')('@resvg/resvg-js');

const ROSE = '#FF4D6D', ROSE2 = '#E23A5B', CREAM = '#FBF3E2', CREAM2 = '#F1E3C6', EDGE = '#E2CFA8', FLAME = '#F2843A', FLAME2 = '#D9692A', INKLINE = '#C9B48E', INK = '#1E1A17';
const HEART = 'M512 652 C452 606 402 566 402 512 C402 472 430 444 466 444 C486 444 502 454 512 470 C522 454 538 444 558 444 C594 444 622 472 622 512 C622 566 572 606 512 652 Z';
const heart = (cx, cy, k, fill = ROSE, shine = true) => `<path d="${HEART}" fill="${fill}" transform="translate(${cx} ${cy}) scale(${k}) translate(-512 -548)"/>`
  + (shine ? `<ellipse cx="${cx - 60 * k}" cy="${cy - 62 * k}" rx="${22 * k}" ry="${13 * k}" transform="rotate(-38 ${cx - 60 * k} ${cy - 62 * k})" fill="#fff" opacity=".35"/>` : '');
const dark = (id) => `<defs><radialGradient id="${id}" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#2B231D"/><stop offset="1" stop-color="#121010"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#${id})"/>`;
const flat = (c) => `<rect width="1024" height="1024" fill="${c}"/>`;

// The open book, moved down by dy and scaled about its middle.
const book = ({ dy = 0, k = 1, cover = '#B97A1E', left = CREAM, right = CREAM2, lines = INKLINE, under = [EDGE, '#DCC9A3'] } = {}) => `
<g transform="translate(512 ${764 + dy}) scale(${k}) translate(-512 -764)">
  <path d="M512 694 C420 646 300 640 216 662 L216 852 C300 830 420 836 512 884 C604 836 724 830 808 852 L808 662 C724 640 604 646 512 694 Z" fill="${cover}"/>
  <path d="M512 680 C424 634 312 628 234 648 L234 834 C312 814 424 820 512 866 Z" fill="${under[0]}"/>
  <path d="M512 680 C600 634 712 628 790 648 L790 834 C712 814 600 820 512 866 Z" fill="${under[1]}"/>
  <path d="M512 666 C428 622 322 614 250 634 L250 818 C322 798 428 806 512 850 Z" fill="${left}"/>
  <path d="M512 666 C596 622 702 614 774 634 L774 818 C702 798 596 806 512 850 Z" fill="${right}"/>
  ${lines ? `<g stroke="${lines}" stroke-width="18" stroke-linecap="round" fill="none">
    <path d="M330 700 C370 692 410 696 450 712"/><path d="M330 758 C370 750 410 754 450 770"/>
    <path d="M574 712 C614 696 654 692 694 700"/><path d="M574 770 C614 754 654 750 694 758"/></g>` : ''}
</g>`;
const cups = (y, h, fill, shade, x0 = 188, x1 = 724, w = 112) => `
  <rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="${w / 2 - 6}" fill="${fill}"/>
  <rect x="${x0}" y="${y}" width="40" height="${h}" rx="20" fill="${shade}"/>
  <rect x="${x1}" y="${y}" width="${w}" height="${h}" rx="${w / 2 - 6}" fill="${fill}"/>
  <rect x="${x1 + w - 40}" y="${y}" width="40" height="${h}" rx="20" fill="${shade}"/>`;
const band = (y0, top, stroke, w = 40, l = 250, r = 774) => `<path d="M${l} ${y0} C${l} ${top + 150} ${l + 120} ${top} 512 ${top} C${r - 120} ${top} ${r} ${top + 150} ${r} ${y0}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;

const V = {
  'B1  As shown': (id) => `${dark(id)}${band(700, 262, CREAM)}${heart(512, 488, 1.2)}${book()}${cups(588, 196, FLAME, FLAME2)}`,
  'B2  Sound instead of headphones': (id) => `${dark(id)}${heart(512, 470, 1.35)}
    <g fill="none" stroke="${CREAM}" stroke-width="30" stroke-linecap="round">
      <path d="M330 380 C292 430 292 510 330 560"/><path d="M262 330 C200 410 200 530 262 610"/>
      <path d="M694 380 C732 430 732 510 694 560"/><path d="M762 330 C824 410 824 530 762 610"/>
    </g>${book()}`,
  'B3  Bigger heart, rose cups': (id) => `${dark(id)}${band(640, 214, CREAM, 34, 232, 792)}${heart(512, 512, 1.55)}${book({ dy: 20 })}${cups(560, 200, ROSE, ROSE2, 170, 742)}`,
  'B4  Two colours, calm': (id) => `${dark(id)}${band(700, 262, CREAM)}${heart(512, 488, 1.2, ROSE, false)}${book({ cover: '#D8C29A', lines: '#CDB98F' })}${cups(588, 196, CREAM, '#E6D5B3')}`,
  'B5  On the flame': (id) => `${flat(FLAME)}${band(700, 262, INK)}${heart(512, 488, 1.2)}${book({ cover: '#8F4A15' })}${cups(588, 196, INK, '#000000')}`,
  'B6  Light': (id) => `${flat(CREAM)}${band(700, 262, INK)}${heart(512, 488, 1.2)}${book({ cover: INK, left: '#FFFFFF', right: '#F3EBDD', under: ['#E9DFCC', '#DDD1BA'], lines: '#CDBFA5' })}${cups(588, 196, INK, '#000000')}`,
};

const svg = (b) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${b}</svg>`;
const names = Object.keys(V);
names.forEach((n, i) => writeFileSync(`b${i + 1}.svg`, svg(V[n]('bg'))));

const COLS = 3, CELL = 470, W = COLS * CELL + 40, H = 2 * 560 + 30;
let board = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#F5F1EA"/>`;
names.forEach((n, i) => {
  const x = 50 + (i % COLS) * CELL, y = 40 + Math.floor(i / COLS) * 560;
  board += `<clipPath id="r${i}"><rect x="${x}" y="${y}" width="360" height="360" rx="82"/></clipPath><g clip-path="url(#r${i})"><svg x="${x}" y="${y}" width="360" height="360" viewBox="0 0 1024 1024">${V[n](`g${i}`)}</svg></g>`;
  [[88, 0], [56, 104], [36, 176]].forEach(([s, dx], j) => {
    board += `<clipPath id="s${i}${j}"><circle cx="${x + dx + s / 2}" cy="${y + 420}" r="${s / 2}"/></clipPath><g clip-path="url(#s${i}${j})"><svg x="${x + dx}" y="${y + 420 - s / 2}" width="${s}" height="${s}" viewBox="0 0 1024 1024">${V[n](`h${i}${j}`)}</svg></g>`;
  });
  board += `<text x="${x}" y="${y + 500}" font-family="Segoe UI, Arial" font-size="24" fill="#222">${n.replace('  ', '. ')}</text>`;
});
board += '</svg>';
writeFileSync('board-b.png', new Resvg(board, { font: { loadSystemFonts: true } }).render().asPng());
console.log('ok');
