"""Story Heart's badges as metal shields in laurel wreaths (Inigo's reference, 2026-12-18: silver, gold and bronze
award shields with a faceted star): a bevelled shield with a darker metal face, a faceted emblem for each family (a
flame for days in a row, a star for weeks, an open book, headphones, quote marks), the number below it, a laurel of
leaves lit on one side of their vein, and glints of light. The step is the metal: bronze, silver, gold, fire (orange
metal with gold), night (blackened with gold).

    python -I tools/badges/shield.py try <out> days:3 weeks:13 ...   # a few
    python -I tools/badges/shield.py all <out>                       # everything pack.py needs

Plain Python; the SVG is drawn by render.mjs (resvg, with the app's fonts). Shares draw() and the lists with flat.py.
"""
import math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import flat  # noqa: E402
from flat import FAMILIES, tier_of  # noqa: E402

CX, CY = 120, 118
# Each metal: highlight, light, mid, dark, and its face's top and foot.
METAL = {
    'bronze': ('#FFE6CC', '#EDB083', '#B9723F', '#5E2C12', '#6E4128', '#2A1208'),
    'silver': ('#FFFFFF', '#E9ECF0', '#A8AFB9', '#4E555F', '#6E7580', '#262A30'),
    'gold':   ('#FFF8D2', '#F7D77E', '#C9952C', '#5E3E08', '#7E5E22', '#2E1E04'),
    'fire':   ('#FFE9CC', '#FFB878', '#E8672A', '#7A2406', '#A8441C', '#3A1004'),
    'night':  ('#A39D95', '#5E5852', '#2C2824', '#0E0C0B', '#2E2A26', '#0C0A09'),
    'cast':   ('#F2EFEA', '#DAD5CD', '#B9B2A8', '#8E877C', '#C8C2B8', '#9C958A'),
}
# Each step: the shield's metal, the laurel's and the emblem's.
STEP = {'copper': ('bronze',) * 3, 'silver': ('silver',) * 3, 'gold': ('gold',) * 3,
        'flame': ('fire', 'gold', 'gold'), 'night': ('night', 'gold', 'gold')}


def grads(name, m):
    hi, lt, md, dk, f0, f1 = METAL[m]
    # The rim: polished, light falling from the top left with a dark band across, as a chrome bevel shows.
    return f'''
<linearGradient id="{name}rim" x1="0.1" y1="0" x2="0.9" y2="1">
  <stop offset="0" stop-color="{hi}"/><stop offset="0.28" stop-color="{lt}"/><stop offset="0.5" stop-color="{dk}"/>
  <stop offset="0.66" stop-color="{lt}"/><stop offset="0.82" stop-color="{md}"/><stop offset="1" stop-color="{dk}"/></linearGradient>
<linearGradient id="{name}face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{f0}"/><stop offset="1" stop-color="{f1}"/></linearGradient>
<linearGradient id="{name}lt" gradientUnits="userSpaceOnUse" x1="40" y1="30" x2="200" y2="220"><stop offset="0" stop-color="{hi}"/><stop offset="0.55" stop-color="{lt}"/><stop offset="1" stop-color="{md}"/></linearGradient>
<linearGradient id="{name}dk" gradientUnits="userSpaceOnUse" x1="40" y1="30" x2="200" y2="220"><stop offset="0" stop-color="{md}"/><stop offset="0.6" stop-color="{dk}"/><stop offset="1" stop-color="{dk}"/></linearGradient>
<linearGradient id="{name}text" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{hi}"/><stop offset="1" stop-color="{lt}"/></linearGradient>'''


def shield(s=1.0):
    def P(x, y): return f'{CX + (x - CX) * s:.2f},{CY + (y - CY) * s:.2f}'
    return (f'M{P(58, 62)} Q{P(90, 54)} {P(120, 46)} Q{P(150, 54)} {P(182, 62)} L{P(182, 118)} '
            f'C{P(182, 162)} {P(156, 188)} {P(120, 210)} C{P(84, 188)} {P(58, 162)} {P(58, 118)} Z')


def leaf(x, y, ang, L, W):
    """A pointed leaf from (x, y) along `ang`: its two halves either side of the vein."""
    a = math.radians(ang); ux, uy = math.cos(a), math.sin(a); nx, ny = -uy, ux
    tx, ty = x + ux * L, y + uy * L
    c1 = (x + ux * L * 0.45 + nx * W, y + uy * L * 0.45 + ny * W)
    c2 = (x + ux * L * 0.45 - nx * W, y + uy * L * 0.45 - ny * W)
    h1 = f'M{x:.2f},{y:.2f} Q{c1[0]:.2f},{c1[1]:.2f} {tx:.2f},{ty:.2f} Z'
    h2 = f'M{x:.2f},{y:.2f} Q{c2[0]:.2f},{c2[1]:.2f} {tx:.2f},{ty:.2f} Z'
    return h1, h2


def laurel(name, mirror=False):
    """Two branches rising round the shield from a knot below it, each with leaves in pairs, smaller toward the tip."""
    out_l, out_d, stems = [], [], []
    R, cx, cy = 94, CX, CY + 2
    for side in (-1, 1):
        a0, a1 = 98, 236  # degrees round the centre, from the foot up to the top
        pts = []
        for i in range(41):
            a = math.radians(a0 + (a1 - a0) * i / 40)
            r = R * (1 - 0.06 * (i / 40) ** 2)
            # The left branch runs up the left; the right is its mirror.
            pts.append((cx - side * r * math.cos(a), cy + r * math.sin(a)))
        stems.append('M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts))
        for j in range(9):
            t = 0.08 + j * 0.105
            k = min(40, int(t * 40)); x, y = pts[k]; x2, y2 = pts[min(40, k + 1)]
            ang = math.degrees(math.atan2(y2 - y, x2 - x))
            size = 1 - 0.45 * t
            for o in (-1, 1):
                h1, h2 = leaf(x, y, ang + o * 36, 30 * size, 9.5 * size)
                # The half toward the light is lit.
                (out_l if (o == 1) == (side == -1) else out_d).append(h1)
                (out_d if (o == 1) == (side == -1) else out_l).append(h2)
        tx, ty = pts[-1]; x2, y2 = pts[-2]
        ang = math.degrees(math.atan2(ty - y2, tx - x2))
        h1, h2 = leaf(tx, ty, ang, 20, 6)
        out_l.append(h1); out_d.append(h2)
    knot = f'<path d="M{CX - 12},{CY + 92} Q{CX},{CY + 86} {CX + 12},{CY + 92} L{CX + 9},{CY + 101} Q{CX},{CY + 96} {CX - 9},{CY + 101}Z" fill="url(#{name}lt)" stroke="url(#{name}dk)" stroke-width="1.2"/>'
    g = (f'<g fill="none" stroke="url(#{name}dk)" stroke-width="3.2" stroke-linecap="round"><path d="{stems[0]}"/><path d="{stems[1]}"/></g>'
         f'<path d="{" ".join(out_d)}" fill="url(#{name}dk)"/><path d="{" ".join(out_l)}" fill="url(#{name}lt)"/>{knot}')
    return f'<g transform="translate(240 0) scale(-1 1)">{g}</g>' if mirror else g


# ---- the emblems, centred on (CX, EY), lit from the top left: the left facet light, the right dark

EY = 104


def facets(d, name, split='v'):
    clip = (f'<rect x="0" y="0" width="{CX}" height="240"/>' if split == 'v' else f'<polygon points="0,0 240,0 0,240"/>')
    cid = f'{name}em{split}'
    return (f'<defs><clipPath id="{cid}">{clip}</clipPath></defs>'
            f'<g transform="translate(1.5 2.5)" opacity="0.45"><path d="{d}" fill="#000000"/></g>'
            f'<path d="{d}" fill="url(#{name}dk)"/><path d="{d}" fill="url(#{name}lt)" clip-path="url(#{cid})"/>'
            f'<path d="{d}" fill="none" stroke="url(#{name}lt)" stroke-width="0.9" stroke-opacity="0.8"/>')


def star_emblem(name, r=31):
    # Five points, each in two facets from the centre: the light one and the dark one.
    lt, dk = [], []
    pts = []
    for i in range(10):
        a = -math.pi / 2 + math.pi * i / 5; rr = r if i % 2 == 0 else r * 0.44
        pts.append((CX + rr * math.cos(a), EY + rr * math.sin(a)))
    for i in range(10):
        p, q = pts[i], pts[(i + 1) % 10]
        tri = f'M{CX},{EY} L{p[0]:.2f},{p[1]:.2f} L{q[0]:.2f},{q[1]:.2f}Z'
        (lt if i % 2 == 0 else dk).append(tri)
    whole = 'M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in pts) + 'Z'
    return (f'<g transform="translate(1.5 2.5)" opacity="0.45"><path d="{whole}" fill="#000000"/></g>'
            f'<path d="{" ".join(dk)}" fill="url(#{name}dk)"/><path d="{" ".join(lt)}" fill="url(#{name}lt)"/>')


def emblem(fam, name):
    if fam == 'weeks':
        return star_emblem(name)
    if fam == 'days':
        # A flame of three tongues, the tallest leaning a little, and its bright heart.
        d = (f'M{CX + 2},{EY - 38} C{CX + 8},{EY - 24} {CX + 18},{EY - 20} {CX + 20},{EY - 30} C{CX + 30},{EY - 16} {CX + 28},{EY - 2} {CX + 26},{EY + 10} '
             f'C{CX + 24},{EY + 26} {CX + 12},{EY + 33} {CX},{EY + 33} C{CX - 15},{EY + 33} {CX - 27},{EY + 23} {CX - 27},{EY + 8} '
             f'C{CX - 27},{EY - 4} {CX - 22},{EY - 12} {CX - 18},{EY - 24} C{CX - 14},{EY - 14} {CX - 10},{EY - 10} {CX - 6},{EY - 10} '
             f'C{CX - 9},{EY - 22} {CX - 5},{EY - 30} {CX + 2},{EY - 38}Z')
        core = (f'M{CX},{EY + 28} C{CX + 10},{EY + 28} {CX + 15},{EY + 20} {CX + 15},{EY + 12} C{CX + 15},{EY + 2} {CX + 8},{EY - 3} {CX + 4},{EY - 12} '
                f'C{CX + 1},{EY - 3} {CX - 6},{EY + 2} {CX - 11},{EY + 9} C{CX - 15},{EY + 17} {CX - 10},{EY + 28} {CX},{EY + 28}Z')
        return facets(d, name) + f'<path d="{core}" fill="url(#{name}text)" opacity="0.92"/>'
    if fam == 'books':
        d = (f'M{CX},{EY - 12} C{CX - 10},{EY - 22} {CX - 24},{EY - 24} {CX - 36},{EY - 20} L{CX - 36},{EY + 22} C{CX - 24},{EY + 18} {CX - 10},{EY + 20} {CX},{EY + 28} '
             f'C{CX + 10},{EY + 20} {CX + 24},{EY + 18} {CX + 36},{EY + 22} L{CX + 36},{EY - 20} C{CX + 24},{EY - 24} {CX + 10},{EY - 22} {CX},{EY - 12}Z')
        lines = ''.join(f'<path d="M{CX + s * 8},{EY - 4 + i * 9} C{CX + s * 16},{EY - 8 + i * 9} {CX + s * 22},{EY - 8 + i * 9} {CX + s * 29},{EY - 7 + i * 9}" fill="none" stroke="url(#{name}dk)" stroke-width="2.2" stroke-linecap="round" opacity="0.7"/>' for s in (-1, 1) for i in range(3))
        return facets(d, name) + lines + f'<path d="M{CX},{EY - 12} L{CX},{EY + 28}" stroke="url(#{name}dk)" stroke-width="2"/>'
    if fam == 'heard':
        band = (f'M{CX - 30},{EY + 8} L{CX - 30},{EY + 2} A30,32 0 0,1 {CX + 30},{EY + 2} L{CX + 30},{EY + 8} L{CX + 22},{EY + 8} L{CX + 22},{EY + 2} '
                f'A22,24 0 0,0 {CX - 22},{EY + 2} L{CX - 22},{EY + 8}Z')
        cups = ''.join(f'M{CX + s * 34},{EY + 2} L{CX + s * 34},{EY + 30} Q{CX + s * 34},{EY + 34} {CX + s * 30},{EY + 34} L{CX + s * 20},{EY + 34} '
                       f'Q{CX + s * 16},{EY + 34} {CX + s * 16},{EY + 30} L{CX + s * 16},{EY + 6} Q{CX + s * 16},{EY + 2} {CX + s * 20},{EY + 2}Z ' for s in (-1, 1))
        return facets(band + ' ' + cups, name)
    # quotes: two marks, each a round with a tail curling up to the right
    y = EY + 12
    d = ''.join(f'M{x + 10},{y - 2} A13,13 0 1,1 {x - 12},{y - 6} C{x - 12},{y - 22} {x - 2},{y - 32} {x + 12},{y - 34} L{x + 13},{y - 28} '
                f'C{x + 4},{y - 26} {x - 1},{y - 20} {x},{y - 14} A13,13 0 0,1 {x + 10},{y - 2}Z ' for x in (CX - 16, CX + 18))
    return facets(d, name, 'd')


def glint(x, y, r, colour):
    """A star of light: four thin rays and a soft glow."""
    rays = f'M{x},{y - r} Q{x + r * 0.09},{y - r * 0.09} {x + r},{y} Q{x + r * 0.09},{y + r * 0.09} {x},{y + r} Q{x - r * 0.09},{y + r * 0.09} {x - r},{y} Q{x - r * 0.09},{y - r * 0.09} {x},{y - r}Z'
    return (f'<circle cx="{x}" cy="{y}" r="{r * 0.7}" fill="url(#glow)"/>'
            f'<path d="{rays}" fill="#FFFFFF"/><circle cx="{x}" cy="{y}" r="{r * 0.12}" fill="#FFFFFF"/>')


def badge_svg(fam, n, tier, grey=False, plain=False):
    """A badge; `plain` for a row's small one: no number (it can't be read at that size) and the emblem larger, centred
    on the shield (design review FINDING-026)."""
    rim, lau, emb = ('cast',) * 3 if grey else STEP[tier]
    defs = grads('r', rim) + grads('l', lau) + grads('e', emb)
    glow = METAL[emb][0]
    label = str(n)
    size = 30 if len(label) <= 2 else 27 if len(label) == 3 else 23
    face_hi = 'r'
    sparkle = '' if grey or plain else (glint(184, 58, 15, glow) + glint(64, 70, 9, glow) + glint(96, 198, 8, glow))
    mark = f'translate({CX} {EY + 14}) scale(1.42) translate({-CX} {-EY})' if plain else f'translate({CX} {EY}) scale(1.22) translate({-CX} {-EY})'
    number = '' if plain else (f'<text x="{CX + 1}" y="{173 + 1.5}" font-family="Inter-Display" font-size="{size}" text-anchor="middle" fill="#000000" fill-opacity="0.45" letter-spacing="0.5">{label}</text>'
                                f'<text x="{CX}" y="173" font-family="Inter-Display" font-size="{size}" text-anchor="middle" fill="url(#etext)" letter-spacing="0.5">{label}</text>')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
<defs>{defs}
<radialGradient id="glow"><stop offset="0" stop-color="{glow}" stop-opacity="0.95"/><stop offset="1" stop-color="{glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0.15" stop-color="#FFFFFF" stop-opacity="0.22"/><stop offset="0.42" stop-color="#FFFFFF" stop-opacity="0.05"/><stop offset="0.43" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
<clipPath id="faceclip"><path d="{shield(0.86)}"/></clipPath>
</defs>
{laurel('l')}
<g transform="translate(0 4)" opacity="0.35"><path d="{shield()}" fill="#000000"/></g>
<path d="{shield()}" fill="url(#{face_hi}rim)"/>
<path d="{shield(0.93)}" fill="url(#rdk)" opacity="0.55"/>
<path d="{shield(0.86)}" fill="url(#rface)"/>
<path d="{shield(0.86)}" fill="url(#sheen)"/>
<path d="{shield(0.86)}" fill="none" stroke="url(#rlt)" stroke-width="1.2" stroke-opacity="0.7"/>
<g transform="{mark}">{emblem(fam, 'e')}</g>
{number}
{sparkle}
</svg>'''


def back_svg(fam, tier):
    rim, lau, emb = STEP[tier]
    defs = grads('r', rim) + grads('l', lau) + grads('e', emb)
    # The app's mark on the back: an open book with sound bars rising from it, struck in the emblem's metal.
    bars = ''.join(f'<rect x="{CX - 22 + i * 5.6:.1f}" y="{EY - 18 + abs(i - 4) * 2.6:.1f}" width="3.8" height="{24 - abs(i - 4) * 2.6:.1f}" rx="1.9" fill="url(#elt)"/>' for i in range(9))
    book = (f'M{CX},{EY + 10} C{CX - 14},{EY + 2} {CX - 30},{EY + 1} {CX - 42},{EY + 4} V{CX - 120 + EY + 36} C{CX - 30},{EY + 33} {CX - 14},{EY + 34} {CX},{EY + 42} '
            f'C{CX + 14},{EY + 34} {CX + 30},{EY + 33} {CX + 42},{EY + 36} V{EY + 4} C{CX + 30},{EY + 1} {CX + 14},{EY + 2} {CX},{EY + 10}Z')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
<defs>{defs}<clipPath id="eemv"><rect x="0" y="0" width="{CX}" height="240"/></clipPath></defs>
{laurel('l', mirror=True)}
<g transform="translate(0 4)" opacity="0.35"><path d="{shield()}" fill="#000000"/></g>
<path d="{shield()}" fill="url(#rrim)"/>
<path d="{shield(0.93)}" fill="url(#rdk)" opacity="0.55"/>
<path d="{shield(0.86)}" fill="url(#rface)"/>
<g transform="translate(0 10)">{bars}<path d="{book}" fill="url(#edk)"/><path d="{book}" fill="url(#elt)" clip-path="url(#eemv)"/></g>
</svg>'''


def glint_svg():
    lau = laurel('x')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0.30" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.42" stop-color="#FFFFFF" stop-opacity="0.6"/>
<stop offset="0.47" stop-color="#FFFFFF" stop-opacity="0.15"/><stop offset="0.53" stop-color="#FFFFFF" stop-opacity="0.45"/><stop offset="0.62" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
<mask id="m"><rect width="240" height="240" fill="#000000"/><g fill="#FFFFFF" stroke="#FFFFFF">{lau.replace('url(#xdk)', '#FFFFFF').replace('url(#xlt)', '#FFFFFF')}<path d="{shield()}"/></g></mask></defs>
<rect width="240" height="240" fill="url(#g)" mask="url(#m)"/></svg>'''


if __name__ == '__main__':
    mode, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
    if mode == 'try':
        items = []
        for a in sys.argv[3:]:
            grey = a.startswith('cast-'); fam, n = a.replace('cast-', '').split(':'); n = int(n)
            items.append((f'{fam}-{n}' + ('-cast' if grey else ''), badge_svg(fam, n, tier_of(fam, n), grey)))
        flat.draw(out, items, 480)
    elif mode == 'all':
        items = []
        for fam, xs in FAMILIES.items():
            for n in xs:
                items += [(f'{fam}-{n}', badge_svg(fam, n, tier_of(fam, n))), (f'{fam}-{n}-cast', badge_svg(fam, n, tier_of(fam, n), True))]
            for t in sorted({tier_of(fam, n) for n in xs}):
                items.append((f'back-{fam}-{t}', back_svg(fam, t)))
            items.append((f'glint-{fam}', glint_svg()))
        flat.draw(out, items, 480)
        # The rows' small ones, one for each family and step, and greyed.
        small = []
        for fam, xs in FAMILIES.items():
            for t in sorted({tier_of(fam, n) for n in xs}):
                small.append((f'plain-{fam}-{t}', badge_svg(fam, xs[0], t, plain=True)))
            small.append((f'plain-{fam}-cast', badge_svg(fam, xs[0], tier_of(fam, xs[0]), True, plain=True)))
        flat.draw(out, small, 240)
