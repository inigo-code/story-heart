// What a purchase is celebrated with (src/ui/purchase.tsx, 2026-12-23): the badges' own toys, larger and in layers, so
// each can move. Rendered by render.mjs:  node render.mjs <out> all 720 200 0 celebrate.mjs   then pack_celebrate.py <out>.
// B is the ray's bounce (0: straight from the eye). What is asked for only when B>0 lights its layer without being in it.
import { MATS as BASE } from './badges.mjs';
export const MATS = {
  ...BASE,
  MOON: ['#FFEFC9', 0.2], MOON2: ['#F1D59B', 0.15], BLAZE: ['#FF7A2E', 0.86, 2], CHAI: ['#C9793A', 0.75], CHAI2: ['#E0A066', 0.35], GLASS: ['#DDEBE8', 0.95], STEELW: ['#E6E9EE', 0.8, 1], RUSK: ['#E3A85A', 0.2], RUSKD: ['#B97832', 0.2],
  STEAM: ['#FFF6E8', 0.12], BLOOM: ['#FF9DB8', 0.35], BLOOM2: ['#FFC2D2', 0.35], FALL: ['#FFB52E', 0.35], FALL2: ['#FF7A3C', 0.35], MOSS: ['#4C9A5B', 0.25],
};
const F = 'BLAZE,YOLK';
export const HALF = 1.3;

// A brass lamp's tier: a dish of oil with a lip for each wick.
const tier = (y, r, n) => `{ vec3 k=q-vec3(0,${y.toFixed(3)},0); float o=ell(k,vec3(${r},${(r * 0.34).toFixed(3)},${r})); o=max(o,k.y-.05); vec3 j=roundY(k,${n}.); o=smin(o,max(ell(j-vec3(${(r * 0.93).toFixed(3)},.0,0),vec3(.13,.075,.085)),k.y-.05),.04); add(max(o,-ell(k-vec3(0,.09,0),vec3(${(r * 0.87).toFixed(3)},${(r * 0.28).toFixed(3)},${(r * 0.87).toFixed(3)})))*.8,BRASS); add(max(ell(k-vec3(0,.09,0),vec3(${(r * 0.87).toFixed(3)},${(r * 0.28).toFixed(3)},${(r * 0.87).toFixed(3)})),abs(k.y+.005)-.012)*.8,SUN); add((length(vec2(length(k.xz)-${r}*.97,k.y-.045))-.022)*.8,GOLD); }`;
const ring = (y, r, n, s, a0 = Math.PI / 2) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return { p: [Math.cos(a) * r, y, Math.sin(a) * r], s }; });
// The light a lamp's flames throw on it: plain glowing drops, quick to trace (they are never seen themselves).
const lights = (fs) => fs.map((f) => `add(ell(q-vec3(${f.p[0].toFixed(3)},${(f.p[1] + f.s * 0.3).toFixed(3)},${f.p[2].toFixed(3)}),vec3(${(f.s * 0.26).toFixed(3)},${(f.s * 0.5).toFixed(3)},${(f.s * 0.26).toFixed(3)})),SUN);`).join('\n');
const knob = (y, r) => `add(ell(q-vec3(0,${y},0),vec3(${r},${(r * 0.52).toFixed(3)},${r})),BRASS); add(tor(q-vec3(0,${y},0),${(r * 0.98).toFixed(3)},.012),GOLD);`;

const CLAY = [{ p: [0.80, 0.17, 0], s: 0.70 }];
const FIVE = ring(0.51, 0.58, 5, 0.40, Math.PI / 2);
const GREAT = [...ring(-0.13, 0.72, 7, 0.29, Math.PI / 2), ...ring(0.37, 0.52, 5, 0.28, Math.PI / 2 + 0.6), ...ring(0.76, 0.31, 3, 0.25, Math.PI / 2)];

const clayLamp = `
  vec3 k=q-vec3(-.06,-.30,0);
  float b=smin(ell(k,vec3(.74,.38,.62)),ell(k-vec3(.66,.12,0),vec3(.32,.18,.21)),.16);
  float i=smin(ell(k-vec3(0,.12,0),vec3(.61,.33,.50)),ell(k-vec3(.64,.20,0),vec3(.25,.15,.125)),.12);
  add((max(max(b,k.y-.15),-i)-.012)*.85,CLAY); add(max(i+.004,abs(k.y-.02)-.02)*.8,SUN);
  add(rcyl(k-vec3(0,-.38,0),.34,.075,.04),CLAYD); add(tor(k-vec3(0,-.33,0),.33,.03),CLAY);
  for(int n=0;n<7;n++){ float a=1.57+(float(n)-3.)*.34; vec3 c=vec3(cos(a)*.735,-.03,sin(a)*.615); add(length(k-c)-.050,CREAM); }
  for(int n=0;n<6;n++){ float a=1.57+(float(n)-2.5)*.34; vec3 c=vec3(cos(a)*.690,-.145,sin(a)*.575); add(length(k-c)-.030,BUTTER); }
  add(cap(k,vec3(.30,.03,.05),vec3(.84,.27,0),.034),CREAM); add(length(k-vec3(.85,.28,0))-.040,INK);`;
const brassLamp = `
  vec3 g=q-vec3(0,-1.0,0);
  add(rcyl(g-vec3(0,.05,0),.52,.05,.04),BRASS); add(tor(g-vec3(0,.10,0),.47,.022),GOLD); add(cone(g-vec3(0,.21,0),.13,.42,.20)-.03,BRASS);
  add(rcyl(g-vec3(0,.80,0),.065,.60,.02),BRASS); ${knob(-0.62, 0.17)} ${knob(-0.38, 0.12)} ${knob(-0.14, 0.17)} ${knob(0.10, 0.13)}
  ${tier(0.36, 0.60, 5)}
  add(rc(q-vec3(0,.38,0),.09,.05,.34),BRASS); ${knob(0.62, 0.12)} add(length(q-vec3(0,.78,0))-.085,GOLD); add(rc(q-vec3(0,.84,0),.05,.012,.16),GOLD);`;
const greatLamp = `
  vec3 g=q-vec3(0,-1.12,0);
  add(rcyl(g-vec3(0,.05,0),.62,.05,.04),BRASS); add(tor(g-vec3(0,.10,0),.56,.024),GOLD); { vec3 k=roundY(g,14.); add(length(k-vec3(.615,.05,0))-.036,GOLD); }
  add(rcyl(g-vec3(0,.15,0),.44,.05,.04),BRASS); add(cone(g-vec3(0,.28,0),.13,.36,.16)-.03,BRASS);
  add(rcyl(g-vec3(0,1.0,0),.062,.92,.02),BRASS); ${knob(-0.72, 0.17)} ${knob(-0.50, 0.12)} ${knob(0.02, 0.15)} ${knob(0.50, 0.12)}
  ${tier(-0.26, 0.74, 7)} ${tier(0.24, 0.54, 5)} ${tier(0.64, 0.33, 3)}
  add(rc(q-vec3(0,.66,0),.07,.045,.26),BRASS); add(length(q-vec3(0,.93,0))-.055,GOLD); add(ext(heart((q.xy-vec2(0,.955))/.26)*.26,q.z,.075,.06)*.8,HEARTM);`;

const ground = `add(ell(q-vec3(0,-1.02,0),vec3(.86,.13,.60)),MOSS); { vec3 k=q-vec3(-.52,-.90,.26); add(cone(k,.0,.06,.16)-.012,LIME); add(cone(k-vec3(.09,-.02,.03),.0,.05,.13)-.012,LIME); } { vec3 k=q-vec3(.50,-.92,.30); add(cone(k,.0,.05,.14)-.012,LIME); add(length(k-vec3(-.12,.0,.05))-.045,STONE); }`;
const trunk = `{ float d=smin(rc(q-vec3(0,-1.0,0),.17,.10,.92),cap(q,vec3(0,-.35,0),vec3(-.40,.22,.04),.060),.10); d=smin(d,cap(q,vec3(0,-.20,0),vec3(.40,.30,.02),.062),.10); d=smin(d,cap(q,vec3(0,-.10,0),vec3(-.02,.62,0),.055),.08); d=smin(d,cap(q,vec3(-.22,-.03,.02),vec3(-.62,.06,.05),.036),.06); d=smin(d,cap(q,vec3(.22,.08,.01),vec3(.64,.10,.05),.036),.06); d=smin(d,cap(q,vec3(-.01,.28,0),vec3(.22,.66,.03),.034),.05); d=smin(d,cap(q,vec3(-.27,.09,.03),vec3(-.32,.52,.03),.034),.05); d=smin(d,ell(q-vec3(0,-1.0,0),vec3(.28,.08,.24)),.12); add(d*.9,BARK); }`;
const crown = (a, b, c, bits, eye = true) => `
  { float d=length(q-vec3(-.02,.40,0))-.50; d=smin(d,length(q-vec3(-.46,.16,.06))-.34,.09); d=smin(d,length(q-vec3(.47,.18,.05))-.34,.09); d=smin(d,length(q-vec3(.27,.68,.0))-.30,.08); d=smin(d,length(q-vec3(-.30,.64,.06))-.31,.08); d=smin(d,length(q-vec3(.03,.10,.24))-.30,.08); add(d,${a});
    float e=length(q-vec3(-.28,.62,.26))-.21; e=min(e,length(q-vec3(.36,.26,.32))-.19); e=min(e,length(q-vec3(-.44,.16,.36))-.15); add(e,${b});
    ${bits ? `for(int n=0;n<11;n++){ float f=float(n); float w=sqrt((f+.5)/11.); float t=f*2.399+.4; vec2 u=q.xy-vec2(.0+cos(t)*w*.62,.36+sin(t)*w*.46); float a=atan(u.y,u.x)+f; vec2 v=u*rot(f*1.3+.5); add(max((${bits})*.7,max(abs(d)-.026,-q.z))*.7,${c}); ${eye ? 'add(max(length(u)-.022,max(abs(d)-.036,-q.z))*.7,BUTTER);' : ''} }` : ''} }`;

const book = `
  vec3 k=q-vec3(0,-.50,0); vec3 b=vec3(.92,.20,.66);
  float c=min(fbox(k-vec3(0,b.y,0),vec3(b.x,.042,b.z),.03),fbox(k+vec3(0,b.y,0),vec3(b.x,.042,b.z),.03)); c=min(c,max(length(vec2(k.x+b.x-.05,k.y))-.243,max(abs(k.z)-b.z,k.x+b.x-.05))); add(c*.9,BLUE);
  float pg=.004*sin(k.y*120.); add((fbox(k-vec3(.0,0,0),vec3(b.x-.05,b.y-.01,b.z-.05),.01)+pg)*.8,PAPER);
  { vec2 u=abs(vec2(k.x-.04,k.z))-vec2(.74,.53); float e=max(u.x,u.y); add(max(abs(e)-.014,abs(k.y-.245)-.008)*.8,GOLD); vec3 m=vec3(abs(k.x-.04)-.74,k.y-.25,abs(k.z)-.53); add(length(m*vec3(1,1.6,1))-.045,GOLD); }
  add(fbox(k-vec3(.46,-.10,.70),vec3(.055,.20,.012),.008),CORAL); add(fbox(k-vec3(.46,.0,.60),vec3(.055,.012,.10),.008),CORAL);`;
const SEAT = 'vec3 k=q-vec3(.04,-.25,0);';
const seal = `${SEAT} { float a=atan(k.z,k.x); float r=length(k.xz)-.335-.022*sin(a*5.+.6)-.014*sin(a*9.+2.); vec2 w=vec2(r+.045,abs(k.y-.035)-.035+.030); add((min(max(w.x,w.y),0.)+length(max(w,0.))-.045)*.8,LGOLD); add(tor(k-vec3(0,.078,0),.255,.022),GOLD); add(ext(heart((vec2(k.x,-k.z)+vec2(0,.155))/.31)*.31,k.y-.085,.030,.024)*.8,GOLD); }`;
const stamp = `${SEAT} k.y-=.10; add(rcyl(k-vec3(0,.06,0),.31,.06,.03),GOLD); add(tor(k-vec3(0,.10,0),.30,.026),BRASS); add(cone(k-vec3(0,.24,0),.10,.25,.24)-.03,BRASS); add(tor(k-vec3(0,.40,0),.12,.035),GOLD); { float t=clamp((k.y-.42)/.62,0.,1.); float r=.105+.085*sin(3.14*pow(t,.8)); add((length(k.xz)-r)*.7>0.||abs(k.y-.73)>.31?max((length(k.xz)-r)*.7,(abs(k.y-.73)-.31)*.9):max((length(k.xz)-r)*.7,(abs(k.y-.73)-.31)*.9),WOODD); } add(length(k-vec3(0,1.10,0))-.165,WOODD); add(tor(k-vec3(0,.98,0),.115,.026),GOLD);`;

const cupR = (y) => `mix(.36,.50,clamp((${y}+.72)/1.24,0.,1.))`;
const cup = (body) => `{ vec3 k=q; float R=${cupR('k.y')}; float a=atan(k.z,k.x); float rib=.012*cos(a*14.)*smoothstep(.34,.18,k.y)*smoothstep(-.72,-.56,k.y); float o=max(length(k.xz)-R-rib,abs(k.y+.10)-.62)*.8-.02; ${body} }`;
const saucer = `add(rcyl(q-vec3(0,-.90,0),.98,.035,.03),STEELW); add(tor(q-vec3(0,-.865,0),.95,.040),STEELW); add(tor(q-vec3(0,-.868,0),.56,.016),STEELW);
  for(int n=0;n<2;n++){ float f=float(n); vec3 k=q-vec3(.60-.05*f,-.80+.095*f,.36+.03*f); k.xz*=rot(.5+.4*f); add(fbox(k,vec3(.24,.045,.155),.03),RUSK); vec3 j=vec3(mod(k.x+.24,.12)-.06,k.y-.045,mod(k.z+.155,.103)-.0515); add(max(length(j)-.016,max(abs(k.x)-.20,max(abs(k.z)-.12,abs(k.y)-.08))),RUSKD); }`;

const T = { moon: [0, 0, 0], tree: [8, -12, 0], book: [34, -20, 0], clay: [20, -24, 0], five: [12, -12, 0], great: [10, -8, 0], chai: [18, -10, 0] };
// layer: { of: whose turn, g: the shape, o: its place, s: its size }
export const LAYERS = {
  moon: { of: 'moon', s: 1.12, g: `float d=length(q)-1.; vec3 u=normalize(q); float sea=sin(u.x*2.6+1.1)*cos(u.y*3.1-.5)+.55*sin(u.y*5.2+u.x*3.4+.7)+.28*sin(u.x*9.+u.z*5.); float ringd=1e3;
      for(int n=0;n<8;n++){ float f=float(n); float r=n<2?.20-.05*f:n<4?.115:.07; float t=f*2.399+.9; float w=.30+.085*f; vec3 v=normalize(vec3(cos(t)*w,sin(t)*w,sqrt(max(.05,1.-w*w)))); float a=length(q-v); d+=.030*smoothstep(r,r*.72,a); d-=.012*exp(-pow((a-r*1.06)/(r*.16),2.)); ringd=min(ringd,a-r*.86); }
      add(d*.72,(sea>.52&&ringd>.03)||ringd<0.?MOON2:MOON);` },
  'tree-bare': { of: 'tree', o: [0, 0.10], g: ground + trunk },
  'tree-bloom': { of: 'tree', o: [0, 0.10], g: `if(B>0){${ground}${trunk}} ${crown('BLOOM', 'BLOOM2', 'WHITE', 'length(u)-(.058+.020*cos(a*5.))')}` },
  'tree-green': { of: 'tree', o: [0, 0.10], g: `if(B>0){${ground}${trunk}} ${crown('LEAF', 'LIME', 'LIME', '')}` },
  'tree-gold': { of: 'tree', o: [0, 0.10], g: `if(B>0){${ground}${trunk}} ${crown('FALL', 'BUTTER', 'FALL2', 'max(length(v-vec2(0.,.058))-.100,length(v+vec2(0.,.058))-.100)', false)}` },
  book: { of: 'book', o: [0, 0.16], g: book },
  seal: { of: 'book', o: [0, 0.16], g: `if(B>0){${book}} {${seal}}` },
  stamp: { of: 'book', o: [0, 0.16], g: `{${stamp}}` },
  clay: { of: 'clay', g: clayLamp }, 'clay-lit': { of: 'clay', g: `${clayLamp} if(B>0){${lights(CLAY)}}` },
  five: { of: 'five', o: [0, -0.02], g: brassLamp }, 'five-lit': { of: 'five', o: [0, -0.02], g: `${brassLamp} if(B>0){${lights(FIVE)}}` },
  great: { of: 'great', o: [0, 0.02], g: greatLamp }, 'great-lit': { of: 'great', o: [0, 0.02], g: `${greatLamp} if(B>0){${lights(GREAT)}}` },
  saucer: { of: 'chai', o: [0, 0.10], g: saucer },
  'chai-empty': { of: 'chai', o: [0, 0.10], g: cup('add(max(o,-(max(length(k.xz)-R+.045,-(k.y+.60))*.8)),GLASS);') },
  // The chai alone, a little inside its glass; it stands over the empty glass and is uncovered as it fills.
  'chai-full': { of: 'chai', o: [0, 0.10], g: `if(B>0){${saucer}} { vec3 k=q; float R=${cupR('k.y')}-.018; float a=atan(k.z,k.x); float rib=.010*cos(a*14.)*smoothstep(.34,.18,k.y)*smoothstep(-.72,-.56,k.y); add((max(length(k.xz)-R-rib,abs(k.y+.115)-.475)-.0)*.8,CHAI); add(max(length(k.xz)-R+.012,abs(k.y-.362)-.010)*.8,CHAI2); }` },
  'chai-top': { of: 'chai', o: [0, 0.10], g: `{ vec3 k=q; float R=${cupR('.362')}-.030; add(max(length(k.xz)-R,abs(k.y-.362)-.010)*.8,CHAI2); }` },
  flame: { of: 'moon', half: 0.72, o: [0, -0.32], g: `flame(q,1.,${F});` },
  // Steam: a small puff, and the heart the puffs make.
  puff: { of: 'moon', half: 0.6, g: `float d=length(q-vec3(0,-.02,0))-.28; d=smin(d,length(q-vec3(-.24,-.06,.03))-.19,.08); d=smin(d,length(q-vec3(.25,-.04,.02))-.20,.08); d=smin(d,length(q-vec3(.08,.20,.02))-.19,.08); add(d*.9,STEAM);` },
  'steam-heart': { of: 'moon', half: 0.95, g: `float d=ext(heart((q.xy-vec2(0,-.60))/1.10)*1.10+.02,q.z*(1.+.25*length(q.xy)),.30,.28); add(d*.7,STEAM);` },
  leaf: { of: 'moon', half: 0.5, g: `vec3 k=q; k.xy*=rot(.6); k.z+=.6*k.x*k.x; float d=max(length(k.xy-vec2(0,.22))-.42,length(k.xy+vec2(0,.22))-.42); add(ext(d,k.z,.035,.03)*.7,FALL2); add(cap(k,vec3(-.40,0,.03),vec3(.24,0,.035),.009),FALL);` },
};
export const OBJECTS = LAYERS; export const BACKS = [];
export function scene(name) {
  const o = LAYERS[name]; const r = (a) => ((a * Math.PI) / 180).toFixed(5); const [x, y, z] = T[o.of]; const s = o.s ?? 1; const at = o.o ?? [0, 0];
  return { half: o.half ?? HALF, lift: -1, pre: `void obj(vec3 q){${o.g.replaceAll('HEARTM', 'FLAME2')}}`, map: `vec3 q=(p-vec3(${at[0].toFixed(3)},${at[1].toFixed(3)},0))/${s.toFixed(3)}; q.xy*=rot(${r(-z)}); q.yz*=rot(${r(-x)}); q.xz*=rot(${r(-y)}); obj(q); D*=${s.toFixed(3)};` };
}
// Where each flame's foot is on its lamp's picture (0..1 across and down), how tall it is, and whether it stands behind.
const at = (lamp, f) => {
  const o = LAYERS[lamp]; const [tx, ty] = T[o.of].map((a) => (a * Math.PI) / 180); let [x, y, z] = f.p; const t = (a, b, w) => [Math.cos(w) * a - Math.sin(w) * b, Math.sin(w) * a + Math.cos(w) * b];
  [x, z] = t(x, z, ty); [y, z] = t(y, z, tx); const [ox, oy] = o.o ?? [0, 0]; const k = 9 / (9 - z);
  return { x: +(0.5 + ((x + ox) * k) / (2 * HALF)).toFixed(4), y: +(0.5 - ((y + oy) * k) / (2 * HALF)).toFixed(4), s: +((f.s * k * 0.72) / HALF).toFixed(4), back: z < -0.05 };
};
export const RIG = { clay: CLAY.map((f) => at('clay', f)), five: FIVE.map((f) => at('five', f)), great: GREAT.map((f) => at('great', f)) };
