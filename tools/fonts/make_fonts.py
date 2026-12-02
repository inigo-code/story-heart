"""Cut static font files from the bundled variable fonts (React Native can't set a variable font's axes).

Run from the project root:  python -I tools/fonts/make_fonts.py  (needs fonttools)
Reads assets/fonts/source/*.ttf (Google Fonts' variable files, OFL; licences beside them), writes assets/fonts/*.ttf.
The file name is the font family used in code (`F` in src/ui/theme.ts). After a change, add the file to app.json's
expo-font list: a font change needs a native build.
"""
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets/fonts/source"
OUT = ROOT / "assets/fonts"

# Every axis is pinned, so each file comes out fully static (an axis left free stays variable, and Android then draws
# it at the axis's default).
CUTS = {
    "source_serif.ttf": {
        # Page titles (Shelf, a book's name on its page): a display optical size, finer and tighter.
        "SourceSerif-Display": {"wght": 600, "opsz": 40},
        # Section heads and card titles.
        "SourceSerif-Heading": {"wght": 600, "opsz": 20},
        # Reading text and descriptions, at text size.
        "SourceSerif-Regular": {"wght": 400, "opsz": 16},
        "SourceSerif-Medium": {"wght": 500, "opsz": 16},
    },
    # A Tamil title's romanised line on the book page.
    "source_serif_italic.ttf": {"SourceSerif-Italic": {"wght": 400, "opsz": 16}},
    # The interface.
    "figtree.ttf": {
        "Figtree-Regular": {"wght": 400},
        "Figtree-Medium": {"wght": 500},
        "Figtree-SemiBold": {"wght": 600},
        "Figtree-Bold": {"wght": 700},
    },
    # Tamil in the interface (Figtree has no Tamil, so Tamil strings switch to this family; see `fontFor`).
    "noto_sans_tamil.ttf": {
        "NotoSansTamil-Regular": {"wght": 400, "wdth": 100},
        "NotoSansTamil-Medium": {"wght": 500, "wdth": 100},
        "NotoSansTamil-SemiBold": {"wght": 600, "wdth": 100},
        "NotoSansTamil-Bold": {"wght": 700, "wdth": 100},
    },
    # Tamil titles and Tamil reading text.
    "noto_serif_tamil.ttf": {
        "NotoSerifTamil-Regular": {"wght": 400, "wdth": 100},
        "NotoSerifTamil-Medium": {"wght": 500, "wdth": 100},
        "NotoSerifTamil-SemiBold": {"wght": 600, "wdth": 100},
    },
}

for src, cuts in CUTS.items():
    for name, axes in cuts.items():
        font = TTFont(SRC / src)
        pins = {a.axisTag: axes.get(a.axisTag, a.defaultValue) for a in font["fvar"].axes}
        static = instantiateVariableFont(font, pins, updateFontNames=False)
        assert "fvar" not in static, name
        # Each file gets its own family name, which is how React Native finds it on Android.
        for rec in static["name"].names:
            if rec.nameID in (1, 4, 16):
                rec.string = name
            elif rec.nameID == 6:
                rec.string = name.replace(" ", "")
        static.save(OUT / f"{name}.ttf")
        print(name, (OUT / f"{name}.ttf").stat().st_size // 1024, "KB")
