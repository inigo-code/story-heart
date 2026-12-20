"""Reads Tamil out of a PDF whose joined letters lost their codes.

StoryWeaver's PDFs draw Tamil with Noto Sans Tamil, but a joined letter (a consonant with its pulli, u, uu or i, or a vowel
sign in its own shape) has no code in the file: copied out, it comes as a box. The shapes themselves are whole, so each is
drawn and matched with the same font's own letters (assets/fonts), whose joining rules say which letters they stand for.
Then the signs written before their consonant (ெ ே ை) are put after it, as Unicode keeps them."""
import io
import re
import unicodedata
from pathlib import Path

import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw

FONTS = Path(__file__).resolve().parents[2] / "assets" / "fonts"
S = 64


def shape(font, name):
    """A letter drawn small, as a grid of ink and no ink."""
    gs = font.getGlyphSet()
    pen = DecomposingRecordingPen(gs)
    gs[name].draw(pen)
    em = font["head"].unitsPerEm
    outlines, cur = [], []

    def curve(a, b, c):
        return [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]) for t in (0.25, 0.5, 0.75, 1)]

    def cubic(a, b, c, d):
        return [tuple((1 - t) ** 3 * a[k] + 3 * t * (1 - t) ** 2 * b[k] + 3 * t * t * (1 - t) * c[k] + t ** 3 * d[k] for k in (0, 1)) for t in (0.25, 0.5, 0.75, 1)]

    for op, a in pen.value:
        if op == "moveTo":
            cur = [a[0]]
        elif op == "lineTo":
            cur.append(a[0])
        elif op == "curveTo":
            cur += cubic(cur[-1], *a)
        elif op == "qCurveTo":
            pts = list(a)
            if pts[-1] is None:
                pts = pts[:-1]
                cur = [((pts[-1][0] + pts[0][0]) / 2, (pts[-1][1] + pts[0][1]) / 2)]
                pts.append(cur[0])
            for i in range(len(pts) - 1):
                c = pts[i]
                e = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                cur += curve(cur[-1], c, e)
        elif op in ("closePath", "endPath") and len(cur) > 2:
            outlines.append(cur)
    im = np.zeros((S * 2, S * 3), bool)
    for c in outlines:
        one = Image.new("1", (S * 3, S * 2))
        ImageDraw.Draw(one).polygon([(x / em * S + S / 2, S * 1.4 - y / em * S) for x, y in c], fill=1)
        im ^= np.array(one)
    return im


def letters(font):
    """Every letter shape of a font and the letters it stands for, from its character map and joining rules."""
    known = {v: chr(k) for k, v in font.getBestCmap().items()}
    for _ in range(3):
        for look in font["GSUB"].table.LookupList.Lookup:
            for st in look.SubTable:
                st = getattr(st, "ExtSubTable", st)
                if st.LookupType == 4:
                    for first, ligs in st.ligatures.items():
                        for lig in ligs:
                            parts = [first] + lig.Component
                            if all(p in known for p in parts) and lig.LigGlyph not in known:
                                known[lig.LigGlyph] = "".join(known[p] for p in parts)
                elif st.LookupType == 1:
                    for a, b in st.mapping.items():
                        if a in known and b not in known:
                            known[b] = known[a]
    return known


_ref = None


def reference():
    global _ref
    if _ref is None:
        _ref = []
        for name in ("NotoSansTamil-Regular", "NotoSansTamil-Bold"):
            font = TTFont(FONTS / f"{name}.ttf")
            for glyph, text in letters(font).items():
                tamil = any("\u0b80" <= c <= "\u0bff" for c in text)
                # Not its numerals and signs of account, nor the au length mark, the twin of ள.
                if tamil and not any("\u0be6" <= c <= "\u0bfa" for c in text) and text != "ௗ":
                    _ref.append((shape(font, glyph), text))
    return _ref


_read = {}


def glyph_names(doc, page):
    """For each Tamil font on a page: its glyph numbers, each with how sure the match is and the letters."""
    out = {}
    for x in page.get_fonts():
        if "Tamil" not in x[3]:
            continue
        key = (doc.name, x[0])
        if key not in _read:
            font = TTFont(io.BytesIO(doc.extract_font(x[0])[3]))
            found = {}
            for i, name in enumerate(font.getGlyphOrder()):
                if i == 0:
                    continue
                a = shape(font, name)
                if a.any():
                    found[i] = max((float((a & r).sum() / (a | r).sum()), k) for r, k in reference())
            _read[key] = found
        out[x[3].split("+")[-1]] = _read[key]
    return out


CONS = "[க-ஹ]"


def in_order(s):
    s = re.sub(f"([ெேை])({CONS}்ஷ|{CONS})", r"\2\1", s)
    return unicodedata.normalize("NFC", s)
