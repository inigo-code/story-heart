"""Story Heart's badges, drawn flat like a reading programme's badges: a shape for each family, a cream border, a
field of colour with rays, Sudar on it as a sticker (his flame over the border), a ribbon with the number, and the
step shown by the rim's colour, its stars and, from gold, laurels.

    python -I tools/badges/flat.py try <out> days:3 weeks:13 ...   # a few, and a board
    python -I tools/badges/flat.py all <out>                       # everything pack.py needs

Plain Python (Pillow, numpy); the SVG is drawn by render.mjs (resvg, with the app's fonts).
"""
import base64, io, json, math, os, re, subprocess, sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
src = open(os.path.join(HERE, 'badges.py'), encoding='utf-8').read()
ns = {}
exec(src[src.index('FAMILIES = {'):src.index('TURN = ')], ns)
exec('import math\n' + src[src.index('def tier_of'):src.index('def srgb')], ns)
FAMILIES, TIERS, tier_of = ns['FAMILIES'], ns['TIERS'], ns['tier_of']

CX, CY = 120, 106
CREAM, INK = '#FBF6EC', '#1C1712'
# Each family: its shape, its field (the app's colour blocks), its ribbon and the ribbon's type, Sudar's pose and mood.
FAM = {
    'days':   dict(field='#A8401C', ribbon='#FF5A3C', type=INK,   pose=('proud', 'proud')),
    'weeks':  dict(field='#8FE3B5', ribbon='#FF5A3C', type=INK,   pose=('wave', 'joy')),
    'books':  dict(field='#CDB9FF', ribbon='#FF5A3C', type=INK,   pose=('read', 'curious')),
    'heard':  dict(field='#FFB8CB', ribbon='#FF5A3C', type=INK,   pose=('listen', 'calm')),
    'quotes': dict(field='#FFC93C', ribbon='#FF5A3C', type=INK,   pose=('hug', 'love')),
}
# Each step: the rim, its shade (the badge's edge) and its trim (border, stars, laurels).
TIER = {
    'copper': dict(rim='#D9895A', shade='#9C5530', trim=CREAM, stars=1),
    'silver': dict(rim='#C6CED8', shade='#848FA0', trim=CREAM, stars=2),
    'gold':   dict(rim='#FFC23A', shade='#C9860E', trim=CREAM, stars=3),
    'flame':  dict(rim='#FF6B2C', shade='#B53A0C', trim='#FFE07A', stars=4),
    'night':  dict(rim='#2E2520', shade='#120E0B', trim='#FFC93C', stars=5, edge='#FFC93C'),
}


def shade(hex_, k):
    h = hex_.lstrip('#'); r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return '#%02X%02X%02X' % tuple(max(0, min(255, round(v * k))) for v in (r, g, b))


# ---- shapes, each about (CX, CY)

def sun(r_out, r_in, n=22):
    pts = []
    for i in range(n * 2):
        a = math.pi * i / n - math.pi / 2; r = r_out if i % 2 == 0 else r_in
        pts.append((CX + r * math.cos(a), CY + r * math.sin(a)))
    return 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts) + 'Z'


def circle(r):
    return f'M{CX - r},{CY} a{r},{r} 0 1,0 {2 * r},0 a{r},{r} 0 1,0 {-2 * r},0Z'


def shield(s):
    # A crest: a flat top with its corners cut, straight sides, and a point below.
    w, t, b = 92 * s, 96 * s, 112 * s
    return (f'M{CX - w + 14 * s},{CY - t} L{CX + w - 14 * s},{CY - t} Q{CX + w},{CY - t} {CX + w},{CY - t + 14 * s} '
            f'L{CX + w},{CY + 6 * s} C{CX + w},{CY + 58 * s} {CX + 40 * s},{CY + 88 * s} {CX},{CY + b} '
            f'C{CX - 40 * s},{CY + 88 * s} {CX - w},{CY + 58 * s} {CX - w},{CY + 6 * s} L{CX - w},{CY - t + 14 * s} '
            f'Q{CX - w},{CY - t} {CX - w + 14 * s},{CY - t}Z')


def hexagon(r, k=0.16):
    # Pointy at top and bottom, corners rounded.
    p = [(CX + r * math.cos(math.radians(-90 + 60 * i)), CY + r * math.sin(math.radians(-90 + 60 * i))) for i in range(6)]
    d = ''
    for i in range(6):
        a, b, c = p[i - 1], p[i], p[(i + 1) % 6]
        s = (b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k); e = (b[0] + (c[0] - b[0]) * k, b[1] + (c[1] - b[1]) * k)
        d += ('M' if i == 0 else 'L') + f'{s[0]:.2f},{s[1]:.2f} Q{b[0]:.2f},{b[1]:.2f} {e[0]:.2f},{e[1]:.2f} '
    return d + 'Z'


def squircle(h, rr):
    return f'M{CX - h + rr},{CY - h} H{CX + h - rr} Q{CX + h},{CY - h} {CX + h},{CY - h + rr} V{CY + h - rr} Q{CX + h},{CY + h} {CX + h - rr},{CY + h} H{CX - h + rr} Q{CX - h},{CY + h} {CX - h},{CY + h - rr} V{CY - h + rr} Q{CX - h},{CY - h} {CX - h + rr},{CY - h}Z'


def bubble(h, rr):
    # A speech bubble: a rounded square with a tail low on the left.
    tail = f'M{CX + 20},{CY + h - 6} L{CX + 58},{CY + h + 26} L{CX + 58},{CY + h - 6}Z'
    return squircle(h, rr) + ' ' + tail


def outline(fam):
    """The badge's outer shape, its border's shape and its field's shape."""
    if fam == 'days': return sun(101, 91), circle(79), circle(71)
    if fam == 'weeks': return shield(1), shield(0.84), shield(0.76)
    if fam == 'books': return hexagon(104), hexagon(86, 0.18), hexagon(78, 0.2)
    if fam == 'heard': return circle(90), circle(76), circle(68)
    return bubble(88, 30), squircle(74, 22), squircle(67, 18)


def extras(fam, t):
    """What a shape carries beyond its outline: headphones over the hearing badge."""
    if fam != 'heard': return '', ''
    band = f'<path d="M{CX - 97},{CY - 4} A97,104 0 0,1 {CX + 97},{CY - 4}" fill="none" stroke="{t["shade"]}" stroke-width="12" stroke-linecap="round"/><path d="M{CX - 97},{CY - 4} A97,104 0 0,1 {CX + 97},{CY - 4}" fill="none" stroke="{t["rim"]}" stroke-width="5" stroke-linecap="round"/>'
    cups = ''.join(f'<rect x="{CX + sx * 96 - 15}" y="{CY - 22}" width="30" height="58" rx="14" fill="{t["rim"]}" stroke="{t["shade"]}" stroke-width="5"/>' for sx in (-1, 1))
    return band, cups


# ---- Sudar, as a sticker

RIG = json.loads(re.search(r'export const RIG = (\{.*\}) as const', open(os.path.join(ROOT, 'src', 'ui', 'sudarRig.ts'), encoding='utf-8').read()).group(1))
_STICK = {}


def bust(pose, mood):
    """Sudar's head and shoulders from his painted pose and head flame, square, the flame at the top."""
    P = RIG['poses'][pose]; x0, y0, x1, y1 = P['box']; hx, hy, ang, hs = P['head']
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


def sticker(fam, grey=False):
    """Sudar with a cream edge all round, as a sticker is cut, as a data URL."""
    key = (fam, grey)
    if key in _STICK: return _STICK[key]
    b = bust(*FAM[fam]['pose']); S = 900; b = b.resize((S, S), Image.LANCZOS)
    pad = 60; im = Image.new('RGBA', (S + 2 * pad, S + 2 * pad)); im.alpha_composite(b, (pad, pad))
    a = im.split()[3].point(lambda v: 255 if v > 90 else 0)
    edge = a.filter(ImageFilter.MaxFilter(27)).filter(ImageFilter.GaussianBlur(2)).point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.GaussianBlur(1.2))
    out = Image.new('RGBA', im.size, CREAM); out.putalpha(edge); out.alpha_composite(im)
    if grey:
        g = np.asarray(out.convert('L')).astype(np.float32) / 255
        rgb = np.stack([0.62 + 0.30 * g, 0.58 + 0.30 * g, 0.53 + 0.30 * g], -1) * 255
        out = Image.fromarray(np.dstack([rgb.clip(0, 255), np.asarray(out.split()[3])]).astype(np.uint8), 'RGBA')
    buf = io.BytesIO(); out.save(buf, 'PNG')
    _STICK[key] = ('data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), S + 2 * pad)
    return _STICK[key]


# ---- the parts

def rays(n=16):
    out = []
    for i in range(n):
        a0 = 2 * math.pi * i / n; a1 = a0 + math.pi / n
        out.append(f'M{CX},{CY} L{CX + 200 * math.cos(a0):.1f},{CY + 200 * math.sin(a0):.1f} L{CX + 200 * math.cos(a1):.1f},{CY + 200 * math.sin(a1):.1f}Z')
    return ' '.join(out)


def star(x, y, r):
    pts = []
    for i in range(10):
        a = -math.pi / 2 + math.pi * i / 5; rr = r if i % 2 == 0 else r * 0.46
        pts.append(f'{x + rr * math.cos(a):.2f},{y + rr * math.sin(a):.2f}')
    return 'M' + ' L'.join(pts) + 'Z'


def laurel(side, colour):
    """A sprig of leaves up one side of the field, from under the ribbon."""
    out = []; R = 60
    for i in range(6):
        deg = 112 + i * 16; a = math.radians(deg if side < 0 else 180 - deg)
        x, y = CX + R * math.cos(a), CY + 16 + R * math.sin(a)
        rot = math.degrees(a) + (90 if side < 0 else -90) + side * 20
        out.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="5.2" ry="10.5" transform="rotate({rot:.1f} {x:.1f} {y:.1f})" fill="{colour}"/>')
    return ''.join(out)


def ribbon(f, label, blank=False):
    c, dark, deeper = f['ribbon'], shade(f['ribbon'], 0.72), shade(f['ribbon'], 0.5)
    y0, y1, bow = 150, 184, 9
    tails = ''.join(
        f'<path d="M{CX + s * 82},{y0 + 10} L{CX + s * 116},{y0 + 10} L{CX + s * 104},{y0 + 27 + 4} L{CX + s * 116},{y1 + 12} L{CX + s * 82},{y1 + 12}Z" fill="{dark}"/>'
        f'<path d="M{CX + s * 82},{y1 - bow * 0.15} L{CX + s * 82},{y1 + 12} L{CX + s * 96},{y1 - bow * 0.15}Z" fill="{deeper}"/>'
        for s in (-1, 1))
    band = f'<path d="M{CX - 96},{y0 + 2} Q{CX},{y0 - bow * 2} {CX + 96},{y0 + 2} L{CX + 96},{y1} Q{CX},{y1 - bow * 2} {CX - 96},{y1}Z" fill="{c}"/>'
    if blank: return tails + band
    mid = (y0 + y1) / 2 + 1
    size = 30 if len(label) <= 3 else 27
    text = (f'<path id="arc" d="M{CX - 90},{mid + 10} Q{CX},{mid - bow * 2 + 10} {CX + 90},{mid + 10}" fill="none"/>'
            f'<text font-family="Bricolage-Cover" font-size="{size}" fill="{f["type"]}" text-anchor="middle" letter-spacing="0.5">'
            f'<textPath href="#arc" startOffset="50%">{label}</textPath></text>')
    return tails + band + text


def badge_svg(fam, n, tier, grey=False):
    f = dict(FAM[fam]); t = dict(TIER[tier])
    if grey:
        f.update(field='#DCD4C8', ribbon='#B9AFA2', type='#FBF6EC'); t.update(rim='#CFC6B9', shade='#A89E90', trim='#F4EEE4')
    outer, border, field = outline(fam)
    band, cups = extras(fam, t)
    img, side = sticker(fam, grey)
    s = 150  # Sudar's square, in badge units
    sx, sy = CX - s / 2, CY - 88
    stars_n = t['stars']; gap = 19
    stars = ''.join(f'<path d="{star(CX + (i - (stars_n - 1) / 2) * gap, 207 if fam != "weeks" else 203, 8.2)}" fill="{t["trim"]}"/>' for i in range(stars_n))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 240 240">
<defs>
  <clipPath id="field"><path d="{field}"/></clipPath>
  <clipPath id="sudar"><path d="{field}"/><rect x="{CX - 46}" y="0" width="92" height="{CY - 34}"/></clipPath>
</defs>
{band}
<g transform="translate(0 7)"><path d="{outer}" fill="{t['shade']}" stroke="{t['shade']}" stroke-width="6" stroke-linejoin="round"/></g>
<path d="{outer}" fill="{t['rim']}" stroke="{t.get('edge', t['rim'])}" stroke-width="{4 if t.get('edge') else 6}" stroke-linejoin="round"/>
{cups}
<path d="{border}" fill="{t['trim']}"/>
<path d="{field}" fill="{f['field']}"/>
<g clip-path="url(#field)"><path d="{rays()}" fill="#FFFFFF" fill-opacity="0.16"/>
<path d="{field}" fill="none" stroke="{shade(f['field'], 0.8)}" stroke-width="7" stroke-opacity="0.5"/></g>
<g clip-path="url(#sudar)"><image href="{img}" x="{sx:.1f}" y="{sy:.1f}" width="{s:.1f}" height="{s:.1f}"/></g>
{ribbon(f, str(n))}
{stars}
</svg>'''


def back_svg(fam, tier):
    f = dict(FAM[fam]); t = TIER[tier]
    outer, border, field = outline(fam)
    band, cups = extras(fam, t)
    mark = ''.join(f'<rect x="{CX - 30 + i * 7.5:.1f}" y="{CY - 26 + abs(i - 4) * 3.2:.1f}" width="5" height="{30 - abs(i - 4) * 3.2:.1f}" rx="2.5" fill="#FF6B2C"/>' for i in range(9))
    book = (f'<path d="M{CX},{CY + 10} C{CX - 20},{CY - 1} {CX - 44},{CY - 3} {CX - 62},{CY + 1} V{CY + 42} C{CX - 44},{CY + 38} {CX - 20},{CY + 40} {CX},{CY + 52} '
            f'C{CX + 20},{CY + 40} {CX + 44},{CY + 38} {CX + 62},{CY + 42} V{CY + 1} C{CX + 44},{CY - 3} {CX + 20},{CY - 1} {CX},{CY + 10}Z" fill="{CREAM}"/>'
            f'<path d="M{CX},{CY + 10} V{CY + 52}" stroke="{shade(f["field"], 0.6)}" stroke-width="2"/>')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
<defs><clipPath id="field"><path d="{field}"/></clipPath></defs>
{band}
<g transform="translate(0 7)"><path d="{outer}" fill="{t['shade']}" stroke="{t['shade']}" stroke-width="6" stroke-linejoin="round"/></g>
<path d="{outer}" fill="{t['rim']}" stroke="{t.get('edge', t['rim'])}" stroke-width="{4 if t.get('edge') else 6}" stroke-linejoin="round"/>
{cups}
<path d="{border}" fill="{t['trim']}"/>
<path d="{field}" fill="{shade(f['field'], 0.82)}"/>
<g clip-path="url(#field)"><path d="{rays(24)}" fill="#FFFFFF" fill-opacity="0.10"/></g>
<g transform="translate(0 -14)">{mark}{book}</g>
<g transform="translate(240 0) scale(-1 1)">{ribbon(f, '', blank=True)}</g>
</svg>'''


def glint_svg(fam):
    outer, _, _ = outline(fam)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
<defs><clipPath id="c"><path d="{outer}"/></clipPath>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0.30" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.42" stop-color="#FFFFFF" stop-opacity="0.55"/>
<stop offset="0.47" stop-color="#FFFFFF" stop-opacity="0.15"/><stop offset="0.53" stop-color="#FFFFFF" stop-opacity="0.4"/><stop offset="0.62" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient></defs>
<g clip-path="url(#c)"><rect width="240" height="240" fill="url(#g)"/></g></svg>'''


# ---- drawing

def render(jobs, tmp):
    path = os.path.join(tmp, 'jobs.json'); json.dump(jobs, open(path, 'w'))
    subprocess.run(['node', os.path.join(HERE, 'render.mjs'), path], check=True, cwd=ROOT)


def draw(out, items, size):
    tmp = os.path.join(out, 'svg'); os.makedirs(tmp, exist_ok=True); jobs = []
    for name, svg in items:
        p = os.path.join(tmp, name + '.svg'); open(p, 'w', encoding='utf-8').write(svg)
        jobs.append({'svg': p, 'out': os.path.join(tmp, name + '.png'), 'width': size})
    render(jobs, tmp)
    for name, _ in items:
        Image.open(os.path.join(tmp, name + '.png')).save(os.path.join(out, name + '.webp'), quality=88, method=6)


if __name__ == '__main__':
    mode, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
    if mode == 'try':
        items = []
        for a in sys.argv[3:]:
            grey = a.startswith('cast-'); fam, n = a.replace('cast-', '').split(':'); n = int(n)
            items.append((f'{fam}-{n}' + ('-cast' if grey else ''), badge_svg(fam, n, tier_of(fam, n), grey)))
        draw(out, items, 480)
    elif mode == 'all':
        items = []
        for fam, xs in FAMILIES.items():
            for n in xs:
                items += [(f'{fam}-{n}', badge_svg(fam, n, tier_of(fam, n))), (f'{fam}-{n}-cast', badge_svg(fam, n, tier_of(fam, n), True))]
            for t in sorted({tier_of(fam, n) for n in xs}):
                items.append((f'back-{fam}-{t}', back_svg(fam, t)))
            items.append((f'glint-{fam}', glint_svg(fam)))
        draw(out, items, 480)
