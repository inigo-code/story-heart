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

// The band as a wave: points along an arc, pushed in and out in its middle.
const wave = () => {
  const pts = [];
  for (let n = 0; n <= 120; n++) {
    const t = Math.PI * (1 - n / 120);
    const win = Math.sin(n / 120 * Math.PI) ** 2;
    const r = 1 + 0.07 * Math.sin(n / 120 * Math.PI * 9) * win;
    pts.push([512 + 290 * r * Math.cos(t), 650 - 440 * r * Math.sin(t)]);
  }
  return 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
};
// The band as the bars of a sound wave standing along an arc, uneven as a voice is (even ones read as rays).
const bars = () => {
  const out = [];
  const N = 23;
  const lens = [8, 26, 14, 40, 22, 56, 18, 34, 62, 28, 46, 20, 58, 36, 66, 24, 42, 16, 50, 26, 34, 12, 20];
  for (let n = 0; n < N; n++) {
    const t = Math.PI * (0.94 - 0.88 * n / (N - 1));
    const cx = 512 + 290 * Math.cos(t), cy = 640 - 410 * Math.sin(t);
    const ux = Math.cos(t) * 0.7, uy = -Math.sin(t);
    const nx = ux / Math.hypot(ux, uy), ny = uy / Math.hypot(ux, uy);
    const L = lens[n] + 18;
    out.push(`<path d="M${(cx - nx * L / 2).toFixed(1)} ${(cy - ny * L / 2).toFixed(1)} L${(cx + nx * L / 2).toFixed(1)} ${(cy + ny * L / 2).toFixed(1)}" />`);
  }
  return `<g stroke="${CREAM}" stroke-width="20" stroke-linecap="round">${out.join('')}</g>`;
};
const base = (id, bandSvg, k = 1.3, hy = 500) => `${dark(id)}${bandSvg}${heart(512, hy, k)}${book({ dy: 20 })}${cups(560, 200, ROSE, ROSE2, 170, 742)}`;

const V = {
  'C1  A page for a band': (id) => base(id, `
    <path d="M214 640 C214 330 370 186 512 186 L512 240 C400 240 266 350 266 640 Z" fill="${CREAM}"/>
    <path d="M810 640 C810 330 654 186 512 186 L512 240 C624 240 758 350 758 640 Z" fill="${CREAM2}"/>
    <path d="M512 186 L512 240" stroke="${EDGE}" stroke-width="6"/>
    <g fill="none" stroke="${INKLINE}" stroke-width="9" stroke-linecap="round">
      <path d="M262 470 C276 360 350 268 440 232"/><path d="M584 232 C674 268 748 360 762 470"/>
    </g>`),
  'C2  A ribbon with a twist': (id) => base(id, `
    <path d="M190 620 C184 320 372 190 512 214 C392 246 270 360 270 620 Z" fill="${FLAME}"/>
    <path d="M834 620 C840 320 652 190 512 214 C632 246 754 360 754 620 Z" fill="${FLAME2}"/>
    <path d="M470 222 C490 214 534 214 554 222" stroke="${FLAME}" stroke-width="10" fill="none" stroke-linecap="round"/>`),
  'C3  The band is a sound wave': (id) => base(id, bars()),
  'C4  A heart round the heart': (id) => base(id, `
    <path d="M232 640 C232 520 214 380 300 300 C380 226 492 250 512 352 C532 250 644 226 724 300 C810 380 792 520 792 640" fill="none" stroke="${CREAM}" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>`, 1.05, 520),
  'C5  A padded strap': (id) => base(id, `
    ${band(600, 180, CREAM, 16, 222, 802)}
    <path d="M300 470 C300 330 400 262 512 262 C624 262 724 330 724 470" fill="none" stroke="${ROSE2}" stroke-width="44" stroke-linecap="round"/>
    <path d="M300 470 C300 330 400 262 512 262 C624 262 724 330 724 470" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="10" stroke-dasharray="2 26" stroke-linecap="round"/>
    <path d="M240 520 L300 470 M784 520 L724 470" stroke="${CREAM}" stroke-width="14" stroke-linecap="round"/>`, 1.2, 520),
  'C6  One brushstroke': (id) => base(id, `
    <path d="M196 630 C186 330 380 184 548 192 C700 200 806 310 808 560 C800 312 690 236 548 238 C404 240 252 364 254 630 Z" fill="${CREAM}"/>`),
};

const svg = (b) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${b}</svg>`;
const names = Object.keys(V);
names.forEach((n, i) => writeFileSync(`c${i + 1}.svg`, svg(V[n]('bg'))));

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
writeFileSync('board-c.png', new Resvg(board, { font: { loadSystemFonts: true } }).render().asPng());
console.log('ok');
