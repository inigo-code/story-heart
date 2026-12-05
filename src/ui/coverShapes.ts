// The designed covers' shapes as a few paths: one for each colour that can share one without changing what's drawn on
// top of what. A list of covers draws hundreds of these, and each SVG element is a view of its own on Android, so the
// twenty dots of a cover were twenty views; now they are two. Worked out once for each kind of shape, in the cover's
// 200 by 300 box. No React here, so a test can draw the old and the new side by side.

/** Which of a cover's colours a path takes: its shape colour, the ground a shade darker or lighter, or the ground. */
export type Tone = 'fg' | 'dark' | 'light';
/** evenOdd: where two of its parts overlap is a gap (an arch inside an arch makes a band). */
export type ShapePath = { d: string; tone: Tone; opacity?: number; evenOdd?: boolean };

type Pt = [number, number];

/** The designed covers' ground and shape colours. */
export const PALETTE: [string, string][] = [
  ['#B8322A', '#FFD9B8'],
  ['#1B2B5E', '#F7C843'],
  ['#1E7A5C', '#E8F27A'],
  ['#E0592A', '#FFF0D0'],
  ['#F2B705', '#1D1D1F'],
  ['#F29FB4', '#5A0F2A'],
  ['#2E2E38', '#F06A43'],
  ['#0F8B8D', '#FFE29A'],
  ['#5B7FFF', '#FFE6F0'],
  ['#7A2E8E', '#FFD166'],
  ['#3A2A21', '#E9A23B'],
];
export const KINDS = ['arches', 'rings', 'bolt', 'sun', 'stripes', 'dots', 'waves', 'petals', 'grid'] as const;

/** A colour darker (f < 0) or lighter (f > 0), as theme.ts's shade. */
function shade(hex: string, f: number): string {
  const v = parseInt(hex.slice(1, 7), 16);
  const c = [v >> 16, (v >> 8) & 255, v & 255].map((x) => Math.round(f < 0 ? x * (1 + f) : x + (255 - x) * f));
  return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** A cover's colours for its paths. */
export const tonesOf = (bg: string, fg: string): Record<Tone, string> => ({ fg, dark: shade(bg, -0.22), light: shade(bg, 0.18) });

/** A designed cover as one SVG: its ground and its shape, which sits in the lower half under the title. */
export function coverSvg(kind: string, bg: string, fg: string, width = 200): string {
  const tone = tonesOf(bg, fg);
  const paths = shapePaths(kind)
    .map((p) => `<path d="${p.d}" fill="${tone[p.tone]}"${p.opacity != null ? ` opacity="${p.opacity}"` : ''}${p.evenOdd ? ' fill-rule="evenodd"' : ''}/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="${width}" height="${width * 1.5}"><rect width="200" height="300" fill="${bg}"/><g transform="translate(0 34)">${paths}</g></svg>`;
}

const n = (v: number) => String(Math.round(v * 100) / 100);
const at = ([x, y]: Pt) => `${n(x)} ${n(y)}`;

/** A point turned by `deg` degrees about a centre, as SVG's rotate() turns it. */
function turn([x, y]: Pt, deg: number, [cx, cy]: Pt): Pt {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}

/** A full circle, drawn clockwise on screen, or anticlockwise to cut a hole in what's around it. */
function circle(cx: number, cy: number, r: number, hole = false) {
  const s = hole ? 0 : 1;
  return `M${n(cx - r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 ${s} ${n(cx + r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 ${s} ${n(cx - r)} ${n(cy)}Z`;
}

/** A rectangle (turned about a point), drawn clockwise on screen. */
function rect(x: number, y: number, w: number, h: number, deg = 0, about: Pt = [0, 0]) {
  const p = ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as Pt[]).map((q) => (deg ? turn(q, deg, about) : q));
  return `M${at(p[0]!)}L${at(p[1]!)}L${at(p[2]!)}L${at(p[3]!)}Z`;
}

/** A rectangle with fully rounded ends (rx is half its height), turned about a point, drawn clockwise on screen. */
function capsule(x: number, y: number, w: number, h: number, deg = 0, about: Pt = [0, 0]) {
  const r = h / 2;
  const t = (q: Pt) => (deg ? turn(q, deg, about) : q);
  const a = t([x + r, y]);
  const b = t([x + w - r, y]);
  const c = t([x + w - r, y + h]);
  const d = t([x + r, y + h]);
  return `M${at(a)}L${at(b)}A${n(r)} ${n(r)} 0 0 1 ${at(c)}L${at(d)}A${n(r)} ${n(r)} 0 0 1 ${at(a)}Z`;
}

/** One wave from the left edge to the right at height y, going right; or going back left along it. */
const waveRight = (y: number) => `M0 ${y}q25 -18 50 0t50 0t50 0t50 0`;
const waveLeft = 'q-25 18 -50 0t-50 0t-50 0t-50 0';

function build(kind: string): ShapePath[] {
  switch (kind) {
    case 'arches': {
      // Four arches, each over the last, coloured shape, ground, dark, ground: the ground ones are gaps, so the shape
      // colour is the outer arch less the second, and the dark the third less the fourth.
      const arch = (r: number) => `M${100 - r} 300V${n(232 - r * 0.2)}A${r} ${r} 0 0 1 ${100 + r} ${n(232 - r * 0.2)}V300Z`;
      return [
        { d: arch(70) + arch(52) + circle(150, 128, 16), tone: 'fg', evenOdd: true },
        { d: arch(34) + arch(16), tone: 'dark', evenOdd: true },
      ];
    }
    case 'rings':
      return [
        { d: circle(132, 206, 92), tone: 'dark' },
        // The ring (its stroke as two circles, the inner one a hole), the middle and the bar, as one shape.
        { d: circle(132, 206, 71) + circle(132, 206, 61, true) + circle(132, 206, 36) + capsule(40, 250, 64, 12, -38, [72, 256]), tone: 'fg' },
      ];
    case 'bolt':
      return [
        { d: rect(0, 180, 200, 120), tone: 'dark' },
        { d: 'M118 118L70 208H102L84 290L146 186H112L132 118Z', tone: 'fg' },
      ];
    case 'sun':
      return [
        { d: circle(100, 206, 64), tone: 'fg' },
        { d: rect(0, 214, 200, 86), tone: 'dark' },
        ...[0, 1, 2, 3].map((i) => ({ d: capsule(30 + i * 8, 232 + i * 16, 140 - i * 16, 5), tone: 'fg' as Tone, opacity: 0.8 - i * 0.15 })),
      ];
    case 'stripes': {
      const band = (i: number) => rect(-40, 150 + i * 34, 300, 17, -18, [100, 220]);
      return [
        { d: [0, 2, 4].map(band).join(''), tone: 'dark' },
        { d: [1, 3].map(band).join(''), tone: 'fg' },
      ];
    }
    case 'dots': {
      const dot = (i: number) => circle(28 + (i % 5) * 36, 150 + Math.floor(i / 5) * 34, i % 3 === 0 ? 11 : 6);
      const all = Array.from({ length: 20 }, (_, i) => i);
      return [
        { d: all.filter((i) => i % 3 === 0).map(dot).join(''), tone: 'fg' },
        { d: all.filter((i) => i % 3 !== 0).map(dot).join(''), tone: 'light' },
      ];
    }
    case 'waves': {
      // Four waves, each over the last and running to the foot: each shows as the band down to the next.
      const ys = [178, 208, 238, 268];
      const bandOf = (i: number) => (i === 3 ? `${waveRight(ys[i]!)}V300H0Z` : `${waveRight(ys[i]!)}L200 ${ys[i + 1]}${waveLeft}Z`);
      return [
        { d: bandOf(0) + bandOf(2), tone: 'dark' },
        { d: bandOf(1) + bandOf(3) + circle(150, 140, 14), tone: 'fg' },
      ];
    }
    case 'petals': {
      // Five petals turned about one point, drawn left to right, each over the last: the middle one sits over the two
      // on its left and under the two on its right, so the dark ones are two paths, either side of it.
      const petal = (deg: number) => {
        const t = (q: Pt) => at(turn([q[0] + 100, q[1] + 210], deg, [100, 210]));
        return `M${t([0, 0])}C${t([-22, -40])} ${t([-14, -76])} ${t([0, -92])}C${t([14, -76])} ${t([22, -40])} ${t([0, 0])}Z`;
      };
      return [
        { d: petal(-60) + petal(-30), tone: 'dark' },
        { d: petal(0) + rect(0, 256, 200, 44), tone: 'fg' },
        { d: petal(30) + petal(60), tone: 'dark' },
      ];
    }
    case 'grid':
    default: {
      const half = (i: number) => {
        const x = 30 + (i % 3) * 52;
        const y = 150 + Math.floor(i / 3) * 50;
        const deg = (i * 90) % 360;
        const o: Pt = [x, y + 10];
        return `M${at(turn([x - 20, y + 20], deg, o))}A20 20 0 0 1 ${at(turn([x + 20, y + 20], deg, o))}Z`;
      };
      const all = Array.from({ length: 9 }, (_, i) => i);
      return [
        { d: all.filter((i) => i % 4 === 0).map(half).join(''), tone: 'dark' },
        { d: all.filter((i) => i % 4 !== 0).map(half).join(''), tone: 'fg' },
      ];
    }
  }
}

const kept = new Map<string, ShapePath[]>();

/** A kind of shape as its few paths, worked out once. */
export function shapePaths(kind: string): ShapePath[] {
  let p = kept.get(kind);
  if (!p) kept.set(kind, (p = build(kind)));
  return p;
}

