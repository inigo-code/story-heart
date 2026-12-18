"""Story Heart's badges in 3D (2026-12-18): struck medals, modelled and lit in Blender, after Watch Heart's.

Story Heart's own medal: the scalloped rosette the badges always had, struck in five steps (copper and silver on cast
fields, gold on cream enamel, then gold on the flame's orange enamel, then on the night's), with the family's symbol over its number in the app's own
serif. Around the field a wreath of the logo's sound bars grows fuller at every step. Badges not yet earned are the same
medal as a plaster cast, still to be struck. The back carries the app's mark.

    python tools/badges/badges.py try <out.png> <size> days:3 books:25 …     to look at (family:number, or back:tier)
    python tools/badges/badges.py all <out folder>                            every picture, for pack.py

Needs Blender as a Python module with shapely, pillow and numpy (Python 3.11): the studio (metals, lights) is shared
with Watch Heart's medals, in Heart Apps\\Tools\\expo\\premium\\medals.
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', '..', 'Tools', 'expo', 'premium', 'medals'))
import bpy  # noqa: E402
import studio as st  # noqa: E402
from shapely import affinity as A  # noqa: E402
from shapely.geometry import LineString, Point, Polygon, box  # noqa: E402
from shapely.ops import unary_union as U  # noqa: E402

# The badges, as in src/lib/growth.ts (BADGES): each family's numbers, lowest first.
FAMILIES = {
    'days': [3, 7, 14, 30, 50, 100, 200, 365, 500, 1000],
    'weeks': [2, 4, 8, 13, 26, 52],
    'books': [1, 5, 10, 25, 50, 100],
    'heard': [1, 10, 25, 50, 100],
    'quotes': [1, 10, 25, 50, 100],
}
TIERS = ['copper', 'silver', 'gold', 'flame', 'night']
TURN = (math.radians(-7), math.radians(23), 0)


def tier_of(family, n):
    """A family's badges spread over the five steps: the first copper, the last always night."""
    ns = FAMILIES[family]; i = ns.index(n)
    return TIERS[min(4, round(i * 4 / (len(ns) - 1)))]


def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


# ---- shapes, in medal radii (1 = the rim's outer edge), y up

def C(x, y, r): return Point(x, y).buffer(r, 64)
def S(pts, w): return LineString(pts).buffer(w / 2, 24)
def R(x, y, w, h, r): return box(x - w / 2 + r, y - h / 2 + r, x + w / 2 - r, y + h / 2 - r).buffer(r, 24)


def path(d, flip=True):
    """M, L, C and Z, absolute."""
    import re
    t = re.findall(r'[MLCZ]|-?[\d.]+', d); rings = []; pts = []; i = 0; cmd = ''
    while i < len(t):
        if t[i] in 'MLCZ':
            cmd = t[i]; i += 1
            if cmd == 'Z' and pts: rings.append(pts); pts = []
            continue
        if cmd in 'ML': pts.append((float(t[i]), float(t[i + 1]))); i += 2
        else:
            a = pts[-1]; b, c, e = [(float(t[i + k]), float(t[i + k + 1])) for k in (0, 2, 4)]; i += 6
            for n in range(1, 25):
                u = n / 24; pts.append(tuple((1 - u) ** 3 * a[k] + 3 * (1 - u) ** 2 * u * b[k] + 3 * (1 - u) * u * u * c[k] + u ** 3 * e[k] for k in (0, 1)))
    if pts: rings.append(pts)
    g = U([Polygon([(x, -y if flip else y) for x, y in r]).buffer(0) for r in rings])
    return g


def fit(g, cx, cy, h=None, w=None):
    """Scale a shape to a height (or width) and centre it."""
    x0, y0, x1, y1 = g.bounds; k = min(h / (y1 - y0) if h else 9, w / (x1 - x0) if w else 9)
    g = A.scale(g, k, k, origin=(0, 0)); x0, y0, x1, y1 = g.bounds
    return A.translate(g, cx - (x0 + x1) / 2, cy - (y0 + y1) / 2)


GLYPHS = json.load(open(os.path.join(HERE, 'glyphs.json')))


def glyph(ch):
    """A glyph's outline, filled even-odd, in font units."""
    g = None
    for r in GLYPHS['glyphs'][ch]['rings']:
        p = Polygon(r).buffer(0)
        g = p if g is None else g.symmetric_difference(p)
    return g


def number(n, cx, cy, h, wmax):
    parts = []; x = 0
    for ch in str(n):
        gl = glyph(ch); parts.append(A.translate(gl, x, 0)); x += GLYPHS['glyphs'][ch]['advance'] * 1.02
    g = U(parts)
    g = g.buffer(GLYPHS['upm'] * 0.01, 12)   # a touch heavier: hairlines must hold their relief at 54 dp
    return fit(g, cx, cy, h=h, w=wmax)


FLAME = path('M512 692 C412 688 338 612 338 500 C338 420 376 362 418 312 C420 360 440 392 470 404 C452 316 476 226 540 140 C560 230 650 290 680 400 C704 486 690 600 616 656 C586 678 552 690 512 692 Z')
HEART = path('M512 652 C452 606 402 566 402 512 C402 472 430 444 466 444 C486 444 502 454 512 470 C522 454 538 444 558 444 C594 444 622 472 622 512 C622 566 572 606 512 652 Z')
BOOK = path('M256 330C204 302 140 296 88 308L88 420C140 408 204 414 256 442C308 414 372 408 424 420L424 308C372 296 308 302 256 330Z')
PAGE_L = path('M256 316C208 290 150 284 102 294V402C150 392 208 398 256 424Z'.replace('V402', 'L102 402'))
PAGE_R = path('M256 316C304 290 362 284 410 294V402C362 392 304 398 256 424Z'.replace('V402', 'L410 402'))


SYMBOL_H = {'days': 0.4, 'weeks': 0.34, 'books': 0.3, 'heard': 0.36, 'quotes': 0.44}


def symbol(family, cy, h):
    """The family's symbol as layers (shape, lift): lift 0 sits on the field, 1 on the layer under it."""
    if family == 'days':
        f = fit(FLAME, 0, cy, h=h); x0, y0, x1, y1 = FLAME.bounds; k = h / (y1 - y0)
        hh = A.translate(A.scale(HEART, k, k, origin=(0, 0)), 0, 0)
        hx0, hy0, hx1, hy1 = hh.bounds; fx0, fy0, fx1, fy1 = A.scale(FLAME, k, k, origin=(0, 0)).bounds
        hh = A.translate(hh, -((fx0 + fx1) / 2), cy - (fy0 + fy1) / 2)
        return [(f, 0), (hh.buffer(-0.004), 1)]
    if family == 'books':
        # The logo's open book: its cover, and the two pages lying on it.
        cover = BOOK; pages = U([PAGE_L.buffer(-3), PAGE_R.buffer(-3)])
        x0, y0, x1, y1 = cover.bounds; k = h * 1.45 / (x1 - x0); cx, cyy = (x0 + x1) / 2, (y0 + y1) / 2
        put = lambda g: A.translate(A.scale(A.translate(g, -cx, -cyy), k, k, origin=(0, 0)), 0, cy)
        return [(put(cover), 0), (put(pages), 1)]
    if family == 'heard':
        band = U([S([(math.cos(math.radians(a)) * 0.5, math.sin(math.radians(a)) * 0.5) for a in range(180, -1, -6)], 0.13)])
        cups = U([R(-0.47, -0.14, 0.22, 0.42, 0.09), R(0.47, -0.14, 0.22, 0.42, 0.09)])
        return [(fit(U([band, cups]), 0, cy, h=h), 0)]
    if family == 'quotes':
        return [(fit(glyph('“'), 0, cy - h * 0.12, h=h * 0.7), 0)]
    if family == 'weeks':
        # A calendar leaf on its two rings, with a tick for a week that counted.
        leaf = R(0, -0.06, 1.0, 0.86, 0.14).difference(R(0, -0.12, 0.76, 0.52, 0.06)).union(R(0, 0.25, 1.0, 0.2, 0.08))
        rings = U([R(-0.25, 0.42, 0.11, 0.3, 0.055), R(0.25, 0.42, 0.11, 0.3, 0.055)])
        tick = S([(-0.2, -0.13), (-0.05, -0.27), (0.22, 0.02)], 0.1)
        g = U([leaf, tick]); x0, y0, x1, y1 = U([g, rings]).bounds; k = h / (y1 - y0)
        put = lambda q: A.translate(A.scale(q, k, k, origin=(0, 0)), 0, cy - (y0 + y1) / 2 * k)
        return [(put(g), 0), (put(rings), 1)]
    raise KeyError(family)


def rosette(r=0.9, lobes=24, lobe=0.085):
    """The badge's scalloped edge: a disc with shallow round lobes all round, the valleys between them filleted."""
    g = U([C(0, 0, r)] + [C(math.cos(2 * math.pi * i / lobes) * r, math.sin(2 * math.pi * i / lobes) * r, lobe) for i in range(lobes)])
    return g.buffer(0.035, 32).buffer(-0.035, 32)


SPAN = {'copper': 40, 'silver': 70, 'gold': 100, 'flame': 135, 'night': 180}


def wreath(tier, r=0.675):
    """A pearled border round the field, growing up from the foot at every step until it closes at the last: the
    largest pearls at the foot, smaller towards their ends."""
    span = SPAN[tier]; step = 11.0; pearls = []
    d = 0.0
    while d <= span + 0.01:
        t = d / 180; k = 0.034 * (1 - 0.3 * t)
        for side in ((1,) if d == 0 or d >= 180 else (-1, 1)):
            a = math.radians(-90 + side * d); pearls.append(C(math.cos(a) * r, math.sin(a) * r, k))
        d += step
    return pearls


# ---- materials

def look(tier):
    M = st.metal; P = st.plain
    if tier == 'plaster':
        p = P('plaster', (0.36, 0.33, 0.30), 0.82)
        return dict(rim=p, field=P('plaster2', (0.30, 0.275, 0.25), 0.9), up=p, enamel=False)
    metal = {'copper': (0.92, 0.40, 0.22), 'silver': (0.88, 0.89, 0.92), 'gold': (1.0, 0.58, 0.15), 'flame': (1.0, 0.58, 0.15), 'night': (1.0, 0.58, 0.15)}[tier]
    rough = {'copper': (0.2, 0.26), 'silver': (0.14, 0.22), 'gold': (0.13, 0.22), 'flame': (0.13, 0.2), 'night': (0.12, 0.2)}[tier]
    rim = M('rim', metal, rough[0])
    up = M('up', metal, rough[1], 0.04, 90, dirt=0.4, swell=0.16)
    if tier in ('copper', 'silver'):
        # A cast field, dark, so the struck number reads at the size of a row (silver on cream was too faint there).
        field = M('field', tuple(c * (0.16 if tier == 'copper' else 0.085) for c in metal), 0.46, 0.8, 34)
        return dict(rim=rim, field=field, up=up, enamel=False)
    enamel = {'gold': srgb('#F6E6C4'), 'flame': srgb('#FF6B2C'), 'night': srgb('#1C1712')}[tier]
    field = P('enamel', enamel, 0.38 if tier == 'night' else 0.22, coat=0.22 if tier == 'night' else 0.55)
    return dict(rim=rim, field=field, up=up, enamel=True)


def medal(family, n, tier, back=False):
    """The medal, standing at the origin and facing +z before it's turned."""
    e = bpy.data.objects.new('medal', None); bpy.context.collection.objects.link(e)
    m = look(tier)
    T = 0.11
    # The rosette plate, its rounded edge, and a raised bezel just inside the lobes.
    st.raised(rosette(), -T, 2 * T, 0.05, m['rim'], e, sink=0)
    st.raised(C(0, 0, 0.8).difference(C(0, 0, 0.745)), T, 0.035, 0.014, m['rim'], e)
    # The field: enamel lies in a shallow well, a cast field is struck flat.
    st.raised(C(0, 0, 0.75), T - 0.03, 0.035, 0.01, m['field'], e)
    Z = T + 0.005
    if back:
        bars = [R(-0.21 + i * 0.07, 0.1 + 0.18 * math.sin(math.pi * (i + 0.5) / 7), 0.035, 0.12 + 0.36 * math.sin(math.pi * (i + 0.5) / 7), 0.017) for i in range(7)]
        book = U([PAGE_L.buffer(-2), PAGE_R.buffer(-2)])
        st.raised(fit(book, 0, -0.2, w=0.82), 0, 0.06, 0.02, m['up'], e, z0=Z)
        st.raised(fit(U(bars), 0, 0.18, h=0.36), 0, 0.06, 0.016, m['up'], e, z0=Z)
    else:
        for p in wreath(tier if tier != 'plaster' else 'gold'):
            st.raised(p, 0, 0.03, 0.022, m['up'], e, z0=Z)
        for g, lift in symbol(family, 0.335, SYMBOL_H[family]):
            st.raised(g, 0.05 * lift, 0.055, 0.016, m['up'] if lift == 0 or tier == 'plaster' else m['rim'], e, z0=Z)
        st.raised(number(n, 0, -0.175, 0.37, 0.96 if n >= 1000 else 0.86), 0, 0.07, 0.014, m['up'], e, z0=Z)
    e.rotation_euler = TURN
    return e


def lights(shift=0.0):
    """Watch Heart's studio, a shade warmer: a big softbox up left, a strip right for the edge, a low warm kicker."""
    Rt = lambda x, y, z: (x * math.cos(shift) + z * math.sin(shift), y, z * math.cos(shift) - x * math.sin(shift))
    st.card(Rt(-3.6, 3.8, 4.2), (6.2, 4.6), 12, (1, 0.95, 0.88))
    st.card(Rt(5.2, 0.4, 3.6), (2.4, 8), 7, (0.95, 0.96, 1), core=0.05)
    st.card(Rt(-4.8, -2.2, 1.0), (1.6, 6), 10, (1, 0.9, 0.8))
    st.card(Rt(1.2, -4.8, 1.6), (6, 1.8), 6, (1, 0.88, 0.74))
    st.card(Rt(0.4, 5.2, 0.2), (7, 1.6), 13)
    st.world(0.06, (1, 0.95, 0.9))


def scene(family, n, tier, size, samples, back=False, shift=0.0):
    st.start(size, samples); medal(family, n, tier, back); lights(shift); st.camera(0, 135, loc=(0, 0, 7.7))


if __name__ == '__main__':
    from PIL import Image
    if sys.argv[1] == 'try':
        out = sys.argv[2]; size = int(sys.argv[3]); ims = []
        for a in sys.argv[4:]:
            fam, x = a.split(':')
            if fam == 'back': scene('days', 3, x, size, 64, back=True)
            elif fam.startswith('plaster'): scene(fam.split('-')[1], int(x), 'plaster', size, 48)
            else: scene(fam, int(x), tier_of(fam, int(x)), size, 64)
            f = out + '.part.png'; st.shoot(f); ims.append(Image.open(f).convert('RGBA').copy()); os.remove(f); print(a, flush=True)
        c = min(len(ims), 5); s = Image.new('RGBA', (c * size, -(-len(ims) // c) * size), (28, 23, 18, 255))
        for i, m in enumerate(ims): s.alpha_composite(m, (i % c * size, i // c * size))
        s.convert('RGB').save(out)

    if sys.argv[1] == 'all':
        # Every picture the app needs, into one folder: each badge struck (600 px) and as its cast (240 px), and for
        # each step its back (480 px) and its glint (320 px), the light that moves over it as it tilts.
        import numpy as np
        from PIL import ImageFilter
        out = sys.argv[2]; os.makedirs(out, exist_ok=True); N = 600; f = os.path.join(out, 'part.png')
        only = set(sys.argv[3:]) or set(TIERS)   # metals to render again; the rest are kept

        def shot(*a, **k):
            scene(*a, **k); st.shoot(f); return np.asarray(Image.open(f).convert('RGBA')).astype(np.float32).copy()

        def keep(a, name, q, size=N):
            im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); im = im if im.width == size else im.resize((size, size), Image.LANCZOS)
            im.save(os.path.join(out, name), quality=q, method=6, alpha_quality=85, exact=False); print(name, os.path.getsize(os.path.join(out, name)) // 1024, 'KB', flush=True)

        for fam, ns in FAMILIES.items():
            for n in ns:
                if tier_of(fam, n) not in only: continue
                keep(shot(fam, n, tier_of(fam, n), N, 110), f'{fam}-{n}.webp', 84)
                keep(shot(fam, n, 'plaster', 240, 48), f'{fam}-{n}-cast.webp', 80, 240)
        for t in [t for t in TIERS if t in only]:
            fam, n = next((fa, x) for fa, xs in FAMILIES.items() for x in xs if tier_of(fa, x) == t)
            keep(shot(fam, n, t, 480, 72, back=True), f'back-{t}.webp', 80, 480)
            base = shot(fam, n, t, 320, 72); sw = shot(fam, n, t, 320, 72, shift=0.75)
            d = (sw[..., :3] - base[..., :3]).max(-1); g = np.zeros_like(base)
            g[..., :3] = np.array({'copper': (255, 226, 200), 'silver': (255, 255, 255)}.get(t, (255, 236, 190)))
            g[..., 3] = np.asarray(Image.fromarray(np.clip((d - 14) * 1.1, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.4))) * base[..., 3] / 255
            keep(g, f'glint-{t}.webp', 60, 320)
        os.remove(f)
