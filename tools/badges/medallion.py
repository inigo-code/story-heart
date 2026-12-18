"""Story Heart's badges (2026-12-18, Inigo's pick "D"): Sudar medallions.

Sudar, painted, in a struck frame, doing the family's thing: proud and lit for days in a row (on the night's field, so
his flame glows), waving for weeks, reading for books, listening for hours, hugging a heart for quotes. The number
stands on a dark plaque below. The frame climbs in five steps: copper, silver, gold, gold with a flame-orange inlay,
and for the rarest a blackened frame lined in gold. A badge not yet earned is its plaster cast, Sudar in relief.
The back is struck with the app's mark.

The frame is rendered in Blender in two passes (the enamel field alone, then the frame and plaque with the field cut
out) and Sudar's painted layers go between them, with the glass's light laid back over him.

    <bpy python> tools/badges/medallion.py try <out.png> <size> days:3 books:25 …   to look at (also back:tier, cast-books:5)
    <bpy python> tools/badges/medallion.py all <out folder> [tiers…]             every picture, for pack.py
"""
import json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image, ImageChops, ImageFilter  # noqa: E402
import badges as B  # noqa: E402
import real  # noqa: E402
from badges import FAMILIES, TIERS, C, R, U, fit, number, srgb, st, tier_of  # noqa: E402

FAMILY = {'days': '#FF6B2C', 'weeks': '#8FE3B5', 'books': '#2F5BEA', 'heard': '#CDB9FF', 'quotes': '#FFB8CB'}
# Real enamel comes deep: the lighter blocks taken down, so nothing reads as a toy. Days sits on the night, for the flame.
TONE = {'weeks': 0.45 * 0.85, 'books': 0.8 * 0.85, 'heard': 0.45 * 0.85, 'quotes': 0.5 * 0.85}
METAL = {'copper': (0.92, 0.40, 0.22), 'silver': (0.88, 0.89, 0.92), 'gold': (1.0, 0.58, 0.15)}
LOOK = {'days': ('proud', 'proud'), 'weeks': ('wave', 'joy'), 'books': ('read', 'curious'), 'heard': ('listen', 'calm'), 'quotes': ('hug', 'love')}
FY = 0.1            # the field's centre
FIELD, RING = 0.72, 0.9
PY, PW, PH = -0.8, 1.32, 0.5   # the plaque


def ground(fam):
    return srgb('#2A2019') if fam == 'days' else tuple(c * TONE[fam] for c in srgb(FAMILY[fam]))


def holdout():
    m = bpy.data.materials.new('hold'); m.use_nodes = True; n = m.node_tree.nodes; n.clear()
    h = n.new('ShaderNodeHoldout'); o = n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(h.outputs[0], o.inputs['Surface'])
    return m


def mats(tier):
    if tier == 'plaster':
        p = st.plain('plaster', (0.36, 0.33, 0.30), 0.82); f = st.plain('plaster2', (0.30, 0.275, 0.25), 0.9)
        return dict(frame=p, line=p, plaque=f, num=p, inlay=None)
    if tier == 'night':
        frame = real.metal('blk', (0.075, 0.07, 0.068), 0.28, patina=0.3)
        gold = real.metal('gold', METAL['gold'], 0.15)
        return dict(frame=frame, line=gold, plaque=real.enamel('pl', srgb('#1C1712')), num=gold, inlay=None)
    m = real.metal('m' + tier, METAL['gold' if tier == 'flame' else tier], 0.16)
    return dict(frame=m, line=m, plaque=real.enamel('pl', srgb('#1C1712')), num=m,
                inlay=real.enamel('inl', srgb('#E8551C')) if tier == 'flame' else None)


def medallion(fam, n, tier, part):
    """part 'field': the enamel field alone; 'over': the frame and plaque, the field cut out; 'back': the reverse."""
    e = bpy.data.objects.new('b', None); bpy.context.collection.objects.link(e)
    m = mats(tier)
    if part == 'back':
        st.raised(C(0, FY, RING), -0.08, 0.2, 0.05, m['frame'], e, sink=0)
        st.raised(C(0, FY, 0.84).difference(C(0, FY, 0.81)), 0.12, 0.02, 0.008, m['line'], e)
        bars = [R(-0.21 + i * 0.07, 0.1 + 0.18 * math.sin(math.pi * (i + 0.5) / 7), 0.035, 0.12 + 0.36 * math.sin(math.pi * (i + 0.5) / 7), 0.017) for i in range(7)]
        book = U([B.PAGE_L.buffer(-2), B.PAGE_R.buffer(-2)])
        st.raised(fit(book, 0, FY - 0.24, w=0.86), 0.12, 0.05, 0.016, m['line'], e)
        st.raised(fit(U(bars), 0, FY + 0.16, h=0.38), 0.12, 0.05, 0.014, m['line'], e)
        st.raised(R(0, PY, PW, PH, 0.2), 0.0, 0.16, 0.05, m['frame'], e, sink=0)
        return e
    st.raised(C(0, FY, FIELD), -0.05, 0.05, 0.005, real.enamel('e', ground(fam)) if part == 'field' and tier != 'plaster' else (st.plain('pf', (0.32, 0.295, 0.27), 0.9) if part == 'field' else holdout()), e, sink=0)
    if part == 'field': return e
    st.raised(C(0, FY, RING).difference(C(0, FY, FIELD)), -0.08, 0.2, 0.05, m['frame'], e, sink=0)
    if m['inlay']:
        st.raised(C(0, FY, 0.855).difference(C(0, FY, 0.765)), 0.12, 0.012, 0.004, m['inlay'], e)
    else:
        st.raised(C(0, FY, 0.84).difference(C(0, FY, 0.81)), 0.12, 0.02, 0.008, m['line'], e)
    st.raised(R(0, PY, PW, PH, 0.2), 0.0, 0.16, 0.05, m['frame'], e, sink=0)
    st.raised(R(0, PY, PW - 0.14, PH - 0.12, 0.14), 0.16, 0.01, 0.004, m['plaque'], e)
    st.raised(number(n, 0, PY, 0.3, PW - 0.3), 0.165, 0.04, 0.01, m['num'], e)
    return e


def render(fam, n, tier, part, size, samples, path, shift=0.0):
    st.start(size, samples); medallion(fam, n, tier, part); B.lights(shift); real.room(0.28, 2.4)
    st.camera(0, 135, loc=(0, 0, 7.7)); bpy.context.scene.view_settings.look = 'AgX - Punchy'; st.shoot(path)
    return Image.open(path).convert('RGBA').copy()


# ---- Sudar

RIG = json.loads(re.search(r'export const RIG = (\{.*\}) as const', open(os.path.join(ROOT, 'src', 'ui', 'sudarRig.ts'), encoding='utf-8').read()).group(1))


def bust(fam):
    """Sudar's head and shoulders, from his painted pose and head flame, square, the flame at the top."""
    pose, mood = LOOK[fam]; P = RIG['poses'][pose]; x0, y0, x1, y1 = P['box']; hx, hy, ang, hs = P['head']
    off = 300; canvas = Image.new('RGBA', (2600, 2600))
    canvas.alpha_composite(Image.open(os.path.join(ROOT, 'assets', 'sudar', f'{pose}.webp')).convert('RGBA').resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0 + off, y0 + off))
    fh = RIG['flameHeight'] * RIG['flameRel'][mood] * hs; fw = fh * RIG['flames'][mood]
    fl = Image.open(os.path.join(ROOT, 'assets', 'sudar', f'flame-{mood}.webp')).convert('RGBA').resize((round(fw), round(fh)), Image.LANCZOS)
    pad = Image.new('RGBA', (round(fw), round(fh * 2))); pad.alpha_composite(fl, (0, 0)); pad = pad.rotate(-ang, resample=Image.BICUBIC, expand=True)
    canvas.alpha_composite(pad, (round(hx + off - pad.width / 2), round(hy + off + RIG['sinkFlame'] * fh - pad.height / 2)))
    band = canvas.crop((0, y0 + off, canvas.width, round(hy + off + 260))).split()[3].point(lambda v: 255 if v > 128 else 0)
    bx0, _, bx1, _ = band.getbbox(); cx = (bx0 + bx1) / 2
    top = hy + off - fh * 0.98; side = fh + 760
    return canvas.crop((round(cx - side / 2), round(top), round(cx + side / 2), round(top + side)))


def compose(field, over, fam, cast=False):
    """The field, Sudar on it (inside the field only, with the frame's shadow and the glass's light), the frame over."""
    a = field.split()[3]; bb = a.getbbox(); cx, cy, r = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2, (bb[2] - bb[0]) / 2
    s = round(r * 2.05); b = bust(fam).resize((s, s), Image.LANCZOS)
    if cast:
        # A relief in plaster: Sudar's light and shade only, low, in the plaster's colour.
        g = np.asarray(b.convert('L')).astype(np.float32) / 255
        rgb = np.stack([0.30 + 0.16 * g, 0.275 + 0.15 * g, 0.25 + 0.14 * g], -1) * 255
        b = Image.fromarray(np.dstack([rgb, np.asarray(b.split()[3])]).astype(np.uint8), 'RGBA')
    layer = Image.new('RGBA', field.size); layer.alpha_composite(b, (round(cx - s / 2), round(cy - r * 1.02)))
    layer.putalpha(ImageChops.multiply(layer.split()[3], a))
    out = field.copy(); out.alpha_composite(layer)
    # The frame's shadow falls in on the field's upper left.
    k = field.width / 600
    sh = ImageChops.invert(a).transform(a.size, Image.AFFINE, (1, 0, -5 * k, 0, 1, -7 * k)).filter(ImageFilter.GaussianBlur(7 * k))
    sh = ImageChops.multiply(sh, a).point(lambda v: int(v * 0.55))
    out.alpha_composite(Image.merge('RGBA', (*[Image.new('L', a.size, 8)] * 3, sh)))
    if not cast:
        # The glass's light: what the enamel's coat caught, laid back over Sudar.
        L = np.asarray(field.convert('L')).astype(np.float32); base = np.asarray(field.convert('L').filter(ImageFilter.GaussianBlur(26 * k))).astype(np.float32)
        hl = np.clip((L - base) * 1.6 + np.clip(L - np.percentile(L[np.asarray(a) > 200], 90), 0, None) * 0.6, 0, 255) * (np.asarray(a) / 255)
        out.alpha_composite(Image.merge('RGBA', (*[Image.new('L', a.size, 255)] * 3, Image.fromarray(np.clip(hl * 0.8, 0, 160).astype(np.uint8)))))
    out.alpha_composite(over)
    return out


def badge(fam, n, tier, size, samples, tmp, cast=False):
    t = 'plaster' if cast else tier
    f = render(fam, n, t, 'field', size, samples, tmp); o = render(fam, n, t, 'over', size, samples, tmp)
    return compose(f, o, fam, cast)


if __name__ == '__main__':
    if sys.argv[1] == 'try':
        out = sys.argv[2]; size = int(sys.argv[3]); tmp = out + '.part.png'; ims = []
        for x in sys.argv[4:]:
            k, v = x.split(':')
            if k == 'back': ims.append(render('days', 3, v, 'back', size, 96, tmp))
            elif k.startswith('cast-'): ims.append(badge(k[5:], int(v), None, size, 64, tmp, cast=True))
            else: ims.append(badge(k, int(v), tier_of(k, int(v)), size, 96, tmp))
            print(x, flush=True)
        c = min(len(ims), 6); s = Image.new('RGBA', (c * size, -(-len(ims) // c) * size), (21, 17, 13, 255))
        for i, m in enumerate(ims): s.alpha_composite(m, (i % c * size, i // c * size))
        s.convert('RGB').save(out); os.remove(tmp)

    if sys.argv[1] == 'all':
        # Every picture the app needs: each badge (600 px) and its cast (240 px), and for each step its back (480 px)
        # and its glint (320 px), the light that moves over the metal as it tilts.
        out = sys.argv[2]; os.makedirs(out, exist_ok=True); tmp = os.path.join(out, 'part.png')
        only = set(sys.argv[3:]) or set(TIERS)

        def keep(im, name, q, size):
            im = im if im.width == size else im.resize((size, size), Image.LANCZOS)
            im.save(os.path.join(out, name), quality=q, method=6, alpha_quality=85, exact=False); print(name, os.path.getsize(os.path.join(out, name)) // 1024, 'KB', flush=True)

        for fam, ns in FAMILIES.items():
            for n in ns:
                t = tier_of(fam, n)
                if t not in only: continue
                keep(badge(fam, n, t, 600, 128, tmp), f'{fam}-{n}.webp', 84, 600)
                keep(badge(fam, n, t, 240, 48, tmp, cast=True), f'{fam}-{n}-cast.webp', 80, 240)
        for t in [t for t in TIERS if t in only]:
            fam, n = next((fa, x) for fa, xs in FAMILIES.items() for x in xs if tier_of(fa, x) == t)
            keep(render(fam, n, t, 'back', 480, 96, tmp), f'back-{t}.webp', 80, 480)
            base = np.asarray(render(fam, n, t, 'over', 320, 72, tmp)).astype(np.float32)
            sw = np.asarray(render(fam, n, t, 'over', 320, 72, tmp, shift=0.75)).astype(np.float32)
            d = (sw[..., :3] - base[..., :3]).max(-1); g = np.zeros_like(base)
            g[..., :3] = np.array({'copper': (255, 226, 200), 'silver': (255, 255, 255)}.get(t, (255, 236, 190)))
            g[..., 3] = np.asarray(Image.fromarray(np.clip((d - 14) * 1.1, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.4))) * base[..., 3] / 255
            keep(Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)), f'glint-{t}.webp', 60, 320)
        os.remove(tmp)
