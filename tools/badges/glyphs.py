"""The badges' numerals and quote mark, as outlines from the app's own Newsreader Display (OFL), for badges.py.

    python -I tools/badges/glyphs.py      writes tools/badges/glyphs.json (needs fontTools)
"""
import json, os
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, '..', '..', 'assets', 'fonts', 'Newsreader-Display.ttf')
CHARS = '0123456789\u201c'

class Rings(BasePen):
    def __init__(self, gs):
        super().__init__(gs); self.rings = []; self.cur = []
    def _moveTo(self, p): self.cur = [p]
    def _lineTo(self, p): self.cur.append(p)
    def _curveToOne(self, a, b, c):
        s = self.cur[-1]
        for i in range(1, 13):
            t = i / 12; u = 1 - t
            self.cur.append(tuple(u**3 * s[k] + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t**3 * c[k] for k in (0, 1)))
    def _qCurveToOne(self, a, b):
        s = self.cur[-1]
        for i in range(1, 11):
            t = i / 10; u = 1 - t
            self.cur.append(tuple(u * u * s[k] + 2 * u * t * a[k] + t * t * b[k] for k in (0, 1)))
    def _closePath(self):
        if len(self.cur) > 2: self.rings.append(self.cur)
        self.cur = []
    _endPath = _closePath

f = TTFont(FONT); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
out = {'upm': upm, 'capHeight': getattr(f['OS/2'], 'sCapHeight', 0), 'glyphs': {}}
for ch in CHARS:
    name = cmap[ord(ch)]; p = Rings(gs); gs[name].draw(p)
    out['glyphs'][ch] = {'advance': gs[name].width, 'rings': [[(round(x, 1), round(y, 1)) for x, y in r] for r in p.rings]}
json.dump(out, open(os.path.join(HERE, 'glyphs.json'), 'w'), separators=(',', ':'))
print('glyphs.json:', len(CHARS), 'glyphs, upm', upm)
