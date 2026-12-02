// Story Heart, fresh directions (round 2 of stage 3). Shared demo data and the three cover systems.
// All books are real public-domain or nationalised titles; reading state is demonstration data.

const BOOKS = {
  jane: { t: 'Jane Eyre', a: 'Charlotte Brontë' },
  sherlock: { t: 'The Adventures of Sherlock Holmes', a: 'Arthur Conan Doyle', short: 'Sherlock Holmes' },
  frank: { t: 'Frankenstein', a: 'Mary Shelley' },
  ponni: { t: 'பொன்னியின் செல்வன்', a: 'கல்கி', ta: true, roman: 'Ponniyin Selvan', ar: 'Kalki' },
  time: { t: 'The Time Machine', a: 'H. G. Wells' },
  pride: { t: 'Pride and Prejudice', a: 'Jane Austen' },
  medit: { t: 'Meditations', a: 'Marcus Aurelius' },
  treasure: { t: 'Treasure Island', a: 'Robert Louis Stevenson' },
  gitanjali: { t: 'Gitanjali', a: 'Rabindranath Tagore' },
  alice: { t: 'Alice’s Adventures in Wonderland', a: 'Lewis Carroll', short: 'Alice in Wonderland' },
  hound: { t: 'The Hound of the Baskervilles', a: 'Arthur Conan Doyle' },
  bharati: { t: 'பாரதியார் கவிதைகள்', a: 'பாரதியார்', ta: true, roman: 'Bharathiyar Kavithaigal', ar: 'Subramania Bharati' },
};

// ---------- A. Paperback: bold, flat, geometric covers in strong colour ----------
const PA = {
  jane: ['#B8322A', '#FFD9B8', 'arches'],
  sherlock: ['#1B2B5E', '#F7C843', 'rings'],
  frank: ['#1E7A5C', '#E8F27A', 'bolt'],
  ponni: ['#E0592A', '#FFF0D0', 'sun'],
  time: ['#F2B705', '#1D1D1F', 'stripes'],
  pride: ['#F29FB4', '#5A0F2A', 'dots'],
  medit: ['#2E2E38', '#F06A43', 'sun'],
  treasure: ['#0F8B8D', '#FFE29A', 'waves'],
  gitanjali: ['#F6D9A8', '#B23A1E', 'petals'],
  alice: ['#5B7FFF', '#FFE6F0', 'grid'],
  hound: ['#3A2A21', '#E9A23B', 'arches'],
  bharati: ['#7A2E8E', '#FFD166', 'rings'],
};

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function shapesA(kind, bg, fg) {
  const d = shade(bg, -0.22), l = shade(bg, 0.18);
  switch (kind) {
    case 'arches':
      return [70, 52, 34, 16].map((r, i) => `<path d="M${100 - r} 300 V${232 - r * 0.2} A${r} ${r} 0 0 1 ${100 + r} ${232 - r * 0.2} V300Z" fill="${i % 2 ? bg : i === 0 ? fg : d}"/>`).join('') + `<circle cx="150" cy="128" r="16" fill="${fg}"/>`;
    case 'rings':
      return `<circle cx="132" cy="206" r="92" fill="${d}"/><circle cx="132" cy="206" r="66" fill="none" stroke="${fg}" stroke-width="10"/><circle cx="132" cy="206" r="36" fill="${fg}"/><rect x="40" y="250" width="64" height="12" rx="6" transform="rotate(-38 72 256)" fill="${fg}"/>`;
    case 'bolt':
      return `<rect x="0" y="180" width="200" height="120" fill="${d}"/><path d="M118 118 L70 208 H102 L84 290 L146 186 H112 L132 118Z" fill="${fg}"/>`;
    case 'sun':
      return `<circle cx="100" cy="206" r="64" fill="${fg}"/><rect x="0" y="214" width="200" height="86" fill="${d}"/>${[0, 1, 2, 3].map((i) => `<rect x="${30 + i * 8}" y="${232 + i * 16}" width="${140 - i * 16}" height="5" rx="2.5" fill="${fg}" opacity="${0.8 - i * 0.15}"/>`).join('')}`;
    case 'stripes':
      return [0, 1, 2, 3, 4].map((i) => `<rect x="-40" y="${150 + i * 34}" width="300" height="17" fill="${i % 2 ? fg : d}" transform="rotate(-18 100 220)"/>`).join('');
    case 'dots':
      return [...Array(20)].map((_, i) => `<circle cx="${28 + (i % 5) * 36}" cy="${150 + Math.floor(i / 5) * 34}" r="${i % 3 === 0 ? 11 : 6}" fill="${i % 3 === 0 ? fg : l}"/>`).join('');
    case 'waves':
      return [0, 1, 2, 3].map((i) => `<path d="M0 ${178 + i * 30} q25 -18 50 0 t50 0 t50 0 t50 0 V300 H0Z" fill="${i % 2 ? fg : d}" opacity="${i % 2 ? 1 : 0.9}"/>`).join('') + `<circle cx="150" cy="140" r="14" fill="${fg}"/>`;
    case 'petals':
      return `<g transform="translate(100 210)">${[-60, -30, 0, 30, 60].map((r) => `<path d="M0 0 C-22 -40 -14 -76 0 -92 C14 -76 22 -40 0 0Z" fill="${r ? d : fg}" transform="rotate(${r})"/>`).join('')}</g><rect x="0" y="256" width="200" height="44" fill="${fg}"/>`;
    case 'grid':
      return [...Array(9)].map((_, i) => { const x = 30 + (i % 3) * 52, y = 150 + Math.floor(i / 3) * 50; return `<path d="M${x - 20} ${y + 20} A20 20 0 0 1 ${x + 20} ${y + 20}Z" fill="${i % 4 ? fg : d}" transform="rotate(${(i * 90) % 360} ${x} ${y + 10})"/>`; }).join('');
  }
  return '';
}

function coverA(id, w) {
  const b = BOOKS[id], [bg, fg, kind] = PA[id];
  const h = Math.round(w * 1.5);
  const t = b.short || b.t;
  const fs = Math.max(8, Math.min(w * 0.18, (w * 0.82) / (Math.max(...t.split(' ').map((x) => x.length)) * (b.ta ? 0.9 : 0.56))));
  const font = b.ta ? "'Noto Sans Tamil'" : "'Bricolage Grotesque'";
  return `<div class="cv" style="width:${w}px;height:${h}px;background:${bg}">
    <svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMax slice" style="position:absolute;inset:0;width:100%;height:100%">${shapesA(kind, bg, fg)}</svg>
    <div style="position:absolute;left:${w * 0.09}px;right:${w * 0.09}px;top:${w * 0.1}px;color:${fg}">
      <div style="font-family:${font};font-weight:800;font-size:${fs}px;line-height:${b.ta ? 1.28 : 0.98};letter-spacing:${b.ta ? 0 : -0.02}em">${t}</div>
      <div style="margin-top:${w * 0.05}px;font-weight:600;font-size:${Math.max(5.5, w * 0.058)}px;line-height:1.2;letter-spacing:${b.ta ? 0 : 0.06}em;opacity:.88;text-transform:${b.ta ? 'none' : 'uppercase'};font-family:${b.ta ? "'Noto Sans Tamil'" : "'DM Sans'"}">${b.a}</div>
    </div></div>`;
}

// ---------- B. Clothbound: book cloth, foil title, a ruled frame and an ornament ----------
const PB = {
  jane: ['#5B1A22', 'leaf'],
  sherlock: ['#1D2B3A', 'diamond'],
  frank: ['#2F3B2B', 'star'],
  ponni: ['#7B2416', 'lotus'],
  time: ['#3B3F48', 'dot'],
  pride: ['#6E5A7E', 'leaf'],
  medit: ['#4A3B2A', 'diamond'],
  treasure: ['#16444A', 'star'],
  gitanjali: ['#6B4A12', 'lotus'],
  alice: ['#2A4B6E', 'dot'],
  hound: ['#2C2A27', 'diamond'],
  bharati: ['#24484F', 'lotus'],
};
const FOIL = '#E2C27A';

function ornament(kind, x, y, s) {
  switch (kind) {
    case 'diamond': return `<path d="M${x} ${y - s} L${x + s} ${y} L${x} ${y + s} L${x - s} ${y}Z" fill="${FOIL}"/>`;
    case 'dot': return `<circle cx="${x}" cy="${y}" r="${s * 0.55}" fill="${FOIL}"/>`;
    case 'star': return `<path d="M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3}Z" fill="${FOIL}"/>`;
    case 'leaf': return `<path d="M${x - s} ${y} Q${x} ${y - s} ${x + s} ${y} Q${x} ${y + s} ${x - s} ${y}Z" fill="${FOIL}"/>`;
    case 'lotus': return `<path d="M${x} ${y - s} C${x + s * 0.5} ${y - s * 0.3} ${x + s * 0.4} ${y + s * 0.4} ${x} ${y + s * 0.6} C${x - s * 0.4} ${y + s * 0.4} ${x - s * 0.5} ${y - s * 0.3} ${x} ${y - s}Z M${x - s * 1.1} ${y - s * 0.2} C${x - s * 0.5} ${y} ${x - s * 0.3} ${y + s * 0.4} ${x} ${y + s * 0.6} C${x - s * 0.7} ${y + s * 0.6} ${x - s * 1.1} ${y + s * 0.3} ${x - s * 1.1} ${y - s * 0.2}Z M${x + s * 1.1} ${y - s * 0.2} C${x + s * 0.5} ${y} ${x + s * 0.3} ${y + s * 0.4} ${x} ${y + s * 0.6} C${x + s * 0.7} ${y + s * 0.6} ${x + s * 1.1} ${y + s * 0.3} ${x + s * 1.1} ${y - s * 0.2}Z" fill="${FOIL}"/>`;
  }
  return '';
}

function coverB(id, w) {
  const b = BOOKS[id], [bg, orn] = PB[id];
  const h = Math.round(w * 1.5);
  const row = (y) => [-2, -1, 0, 1, 2].map((i) => ornament(orn, 100 + i * 22, y, i ? 4 : 7)).join('');
  const t = b.short || b.t;
  const fs = Math.max(6, Math.min(w * 0.13, (w * 0.64) / (Math.max(...t.split(' ').map((x) => x.length)) * (b.ta ? 0.9 : 0.8))));
  return `<div class="cv" style="width:${w}px;height:${h}px;background:${bg}">
    <div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(0,0,0,.07) 0 1px,transparent 1px 3px)"></div>
    <svg viewBox="0 0 200 300" style="position:absolute;inset:0;width:100%;height:100%">
      <rect x="12" y="12" width="176" height="276" fill="none" stroke="${FOIL}" stroke-width="1.6"/>
      <rect x="17" y="17" width="166" height="266" fill="none" stroke="${FOIL}" stroke-width=".7"/>
      ${row(46)}${row(254)}
      <line x1="70" y1="196" x2="130" y2="196" stroke="${FOIL}" stroke-width="1"/>
    </svg>
    <div style="position:absolute;left:14%;right:14%;top:31%;height:30%;display:flex;align-items:center;justify-content:center;text-align:center;font-family:${b.ta ? "'Noto Serif Tamil'" : "'Cormorant Garamond'"};font-weight:${b.ta ? 600 : 700};font-size:${fs}px;line-height:${b.ta ? 1.3 : 1.02};letter-spacing:${b.ta ? 0 : 0.06}em;text-transform:${b.ta ? 'none' : 'uppercase'};color:${FOIL}">${t}</div>
    <div style="position:absolute;left:10%;right:10%;top:69%;text-align:center;font-family:${b.ta ? "'Noto Serif Tamil'" : "'Cormorant Garamond'"};font-style:${b.ta ? 'normal' : 'italic'};font-weight:500;font-size:${Math.max(6, w * 0.07)}px;color:${FOIL}">${b.a}</div></div>`;
}

// ---------- C. Illustrated: one big drawn object per book, a title band ----------
const PC = {
  jane: ['#C7522A', '#FBE3C8', 'candle'],
  sherlock: ['#173B63', '#F3D27A', 'glass'],
  frank: ['#2B6B4F', '#D8F06B', 'bolt'],
  ponni: ['#0E6F8C', '#FFD59A', 'ship'],
  time: ['#E8A317', '#2A1F12', 'glass2'],
  pride: ['#E98AA0', '#4A1426', 'letter'],
  medit: ['#5E6B5A', '#F1E7D0', 'column'],
  treasure: ['#1E9AA0', '#FFE7A8', 'island'],
  gitanjali: ['#B8462E', '#FFE0B0', 'lotus'],
  alice: ['#6C7BE8', '#FFF2C7', 'cup'],
  hound: ['#30402F', '#E7C46A', 'moon'],
  bharati: ['#9C2F55', '#FFD27A', 'bird'],
};

function motifC(kind, fg, bg) {
  const d = shade(bg, -0.25);
  switch (kind) {
    case 'candle': return `<rect x="84" y="96" width="32" height="88" rx="4" fill="${fg}"/><path d="M100 50 C114 66 112 82 100 90 C88 82 86 66 100 50Z" fill="${fg}"/><path d="M100 64 C106 72 105 80 100 84 C95 80 94 72 100 64Z" fill="${bg}"/><rect x="62" y="182" width="76" height="10" rx="5" fill="${d}"/>`;
    case 'glass': return `<circle cx="88" cy="94" r="40" fill="none" stroke="${fg}" stroke-width="13"/><circle cx="88" cy="94" r="26" fill="${d}"/><rect x="114" y="124" width="56" height="17" rx="8.5" transform="rotate(45 118 128)" fill="${fg}"/>`;
    case 'bolt': return `<circle cx="100" cy="110" r="62" fill="${d}"/><path d="M110 46 L72 116 H98 L86 176 L132 98 H106 L122 46Z" fill="${fg}"/>`;
    case 'ship': return `<path d="M100 44 V142 M100 52 L146 132 H100Z" stroke="${fg}" stroke-width="5" fill="${fg}"/><path d="M96 64 L62 132 H96Z" fill="${fg}" opacity=".75"/><path d="M48 146 H152 L138 168 H62Z" fill="${fg}"/><path d="M30 182 q17 -10 35 0 t35 0 t35 0 t35 0" stroke="${d}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    case 'glass2': return `<rect x="58" y="42" width="84" height="10" rx="5" fill="${fg}"/><rect x="58" y="168" width="84" height="10" rx="5" fill="${fg}"/><path d="M70 54 H130 C130 92 104 100 104 110 C104 120 130 128 130 166 H70 C70 128 96 120 96 110 C96 100 70 92 70 54Z" fill="none" stroke="${fg}" stroke-width="7"/><path d="M80 152 C86 136 98 132 100 122 C102 132 114 136 120 152Z" fill="${fg}"/>`;
    case 'letter': return `<rect x="46" y="66" width="108" height="76" rx="6" fill="${fg}"/><path d="M48 70 L100 112 L152 70" fill="none" stroke="${bg}" stroke-width="6"/><circle cx="100" cy="118" r="15" fill="${d}"/><path d="M100 110 C104 106 110 110 106 116 L100 122 L94 116 C90 110 96 106 100 110Z" fill="${fg}"/>`;
    case 'column': return `<rect x="66" y="58" width="68" height="12" rx="3" fill="${fg}"/><rect x="74" y="72" width="52" height="98" fill="${fg}"/>${[86, 100, 114].map((x) => `<rect x="${x - 2}" y="78" width="4" height="86" fill="${bg}" opacity=".5"/>`).join('')}<rect x="60" y="170" width="80" height="14" rx="3" fill="${fg}"/><circle cx="100" cy="40" r="12" fill="${d}"/>`;
    case 'island': return `<path d="M30 176 C60 142 140 142 170 176Z" fill="${fg}"/><path d="M104 150 C106 118 102 92 92 70" stroke="${d}" stroke-width="7" fill="none" stroke-linecap="round"/>${[-160, -120, -60, -20].map((r) => `<path d="M92 70 q16 -14 40 -4 q-20 2 -40 4Z" fill="${fg}" transform="rotate(${r + 90} 92 70)"/>`).join('')}<path d="M128 158 l10 10 m0 -10 l-10 10" stroke="${bg}" stroke-width="4" stroke-linecap="round"/>`;
    case 'lotus': return `<g transform="translate(100 150)">${[-56, -28, 0, 28, 56].map((r) => `<path d="M0 0 C-20 -36 -14 -72 0 -88 C14 -72 20 -36 0 0Z" fill="${r ? d : fg}" transform="rotate(${r})"/>`).join('')}</g><path d="M40 168 q30 -12 60 0 t60 0" stroke="${fg}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    case 'cup': return `<path d="M58 104 H134 V122 C134 148 116 162 96 162 C76 162 58 148 58 122Z" fill="${fg}"/><path d="M134 112 C152 112 152 140 132 140" fill="none" stroke="${fg}" stroke-width="8"/><rect x="44" y="166" width="104" height="9" rx="4.5" fill="${d}"/>${[78, 96, 114].map((x, i) => `<path d="M${x} 92 c-8 -10 8 -16 0 -28" stroke="${fg}" stroke-width="5" fill="none" stroke-linecap="round" opacity="${0.6 + i * 0.1}"/>`).join('')}`;
    case 'moon': return `<circle cx="112" cy="76" r="38" fill="${fg}"/><circle cx="128" cy="66" r="34" fill="${bg}"/><path d="M28 182 L60 128 L84 160 L110 118 L150 182Z" fill="${d}"/><path d="M110 150 c6 -8 18 -8 22 0 l6 -10 l2 16 c2 10 -14 18 -26 10Z" fill="${fg}"/>`;
    case 'bird': return `<path d="M54 120 C70 84 118 78 140 96 L164 88 L150 106 C150 136 120 156 86 150 C70 160 58 160 48 156 C62 150 66 140 66 132 C60 130 56 126 54 120Z" fill="${fg}"/><circle cx="132" cy="100" r="4" fill="${bg}"/><path d="M40 176 q30 -10 60 0 t60 0" stroke="${d}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  }
  return '';
}

function coverC(id, w) {
  const b = BOOKS[id], [bg, fg, kind] = PC[id];
  const h = Math.round(w * 1.5);
  const t = b.short || b.t;
  const fs = Math.max(8, Math.min(w * 0.12, (w * 1.6) / Math.max(...t.split(' ').map((x) => x.length)) * (b.ta ? 0.45 : 0.68)));
  return `<div class="cv" style="width:${w}px;height:${h}px;background:${bg}">
    <svg viewBox="0 0 200 220" style="position:absolute;left:0;top:${w * 0.04}px;width:100%;height:${h * 0.66}px">${motifC(kind, fg, bg)}</svg>
    <div style="position:absolute;left:0;right:0;bottom:0;height:34%;background:${fg};padding:${w * 0.07}px ${w * 0.08}px;display:flex;flex-direction:column;justify-content:space-between">
      <div style="font-family:${b.ta ? "'Noto Sans Tamil'" : "'Plus Jakarta Sans'"};font-weight:800;font-size:${fs}px;line-height:${b.ta ? 1.25 : 1.02};letter-spacing:${b.ta ? 0 : -0.02}em;color:${bg}">${t}</div>
      <div style="font-family:${b.ta ? "'Noto Sans Tamil'" : "'Plus Jakarta Sans'"};font-weight:600;font-size:${Math.max(6, w * 0.06)}px;color:${shade(bg, -0.35)}">${b.a}</div></div></div>`;
}

const COVERS = { A: coverA, B: coverB, C: coverC };

// Fill every [data-cover] element: data-cover="A|B|C", data-id, data-w.
function paint() {
  document.querySelectorAll('[data-cover]').forEach((el) => {
    el.outerHTML = COVERS[el.dataset.cover](el.dataset.id, +el.dataset.w);
  });
}

const STATUS = (c = '#111') => `<div class="sb" style="color:${c}"><span>9:41</span><span class="sbi"><i class="ms f">signal_cellular_alt</i><i class="ms f">wifi</i><i class="ms f">battery_full</i></span></div>`;
