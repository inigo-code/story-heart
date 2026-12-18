"""Three directions for the badges (2026-12-18, after Inigo turned down the rosette coins), to choose from.

    <bpy python> tools/badges/directions.py <out.png> <size>

A  Family shapes: each family its own silhouette (a flame, a calendar, a book, headphones, a speech bubble) in its
   colour block's enamel, the number large in the field, the rim in the step's metal.
B  Wax seals: a seal in the family's colour, its symbol pressed in, on two silk ribbons in the step's metal.
C  Prize rosettes: a pleated ribbon rosette in the family's colour round a struck medal, with two tails.
"""
import math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import badges as B  # noqa: E402
from badges import A, C, R, S, U, Polygon, fit, number, srgb, st  # noqa: E402

FAMILY = {'days': '#FF6B2C', 'weeks': '#8FE3B5', 'books': '#2F5BEA', 'heard': '#CDB9FF', 'quotes': '#FFB8CB'}
# Real ribbon and wax come deep: the lighter blocks taken down a shade, so nothing reads as a toy.
TONE = {'days': 1.0, 'weeks': 0.55, 'books': 0.95, 'heard': 0.55, 'quotes': 0.62}
METAL = {'copper': (0.92, 0.40, 0.22), 'silver': (0.88, 0.89, 0.92), 'gold': (1.0, 0.58, 0.15)}


import real  # noqa: E402


def metal(t, rough=0.16): return real.metal('m' + t, METAL[t], rough)


def enamel(fam, k=0.82): return real.enamel('e' + fam, tuple(c * k * TONE[fam] for c in srgb(FAMILY[fam])))


def silk(t): return real.grosgrain('silk' + t, {'copper': srgb('#B5643A'), 'silver': srgb('#C9CCD2'), 'gold': srgb('#D9A441')}[t])


def fabric(fam, ribs='Y', k=0.85): return real.grosgrain('fab' + fam + ribs + str(k), tuple(c * k * TONE[fam] for c in srgb(FAMILY[fam])), ribs)


def wax(fam): return real.wax('wax' + fam, tuple(c * TONE[fam] for c in srgb(FAMILY[fam])))


# ---- A: family shapes

def silhouette(fam):
    if fam == 'days': return fit(B.FLAME, 0, -0.04, h=1.86)
    if fam == 'weeks': return U([R(0, -0.08, 1.62, 1.5, 0.26), R(-0.42, 0.72, 0.26, 0.34, 0.12), R(0.42, 0.72, 0.26, 0.34, 0.12)])
    if fam == 'books': return R(0, 0, 1.34, 1.78, 0.14)
    if fam == 'heard':
        band = S([(math.cos(math.radians(a)) * 0.86, math.sin(math.radians(a)) * 0.86 + 0.04) for a in range(185, -6, -5)], 0.18)
        return U([C(0, -0.08, 0.8), band, R(-0.86, -0.06, 0.3, 0.6, 0.13), R(0.86, -0.06, 0.3, 0.6, 0.13)])
    if fam == 'quotes':
        body = R(0, 0.12, 1.8, 1.36, 0.42)
        tail = Polygon([(-0.55, -0.4), (-0.15, -0.4), (-0.7, -0.92)]).buffer(0.05)
        return U([body, tail])


def field_of(fam, g):
    if fam == 'books': return U([R(0.1, 0, 1.0, 1.56, 0.08)])
    if fam == 'heard': return C(0, -0.08, 0.66)
    if fam == 'weeks': return R(0, -0.14, 1.38, 1.2, 0.16)
    return g.buffer(-0.11, 32)


def shape_badge(fam, n, t):
    e = bpy.data.objects.new('b', None); bpy.context.collection.objects.link(e)
    g = silhouette(fam); f = field_of(fam, g)
    if fam == 'books':
        # A book: two covers with the pages between them showing at the edges, and a ribbon marker hanging out.
        # The badge is turned so its left edge shows: the fore-edge goes there, the spine on the right.
        cream = st.plain('pages', srgb('#F3E7CF'), 0.6)
        st.raised(Polygon([(-0.38, -0.8), (-0.2, -0.8), (-0.2, -1.06), (-0.29, -0.98), (-0.38, -1.06)]), -0.02, 0.03, 0.008, enamel('days'), e, sink=0)
        st.raised(g, -0.16, 0.05, 0.02, metal(t), e, sink=0)
        st.raised(R(-0.02, 0, 1.3, 1.7, 0.1), -0.11, 0.17, 0.008, cream, e, sink=0)
        st.raised(g, 0.06, 0.06, 0.025, metal(t), e, sink=0)
        st.raised(R(-0.1, 0, 1.0, 1.52, 0.08), 0.1, 0.03, 0.01, enamel(fam), e)
        for y in (-0.62, 0.62): st.raised(R(0.55, y, 0.16, 0.05, 0.02), 0.12, 0.03, 0.01, metal(t), e)
        st.raised(number(n, -0.1, 0, 0.62, 0.9), 0.13, 0.07, 0.014, metal(t, 0.2), e)
        e.rotation_euler = B.TURN
        return e
    st.raised(g, -0.1, 0.2, 0.05, metal(t), e, sink=0)
    st.raised(f, 0.07, 0.04, 0.012, enamel(fam), e)
    cx, cy = f.centroid.x, f.centroid.y
    if fam == 'days': cy -= 0.18
    if fam == 'quotes': cy += 0.02
    h = {'days': 0.62, 'weeks': 0.66, 'books': 0.62, 'heard': 0.62, 'quotes': 0.7}[fam]
    st.raised(number(n, cx, cy, h, 1.0 if fam != 'days' else 0.8), 0.11, 0.07, 0.014, metal(t, 0.2), e)
    e.rotation_euler = B.TURN
    return e


# ---- B: wax seals

def blob(r=0.8, k=11, amp=0.045):
    pts = []
    for i in range(240):
        a = 2 * math.pi * i / 240
        d = r + amp * math.sin(k * a) + amp * 0.6 * math.sin(3 * a + 1.3) + amp * 0.4 * math.sin(17 * a + 0.4)
        pts.append((math.cos(a) * d, math.sin(a) * d))
    return Polygon(pts)


def seal_badge(fam, n, t):
    e = bpy.data.objects.new('b', None); bpy.context.collection.objects.link(e)
    for side in (-1, 1):  # two ribbon tails behind, cut in a V
        x = side * 0.3
        tail = Polygon([(x - 0.17, 0.1), (x + 0.17, 0.1), (x + 0.17, -0.98), (x, -0.84), (x - 0.17, -0.98)])
        tail = A.rotate(tail, side * 14, origin=(x, 0.1))
        st.raised(tail, -0.16, 0.02, 0.006, silk(t), e, sink=0)
    w = wax(fam)
    st.raised(blob(0.78), -0.12, 0.16, 0.09, w, e, sink=0)
    st.raised(C(0, 0, 0.66).difference(C(0, 0, 0.58)), 0.04, 0.04, 0.03, w, e)
    sym = B.symbol(fam, 0.2, 0.42)
    for g, lift in sym: st.raised(g, 0.03 + 0.03 * lift, 0.04, 0.02, w, e)
    st.raised(number(n, 0, -0.26, 0.26, 0.6), 0.03, 0.04, 0.012, w, e)
    e.rotation_euler = B.TURN
    return e


# ---- C: prize rosettes

def pleats(r0, r1, z, n, depth, mat, parent):
    """A ring of folded ribbon: pleats as ridges round the ring, rising to the outside."""
    me = bpy.data.meshes.new('p'); v = []; f = []; steps = n * 12; rs = 10
    for i in range(steps):
        a = 2 * math.pi * i / steps; tri = abs(((i % 12) / 12) * 2 - 1)
        for j in range(rs + 1):
            u = j / rs; r = r0 + (r1 - r0) * u + 0.025 * tri * u
            v.append((math.cos(a) * r, math.sin(a) * r, z + depth * tri * (0.3 + 0.7 * u) - 0.05 * u))
    for i in range(steps):
        for j in range(rs):
            a = i * (rs + 1) + j; b = ((i + 1) % steps) * (rs + 1) + j; f.append((a, b, b + 1, a + 1))
    me.from_pydata(v, [], f); me.validate(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o); me.materials.append(mat); o.parent = parent
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = 0.02
    return o


def rosette_badge(fam, n, t):
    e = bpy.data.objects.new('b', None); bpy.context.collection.objects.link(e)
    fab = fabric(fam)
    for side in (-1, 1):
        x = side * 0.22
        tail = Polygon([(x - 0.19, 0.0), (x + 0.19, 0.0), (x + 0.19, -1.0), (x, -0.86), (x - 0.19, -1.0)])
        st.raised(A.rotate(tail, side * 16, origin=(x, 0)), -0.2, 0.02, 0.006, fab, e, sink=0)
    pleats(0.5, 0.86, -0.1, 30, 0.07, fabric(fam, 'RADIAL'), e)
    pleats(0.4, 0.66, 0.0, 24, 0.05, fabric(fam, 'RADIAL', 0.72), e)
    m = metal(t)
    st.lathe(st.rounded([(0, 0.06), (0.47, 0.06), (0.5, 0.1), (0.5, 0.17), (0.47, 0.2), (0.43, 0.2), (0.41, 0.17)], 0.015), m, e)
    st.lathe([(r / 20 * 0.41, 0.17) for r in range(21)], real.metal('f', tuple(c * 0.16 for c in METAL[t]), 0.5, patina=0.2), e)
    for g, lift in B.symbol(fam, 0.15, 0.24): st.raised(g, 0.17 + 0.03 * lift, 0.035, 0.012, m, e)
    st.raised(number(n, 0, -0.14, 0.24, 0.5), 0.17, 0.045, 0.01, m, e)
    e.rotation_euler = B.TURN
    return e


def shoot_one(make, fam, n, t, size, path, samples=128):
    st.start(size, samples); make(fam, n, t); B.lights(); real.room(0.28, 2.4); st.camera(0, 135, loc=(0, 0, 7.7))
    bpy.context.scene.view_settings.look = 'AgX - Punchy'; st.shoot(path)


if __name__ == '__main__' and sys.argv[1] == 'set':
    # The badges the streak page shows in the demo diary, for each direction: to lay over a real screenshot.
    out = sys.argv[2]; size = int(sys.argv[3]); os.makedirs(out, exist_ok=True)
    want = [('days', 3, 'copper'), ('days', 7, 'copper'), ('days', 14, 'silver'), ('days', 30, 'silver'), ('weeks', 4, 'silver'), ('books', 5, 'silver'), ('heard', 1, 'copper'), ('quotes', 1, 'copper')]
    for k, make in zip('ABC', [shape_badge, seal_badge, rosette_badge]):
        for fam, n, t in want:
            shoot_one(make, fam, n, t, size, os.path.join(out, f'{k}-{fam}-{n}.png')); print(k, fam, n, flush=True)
    sys.exit()

if __name__ == '__main__':
    from PIL import Image, ImageDraw
    out = sys.argv[1]; size = int(sys.argv[2])
    picks = [('days', 7, 'copper'), ('books', 25, 'silver'), ('heard', 50, 'gold'), ('quotes', 10, 'gold'), ('weeks', 4, 'silver')]
    rows = [shape_badge, seal_badge, rosette_badge]; ims = []
    for make in rows:
        for fam, n, t in picks:
            st.start(size, 128); make(fam, n, t); B.lights(); real.room(0.28, 2.4); st.camera(0, 135, loc=(0, 0, 7.7))
            bpy.context.scene.view_settings.look = 'AgX - Punchy'
            f = out + '.part.png'; st.shoot(f); ims.append(Image.open(f).convert('RGBA').copy()); os.remove(f); print(make.__name__, fam, flush=True)
    s = Image.new('RGBA', (5 * size + 60, 3 * size), (21, 17, 13, 255)); d = ImageDraw.Draw(s)
    for i, m in enumerate(ims): s.alpha_composite(m, (60 + i % 5 * size, i // 5 * size))
    for k, L in enumerate('ABC'): d.text((20, k * size + size // 2), L, fill=(251, 243, 226, 255))
    s.convert('RGB').save(out)
