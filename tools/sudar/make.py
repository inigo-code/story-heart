"""Sudar's layers for the app, from the masters in design/sudar/masters (2048 px, lossless).

Writes assets/sudar/*.webp (each pose cut to its figure, the two tails, the eight head flames) and src/ui/sudarRig.ts
(where each layer goes, in the pose's own 2048 px space). Run from the project folder:

    python -I tools/sudar/make.py

The rig: a pose is drawn over its tails, which rise from its hips and curl up, alternating the two tail paintings; the
flame sits on its head. Front-facing poses fan the tails out to both sides from the outside in; side-facing ones lean
them one way in a sheaf. The frame is the square that holds the pose with all nine tails and its tallest flame, so
Sudar keeps one size as tails grow.
"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MASTERS = os.path.join(ROOT, 'design', 'sudar', 'masters')
ASSETS = os.path.join(ROOT, 'assets', 'sudar')
RIG_TS = os.path.join(ROOT, 'src', 'ui', 'sudarRig.ts')

POSES = ['sit', 'hug', 'read', 'leap', 'listen', 'wave', 'run', 'proud', 'sad', 'sleep', 'giggle', 'smoke', 'smokesad']
FLAMES = ['calm', 'joy', 'love', 'proud', 'sad', 'surprised', 'curious', 'sleepy']
# hip pivot (x, y), the way the tails lean (deg, 0 = up, + = clockwise), tail length; 2048 px pose space
RIG = {'sit': ((1024, 1760), 0, 1300), 'smoke': ((1024, 1760), 0, 1300),
       'hug': ((1200, 1730), 60, 1200), 'read': ((900, 1690), -40, 1250), 'leap': ((960, 1500), -94, 1050),
       'listen': ((1190, 1660), 60, 1200), 'wave': ((1130, 1580), 40, 1250), 'run': ((800, 1370), -66, 1000),
       'proud': ((880, 1670), -52, 1200), 'sad': ((1000, 1760), -64, 1150), 'smokesad': ((1000, 1760), -64, 1150),
       'sleep': ((1470, 1490), 82, 1000), 'giggle': ((900, 1690), -60, 1150)}
# the head flame: anchor (x, y) on the crown's tuft between the ears, tilt (deg), scale (moved there from the base of the
# right ear, 2026-12-18); the smoke poses have their smoke painted in and no flame
HEAD = {'sit': (1018, 612, 0, 1.0), 'hug': (1008, 590, 0, 1.0), 'read': (965, 608, 3, 1.0), 'leap': (990, 505, 4, 0.95), 'listen': (940, 568, -4, 1.0), 'wave': (1108, 530, 5, 1.0), 'run': (1400, 725, -16, 0.9), 'proud': (1000, 572, 0, 1.0), 'sad': (1005, 560, 0, 1.0), 'sleep': (785, 862, -4, 0.9), 'giggle': (1005, 580, 2, 1.0)}
FH = 470  # a flame's height at scale 1
REL = {'calm': 1.0, 'joy': 1.12, 'love': 0.95, 'proud': 1.1, 'sad': 0.7, 'surprised': 1.25, 'curious': 1.05, 'sleepy': 0.55}
FRONT = [58, -58, 74, -74, 42, -42, 88, -88, 26]
SIDE = [0, 14, -14, 28, -28, 42, -42, 54, -54]
# How far from upright a tail may turn: a fan stays above the ground it stands on (one in the air has no ground).
LOW, AIR = 96, {'leap': 150, 'run': 110}
SINK_TAIL, SINK_FLAME = 0.05, 0.10
# The painting's orange is about 12 deg yellower than the app's flame (C.flame); its oranges are turned 6 deg toward
# it (Inigo, 2026-12-18), leaving cream, browns, eyes and the flames' gold cores alone.
TOWARD_FLAME = -6
POSE_PX, TAIL_PX, FLAME_PX = 1024, 1024, 512  # the shipped pictures' sizes (a pose's longer side, a tail's and a flame's height)


def grade(im, shift=TOWARD_FLAME):
    """Turn the oranges' hue by `shift` degrees, in floating point; the weight fades out for pale, dark and other hues."""
    a = np.asarray(im, dtype=np.float64) / 255
    rgb = a[..., :3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-9), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    dd = np.maximum(d, 1e-9)
    h = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60
    h = np.where(d > 0, h, 0)
    w = np.clip((s - 0.35) / 0.25, 0, 1) * np.clip((mx - 0.45) / 0.2, 0, 1) * np.clip(1 - np.abs(h - 30) / 25, 0, 1)
    h = (h + shift * w) % 360
    c = mx * s
    x = c * (1 - np.abs((h / 60) % 2 - 1))
    m = mx - c
    k = (h // 60).astype(int)
    zeros = np.zeros_like(c)
    table = [(c, x, zeros), (x, c, zeros), (zeros, c, x), (zeros, x, c), (x, zeros, c), (c, zeros, x)]
    out = np.zeros_like(rgb)
    for i, (rr, gg, bb) in enumerate(table):
        sel = k == i
        out[sel] = np.stack([rr, gg, bb], -1)[sel]
    out += m[..., None]
    return Image.fromarray(np.dstack([out, a[..., 3:]]).__mul__(255).round().clip(0, 255).astype(np.uint8), 'RGBA')


SMOKES = ('smoke', 'smokesad')


def wisp(im):
    """A streak-out pose's smoke, lifted off as its own layer so it can rise: the grey-white piece of the painting joined
    to its topmost pixel (the smoke touches the ember on the tuft, so colour, not a gap, tells them apart), with its
    soft edge. Gives the pose without it and the smoke alone."""
    rgba = np.asarray(im).astype(np.float64) / 255
    rgb, av = rgba[..., :3], rgba[..., 3]
    sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1e-6)
    pale = (av > 0.08) & (sat < 0.22)
    mask = Image.fromarray((pale * 255).astype(np.uint8)).copy()
    ys, xs = np.nonzero(pale)
    top = ys.argmin()
    ImageDraw.floodfill(mask, (int(xs[top]), int(ys[top])), 128)
    core = mask.point(lambda v: 255 if v == 128 else 0)
    near = np.asarray(core.filter(ImageFilter.MaxFilter(9))) > 0
    keep = (np.asarray(core) > 0) | (near & ((sat < 0.35) | (av < 0.5)))
    left = (av * ~keep * 255).round()
    left[left < 10] = 0  # the smoke's last faint haze goes with it
    body = im.copy(); body.putalpha(Image.fromarray(left.astype(np.uint8)))
    puff = im.copy(); puff.putalpha(Image.fromarray((av * keep * 255).round().astype(np.uint8)))
    return body, puff


def load(name):
    im = grade(Image.open(os.path.join(MASTERS, name + '.webp')).convert('RGBA'))
    return im, im.getbbox()


def tail_info(name):
    im, box = load('tail-' + name)
    t = im.crop(box)
    a = t.getchannel('A').load()
    rows = range(t.height - max(4, t.height // 40), t.height)
    xs = [x for y in rows for x in range(t.width) if a[x, y] > 40]
    return t, sum(xs) / len(xs) / t.width  # the base's x as a share of the width


def angles(lean, n, low=LOW):
    if lean == 0:
        return FRONT[:n]
    # The half of the fan that turns down closes up to fit.
    side = 1 if lean > 0 else -1
    down = min(1, max(0, low - abs(lean)) / 54)
    return [lean + (o * down if o * side > 0 else o) for o in SIDE[:n]]


def tail_len(length, a, lean):
    return length * (1 - 0.18 * min(1, abs(a - lean) / 72))


def rot(px, py, ox, oy, deg):
    r = math.radians(deg)
    c, s = math.cos(r), math.sin(r)
    dx, dy = px - ox, py - oy
    return ox + dx * c - dy * s, oy + dx * s + dy * c


def corners(x, y, w, h, ox, oy, deg):
    return [rot(px, py, ox, oy, deg) for px, py in ((x, y), (x + w, y), (x, y + h), (x + w, y + h))]


def main():
    os.makedirs(ASSETS, exist_ok=True)
    tails = {k: tail_info(k) for k in ('A', 'B')}
    for k, (t, _) in tails.items():
        s = TAIL_PX / t.height
        t.resize((round(t.width * s), TAIL_PX), Image.LANCZOS).save(os.path.join(ASSETS, f'tail-{k.lower()}.webp'), quality=88, method=6)
    flames = {}
    for f in FLAMES:
        im, box = load('flame-' + f)
        c = im.crop(box)
        flames[f] = c.width / c.height
        s = FLAME_PX / c.height
        c.resize((round(c.width * s), FLAME_PX), Image.LANCZOS).save(os.path.join(ASSETS, f'flame-{f}.webp'), quality=88, method=6)
    poses = {}
    for p in POSES:
        im, box = load(p)
        smoke = None
        if p in SMOKES:
            im, puff = wisp(im)
            box = im.getbbox(); sb = puff.getbbox()
            smoke = [sb[0], sb[1], sb[2] - sb[0], sb[3] - sb[1]]
        x0, y0, x1, y1 = box
        c = im.crop(box)
        s = POSE_PX / max(c.size)
        c.resize((round(c.width * s), round(c.height * s)), Image.LANCZOS).save(os.path.join(ASSETS, f'{p}.webp'), quality=88, method=6)
        pts = [(x0, y0), (x1, y1)]
        if smoke:
            sc = puff.crop(sb)
            sc.resize((max(1, round(sc.width * s)), max(1, round(sc.height * s))), Image.LANCZOS).save(os.path.join(ASSETS, f'wisp-{p}.webp'), quality=88, method=6)
            pts += [(sb[0], sb[1]), (sb[2], sb[3])]
        (px, py), lean, length = RIG[p]
        for i, a in enumerate(angles(lean, 9, AIR.get(p, LOW))):
            t, bx = tails['B' if i % 2 == 0 else 'A']
            L = tail_len(length, a, lean)
            w = t.width * L / t.height
            pts += corners(px - bx * w, py - L * (1 - SINK_TAIL), w, L, px, py, a)
        if p in HEAD:
            hx, hy, tilt, sc = HEAD[p]
            h = FH * sc * REL['surprised']
            w = h * max(flames.values())
            pts += corners(hx - w / 2, hy - h * (1 - SINK_FLAME), w, h, hx, hy, tilt)
        fx0 = min(q[0] for q in pts); fx1 = max(q[0] for q in pts)
        fy0 = min(q[1] for q in pts); fy1 = max(q[1] for q in pts)
        side = max(fx1 - fx0, fy1 - fy0) * 1.02
        cx, cy = (fx0 + fx1) / 2, (fy0 + fy1) / 2
        poses[p] = {'frame': [round(cx - side / 2), round(cy - side / 2), round(side)], 'box': [x0, y0, x1 - x0, y1 - y0],
                    'hip': [px, py], 'lean': lean, 'low': AIR.get(p, LOW), 'length': length, 'head': list(HEAD[p]) if p in HEAD else None, 'smoke': smoke}
    rig = {'poses': poses, 'tails': {k: {'aspect': round(t.width / t.height, 4), 'base': round(bx, 4)} for k, (t, bx) in tails.items()},
           'flames': {k: round(v, 4) for k, v in flames.items()}, 'flameHeight': FH, 'flameRel': REL, 'front': FRONT, 'side': SIDE,
           'sinkTail': SINK_TAIL, 'sinkFlame': SINK_FLAME}
    req = lambda n: f"require('../../assets/sudar/{n}.webp')"
    ts = ['// Made by tools/sudar/make.py from design/sudar/masters; don\'t edit. Where each of Sudar\'s layers goes, in a pose\'s 2048 px space.',
          f'export const RIG = {json.dumps(rig, separators=(",", ":"))} as const;',
          'export const POSE_ART = {' + ', '.join(f'{p}: {req(p)}' for p in POSES) + '};',
          'export const FLAME_ART = {' + ', '.join(f'{f}: {req("flame-" + f)}' for f in FLAMES) + '};',
          f"export const TAIL_ART = {{ A: {req('tail-a')}, B: {req('tail-b')} }};",
          '/** The streak-out poses\' smoke, a layer of its own so it can rise. */',
          'export const SMOKE_ART: Partial<Record<keyof typeof POSE_ART, number>> = {' + ', '.join(f'{p}: {req("wisp-" + p)}' for p in SMOKES) + '};',
          'export type Pose = keyof typeof POSE_ART;',
          'export type Flame = keyof typeof FLAME_ART;', '']
    with open(RIG_TS, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write('\n'.join(ts))
    total = sum(os.path.getsize(os.path.join(ASSETS, n)) for n in os.listdir(ASSETS))
    print(f'{len(os.listdir(ASSETS))} pictures, {total // 1024} KB; {RIG_TS}')


if __name__ == '__main__':
    main()
