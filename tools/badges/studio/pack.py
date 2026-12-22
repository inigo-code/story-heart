"""Puts the studio's pictures in assets/badges and writes src/ui/badgeArt.ts.

    node tools/badges/studio/render.mjs <out> all 384 128
    python -I tools/badges/studio/pack.py <out>

A badge not yet won is the same object in unglazed clay, made here from its picture. The light that moves over a badge
as it tilts is a slanted band in the shape of its family's plate.
"""
import os, sys
from PIL import Image, ImageChops, ImageEnhance, ImageFilter, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..', '..')
STEPS = ('copper', 'silver', 'gold', 'flame', 'night')
RANK = {
    'days': {3: 0, 7: 0, 14: 1, 30: 1, 50: 2, 100: 2, 200: 3, 365: 3, 500: 4, 1000: 4},
    'weeks': {2: 0, 4: 1, 8: 1, 13: 2, 26: 3, 52: 4},
    'books': {1: 0, 5: 1, 10: 1, 25: 2, 50: 3, 100: 4},
    'heard': {1: 0, 10: 1, 25: 2, 50: 3, 100: 4},
    'quotes': {1: 0, 10: 1, 25: 2, 50: 3, 100: 4},
    'special': {n: 2 for n in range(1, 9)},
}
# The surprises' pictures, in growth.ts's order.
SPECIAL = {1: 'long', 2: 'friends', 3: 'again', 4: 'two', 5: 'critic', 6: 'thick', 7: 'young', 8: 'goal'}

inp = sys.argv[1]; out = os.path.join(ROOT, 'assets', 'badges'); os.makedirs(out, exist_ok=True)
pic = lambda n: Image.open(os.path.join(inp, n + '.png')).convert('RGBA')
src = lambda fa, n: f'special-{SPECIAL[n]}' if fa == 'special' else f'{fa}-{n}'
made = {}


def keep(im, name, q):
    im.save(os.path.join(out, name), 'WEBP', quality=q, method=6, alpha_quality=92); made[name] = 1


def clay(im):
    im = im.resize((288, 288), Image.LANCZOS); a = im.getchannel('A')
    g = ImageOps.autocontrast(ImageOps.grayscale(im.convert('RGB')), cutoff=1, mask=a.point(lambda v: 255 if v > 200 else 0))
    g = g.point(lambda v: int(96 + v * 0.42))
    r = ImageOps.colorize(g, (62, 54, 46), (250, 242, 230), mid=(158, 146, 132)).convert('RGBA'); r.putalpha(a)
    return r


def glint(back):
    a = back.resize((256, 256), Image.LANCZOS).getchannel('A').point(lambda v: 255 if v > 210 else 0).filter(ImageFilter.GaussianBlur(1.2))
    band = Image.new('L', (256, 256)); px = band.load()
    for y in range(256):
        for x in range(256):
            d = (x + y * 0.55) / 256
            px[x, y] = int(150 * max(0, 1 - abs(d - 0.62) / 0.15) ** 1.4 + 90 * max(0, 1 - abs(d - 0.9) / 0.05) ** 1.4)
    im = Image.new('RGBA', (256, 256), (255, 250, 238, 0)); im.putalpha(ImageChops.multiply(a, band))
    return im


for fa, xs in RANK.items():
    for n in xs:
        im = pic(src(fa, n)); keep(im, f'{fa}-{n}.webp', 88); keep(clay(im), f'{fa}-{n}-cast.webp', 80)
    for s in sorted(set(xs.values())): keep(pic(f'back-{fa}-{STEPS[s]}'), f'back-{fa}-{STEPS[s]}.webp', 86)
    keep(glint(pic(f'back-{fa}-gold')), f'glint-{fa}.webp', 80)
for f in os.listdir(out):
    if f not in made: os.remove(os.path.join(out, f))

req = lambda n: f"require('../../assets/badges/{n}')"
table = lambda doc, name, f: ['', f'/** {doc} */', f'export const {name}: Record<Family, Record<number, number>> = {{'] + [f'  {fa}: {{ ' + ', '.join(f'{n}: {req(f(fa, n))}' for n in xs) + ' },' for fa, xs in RANK.items()] + ['};']
lines = ["// Written by tools/badges/studio/pack.py: the badges' pictures. Don't edit by hand.", "import type { Family } from '@/lib/growth';"]
lines += table('Each badge, by family and number.', 'BADGE_ART', lambda fa, n: f'{fa}-{n}.webp')
lines += table('Each badge in clay, still to be won.', 'BADGE_CAST', lambda fa, n: f'{fa}-{n}-cast.webp')
lines += table("Each badge's back, seen as it turns.", 'BADGE_BACK', lambda fa, n: f'back-{fa}-{STEPS[RANK[fa][n]]}.webp')
lines += ['', "/** The light that moves over a badge as it tilts, in each family's shape. */", 'export const BADGE_GLINT: Record<Family, number> = { ' + ', '.join(f'{fa}: {req(f"glint-{fa}.webp")}' for fa in RANK) + ' };', '']
open(os.path.join(ROOT, 'src', 'ui', 'badgeArt.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
print(len(made), 'pictures,', sum(os.path.getsize(os.path.join(out, n)) for n in made) // 1024, 'KB')
