"""Sudar medallions, made whole in Blender (2026-12-18, Inigo: "Sudar medallions can be a better design. Use blender to
do it").

Nothing is laid over a render any more: Sudar's painting is raised into a bas-relief (his shape swells out of the
enamel, his painted shading cut into it a little) and the whole field is fired under a clear glass coat, domed like a
cabochon, so the light falls on him and the frame alike. Behind the frame his nine tails fan out, painted and raised
the same way: one tail for a family's first badge, growing to all nine at its last, as his tails grow on the streak
page. The frame and the number's plaque are medallion.py's, in its five steps.

    <bpy python> tools/badges/medallion3d.py try <out.png> <size> days:3 books:25 …   (also cast-days:30, back:gold)
"""
import math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image, ImageFilter  # noqa: E402
import badges as B  # noqa: E402
import medallion as M  # noqa: E402
import real  # noqa: E402
from badges import FAMILIES, C, st, tier_of  # noqa: E402

FY, FIELD = M.FY, M.FIELD
TEX = 1024
TMP = os.path.join(os.environ.get('TEMP', '.'), 'sh-medallion')
os.makedirs(TMP, exist_ok=True)
# Sudar's tails fanned behind the frame were tried (2026-12-18): at the size of a row they shrank the medallion and
# read as clutter, so the badge is the medallion alone; tails() stays for a larger use.
TAILS = False
VIEW = 1.13         # how much further the camera stands than for a plain medallion, to take in the tails
CENTRE = (0, 0.0)  # what the camera looks at


def tails_for(fam, n):
    """One tail at a family's first badge, all nine at its last."""
    i = FAMILIES[fam].index(n); k = len(FAMILIES[fam]) - 1
    return 1 + round(i * 8 / k)


def inflate(a, k=1.0):
    """A painted shape's alpha (0..1) swollen into a soft height (0..1), round at the edges, full in the middle."""
    im = Image.fromarray((a * 255).astype(np.uint8))
    acc = sum(np.asarray(im.filter(ImageFilter.GaussianBlur(r * k))).astype(np.float32) / 255 for r in (5, 11, 22, 44)) / 4
    edge = np.asarray(im.filter(ImageFilter.GaussianBlur(2.5 * k))).astype(np.float32) / 255
    return np.clip(acc * 1.6, 0, 1) ** 0.75 * edge


def sample(img, u, v):
    """Bilinear sample of a float image at u, v in 0..1 (v up)."""
    h, w = img.shape; x = np.clip(u * (w - 1), 0, w - 1); y = np.clip((1 - v) * (h - 1), 0, h - 1)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); x1 = np.minimum(x0 + 1, w - 1); y1 = np.minimum(y0 + 1, h - 1); fx = x - x0; fy = y - y0
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y1, x0] * (1 - fx) + img[y1, x1] * fx) * fy


def grid(name, w, h, nx, ny, height, keep, mat, parent, at=(0, 0, 0), rot=0.0):
    """A grid w by h (UVs over it), each vertex raised by height(u, v), faces kept where keep(u, v) holds everywhere."""
    us = np.linspace(0, 1, nx + 1); vs = np.linspace(0, 1, ny + 1); U, V = np.meshgrid(us, vs)
    Z = height(U, V); K = keep(U, V)
    idx = -np.ones(U.shape, int); ok = np.zeros(U.shape, bool)
    quads = []
    for j in range(ny):
        row = K[j, :-1] & K[j, 1:] & K[j + 1, :-1] & K[j + 1, 1:]
        for i in np.nonzero(row)[0]:
            quads.append((j, i)); ok[j, i] = ok[j, i + 1] = ok[j + 1, i] = ok[j + 1, i + 1] = True
    js, is_ = np.nonzero(ok); idx[js, is_] = np.arange(len(js))
    verts = [((U[j, i] - 0.5) * w, (V[j, i] - 0.5) * h, Z[j, i]) for j, i in zip(js, is_)]
    faces = [(idx[j, i], idx[j, i + 1], idx[j + 1, i + 1], idx[j + 1, i]) for j, i in quads]
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new(); lo = me.loops
    uvs = np.array([(U[j, i], V[j, i]) for j, i in zip(js, is_)])
    vi = np.empty(len(lo), int); lo.foreach_get('vertex_index', vi); uv.data.foreach_set('uv', uvs[vi].ravel())
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(mat)
    o.parent = parent; o.location = at; o.rotation_euler = (0, 0, rot)
    return o


def painted(name, path, coat=1.0, rough=0.42, alpha=False):
    """A painted surface: the picture as its colour, under a clear glass coat (enamel fired over paint)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; L = m.node_tree.links; b = n['Principled BSDF']
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); t.interpolation = 'Cubic'; t.extension = 'CLIP'
    L.new(t.outputs['Color'], b.inputs['Base Color'])
    if alpha: L.new(t.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = 0.35
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.035; b.inputs['Coat IOR'].default_value = 1.5
    co = n.new('ShaderNodeTexCoord'); nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3; nz.inputs['Detail'].default_value = 2
    L.new(co.outputs['Object'], nz.inputs['Vector']); bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.06
    L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Coat Normal'])
    return m


def field_art(fam, cast):
    """The field's picture (Sudar on his ground) and its height, TEX square over [-FIELD, FIELD]."""
    b = M.bust(fam); side = round(TEX * 2.05 / 2); b = b.resize((side, side), Image.LANCZOS)
    layer = Image.new('RGBA', (TEX, TEX)); layer.alpha_composite(b, (round(TEX / 2 - side / 2), round(TEX / 2 - 1.02 * TEX / 2)))
    g = M.ground(fam); base = Image.new('RGBA', (TEX, TEX), tuple(round(255 * min(1, c) ** (1 / 2.2)) for c in g) + (255,))
    # A little light pooled in the enamel's middle, as fired enamel has.
    yy, xx = np.mgrid[0:TEX, 0:TEX] / (TEX - 1) - 0.5; r = np.hypot(xx, yy) * 2
    shade = np.clip(1.08 - 0.22 * r ** 2, 0, 2)
    base = Image.fromarray(np.clip(np.asarray(base).astype(np.float32) * np.dstack([shade] * 3 + [np.ones_like(shade)]), 0, 255).astype(np.uint8))
    base.alpha_composite(layer); a = np.asarray(layer.split()[3]).astype(np.float32) / 255
    lum = np.asarray(layer.convert('L').filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    h = inflate(a) * 0.07 + (lum - 0.5) * a * 0.01 + 0.06 * np.clip(1 - r ** 2, 0, 1)
    if cast:
        gl = np.asarray(base.convert('L')).astype(np.float32) / 255
        rgb = np.stack([0.33 + 0.1 * gl, 0.305 + 0.095 * gl, 0.28 + 0.09 * gl], -1) * 255
        base = Image.fromarray(np.dstack([rgb, np.full_like(gl, 255)]).astype(np.uint8), 'RGBA')
    p = os.path.join(TMP, f'field-{fam}-{int(cast)}.png'); base.save(p)
    return p, h


TAIL_ART = {}


def tail_art(k, cast):
    key = (k, cast)
    if key not in TAIL_ART:
        im = Image.open(os.path.join(M.ROOT, 'assets', 'sudar', f'tail-{k}.webp')).convert('RGBA')
        a = np.asarray(im.split()[3]).astype(np.float32) / 255
        if cast:
            gl = np.asarray(im.convert('L')).astype(np.float32) / 255
            rgb = np.stack([0.33 + 0.1 * gl, 0.305 + 0.095 * gl, 0.28 + 0.09 * gl], -1) * 255
            im = Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8), 'RGBA')
        p = os.path.join(TMP, f'tail-{k}-{int(cast)}.png'); im.save(p)
        TAIL_ART[key] = (p, inflate(a, 0.6), a, im.size)
    return TAIL_ART[key]


def tails(count, cast, e, length=1.34):
    """`count` tails fanned up behind the frame, the middle ones in front, rooted behind its centre."""
    step = 22.0 if count < 7 else 16.0
    angles = [(i - (count - 1) / 2) * step for i in range(count)]
    # The outer tails are shorter, as a fox's are, so the fan stays inside the picture.
    size = lambda ang: length * (1 - 0.26 * (abs(ang) / 60) ** 2)
    for i, ang in sorted(enumerate(angles), key=lambda t: -abs(t[1])):
        k = 'a' if i % 2 == 0 else 'b'
        path, h, a, (w, hh) = tail_art(k, cast)
        mirror = ang < 0 or (ang == 0 and False)
        Lt = size(ang); W = Lt * w / hh
        mat = painted(f'tail{i}', path, coat=0.3, rough=0.55, alpha=True)
        o = grid(f'tail{i}', W, Lt, 70, 190,
                 lambda U, V, h=h, mirror=mirror: sample(h, 1 - U if mirror else U, V) * 0.05,
                 lambda U, V, a=a, mirror=mirror: sample(a, 1 - U if mirror else U, V) > 0.01,
                 mat, e, rot=-math.radians(ang))
        if mirror:
            # Flip its picture too: UVs mirrored in u.
            uv = o.data.uv_layers[0]; d = np.empty(len(uv.data) * 2); uv.data.foreach_get('uv', d); d[0::2] = 1 - d[0::2]; uv.data.foreach_set('uv', d)
        # Rooted at its foot, a little below the field's centre, behind the frame; outer tails further back.
        o.location = (0, FY - 0.3, -0.22 - 0.012 * abs(ang) / step)
        o.data.transform(__import__('mathutils').Matrix.Translation((0, Lt / 2 - 0.04, 0)))


def metals(tier):
    """The frame's finishes: polished (the bead and the chamfer), turned (the face), the body, and the plaque's panel."""
    if tier == 'plaster':
        p = st.plain('plaster', (0.36, 0.33, 0.30), 0.82); f = st.plain('plaster2', (0.30, 0.275, 0.25), 0.9)
        return dict(polish=p, turned=p, body=p, groove=f, panel=f, num=p, inlay=None)
    col = M.METAL['gold' if tier in ('flame', 'night') else tier]
    polish = real.metal('pol' + tier, col, 0.06, patina=0.25, brushed=0.0)
    if tier == 'night':
        blk = (0.06, 0.055, 0.052)
        turned = real.metal('turn' + tier, blk, 0.24, patina=0.2, brushed=0.8, turned=True)
        body = real.metal('body' + tier, blk, 0.16, patina=0.2, brushed=0.1)
    else:
        turned = real.metal('turn' + tier, col, 0.2, patina=0.35, brushed=0.8, turned=True)
        body = real.metal('body' + tier, col, 0.12, patina=0.45, brushed=0.1)
    groove = real.metal('grv' + tier, tuple(c * 0.35 for c in col), 0.4, patina=0.6, brushed=0.0)
    num = real.metal('num' + tier, col, 0.24, patina=0.0, brushed=0.0)   # satin, so it catches the light broadly and reads
    return dict(polish=polish, turned=turned, body=body, groove=groove, panel=real.enamel('pl', B.srgb('#1C1712')), num=num,
                inlay=real.enamel('inl', B.srgb('#E8551C')) if tier == 'flame' else None)


def ease(points, k=0.004):
    """A lathe outline with each corner split into a hair-fine fillet, so every edge catches a line of light."""
    out = [points[0]]
    for i in range(1, len(points) - 1):
        (x0, y0), (x1, y1), (x2, y2) = points[i - 1], points[i], points[i + 1]
        d0 = math.hypot(x1 - x0, y1 - y0); d2 = math.hypot(x2 - x1, y2 - y1)
        out += [(x1 + (x0 - x1) * k / d0, y1 + (y0 - y1) * k / d0), (x1 + (x2 - x1) * k / d2, y1 + (y2 - y1) * k / d2)]
    return out + [points[-1]]


def frame(m, e):
    """The bezel, turned: a polished bead round the glass, a dark groove, a turned face (or the flame's inlay), a polished
    chamfer, then the body's edge and back."""
    parts = [
        ('polish', [(0.705, -0.02), (0.712, 0.1)] + [(0.7425 + 0.03 * math.cos(math.pi * (1 - t / 10)), 0.115 + 0.032 * math.sin(math.pi * t / 10)) for t in range(11)]),
        ('groove', [(0.7725, 0.115), (0.778, 0.098), (0.786, 0.108)]),
        ('turned', [(0.786, 0.108), (0.862, 0.104)]),
        ('polish', [(0.862, 0.104), (0.905, 0.058)]),
        ('body', [(0.905, 0.058), (0.912, -0.12), (0.0, -0.12)]),
    ]
    for k, prof in parts:
        o = st.lathe(ease(prof) if len(prof) > 2 else prof, m[k], e, steps=320); o.location = (0, FY, 0)
    if m['inlay']:
        st.raised(C(0, FY, 0.858).difference(C(0, FY, 0.79)), 0.1, 0.012, 0.003, m['inlay'], e)


def banner(n, m, e, Rm=0.98, hh=0.215, span=40.0, back=False):
    """The number's banner: a struck band curving along the medallion's foot, its ends folded behind with swallowtails,
    a raised border, a dark panel, and the number bent along it."""
    from shapely.geometry import Polygon
    from shapely.ops import transform

    def warp(g, lift=0.0):
        # Flat (x along the band, y up it) onto the arc round the field's centre: x is arc length, up is inward.
        g = g.segmentize(0.01)
        def f(x, y, z=None):
            x = np.asarray(x); y = np.asarray(y); th = -math.pi / 2 + x / Rm; r = Rm - y - lift
            return r * np.cos(th), FY + r * np.sin(th)
        return transform(f, g)

    a = math.radians(span) * Rm
    band = Polygon([(-a, -hh), (a, -hh), (a, hh), (-a, hh)])
    for side in (-1, 1):
        # Each end: a tab folded back behind the band and dropping a little, cut in a swallowtail.
        x0, x1 = side * (a - 0.06), side * (a + 0.24)
        tab = Polygon([(x0, -hh + 0.01), (x1, -hh - 0.05), (x1 - side * 0.09, 0.0 - 0.02), (x1, hh - 0.05), (x0, hh + 0.01)])
        st.raised(warp(tab, lift=-0.07), -0.1, 0.1, 0.01, m['body'], e, sink=0)
    st.raised(warp(band), -0.02, 0.15, 0.012, m['body'], e, sink=0)
    panel = Polygon([(-a + 0.055, -hh + 0.04), (a - 0.055, -hh + 0.04), (a - 0.055, hh - 0.04), (-a + 0.055, hh - 0.04)])
    st.raised(warp(band.buffer(-0.022, join_style=2).difference(panel.buffer(0.012, join_style=2))), 0.13, 0.022, 0.006, m['polish'], e)
    if back: return
    st.raised(warp(panel), 0.125, 0.008, 0.003, m['panel'], e)
    st.raised(warp(B.number(n, 0, 0.005, 0.27, 2 * a - 0.24)), 0.133, 0.045, 0.006, m['num'], e)


def medallion3d(fam, n, tier, cast=False):
    e = bpy.data.objects.new('b', None); bpy.context.collection.objects.link(e)
    t = 'plaster' if cast else tier
    m = metals(t)
    path, h = field_art(fam, cast)
    mat = painted('field', path, coat=0 if cast else 1.0, rough=0.85 if cast else 0.42)
    R0 = FIELD + 0.03
    grid('field', 2 * FIELD, 2 * FIELD, 300, 300, lambda U, V: -0.03 + sample(h, U, V),
         lambda U, V: np.hypot(U - 0.5, V - 0.5) * 2 * FIELD <= R0, mat, e, at=(0, FY, 0))
    frame(m, e)
    banner(n, m, e)
    if TAILS: tails(tails_for(fam, n), cast, e)
    return e


def reverse(tier):
    """The back, as it's seen while a badge turns: the same rim and banner, a turned plate struck with the app's mark."""
    e = bpy.data.objects.new('b', None); bpy.context.collection.objects.link(e)
    m = metals(tier)
    # A satin plate: a polished one mirrors the whole room like a bowl.
    col = M.METAL['gold' if tier in ('flame', 'night') else tier] if tier != 'night' else (0.06, 0.055, 0.052)
    plate = real.metal('plate' + tier, col, 0.38, patina=0.3, brushed=0.0) if tier != 'plaster' else m['body']
    o = st.lathe([(0.0, 0.07), (0.72, 0.07), (0.712, 0.1)], plate, e, steps=320); o.location = (0, FY, 0)
    frame(m, e)
    bars = [B.R(-0.21 + i * 0.07, 0.1 + 0.18 * math.sin(math.pi * (i + 0.5) / 7), 0.035, 0.12 + 0.36 * math.sin(math.pi * (i + 0.5) / 7), 0.017) for i in range(7)]
    book = B.U([B.PAGE_L.buffer(-2), B.PAGE_R.buffer(-2)])
    st.raised(B.fit(book, 0, FY - 0.22, w=0.8), 0.07, 0.04, 0.012, m['polish'], e)
    st.raised(B.fit(B.U(bars), 0, FY + 0.16, h=0.36), 0.07, 0.04, 0.01, m['polish'], e)
    banner(0, m, e, back=True)
    return e


def shoot_badge(fam, n, tier, size, samples, path, cast=False, shift=0.0, back=False):
    st.start(size, samples); (reverse(tier) if back else medallion3d(fam, n, tier, cast)); B.lights(shift); real.room(0.42, 2.4)
    st.camera(0, 135, loc=(CENTRE[0], CENTRE[1], 7.7 * VIEW), look=(CENTRE[0], CENTRE[1], 0))
    bpy.context.scene.view_settings.look = 'AgX - Punchy'; st.shoot(path)
    return Image.open(path).convert('RGBA').copy()


if __name__ == '__main__' and sys.argv[1] == 'set':
    # The streak page's badges in the demo diary, to lay over a real screenshot (with casts for those not yet won).
    out = sys.argv[2]; os.makedirs(out, exist_ok=True)
    for fam, n, won in [('days', 3, 1), ('days', 7, 1), ('days', 14, 1), ('days', 30, 0), ('weeks', 4, 1), ('books', 5, 1), ('heard', 1, 0), ('quotes', 1, 1)]:
        p = os.path.join(out, f'N-{fam}-{n}' + ('' if won else '-cast') + '.png')
        shoot_badge(fam, n, tier_of(fam, n), 400, 128 if won else 64, p, cast=not won); print(p, flush=True)
    sys.exit()

if __name__ == '__main__' and sys.argv[1] == 'try':
    out = sys.argv[2]; size = int(sys.argv[3]); tmp = out + '.part.png'; ims = []
    for x in sys.argv[4:]:
        k, v = x.split(':')
        if k.startswith('cast-'): ims.append(shoot_badge(k[5:], int(v), None, size, 64, tmp, cast=True))
        else: ims.append(shoot_badge(k, int(v), tier_of(k, int(v)), size, 128, tmp))
        print(x, flush=True)
    c = min(len(ims), 6); s = Image.new('RGBA', (c * size, -(-len(ims) // c) * size), (21, 17, 13, 255))
    for i, m in enumerate(ims): s.alpha_composite(m, (i % c * size, i // c * size))
    s.convert('RGB').save(out); os.remove(tmp)

if __name__ == '__main__' and sys.argv[1] == 'all':
    # Every picture the app needs: each badge (600 px) and its cast (240 px), and for each step its back (480 px) and
    # its glint (320 px), the light that moves over it as it tilts. Names as pack.py expects.
    out = sys.argv[2]; os.makedirs(out, exist_ok=True); tmp = os.path.join(out, 'part.png')
    only = set(sys.argv[3:]) or set(B.TIERS)

    def keep(im, name, q, size):
        im = im if im.width == size else im.resize((size, size), Image.LANCZOS)
        im.save(os.path.join(out, name), quality=q, method=6, alpha_quality=85, exact=False); print(name, os.path.getsize(os.path.join(out, name)) // 1024, 'KB', flush=True)

    for fam, ns in FAMILIES.items():
        for n in ns:
            t = tier_of(fam, n)
            if t not in only: continue
            keep(shoot_badge(fam, n, t, 600, 160, tmp), f'{fam}-{n}.webp', 84, 600)
            keep(shoot_badge(fam, n, t, 240, 48, tmp, cast=True), f'{fam}-{n}-cast.webp', 80, 240)
    for t in [t for t in B.TIERS if t in only]:
        fam, n = next((fa, x) for fa, xs in FAMILIES.items() for x in xs if tier_of(fa, x) == t)
        keep(shoot_badge(fam, n, t, 480, 96, tmp, back=True), f'back-{t}.webp', 80, 480)
        base = np.asarray(shoot_badge(fam, n, t, 320, 72, tmp)).astype(np.float32)
        sw = np.asarray(shoot_badge(fam, n, t, 320, 72, tmp, shift=0.75)).astype(np.float32)
        d = (sw[..., :3] - base[..., :3]).max(-1); g = np.zeros_like(base)
        g[..., :3] = np.array({'copper': (255, 226, 200), 'silver': (255, 255, 255)}.get(t, (255, 236, 190)))
        g[..., 3] = np.asarray(Image.fromarray(np.clip((d - 14) * 1.1, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.4))) * base[..., 3] / 255
        keep(Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)), f'glint-{t}.webp', 60, 320)
    os.remove(tmp)
