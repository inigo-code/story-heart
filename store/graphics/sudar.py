"""Sudar on his own, large, on a clear ground, for the Play pictures and the banner: placed from assets/sudar by the
app's own rig (src/ui/sudarRig.ts), so he is the same fox as in the app. Run from the project folder:

    python -I store/graphics/sudar.py read calm 3 store/graphics/screens/sudar-read.webp [flip]
"""
import json, re, sys
from PIL import Image

pose, flame, tails, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
R = json.loads(re.search(r'RIG = (\{.*?\}) as const;', open('src/ui/sudarRig.ts', encoding='utf-8').read(), re.S).group(1))
S, PAD = 0.5, 700  # half the painting's 2048 px, which is the shipped layers' own size
q = R['poses'][pose]
cv = Image.new('RGBA', (round((2048 + 2 * PAD) * S),) * 2)
at = lambda v: (v + PAD) * S


def layer(name, w, h):
    return Image.open(f'assets/sudar/{name}.webp').convert('RGBA').resize((round(w * S), round(h * S)), Image.LANCZOS)


def place(pic, left, top, ox, oy, deg):
    sheet = Image.new('RGBA', cv.size)
    sheet.paste(pic, (round(left), round(top)))
    cv.alpha_composite(sheet.rotate(-deg, Image.BICUBIC, center=(ox, oy)))


hx, hy = q['hip']
lean = q['lean']
fan = R['front'] if lean == 0 else [lean + (o * min(1, max(0, q['low'] - abs(lean)) / 54) if o * lean > 0 else o) for o in R['side']]
for j, a in sorted(enumerate(fan[:tails]), key=lambda z: -abs(z[1] - lean)):
    length = q['length'] * (1 - 0.18 * min(1, abs(a - lean) / 72))
    t = R['tails']['AB'[j % 2 == 0]]
    w = length * t['aspect']
    pic = layer('tail-' + 'ab'[j % 2 == 0], w, length)
    if a >= 0:
        pic = pic.transpose(Image.FLIP_LEFT_RIGHT)
    base = 1 - t['base'] if a >= 0 else t['base']
    place(pic, at(hx - base * w), at(hy - length * (1 - R['sinkTail'])), at(hx), at(hy), a)
bx, by, bw, bh = q['box']
cv.alpha_composite(layer(pose, bw, bh), (round(at(bx)), round(at(by))))
x, y, tilt, sc = q['head']
h = R['flameHeight'] * sc * R['flameRel'][flame]
w = h * R['flames'][flame]
place(layer('flame-' + flame, w, h), at(x - w / 2), at(y - h * (1 - R['sinkFlame'])), at(x), at(y), tilt)
cv = cv.crop(cv.getbbox())
if 'flip' in sys.argv:
    cv = cv.transpose(Image.FLIP_LEFT_RIGHT)
cv.save(out, quality=95, method=6)
print(out, cv.size)
