"""Cut static font files from the bundled variable fonts (React Native can't set a variable font's axes).

Run from the project root:  python -I tools/fonts/make_fonts.py  (needs fonttools)
Reads assets/fonts/source/*.ttf (Google Fonts' variable files, OFL; licences beside them), writes assets/fonts/*.ttf.
The file name is the font family used in code (`F` in src/ui/theme.ts). After a change, add the file to app.json's
expo-font list: a font change needs a native build.
"""
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets/fonts/source"
OUT = ROOT / "assets/fonts"

# Every axis is pinned, so each file comes out fully static (an axis left free stays variable, and Android then draws
# it at the axis's default).
CUTS = {
    "newsreader.ttf": {
        # Page titles ("Home", "Library"): the display optical size, bold, as Apple Books sets its titles.
        "Newsreader-Display": {"wght": 700, "opsz": 72},
        # Section heads and a book's title on its page.
        "Newsreader-Title": {"wght": 700, "opsz": 28},
        # Reading text and quotes.
        "Newsreader-Regular": {"wght": 400, "opsz": 16},
    },
    "newsreader_italic.ttf": {"Newsreader-Italic": {"wght": 400, "opsz": 16}},
    # The interface.
    "inter.ttf": {
        "Inter-Regular": {"wght": 400, "opsz": 14},
        "Inter-Medium": {"wght": 500, "opsz": 14},
        "Inter-SemiBold": {"wght": 600, "opsz": 14},
        "Inter-Bold": {"wght": 700, "opsz": 14},
        "Inter-Display": {"wght": 700, "opsz": 32},
    },
    # The printed covers' titles and authors.
    "bricolage.ttf": {"Bricolage-Cover": {"wght": 800, "opsz": 48, "wdth": 100}},
    "dmsans.ttf": {"DMSans-Cover": {"wght": 600, "opsz": 12}},
    # Tamil partners: Inter and the covers switch to Noto Sans Tamil, Newsreader to Noto Serif Tamil (see `fontFor`).
    "noto_sans_tamil.ttf": {
        "NotoSansTamil-Regular": {"wght": 400, "wdth": 100},
        "NotoSansTamil-Medium": {"wght": 500, "wdth": 100},
        "NotoSansTamil-SemiBold": {"wght": 600, "wdth": 100},
        "NotoSansTamil-Bold": {"wght": 700, "wdth": 100},
        "NotoSansTamil-ExtraBold": {"wght": 800, "wdth": 100},
    },
    "noto_serif_tamil.ttf": {
        "NotoSerifTamil-Regular": {"wght": 400, "wdth": 100},
        "NotoSerifTamil-Bold": {"wght": 700, "wdth": 100},
    },
}

# Android cuts a long name to fit by the width of "…" in its own font (about 0.67 of the size), then draws ours: any wider
# and the last dot is cut off, so a name ends in two. Ours is three of the font's own full stops within that width.
ELLIPSIS = 0.655


def narrow_ellipsis(font: TTFont) -> None:
    cmap = font.getBestCmap()
    if 0x2026 not in cmap or ord(".") not in cmap:
        return
    dots, stop, em = cmap[0x2026], cmap[ord(".")], font["head"].unitsPerEm
    if font["hmtx"][dots][0] <= ELLIPSIS * em:
        return
    glyphs = font.getGlyphSet()
    rec = DecomposingRecordingPen(glyphs)
    glyphs[stop].draw(rec)
    box = font["glyf"][stop]
    step = ELLIPSIS * em / 3
    pen = TTGlyphPen(None)
    for i in range(3):
        rec.replay(TransformPen(pen, (1, 0, 0, 1, round(step * (i + 0.5) - (box.xMin + box.xMax) / 2), 0)))
    font["glyf"][dots] = pen.glyph()
    font["hmtx"][dots] = (round(ELLIPSIS * em), round(step / 2 - (box.xMax - box.xMin) / 2))


for src, cuts in CUTS.items():
    for name, axes in cuts.items():
        font = TTFont(SRC / src, recalcTimestamp=False)
        pins = {a.axisTag: axes.get(a.axisTag, a.defaultValue) for a in font["fvar"].axes}
        static = instantiateVariableFont(font, pins, updateFontNames=False)
        assert "fvar" not in static, name
        narrow_ellipsis(static)
        # Each file gets its own family name, which is how React Native finds it on Android.
        for rec in static["name"].names:
            if rec.nameID in (1, 4, 16):
                rec.string = name
            elif rec.nameID == 6:
                rec.string = name.replace(" ", "")
        static.save(OUT / f"{name}.ttf")
        print(name, (OUT / f"{name}.ttf").stat().st_size // 1024, "KB")
