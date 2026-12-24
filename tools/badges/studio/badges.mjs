// Story Heart's badges (2026-12-22): every badge is an object of its own, standing out of an enamelled plate with a
// painted rim. A family's objects tell one story as it grows: the lights to read by, a garden, a library, things that
// speak, a writer's desk; and the surprises. Signed distance functions (GLSL), drawn by render.mjs.
//
// An object is written in its own space, y up, facing +z, about -0.8..0.9; the plate's radius is 1.
export const MATS = {
  // name: [colour, gloss 0..1, kind: 0 plain, 1 metal, 2 glowing]
  FLAME: ['#FF6B2C', 0.62, 2], YOLK: ['#FFD35A', 0.95, 2], GLOW: ['#FFE9B0', 0.9, 2], SUN: ['#FFB52E', 0.55, 2],
  CREAM: ['#F8EFDF', 0.4], PAPER: ['#FBF4E6', 0.25], INK: ['#2A221C', 0.5], INK2: ['#4A3E35', 0.35], WOOD: ['#C98B52', 0.3], WOODD: ['#8A5630', 0.3], BARK: ['#7A4B2C', 0.2],
  CLAY: ['#C4623A', 0.25], CLAYD: ['#9C4526', 0.25], LEAF: ['#3F9E62', 0.4], LEAFD: ['#2C7548', 0.4], LIME: ['#7CC46A', 0.4], CORAL: ['#FF5A3C', 0.5], RED: ['#D93A2B', 0.55], BLUE: ['#2F5BEA', 0.55], NAVY: ['#1E3A9C', 0.5],
  LILAC: ['#B79CFF', 0.5], PINK: ['#FF9DB8', 0.5], ROSE: ['#F0668C', 0.5], MINT: ['#7FDDAA', 0.5], BUTTER: ['#FFC93C', 0.5], SKY: ['#8FC4FF', 0.5], WHITE: ['#FFFFFF', 0.5], STONE: ['#CFC6BA', 0.2], STONED: ['#9C9287', 0.2], FUR: ['#C88A4E', 0.05], FURL: ['#EBC48E', 0.05], GREY: ['#8F8A86', 0.4], SUN2: ['#F0A21E', 0.5], FLAME2: ['#FF8A2B', 0.55], MINT2: ['#4FB98A', 0.5], WOODL: ['#F0CE9C', 0.2], CORAL2: ['#FF7A5E', 0.4], PINK2: ['#FFAB97', 0.4], PINKD: ['#F0507A', 0.55], STONEB: ['#6E8FC4', 0.25], STONEB2: ['#5A79AE', 0.25], FURO: ['#F09A4A', 0.08], FUROD: ['#C96F28', 0.08],
  GOLD: ['#F2BC4A', 0.86, 1], BRASS: ['#DDA23C', 0.7, 1], SILVER: ['#DDE1E8', 0.86, 1], COPPER: ['#E58E5E', 0.8, 1], STEEL: ['#AEB6C2', 0.7, 1], DARK: ['#4A3F39', 0.75, 1], LGOLD: ['#FFC94A', 0.6], LSILVER: ['#EEF0F4', 0.6], LCOPPER: ['#F09A66', 0.6], HOT: ['#FF7A3A', 0.85, 1],
  // The rims, painted: fired clay, paper, sunflower, the flame, ink.
  RCLAY: ['#C4623A', 0.22], RPAPER: ['#F1DFC0', 0.22], RSUN: ['#FFC93C', 0.25], RFLAME: ['#FF6B2C', 0.25], RINK: ['#2E251E', 0.25],
  // The plates' enamels: the field and its rays.
  EMBER: ['#431609', 0.7], EMBER2: ['#5C2110', 0.7], GARDEN: ['#7FD6A6', 0.7], GARDEN2: ['#95E2B8', 0.7], LIB: ['#B9A0FA', 0.7], LIB2: ['#C9B5FF', 0.7], SOUND: ['#FFA6BE', 0.7], SOUND2: ['#FFBACD', 0.7], DESK: ['#FFC02E', 0.7], DESK2: ['#FFCC52', 0.7], WONDER: ['#2B54DC', 0.7], WONDER2: ['#3D67EE', 0.7],
};
// Each family's plate: its outline (a 2D distance, 1 across), its enamels, and how many rays.
export const PLATE = {
  days: { d: 'float a=atan(p.y,p.x);return (length(p)-.985-.035*cos(a*12.))*.9;', face: ['EMBER', 'EMBER2'], rays: 12 },
  weeks: { d: 'return hex2(p.yx,.86)-.10;', face: ['GARDEN', 'GARDEN2'], rays: 12 },
  books: { d: 'vec2 q=p-vec2(0,.05);float r=q.y>0.?length(q)-.98:max(abs(q.x)-.98,-q.y-.98);vec2 b=vec2(abs(q.x)-.86,-q.y-.86);return q.y>0.?length(q)-.98:min(max(b.x,b.y),0.)+length(max(b,0.))-.12;', face: ['LIB', 'LIB2'], rays: 12 },
  heard: { d: 'return length(p)-1.;', face: ['SOUND', 'SOUND2'], rays: 0 },
  quotes: { d: 'vec2 q=vec2(p.x+p.y,p.x-p.y)*.7071;return rbox2(q,vec2(.86),.30);', face: ['DESK', 'DESK2'], rays: 12 },
  special: { d: 'float a=atan(p.y,p.x);return (length(p)-.97-.06*(1.-2.*abs(fract(a*8./6.2831853)-.5)*2.))*.86;', face: ['WONDER', 'WONDER2'], rays: 16 },
};
// The step is the rim: its paint, how it is worked, and the paint of its line and studs. Painted, never metal: polished
// rims were the one thing on the app's paper, wood and cloth that shone (2026-12-24).
export const STEP = { copper: ['RCLAY', 0, 'RCLAY'], silver: ['RPAPER', 1, 'RCLAY'], gold: ['RSUN', 2, 'RPAPER'], flame: ['RFLAME', 3, 'RSUN'], night: ['RINK', 4, 'RSUN'] };
export const plate = (fam, step) => {
  const { d, face, rays } = PLATE[fam]; const [rim, work, trim] = STEP[step];
  return {
    pre: `float P2(vec2 p){${d}}`,
    map: `
      vec3 w=p-vec3(0,0,-.36); float e=P2(w.xy);
      add(ext(e+.05,w.z,.07,.03),${face[0]});
      ${rays ? `{ vec3 k=roundZ(w,${rays}.); float ra=length(w.xy); float s=abs(k.y)-k.x*.13; add(max(max(s*.97,max(e+.13,.16-ra)),abs(w.z-.07)-.012)*.9,${face[1]}); }`
        : `{ float ra=length(w.xy-vec2(0,-.1)); float s=abs(mod(ra,.30)-.15)-.075; add(max(max(s,e+.13),abs(w.z-.07)-.012)*.9,${face[1]}); }`}
      add((length(vec2(e,w.z*.8))-.085)*.9,${rim});
      ${work >= 1 ? `add((length(vec2(e+.115,w.z-.075))-.022)*.9,${trim});` : ''}
      ${work >= 2 ? `{ float a=atan(w.y,w.x); vec3 k=roundZ(w*mat3(cos(.131),-sin(.131),0,sin(.131),cos(.131),0,0,0,1),24.); add((length(vec3(e*1.,k.y,w.z-.085))-.040)*.7,${trim}); }` : ''}`,
  };
};
const F = 'FLAME,YOLK';
// name: { t: turn of the object [x, y, z] in degrees, s: its size, o: its place, g: the shape }
export const OBJECTS = {
  // ---- days in a row: the lights to read by
  'days-3': { t: [6, -18, 0], o: [0.02, -0.12], g: `
      add(cap(p,vec3(-.42,-.74,0),vec3(.12,.12,0),.075),WOOD);
      add(ell(p-vec3(.15,.19,0),vec3(.12,.15,.12)),INK);
      flame(p-vec3(.17,.34,0),.80,${F});` },
  'days-7': { t: [14, -16, 0], o: [0, -0.06], g: `
      add(rcyl(p-vec3(0,-.70,0),.56,.05,.04),BRASS); add(tor(p-vec3(0,-.63,0),.53,.05),BRASS);
      { vec3 k=p-vec3(.66,-.60,0); add(tor(k.xzy,.15,.042),BRASS); }
      add(rcyl(p-vec3(0,-.56,0),.27,.09,.05),BRASS);
      float c=rcyl(p-vec3(0,-.16,0),.205,.42,.05); c=smin(c,cap(p,vec3(.14,.20,.13),vec3(.15,-.06,.14),.055),.05); c=smin(c,cap(p,vec3(-.17,.20,.10),vec3(-.17,.06,.11),.05),.05); add(c,CREAM);
      add(cap(p,vec3(0,.2,0),vec3(.01,.34,0),.025),INK);
      flame(p-vec3(.0,.46,0),.66,${F});` },
  'days-14': { t: [20, -26, 0], o: [0, -0.14], g: `
      vec3 q=p-vec3(-.04,-.36,0);
      float b=smin(ell(q,vec3(.66,.34,.56)),ell(q-vec3(.60,.10,0),vec3(.30,.17,.20)),.16);
      float in_=smin(ell(q-vec3(0,.10,0),vec3(.54,.30,.44)),ell(q-vec3(.58,.18,0),vec3(.24,.14,.12)),.12);
      add(max(max(b,q.y-.13),-in_)*.85,CLAY);
      add(max(in_+.004,abs(q.y-.02)-.02)*.8,SUN);
      add(rcyl(q-vec3(0,-.34,0),.30,.07,.04),CLAYD);
      for(int i=0;i<5;i++){float a=1.57+(float(i)-2.)*.36; add(length(q-vec3(.0+cos(a)*.60,-.03,sin(a)*.535))-.045,CREAM);}
      flame(q-vec3(.74,.24,0),.62,${F});` },
  'days-100': { t: [10, -10, 0], o: [0, -0.02], g: `
      vec3 q=p-vec3(0,-.80,0);
      add(rcyl(q,.44,.05,.04),BRASS); add(cone(q-vec3(0,.13,0),.12,.36,.18)-.03,BRASS);
      add(rcyl(q-vec3(0,.52,0),.065,.42,.02),BRASS);
      add(ell(q-vec3(0,.36,0),vec3(.14,.075,.14)),BRASS); add(ell(q-vec3(0,.58,0),vec3(.115,.06,.115)),BRASS); add(ell(q-vec3(0,.76,0),vec3(.14,.075,.14)),BRASS);
      { vec3 k=q-vec3(0,1.0,0); float o=ell(k,vec3(.56,.20,.56)); add(max(max(o,k.y-.06),-ell(k-vec3(0,.10,0),vec3(.48,.17,.48)))*.9,BRASS); add(max(ell(k-vec3(0,.10,0),vec3(.48,.17,.48)),abs(k.y)-.015)*.9,SUN); }
      add(rc(q-vec3(0,1.02,0),.09,.05,.36),BRASS); add(length(q-vec3(0,1.44,0))-.085,BRASS); add(rc(q-vec3(0,1.50,0),.05,.012,.16),BRASS);
      { vec3 k=q-vec3(0,1.12,0); for(int i=0;i<5;i++){ float a=1.5708+float(i)*1.2566; flame(k-vec3(cos(a)*.50,.0,sin(a)*.50),.34,${F}); } }` },
  'weeks-8': { t: [4, -14, 0], o: [0, -0.10], g: `
      vec3 q=p-vec3(0,.28,.05); q.xy*=rot(radians(-6.));
      { vec3 k=roundZ(q,13.); vec3 l=k-vec3(.42,0,0); add(ell(l,vec3(.26,.105,.06))*.8,BUTTER); vec3 k2=roundZ(q*mat3(.971,-.239,0,.239,.971,0,0,0,1),13.); add(ell(k2-vec3(.42,0,-.06),vec3(.25,.105,.06))*.8,SUN); }
      { float d=ell(q-vec3(0,0,.02),vec3(.30,.30,.13)); add(d,BARK); vec3 k=roundZ(q,11.); add(length(k-vec3(.17,0,.13))-.042,INK2); vec3 j=roundZ(q,5.); add(length(j-vec3(.075,0,.145))-.040,INK2); }
      add(cap(p,vec3(0,.10,-.04),vec3(.03,-.80,-.02),.055),LEAF);
      { vec3 k=p-vec3(-.27,-.42,0); k.xy*=rot(radians(-32.)); add(ell(k,vec3(.28,.12,.05))*.8,LEAF); } { vec3 k=p-vec3(.32,-.52,0); k.xy*=rot(radians(30.)); add(ell(k,vec3(.29,.12,.05))*.8,LEAFD); }` },
  'books-5': { t: [16, -26, 0], o: [0, -0.12], g: `
      for(int i=0;i<5;i++){ float f=float(i); vec3 q=p-vec3(.05*sin(f*2.3),-.62+f*.27,0); q.xz*=rot(.26*sin(f*1.9+.6)); vec3 b=vec3(.62-.03*f,.115,.44); int m=i==0?NAVY:i==1?CORAL:i==2?BUTTER:i==3?LEAF:PINK;
        float c=min(fbox(q-vec3(0,.10,0),vec3(b.x,.024,b.z),.018),fbox(q+vec3(0,.10,0),vec3(b.x,.024,b.z),.018)); c=min(c,max(cap(q*vec3(1,1,1),vec3(-b.x+.03,0,-b.z+.12),vec3(-b.x+.03,0,b.z-.12),.122),abs(q.z)-b.z)); add(c,m); add(fbox(q-vec3(.02,0,0),vec3(b.x-.055,.09,b.z-.045),.01),PAPER); }` },
  'heard-25': { t: [12, -30, 0], o: [-0.02, -0.10], g: `
      vec3 q=p-vec3(.10,-.60,0); add(fbox(q,vec3(.46,.17,.42),.05),WOOD); add(fbox(q-vec3(0,-.17,0),vec3(.52,.05,.48),.03),WOODD); add(rcyl(q-vec3(0,.20,0),.38,.03,.02),INK); add(rcyl(q-vec3(0,.225,0),.13,.02,.01),CORAL);
      vec3 h=p-vec3(-.12,.36,.10); h.xy*=rot(radians(-38.)); h.yz*=rot(radians(-34.));
      float t=clamp((h.y+.50)/.98,0.,1.); float r=.055+.60*pow(t,2.3); float rr=length(h.xz)*(1.-.035*cos(atan(h.z,h.x)*9.)*t);
      add(max(abs(rr-r)-.022,abs(h.y+.01)-.49)*.55,GOLD); add((length(vec2(rr-.655,h.y-.48))-.035)*.7,GOLD);
      add(cap(p,vec3(.17,-.02,-.16),vec3(.48,-.18,-.22),.055),GOLD); add(cap(p,vec3(.48,-.18,-.22),vec3(.46,-.36,-.16),.05),GOLD);
      add(cap(p,vec3(.46,-.36,-.16),vec3(.22,-.34,.12),.035),STEEL);` },
  'quotes-10': { t: [10, -20, 0], o: [0.02, -0.04], g: `
      vec3 q=p-vec3(-.10,-.50,0); { float b=smin(ell(q,vec3(.46,.28,.46)),rcyl(q-vec3(0,.24,0),.20,.09,.03),.10); add(b,NAVY); } add(tor(q-vec3(0,.34,0),.20,.05),GOLD); add(rcyl(q-vec3(0,.335,0),.17,.01,.005),INK); 
      vec3 f=p-vec3(-.06,-.16,0); f.xy*=rot(radians(24.)); f.x+=.10*f.y*f.y;
      add(cap(f,vec3(0,-.1,0),vec3(0,1.16,0),.022),CREAM);
      float u=clamp((f.y-.16)/1.06,0.,1.); float w=.20*pow(max(sin(3.1416*pow(u,.72)),0.),.62); float barb=.010*sin((f.y-abs(f.x)*1.1)*58.);
      float fe=max(abs(f.x-.03*(1.-u))-w,abs(f.y-.69)-.53); add(ext(fe+.03,f.z+.30*f.x*f.x+barb*.5,.035,.03)*.6,CORAL);` },
  'special-again': { t: [6, -16, 0], o: [0, -0.10], g: `
      vec3 q=p; vec3 m=vec3(abs(q.x),q.yz);
      add(smin(ell(q-vec3(0,-.42,0),vec3(.42,.40,.34)),ell(m-vec3(.30,-.70,.22),vec3(.17,.15,.24)),.06),FUR); add(ell(q-vec3(0,-.44,.17),vec3(.27,.27,.20)),FURL);
      add(ell(m-vec3(.30,-.74,.44),vec3(.105,.105,.04)),FURL);
      { vec3 a=m-vec3(.38,-.28,.10); a.xy*=rot(radians(34.)); add(ell(a,vec3(.13,.26,.14)),FUR); }
      add(ell(q-vec3(0,.22,.03),vec3(.44,.38,.36)),FUR); add(length(m-vec3(.34,.52,0))-.155,FUR); add(ell(m-vec3(.34,.52,.10),vec3(.095,.095,.075)),FURL);
      add(ell(q-vec3(0,.12,.32),vec3(.20,.15,.13)),FURL); add(ell(q-vec3(0,.18,.44),vec3(.07,.05,.04)),INK); add(length(m-vec3(.17,.28,.335))-.045,INK); add(cap(q,vec3(0,.14,.445),vec3(0,.07,.44),.012),INK);
      { vec3 b=q-vec3(0,-.10,.33); vec3 bm=vec3(abs(b.x),b.yz); add(ell(bm-vec3(.13,0,0),vec3(.13,.085,.05)),CORAL); add(length(b-vec3(0,0,.02))-.055,RED); }` },
  'days-30': { t: [10, -24, 0], o: [0, -0.10], g: `
      add(rcyl(p-vec3(0,-.70,0),.40,.07,.04),COPPER); add(rcyl(p-vec3(0,-.58,0),.32,.07,.04),COPPER);
      { vec3 k=roundY(p,6.); add(cap(k,vec3(.34,-.54,0),vec3(.34,.24,0),.032),COPPER); } add(tor(p-vec3(0,-.16,0),.345,.026),COPPER);
      add(rcyl(p-vec3(0,.27,0),.42,.045,.03),COPPER); add(cone(p-vec3(0,.44,0),.14,.38,.26)-.03,COPPER); add(rcyl(p-vec3(0,.63,0),.11,.05,.03),COPPER);
      add(tor((p-vec3(0,.86,0)).xzy,.17,.035),COPPER);
      add(rcyl(p-vec3(0,-.47,0),.15,.05,.03),CREAM); flame(p-vec3(0,-.28,0),.58,${F});` },
  'days-50': { t: [16, -14, 0], o: [0, -0.16], g: `
      vec3 q=p-vec3(0,-.60,0); { vec3 k=roundY(q,9.); add(ell(k-vec3(.66,-.03,0),vec3(.15,.13,.19)),STONE); }
      for(int i=0;i<4;i++){ float a=float(i)*.785+.3; vec3 d=vec3(cos(a),0,sin(a)); add(cap(q,-d*.52+vec3(0,.04,0),d*.40+vec3(0,.24,0),.085),i%2==0?BARK:WOOD); add(length((q-(-d*.545+vec3(0,.035,0))))-.082,CREAM); }
      flame(q-vec3(0,.34,.02),1.12,${F}); flame(q-vec3(-.34,.22,.06),.56,${F}); flame(q-vec3(.36,.24,.04),.62,${F});` },
  'days-200': { t: [6, -18, 0], o: [0, -0.10], g: `
      { vec3 q=p-vec3(0,-.80,0); add(smin(ell(q,vec3(.62,.20,.46)),ell(q-vec3(.30,.10,.10),vec3(.26,.15,.24)),.10),STONED); }
      { float t=clamp((p.y+.70)/1.04,0.,1.); float r=mix(.31,.19,t); float d=max(length(p.xz)-r,abs(p.y+.18)-.52); int m=mod(floor((p.y+.70)/.208),2.)<.5?RED:WHITE; add(d*.9,m); }
      add(fbox(p-vec3(0,-.52,.27),vec3(.075,.13,.05),.03),INK); add(rcyl(p-vec3(0,-.02,.225),.05,.03,.02),INK);
      add(rcyl(p-vec3(0,.37,0),.28,.035,.02),INK); { vec3 k=roundY(p,10.); add(cap(k,vec3(.25,.38,0),vec3(.25,.50,0),.012),INK); } add(tor(p-vec3(0,.50,0),.25,.015),INK);
      add(rcyl(p-vec3(0,.54,0),.145,.15,.02),GLOW); add(cone(p-vec3(0,.78,0),.05,.22,.20)-.02,RED); add(length(p-vec3(0,.93,0))-.05,GOLD);
      { vec3 k=p-vec3(0,.54,0); float ax=abs(k.x); float rr=.045+.18*(ax-.15); add(max(length(vec2(k.y,k.z*1.6))-rr,max(.17-ax,ax-.98))*.6,GLOW); }` },
  'days-365': { t: [0, -10, 0], o: [0, 0], g: `
      { vec3 k=roundZ(p,12.); vec3 l=k-vec3(.74,0,0); l.xy=vec2(l.y,l.x); add(cone(l,.02,.115,.27)-.03,SUN); vec3 j=roundZ(p*mat3(.9659,-.2588,0,.2588,.9659,0,0,0,1),12.); vec3 h=j-vec3(.70,0,-.02); h.xy=vec2(h.y,h.x); add(cone(h,.015,.07,.14)-.025,FLAME); }
      add(ell(p,vec3(.52,.52,.34)),YOLK); { vec3 m=vec3(abs(p.x),p.yz); add(ell(m-vec3(.19,.10,.30),vec3(.05,.075,.04)),INK); add(ell(m-vec3(.32,-.06,.255),vec3(.085,.055,.03)),FLAME); }
      add(arcTube(p-vec3(0,.02,.325),.13,radians(58.),.024),INK);` },
  'days-500': { t: [0, 0, 0], o: [0, 0], g: `
      vec3 q=p-vec3(.30,.26,.05); vec3 u=q; u.xy*=rot(radians(-14.)); add(ext(star5(u.xy,.44,.52)-.06,u.z*(1.+.5*length(u.xy)),.20,.12)*.7,YOLK);
      { vec3 k=p; k.xy*=rot(radians(-45.)); 
        vec3 a=k-vec3(.30,-.03,-.12); a.x=-a.x; vec3 b=vec3(a.y,a.x,a.z); add(rc(b,.27,.02,1.42)*.9,FLAME); add(rc(b-vec3(.20,.10,.05),.15,.015,1.02)*.9,SUN); add(rc(b-vec3(-.20,.10,.05),.15,.015,1.10)*.9,SUN); }
      add(ext(spark(p.xy-vec2(-.50,.50),.15),p.z,.05,.03)*.8,CREAM); add(ext(spark(p.xy-vec2(.56,-.46),.12),p.z,.05,.03)*.8,CREAM); add(length(p-vec3(-.12,.68,0))-.045,CREAM); add(length(p-vec3(.10,-.62,0))-.045,CREAM);` },
  'days-1000': { t: [8, -14, 0], o: [0, -0.06], g: `
      // A crown on a cushion, with a flame for its jewel.
      { vec3 q=p-vec3(0,-.60,0); { float puff=.10*(1.-smoothstep(.0,.62,abs(q.x))*smoothstep(.0,.42,abs(q.z))); add((fbox(q,vec3(.66,.12,.46),.115)-puff*.55)*.8,CORAL); } vec3 m=vec3(abs(q.x),q.y,abs(q.z)); add(length(m-vec3(.62,0,.42))-.085,GOLD); }
      { vec3 q=p-vec3(0,-.30,0); float r=length(q.xz)-.45-.10*max(q.y,0.); float a=atan(q.z,q.x); float top=.20+.26*pow(abs(cos(a*3.+1.57)),1.6); add(max(abs(r)-.035,max(-q.y-.14,q.y-top))*.62,GOLD); add(tor(q-vec3(0,-.10,0),.455,.055),GOLD); add(tor(q-vec3(0,.06,0),.465,.028),GOLD);
        vec3 k=roundY(q*mat3(.866,0,-.5,0,1,0,.5,0,.866),6.); add(length(k-vec3(.505,.50,0))-.065,GOLD); vec3 j=roundY(q,6.); add(length(j-vec3(.475,-.02,0))-.055,BLUE); add(length(k-vec3(.475,-.02,0))-.055,RED); }
      flame(p-vec3(0,.02,.0),.86,${F});` },
  // ---- weeks in a row: a garden
  'weeks-2': { t: [14, -20, 0], o: [0, -0.14], g: `
      { vec3 q=p-vec3(0,-.44,0); add(cone(q,.42,.30,.44)-.05,CLAY); add(rcyl(q-vec3(0,.24,0),.51,.075,.04),CLAY); add(rcyl(q-vec3(0,.29,0),.42,.04,.03),BARK); }
      add(cap(p,vec3(0,-.18,0),vec3(.02,.24,0),.05),LEAF);
      { vec3 k=p-vec3(-.26,.40,0); k.xy*=rot(radians(26.)); k.y-=.35*k.x*k.x; add(ell(k,vec3(.32,.17,.07))*.7,LIME); } { vec3 k=p-vec3(.30,.48,0); k.xy*=rot(radians(-34.)); k.y-=.35*k.x*k.x; add(ell(k,vec3(.34,.18,.07))*.7,LEAF); }` },
  'weeks-4': { t: [6, -14, 0], o: [0, -0.10], g: `
      add(cap(p,vec3(0,-.84,0),vec3(.0,.12,0),.055),LEAF);
      { vec3 k=p-vec3(-.25,-.42,.03); k.xy*=rot(radians(62.)); k.y+=.4*k.x*k.x; add(ell(k,vec3(.46,.12,.06))*.7,LEAF); } { vec3 k=p-vec3(.24,-.46,.05); k.xy*=rot(radians(-64.)); k.y+=.4*k.x*k.x; add(ell(k,vec3(.42,.12,.06))*.7,LEAFD); }
      { vec3 q=p-vec3(0,.42,0); vec3 m=vec3(abs(q.x),q.yz); add(ell(q-vec3(0,.02,-.10),vec3(.24,.42,.16)),RED); vec3 a=m-vec3(.17,.0,.02); a.xy*=rot(radians(12.)); add(ell(a,vec3(.20,.42,.20)),CORAL); add(ell(q-vec3(0,-.06,.14),vec3(.22,.36,.15)),PINK); }` },
  'weeks-13': { t: [6, -18, 0], o: [0, -0.10], g: `
      { vec3 q=p-vec3(0,-.80,0); add(ell(q,vec3(.60,.13,.44)),LEAFD); }
      add(smin(cap(p,vec3(0,-.80,0),vec3(0,.0,0),.095),cap(p,vec3(0,-.25,0),vec3(.25,.05,0),.055),.08),BARK);
      { float d=smin(length(p-vec3(-.02,.36,0))-.44,length(p-vec3(-.36,.12,.05))-.28,.10); d=smin(d,length(p-vec3(.36,.14,.05))-.29,.10); d=smin(d,length(p-vec3(.22,.58,0))-.24,.08); d=smin(d,length(p-vec3(-.28,.50,.06))-.24,.08); add(d,LEAF); float e=length(p-vec3(-.12,.52,.24))-.23; e=min(e,length(p-vec3(.30,.34,.26))-.17); e=min(e,length(p-vec3(-.40,.20,.22))-.14); add(e,LIME); }
      { vec3 k=p-vec3(.30,.02,.36); add(ell(k,vec3(.13,.11,.10)),BUTTER); add(length(k-vec3(-.09,.10,.02))-.085,BUTTER); add(cap(k,vec3(-.17,.09,.03),vec3(-.21,.08,.035),.022),FLAME2); add(length(k-vec3(-.115,.12,.095))-.017,INK); vec3 w=k-vec3(.05,.01,.09); w.xy*=rot(radians(-18.)); add(ell(w,vec3(.09,.055,.03)),SUN2); add(cap(k,vec3(.11,.02,0),vec3(.22,.06,0),.028),SUN2); }` },
  'weeks-26': { t: [6, -18, 0], o: [0, -0.10], g: `
      { vec3 q=p-vec3(0,-.80,0); add(ell(q,vec3(.64,.13,.46)),LEAFD); }
      add(smin(cap(p,vec3(0,-.80,0),vec3(0,.0,0),.115),cap(p,vec3(0,-.30,0),vec3(-.28,.04,0),.06),.08),BARK);
      { float d=smin(length(p-vec3(0,.36,0))-.50,length(p-vec3(-.42,.12,.04))-.30,.10); d=smin(d,length(p-vec3(.44,.14,.04))-.30,.10); add(d,LEAF); }
      vec3 o[8]=vec3[8](vec3(-.44,.12,.33),vec3(-.14,.62,.40),vec3(.18,.36,.49),vec3(.50,.16,.32),vec3(-.20,.20,.46),vec3(.34,.70,.26),vec3(.12,.02,.38),vec3(-.44,.52,.22)); for(int i=0;i<8;i++){ add(length(p-o[i])-.105,FLAME2); add(ell(p-o[i]-vec3(.02,.115,0),vec3(.05,.02,.035)),LIME); }
      add(length(p-vec3(-.40,-.66,.28))-.10,FLAME2);` },
  'weeks-52': { t: [6, -14, 0], o: [0, -0.09], g: `
      { vec3 q=p-vec3(0,-.80,0); add(ell(q,vec3(.70,.12,.48)),LEAFD); }
      { float d=cap(p,vec3(.04,-.80,0),vec3(-.04,-.26,0),.13); d=smin(d,cap(p,vec3(-.04,-.30,0),vec3(-.38,.14,0),.075),.12); d=smin(d,cap(p,vec3(-.04,-.30,0),vec3(.36,.18,0),.075),.12); d=smin(d,cap(p,vec3(.04,-.76,0),vec3(.28,-.82,.14),.07),.10); d=smin(d,cap(p,vec3(.04,-.76,0),vec3(-.24,-.82,.16),.07),.10); add(d,BARK); }
      { float d=length(p-vec3(0,.54,-.04))-.40; d=smin(d,length(p-vec3(-.46,.26,0))-.32,.08); d=smin(d,length(p-vec3(.48,.28,0))-.32,.08); add(d,ROSE); float e=smin(length(p-vec3(-.20,.62,.20))-.26,length(p-vec3(.28,.52,.22))-.25,.06); e=smin(e,length(p-vec3(-.52,.32,.20))-.20,.05); e=smin(e,length(p-vec3(.54,.32,.20))-.20,.05); add(e,PINK); add(length(p-vec3(.02,.36,.30))-.20,PINK); }
      vec3 o[7]=vec3[7](vec3(-.30,.80,.36),vec3(.10,.66,.45),vec3(.42,.66,.36),vec3(-.56,.36,.40),vec3(.60,.32,.39),vec3(-.06,.32,.50),vec3(-.28,.50,.44)); for(int i=0;i<7;i++){ vec3 k=roundZ(p-o[i],5.); add(length(k-vec3(.045,0,0))-.036,WHITE); add(length(p-o[i]-vec3(0,0,.02))-.026,BUTTER); }
      add(ell(p-vec3(.42,-.68,.30),vec3(.06,.03,.05)),PINK); add(ell(p-vec3(-.46,-.68,.26),vec3(.06,.03,.05)),PINK);
      { vec3 k=p-vec3(-.02,-.62,.36); k.yz*=rot(radians(20.)); vec3 m=vec3(abs(k.x),k.yz); vec3 a=m-vec3(.10,0,0); a.xy*=rot(radians(-14.)); add(fbox(a,vec3(.11,.015,.09),.01),CREAM); add(fbox(a-vec3(0,-.025,0),vec3(.12,.012,.10),.01),BLUE); }` },
  // ---- books finished: a library
  'books-1': { t: [8, -32, 0], o: [0, -0.02], g: `
      vec3 q=p; q.xy*=rot(radians(-7.)); vec3 b=vec3(.52,.70,.15);
      { float c=min(fbox(q-vec3(0,0,b.z),vec3(b.x,b.y,.03),.025),fbox(q+vec3(0,0,b.z),vec3(b.x,b.y,.03),.025)); c=min(c,max(length(vec2(q.x+b.x-.05,q.z))-.18,abs(q.y)-b.y)); add(c,CORAL); add(fbox(q-vec3(.03,0,0),vec3(b.x-.06,b.y-.05,b.z-.01),.01),PAPER); }
      vec3 f=q-vec3(.03,.0,b.z+.03); add(max(abs(rbox2(f.xy,vec2(.40,.58),.05))-.014,abs(f.z)-.02),GOLD); add(ext(heart((f.xy-vec2(0,-.17))/.36)*.36,f.z,.05,.03),GOLD);
      add(fbox(q-vec3(.26,-.74,.02),vec3(.07,.14,.015),.01),BUTTER);` },
  'books-10': { t: [8, -20, 0], o: [0, -0.10], g: `
      add(fbox(p-vec3(0,-.64,0),vec3(.84,.07,.34),.04),WOOD); { vec3 m=vec3(abs(p.x),p.yz); add(fbox(m-vec3(.60,-.78,-.06),vec3(.05,.12,.20),.03),WOODD); }
      vec3 q=p-vec3(0,-.57,0); for(int i=0;i<5;i++){ float f=float(i); float h=i==0?.50:i==1?.60:i==2?.44:i==3?.54:.48; float w=i==1?.10:i==3?.12:.085; float x=i==0?-.64:i==1?-.44:i==2?-.24:i==3?-.02:.30; vec3 k=q-vec3(x,h,.02); if(i==4){ k=q-vec3(.31,h-.02,.02); k.xy*=rot(radians(17.)); } int m=i==0?BLUE:i==1?CORAL:i==2?LEAF:i==3?BUTTER:PINK; add(fbox(k,vec3(w,h,.27),.04),m); add(fbox(k-vec3(0,h*.56,.02),vec3(w+.006,.022,.262),.01),i==3?INK:GOLD); add(fbox(k+vec3(0,h*.62,-.02),vec3(w+.006,.022,.262),.01),i==3?INK:GOLD); add(fbox(k-vec3(0,.012,-.03),vec3(w-.03,h,.25),.01),PAPER); }
      { vec3 k=q-vec3(.66,.14,.08); add(cone(k,.13,.09,.20)-.03,CREAM); for(int i=0;i<5;i++){ float a=float(i)*1.2566+.4; vec3 l=k-vec3(cos(a)*.10,.27,sin(a)*.10); l.xy*=rot(-cos(a)*.6); l.yz*=rot(sin(a)*.6); add(ell(l,vec3(.055,.19,.05))*.8,i%2==0?LEAF:LIME); } }` },
  'books-25': { t: [6, -20, 0], o: [0, -0.02], g: `
      { float o=fbox(p,vec3(.62,.84,.22),.04); float in_=min(fbox(p-vec3(0,.42,.12),vec3(.54,.33,.26),.02),fbox(p-vec3(0,-.34,.12),vec3(.54,.35,.26),.02)); add(max(o,-in_),WOOD); add(fbox(p-vec3(0,.86,0),vec3(.69,.06,.27),.03),WOODD); add(fbox(p-vec3(0,-.86,0),vec3(.69,.06,.27),.03),WOODD); }
      for(int r=0;r<2;r++){ float y=r==0?.09:-.69; for(int i=0;i<7;i++){ float f=float(i); float h=.21+.055*sin(f*2.7+float(r)*2.1); if(r==0&&i>4)continue; if(r==1&&i<2)continue; vec3 k=p-vec3(-.44+f*.147,y+h,.08); int c=int(mod(f*3.+float(r)*2.,6.)); int m=c==0?CORAL:c==1?BLUE:c==2?BUTTER:c==3?LEAF:c==4?PINK:LILAC; add(fbox(k,vec3(.064,h,.14),.025),m); add(fbox(k-vec3(0,h*.45,.01),vec3(.066,.014,.134),.006),CREAM); } }
      { vec3 k=p-vec3(.38,.22,.10); add(length(k)-.13,SKY); add(tor(k.xzy,.155,.014),GOLD); add(rcyl(k-vec3(0,-.16,0),.09,.02,.01),GOLD); }
      { vec3 k=p-vec3(-.34,-.60,.10); add(rcyl(k,.12,.09,.03),CORAL); add(tor((k-vec3(.13,0,0)).xzy,.05,.018),CORAL); }` },
  'books-50': { t: [10, -20, 0], o: [0, -0.12], g: `
      add(fbox(p-vec3(0,-.76,.06),vec3(.86,.05,.46),.02),STONE); add(fbox(p-vec3(0,-.67,.02),vec3(.78,.05,.40),.02),CREAM); add(fbox(p-vec3(0,-.10,-.10),vec3(.60,.54,.24),.02),CREAM);
      { vec3 m=vec3(abs(p.x),p.yz); for(int i=0;i<2;i++){ vec3 k=m-vec3(.22+.38*float(i),-.14,.27); add(rcyl(k,.075,.44,.02),WHITE); add(fbox(k-vec3(0,.45,0),vec3(.11,.03,.11),.015),WHITE); add(fbox(k+vec3(0,.45,0),vec3(.11,.03,.11),.015),WHITE); } }
      add(fbox(p-vec3(0,-.32,.14),vec3(.115,.30,.03),.02),WOODD); add(length(p-vec3(.06,-.32,.18))-.02,GOLD);
      add(fbox(p-vec3(0,.38,.06),vec3(.76,.06,.36),.02),STONE);
      { vec3 q=p-vec3(0,.44,.06); float t=max(-q.y,(q.y*.92+abs(q.x)*.40)-.31); add(ext(t+.02,q.z,.34,.02)*.9,CREAM); add(ext(t+.10,q.z-.34,.02,.01)*.9,LILAC); }
      { vec3 k=p-vec3(0,.555,.42); vec3 m=vec3(abs(k.x),k.yz); m.xz-=vec2(.075,0.); m.xy*=rot(radians(12.)); add(fbox(m,vec3(.075,.052,.02),.012),GOLD); }
      { vec3 q=p-vec3(0,.86,.0); add(cap(p,vec3(0,.70,.0),vec3(0,1.06,0),.018),GOLD); vec3 k=p-vec3(.13,.97,0); k.z+=.03*sin(k.x*14.); add(fbox(k,vec3(.12,.075,.012),.01)*.8,CORAL); }` },
  'books-100': { t: [8, -20, 0], o: [0, -0.12], g: `
      { vec3 q=p-vec3(0,-.80,0); add(ell(q,vec3(.80,.12,.50)),LEAFD); }
      vec3 m=vec3(abs(p.x),p.yz);
      { vec3 k=m-vec3(.52,-.24,0); add(rcyl(k,.20,.54,.02),STONE); add(rcyl(k-vec3(0,.52,0),.235,.05,.02),STONED); add(cone(k-vec3(0,.80,0),.01,.25,.46)-.02,BLUE); add(cap(k,vec3(0,1.02,0),vec3(0,1.18,0),.012),GOLD); vec3 f=k-vec3(.07,1.13,0); add(fbox(f,vec3(.07,.045,.01),.008),CORAL); add(fbox(k-vec3(0,.16,.19),vec3(.045,.09,.03),.03),SUN); }
      { float d=fbox(p-vec3(0,-.42,0),vec3(.42,.36,.17),.02); add(d,CREAM); vec3 k=vec3(mod(p.x+.09,.18)-.09,p.y,p.z); add(max(fbox(k-vec3(0,-.02,0),vec3(.055,.06,.17),.01),abs(p.x)-.40),CREAM); }
      { vec3 k=p-vec3(0,.10,-.06); add(rcyl(k,.24,.50,.02),CREAM); add(rcyl(k-vec3(0,.48,0),.28,.05,.02),STONED); add(cone(k-vec3(0,.76,0),.01,.30,.46)-.02,CORAL); add(cap(k,vec3(0,.98,0),vec3(0,1.12,0),.012),GOLD); add(fbox(k-vec3(.085,1.07,0),vec3(.08,.05,.01),.008),BUTTER); add(fbox(k-vec3(0,.22,.23),vec3(.05,.10,.03),.035),SUN); }
      // The gate is an open book.
      { vec3 k=p-vec3(0,-.56,.20); vec3 b=vec3(abs(k.x),k.yz); b-=vec3(.135,0,.03); b.xz*=rot(radians(22.)); add(fbox(b,vec3(.15,.22,.03),.02),NAVY); add(fbox(b-vec3(-.005,0,.03),vec3(.135,.20,.025),.02),PAPER); for(int i=0;i<3;i++) add(cap(b,vec3(-.07,.10-float(i)*.10,.058),vec3(.08,.10-float(i)*.10,.058),.010),INK2); }` },
  // ---- hours listened: things that speak
  'heard-1': { t: [6, -24, 0], o: [0, -0.06], g: `
      { vec3 q=p-vec3(0,-.06,0); float a=atan(q.x,q.y); float r=length(q.xy)-.60; float arc=length(vec2(r,q.z))-.062; add(max(arc,-(q.y+.02)),CORAL); float pad=length(vec2(length(q.xy)-.565,q.z*.6))-.075; add(max(pad,.40-q.y)*.8,CREAM); }
      { vec3 m=vec3(abs(p.x),p.yz); vec3 k=m-vec3(.60,-.26,0); k.xy*=rot(radians(-6.)); add(rcyl(k.yxz-vec3(0,.03,0),.29,.10,.07),CORAL); add(rcyl(k.yxz-vec3(0,.135,0),.17,.02,.015),GOLD); add(rcyl(k.yxz-vec3(0,-.13,0),.265,.10,.09),INK); }` },
  'heard-10': { t: [10, -22, 0], o: [0, -0.10], g: `
      vec3 q=p-vec3(0,-.16,0); add(fbox(q,vec3(.78,.46,.24),.12),MINT); add(fbox(q-vec3(0,0,.20),vec3(.70,.38,.07),.05),CREAM);
      { vec3 k=q-vec3(-.33,-.03,.26); add(rcyl(k.xzy,.27,.03,.02),MINT2); add(rcyl((k-vec3(0,0,.03)).xzy,.225,.015,.01),INK); vec2 g=mod(k.xy+.035,.07)-.035; add(max(length(vec3(g,k.z-.045))-.017,length(k.xy)-.19)*.8,GREY); }
      add(fbox(q-vec3(.34,.17,.27),vec3(.27,.10,.02),.02),INK); add(fbox(q-vec3(.34,.17,.29),vec3(.235,.065,.012),.01),GLOW); add(fbox(q-vec3(.42,.17,.305),vec3(.010,.065,.01),.004),CORAL);
      add(rcyl((q-vec3(.21,-.15,.29)).xzy,.105,.05,.025),CORAL); add(rcyl((q-vec3(.48,-.15,.29)).xzy,.105,.05,.025),CORAL); add(fbox(q-vec3(.21,-.10,.345),vec3(.012,.04,.01),.005),CREAM); add(fbox(q-vec3(.50,-.105,.345),vec3(.012,.04,.01),.005),CREAM);
      add(cap(q,vec3(.52,.42,-.06),vec3(.86,1.06,-.06),.022),STEEL); add(length(q-vec3(.86,1.06,-.06))-.05,STEEL);
      { vec3 k=q-vec3(-.16,.46,0); add(max(abs(rbox2(k.xy,vec2(.40,.17),.10))-.035,abs(k.z)-.05),MINT2); }
      { vec3 m=vec3(abs(q.x),q.yz); add(rcyl(m-vec3(.52,-.48,0),.09,.05,.02),INK); }` },
  'heard-50': { t: [8, -20, 0], o: [0, -0.08], g: `
      vec3 q=p-vec3(0,.26,0); q.xy*=rot(radians(-10.));
      { float d=ell(q-vec3(0,.10,0),vec3(.33,.42,.33)); float gr=.018*sin(q.y*62.); add((d+gr)*.75,SILVER); add(max(d-.025,abs(q.y-.08)-.055),GOLD); { vec3 k=vec3(abs(q.x),q.yz); add(max(d-.022,abs(k.x)-.035),SILVER); } }
      add(rcyl(q-vec3(0,-.34,0),.16,.09,.03),INK);
      add(arcTube(vec3(q.x,-(q.y-.06),q.z)*vec3(1,1,1),.48,radians(88.),.035),INK); { vec3 m=vec3(abs(q.x),q.yz); add(rcyl((m-vec3(.44,.08,0)).yxz,.075,.07,.03),GOLD); }
      add(cap(p,vec3(.03,-.24,0),vec3(0,-.72,0),.045),INK); add(rcyl(p-vec3(0,-.78,0),.42,.05,.04),INK); add(tor(p-vec3(0,-.74,0),.38,.022),GOLD); add(rcyl(p-vec3(0,-.70,0),.10,.05,.03),GOLD);` },
  'heard-100': { t: [8, -22, 0], o: [0, 0], g: `
      // A gold record, framed.
      add(fbox(p,vec3(.80,.86,.07),.05),INK); add(fbox(p-vec3(0,0,.05),vec3(.70,.76,.04),.02),CREAM);
      { vec3 k=(p-vec3(0,.13,.12)).xzy; float r=length(k.xz); float g=.006*sin(r*150.)*step(.22,r)*step(r,.50); add((rcyl(k,.55,.03,.02)+g)*.8,GOLD); add(rcyl(k-vec3(0,.03,0),.19,.012,.01),CORAL); add(rcyl(k-vec3(0,.04,0),.03,.012,.005),INK); }
      add(fbox(p-vec3(0,-.60,.10),vec3(.30,.075,.02),.015),GOLD); { vec3 k=p-vec3(0,-.60,.125); for(int i=0;i<7;i++){ float x=(float(i)-3.)*.07; float h=.018+.030*abs(cos(float(i)*1.05+.2)); add(cap(k,vec3(x,-h,0),vec3(x,h,0),.013),INK); } }` },
  // ---- quotes kept: a writer's desk
  'quotes-1': { t: [6, -18, 0], o: [0.02, 0], g: `
      vec3 q=p; q.xy*=rot(radians(38.)); q=q-vec3(0,.02,0);
      add(hexp(q-vec3(0,.10,0),.20,.52,.03),CORAL); add(rcyl(q-vec3(0,.70,0),.225,.085,.03),GOLD); add(rcyl(q-vec3(0,.86,0),.215,.12,.09),PINK);
      { vec3 k=q-vec3(0,-.61,0); add(cone(k,.195,.065,.38)-.015,WOODL); } { vec3 k=q-vec3(0,-.86,0); add(cone(k,.062,.012,.14)-.02,INK); }
      { vec3 k=p-vec3(-.30,-.70,.0); k.y+=.055*sin(k.x*13.); add(max(length(k.yz)-.035,abs(k.x-.14)-.40)*.7,INK); }` },
  'quotes-25': { t: [8, -18, 0], o: [0, -0.02], g: `
      vec3 q=p; q.xy*=rot(radians(7.)); add(fbox(q-vec3(0,.26,-.03),vec3(.58,.48,.02),.02),PAPER); for(int i=0;i<3;i++) add(cap(q,vec3(-.40,.60-float(i)*.13,.0),vec3(i==2?.10:.40,.60-float(i)*.13,.0),.020),INK2);
      add(fbox(q-vec3(0,-.18,-.02),vec3(.76,.48,.06),.05),CORAL2);
      { vec3 k=q-vec3(0,-.18,.05); float s=max(k.y-.0-abs(k.x)*.0,-1.); float l=max((abs(k.x)*-.55-k.y)-(-.02),0.); float lower=max(-(k.y+.02)+ -.0,0.); float t=max(k.y+.46*1.- .0,0.);
        float a=max(k.y*.86-abs(k.x)*.50+.02,-(k.y+.47)); add(max(max(a,abs(k.x)-.75),abs(k.z)-.025)*.9,PINK2); }
      { vec3 k=q-vec3(0,-.22,.10); float a=length(k.xy)-.17-.012*sin(atan(k.y,k.x)*7.); add(ext(a,k.z,.05,.03)*.8,RED); add(ext(heart((k.xy-vec2(0,-.085))/.17)*.17,k.z-.05,.02,.012),PINK); }` },
  'quotes-50': { t: [22, -24, 0], o: [0, -0.10], g: `
      vec3 q=p-vec3(0,-.30,0);
      { vec3 k=q; float sl=k.y-.10-(.0-k.z)*.42; add(max(fbox(k,vec3(.70,.34,.54),.09),sl*.9),BLUE); }
      { vec3 k=q-vec3(0,.02,.0); k.yz*=rot(radians(-22.8)); k.y-=.085; for(int r=0;r<3;r++){ float z=.43-float(r)*.165; vec3 m=k-vec3(0,0,z); float x=m.x+float(r)*.035; float c=clamp(floor(x/.16+.5),-3.,3.); m.x=x-c*.16; add(rcyl(m-vec3(0,.035,0),.060,.026,.018),CREAM); } }
      add(rcyl((q-vec3(0,.34,-.26)).yxz,.125,.70,.03),INK); { vec3 m=vec3(abs(q.x),q.yz); add(rcyl((m-vec3(.77,.34,-.26)).yxz,.095,.065,.02),GOLD); }
      add(fbox(q-vec3(0,.72,-.31),vec3(.44,.44,.018),.01),PAPER); for(int i=0;i<3;i++) add(cap(q,vec3(-.30,.98-float(i)*.14,-.29),vec3(i==2?.05:.30,.98-float(i)*.14,-.29),.018),INK2); add(cap(q,vec3(-.44,.47,-.27),vec3(.44,.47,-.27),.020),STEEL);
      add(cap(q,vec3(-.76,.44,-.24),vec3(-.90,.62,-.12),.026),STEEL); add(length(q-vec3(-.90,.62,-.12))-.05,INK);` },
  'quotes-100': { t: [16, -26, 0], o: [0, -0.10], g: `
      vec3 q=p-vec3(0,-.46,0); { float o=fbox(q,vec3(.68,.32,.44),.05); float in_=fbox(q-vec3(0,.20,0),vec3(.60,.32,.36),.02); add(max(o,-in_),WOOD); }
      { vec3 m=vec3(abs(q.x),q.yz); add(max(fbox(m-vec3(.44,0,0),vec3(.055,.335,.455),.03),-fbox(q-vec3(0,.20,0),vec3(.60,.33,.36),.02)),GOLD); float rim=fbox(q-vec3(0,.30,0),vec3(.70,.04,.46),.02); add(max(rim,-fbox(q-vec3(0,.30,0),vec3(.60,.2,.36),.02)),GOLD); }
      add(fbox(q-vec3(0,.14,.46),vec3(.10,.12,.03),.03),GOLD); add(length(q-vec3(0,.16,.49))-.03,INK); add(cap(q,vec3(0,.16,.49),vec3(0,.10,.49),.014),INK);
      { vec3 k=q-vec3(0,.34,-.42); k.yz*=rot(radians(62.)); k-=vec3(0,.0,.44); float r=length(vec2(k.y*1.0,k.z))-.44; float sh=max(max(r,-(r+.07)),-k.y); add(max(sh,abs(k.x)-.68)*.9,WOOD); vec3 m=vec3(abs(k.x),k.yz); add(max(max(max(r-.02,-(r+.08)),-k.y),abs(m.x-.44)-.055)*.9,GOLD); add(max(max(max(r-.015,-(r+.07)),-k.y),abs(m.x-.68)-.025)*.9,GOLD); }
      add(ell(q-vec3(0,.20,0),vec3(.60,.20,.36)),SUN);
      { vec3 k=q-vec3(-.30,.46,.02); k.xy*=rot(radians(16.)); k.yz*=rot(radians(-20.)); add(fbox(k,vec3(.17,.23,.05),.02),CORAL); add(fbox(k-vec3(.03,0,0),vec3(.16,.21,.035),.01),PAPER); } { vec3 k=q-vec3(.28,.44,.05); k.xy*=rot(radians(-18.)); k.yz*=rot(radians(-24.)); add(rcyl(k,.075,.26,.03),PAPER); add(rcyl(k,.082,.05,.01),RED); }
      { vec3 k=q-vec3(.0,.44,.16); add(ext(spark(k.xy-vec2(.02,.10),.17),k.z,.05,.03)*.8,GLOW); }
      vec3 o[5]=vec3[5](vec3(-.12,.37,.24),vec3(.10,.38,.26),vec3(-.44,.32,.18),vec3(.48,.32,.16),vec3(.0,.34,.30)); for(int i=0;i<5;i++){ vec3 k=p*0.+q-o[i]; k.yz*=rot(.9+float(i)*.3); add(rcyl(k,.085,.018,.012),GOLD); }` },
  // ---- the surprises
  'special-long': { t: [10, -30, 0], o: [0, -0.10], g: `
      // An armchair, for a long sitting.
      vec3 q=p-vec3(0,-.20,0); vec3 m=vec3(abs(q.x),q.yz); add(fbox(q-vec3(0,-.20,.06),vec3(.50,.17,.42),.09),CORAL); add(fbox(q-vec3(0,.0,.12),vec3(.40,.12,.38),.09),PINK);
      { vec3 k=q-vec3(0,.38,-.32); k.yz*=rot(radians(-8.)); add(fbox(k,vec3(.52,.56,.14),.14),CORAL); for(int i=0;i<6;i++) add(length(k-vec3(-.24+.24*mod(float(i),3.),.02+.24*floor(float(i)/3.),.142))-.030,GOLD); }
      add(cap(m,vec3(.56,.08,-.26),vec3(.56,.08,.36),.145),CORAL); add(fbox(m-vec3(.56,-.16,.05),vec3(.12,.24,.41),.07),CORAL); add(rcyl((m-vec3(.56,.08,.505)).xzy,.075,.012,.01),GOLD);
      add(cone(m-vec3(.46,-.46,.34),.065,.04,.18),WOODD); add(cone(m-vec3(.46,-.46,-.24),.065,.04,.18),WOODD);
      { vec3 k=q-vec3(.02,.155,.16); k.xz*=rot(.4); vec3 b=vec3(abs(k.x),k.yz); b.xy*=rot(radians(9.)); add(fbox(b-vec3(.15,.0,0),vec3(.15,.022,.20),.02),BLUE); add(fbox(b-vec3(.145,.03,0),vec3(.135,.02,.18),.015),PAPER); }` },
  'special-goal': { t: [8, -16, 0], s: 0.86, o: [0, -0.10], g: `
      // The mountain climbed: the year's goal met.
      { vec3 q=p-vec3(-.02,-.78,0); float a=atan(q.z,q.x); float bump=.035*sin(a*5.+q.y*4.)+.02*sin(a*9.-q.y*7.); float r=length(q.xz)*1.0; float h=1.34; float d=max((r+bump-.74*(1.-q.y/h)),-q.y); bool snow=q.y>.86+.07*sin(a*6.); add((d-.03)*.62,snow?WHITE:STONEB); }
      { vec3 q=p-vec3(.46,-.78,.14); float a=atan(q.z,q.x); float r=length(q.xz)+.03*sin(a*5.+q.y*5.); float d=max(r-.42*(1.-q.y/.72),-q.y); add((d-.03)*.62,q.y>.50+.04*sin(a*5.)?WHITE:STONEB2); }
      add(ell(p-vec3(0,-.82,.06),vec3(.86,.10,.56)),LEAF); { vec3 k=p-vec3(-.52,-.62,.34); add(cone(k,.0,.13,.26)-.02,LEAFD); add(cone(k-vec3(0,.14,0),.0,.10,.22)-.02,LEAFD); } { vec3 k=p-vec3(-.30,-.66,.46); add(cone(k,.0,.10,.22)-.02,LEAFD); }
      add(cap(p,vec3(-.02,.50,0),vec3(-.02,1.04,0),.022),GOLD); { vec3 k=p-vec3(.18,.90,0); k.z+=.04*sin(k.x*12.); float t=max(abs(k.y)-.13+(k.x)*.30,abs(k.x)-.19); add(max(t,abs(k.z)-.018)*.7,CORAL); }` },
  'special-young': { t: [4, -14, 0], o: [0, 0.02], g: `
      // A toy rocket, for children's picture books.
      vec3 q=p; q.xy*=rot(radians(24.)); 
      { float y=clamp((q.y+.52)/1.34,0.,1.); float r=.30*sqrt(max(0.,1.-pow(max(y-.18,0.)/.82,2.2)))*(1.-.35*pow(max(.18-y,0.)/.18,1.5)); float d=max(length(q.xz)-r,abs(q.y-.15)-.67); int m=q.y>.44?CORAL:CREAM; add(d*.6,m); }
      { vec3 k=roundY(q*mat3(.866,0,-.5,0,1,0,.5,0,.866),3.); vec3 f=k-vec3(.32,-.44,0); f.x+=.0; float t=max(max(abs(f.x)-.16,f.y+f.x*1.5-.22),-(f.y+f.x*.9+.20)); add((max(t,abs(f.z)-.02)-.03)*.7,BUTTER); }
      { vec3 k=q; k.xz*=rot(radians(-14.)); add(tor((k-vec3(0,.16,.285)).xzy,.115,.035),GOLD); add(ell(k-vec3(0,.16,.27),vec3(.11,.11,.05)),SKY); }
      add(rcyl(q-vec3(0,-.55,0),.17,.05,.03),INK2); { vec3 k=q-vec3(0,-.70,0); k.y=-k.y; flame(k,.52,${F}); }
      add(ell(p-vec3(.52,-.66,-.05),vec3(.22,.13,.12)),WHITE); add(ell(p-vec3(.34,-.72,.0),vec3(.17,.11,.12)),WHITE); add(ext(spark(p.xy-vec2(-.54,.34),.13),p.z,.05,.03)*.8,BUTTER); add(ext(spark(p.xy-vec2(.52,.10),.10),p.z,.05,.03)*.8,BUTTER);` },
  'special-thick': { t: [14, -30, 0], o: [0, -0.10], g: `
      // A book of five hundred pages or more, with a cat asleep on it.
      vec3 q=p-vec3(0,-.48,0); vec3 b=vec3(.66,.27,.46); { float c=min(fbox(q-vec3(0,b.y,0),vec3(b.x,.035,b.z),.025),fbox(q+vec3(0,b.y,0),vec3(b.x,.035,b.z),.025)); c=min(c,max(length(vec2(q.x+b.x-.08,q.y))-.305,abs(q.z)-b.z)); c=max(c,-(q.x+b.x+.20)); add(c,CORAL); float pg=.004*sin(q.y*110.); add((fbox(q-vec3(.03,0,0),vec3(b.x-.06,b.y-.01,b.z-.05),.01)+pg)*.8,PAPER); add(fbox(q-vec3(.34,-.02,.46),vec3(.05,.30,.012),.01),BUTTER); }
      { vec3 k=p-vec3(-.02,.02,0); float d=ell(k,vec3(.46,.25,.34)); add(d,FURO); vec3 h=k-vec3(.36,.04,.18); add(ell(h,vec3(.21,.185,.19)),FURO); vec3 m=vec3(h.x,h.y,h.z); { vec3 e=m-vec3(-.11,.18,.02); e.xy*=rot(radians(12.)); add(cone(e,.01,.075,.12)-.02,FURO); } { vec3 e=m-vec3(.11,.18,.02); e.xy*=rot(radians(-12.)); add(cone(e,.01,.075,.12)-.02,FURO); }
        add(ell(h-vec3(.02,-.06,.16),vec3(.085,.055,.05)),CREAM); add(ell(h-vec3(.02,-.035,.21),vec3(.022,.016,.014)),PINK); add(arcTube(h-vec3(-.065,.045,.182),.036,radians(70.),.011),INK); add(arcTube(h-vec3(.10,.045,.170),.036,radians(70.),.011),INK);
        { vec3 t=k-vec3(0,-.17,.0); float a=atan(t.z,t.x); float r=length(t.xz*vec2(1.,1.28))-.47; float tl=length(vec2(r,t.y))-.075; add(max(tl,-(t.z+.02+t.x*.2))*.7,FURO); add(length(t-vec3(.20,.0,.36))-.085,CREAM); }
        for(int i=0;i<3;i++){ vec3 s=k-vec3(-.22+.17*float(i),.0,-.02); add(max(ell(k,vec3(.468,.258,.348)),max(abs(s.x)-.030,-(s.y-.10))),FUROD); } }` },
  'special-critic': { t: [6, -16, 0], o: [0, 0.0], g: `
      // Five-star reviews: a gold star with reading glasses on.
      vec3 q=p-vec3(0,-.02,0); { float r=length(q.xy); add(ext(star5(q.xy,.80,.50)-.10,q.z*(1.+.35*r),.26,.18)*.66,GOLD); }
      { vec3 m=vec3(abs(q.x),q.yz); vec3 k=m-vec3(.235,.09,.30); add(tor(k.xzy,.185,.036),INK); add(ell(k-vec3(0,0,-.05),vec3(.17,.17,.07)),WHITE); add(ell(k-vec3(-.04,-.01,.01),vec3(.065,.08,.04)),INK); add(length(k-vec3(-.02,.03,.045))-.022,WHITE); add(cap(m,vec3(0,.13,.32),vec3(.06,.12,.31),.030),INK); add(cap(m,vec3(.415,.13,.29),vec3(.52,.17,.12),.028),INK); }
      add(arcTube(q-vec3(0,-.13,.27),.13,radians(60.),.024),INK);` },
  'special-friends': { t: [14, -16, 0], o: [0, -0.12], g: `
      // Two mugs, for the first friend.
      for(int i=0;i<2;i++){ float s=i==0?-1.:1.; vec3 q=p-vec3(s*.36,-.30,s*-.04); q.xy*=rot(radians(s*7.)); float o=rcyl(q,.29,.36,.05); float in_=rcyl(q-vec3(0,.12,0),.24,.36,.04); add(max(o,-in_),i==0?CORAL:BUTTER); add(rcyl(q-vec3(0,.22,0),.245,.02,.01),WOODD); { vec3 k=q-vec3(s*.33,-.02,0); add(max(tor(k.xzy,.16,.048),-s*(q.x)+.25),i==0?CORAL:BUTTER); } vec3 f=q-vec3(0,-.04,.285); add(ext(heart((f.xy-vec2(0,-.10))/.20)*.20,f.z,.03,.02),CREAM); }
      { vec3 k=p-vec3(0,.50,.02); add(ext(heart((k.xy-vec2(0,-.24))/.46)*.46,k.z,.12,.10)*.8,PINKD); }
      add(rcyl(p-vec3(0,-.74,0),.80,.04,.03),WOOD);` },
  'special-two': { t: [10, -18, 0], o: [0, -0.08], g: `
      // A globe, for books read in two languages.
      vec3 q=p-vec3(0,.10,0); vec3 k=q; k.xy*=rot(radians(20.)); { float d=length(k)-.52; add(d,SKY); vec3 n=normalize(k); float l=sin(n.x*4.1+1.3)*cos(n.y*3.7-.4)+.8*sin(n.z*4.6+n.x*2.2)*cos(n.y*5.+.9)+.35*sin(n.x*9.+n.y*7.); add(max(d-.022,-(l-.18)*.10)*.7,LEAF); }
      add(max(length(vec2(length(k.xy)-.63,k.z))-.038,-(k.x+.36)),GOLD); add(cap(k,vec3(0,.53,0),vec3(0,.68,0),.03),GOLD); add(cap(k,vec3(0,-.53,0),vec3(0,-.68,0),.03),GOLD);
      add(cap(p,vec3(.12,-.56,0),vec3(0,-.80,0),.055),GOLD); add(rcyl(p-vec3(0,-.84,0),.36,.06,.04),WOODD); add(rcyl(p-vec3(0,-.77,0),.22,.03,.02),GOLD);` },
};
const ladder = { days: [3, 7, 14, 30, 50, 100, 200, 365, 500, 1000], weeks: [2, 4, 8, 13, 26, 52], books: [1, 5, 10, 25, 50, 100], heard: [1, 10, 25, 50, 100], quotes: [1, 10, 25, 50, 100] };
const five = ['copper', 'silver', 'gold', 'flame', 'night'];
const rank = { days: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4], weeks: [0, 1, 1, 2, 3, 4], books: [0, 1, 1, 2, 3, 4], heard: [0, 1, 2, 3, 4], quotes: [0, 1, 2, 3, 4] };
export const STEPS = { ...Object.fromEntries(Object.entries(ladder).map(([f, ns]) => [f, Object.fromEntries(ns.map((n, i) => [n, five[rank[f][i]]]))])), special: Object.fromEntries(['again', 'long', 'goal', 'young', 'thick', 'critic', 'friends', 'two'].map((k) => [k, 'gold'])) };
// A badge's back, seen as it turns: its own rim, with the app's mark (an open book with sound rising from it).
const back = (fam, step) => {
  const [rim, work, trim] = STEP[step]; const mark = fam === 'quotes' || work < 2 ? 'PAPER' : 'RSUN';
  return { half: 1.24, lift: -1, pre: `float P2(vec2 p){${PLATE[fam].d}}`, map: `
      vec3 w=p-vec3(0,0,-.36); vec3 v=vec3(-w.x,w.yz); float e=P2(v.xy); add(ext(e+.05,w.z,.07,.03),${PLATE[fam].face[0]}); add((length(vec2(e,w.z*.8))-.085)*.9,${rim}); add((length(vec2(e+.115,w.z-.075))-.022)*.9,${trim});
      { vec3 k=w-vec3(0,-.14,.07); vec3 m=vec3(abs(k.x),k.yz); float c=m.y+.20-.10*sin(m.x*5.2)*step(m.x,.62); add(max(max(max(c-.20,-c-.20)*.8,m.x-.56),abs(k.z)-.055)*.7-.012,${mark}); add(max(abs(k.x)-.012,max(abs(k.y+.20)-.22,abs(k.z)-.075)),${PLATE[fam].face[0]});
        for(int i=0;i<9;i++){ float x=(float(i)-4.)*.105; float a=abs(float(i)-4.); float hi=a<.5?.50:a<1.5?.62:a<2.5?.64:a<3.5?.56:.40; float lo=.10+.0*a; add(cap(k,vec3(x,lo+.06*a*.4,0),vec3(x,hi,0),.034),${mark}); } }` };
};
export const BACKS = Object.entries(STEPS).flatMap(([f, o]) => [...new Set(Object.values(o))].map((s) => `back-${f}-${s}`));
export function scene(name) {
  if (name.startsWith('back-')) return back(...name.split('-').slice(1));
  const [fam, n] = name.split('-'); const o = OBJECTS[name]; const pl = plate(fam, STEPS[fam][n]);
  const r = (a) => ((a * Math.PI) / 180).toFixed(5); const [x, y, z] = o.t; const s = o.s ?? 1;
  return {
    half: 1.24, lift: -1,
    pre: `${pl.pre} void obj(vec3 p){${o.g}}`,
    map: `${pl.map} { vec3 q=(p-vec3(${o.o[0].toFixed(3)},${o.o[1].toFixed(3)},${(o.z ?? 0.34).toFixed(3)}))/${(s * 0.86).toFixed(3)}; q.xy*=rot(${r(-z)}); q.yz*=rot(${r(-x)}); q.xz*=rot(${r(-y)}); float d0=D; int i0=I; D=1e3; obj(q); D*=${(s * 0.86).toFixed(3)}; if(d0<D){D=d0;I=i0;} }`,
  };
}
