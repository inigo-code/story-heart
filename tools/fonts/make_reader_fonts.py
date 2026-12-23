"""The reader's extra typefaces, cut down to the letters its books use.

Run from the project root:  python -I tools/fonts/make_reader_fonts.py <folder>   (needs fonttools)
<folder> holds the unpacked npm packages @expo-google-fonts/{eb-garamond,bitter,mukta-malar,atkinson-hyperlegible} (static
files, OFL), each as <name>/package. Literata comes from Kural Heart's variable files (OFL). Writes assets/fonts/reader/
and each licence into assets/fonts/source/. They go into the reader's page as data (src/reader/fonts.ts), so they are kept
small; nothing here is in app.json, and a change goes out over the air.
"""
import shutil
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
NPM = Path(sys.argv[1])
KURAL = ROOT.parent / "Kural Heart" / "assets"
OUT = ROOT / "assets/fonts/reader"
SRC = ROOT / "assets/fonts/source"
OUT.mkdir(exist_ok=True)

LATIN = [*range(0x20, 0x250), *range(0x2B0, 0x370), *range(0x1E00, 0x1F00), *range(0x2000, 0x2070), *range(0x2070, 0x20D0), *range(0x2100, 0x2215), 0x25CC, 0xFB01, 0xFB02]
TAMIL = [*range(0x0B80, 0x0C00), *range(0x0964, 0x0966), 0x200C, 0x200D, 0x25CC]
STYLES = {"Regular": "400Regular", "Bold": "700Bold", "Italic": "400Regular_Italic"}


def save(font, name, letters):
    o = subset.Options()
    o.layout_features = ["kern", "liga", "clig", "calt", "ccmp", "locl", "mark", "mkmk", "onum", "lnum", "smcp", "abvs", "blws", "psts", "pres", "akhn", "half", "haln", "abvm", "blwm", "dist", "rlig", "pref", "pstf", "blwf", "nukt", "rkrf", "cjct", "init"]
    o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    o.hinting = False
    s = subset.Subsetter(o)
    s.populate(unicodes=letters)
    s.subset(font)
    for rec in font["name"].names:
        if rec.nameID in (1, 4):
            rec.string = name
        elif rec.nameID == 6:
            rec.string = name
    font.save(OUT / f"{name}.ttf")
    print(f"{name}  {(OUT / f'{name}.ttf').stat().st_size // 1024} KB")


for folder, name, letters in (
    ("eb-garamond", "EBGaramond", LATIN),
    ("bitter", "Bitter", LATIN),
    ("atkinson-hyperlegible", "AtkinsonHyperlegible", LATIN),
    ("mukta-malar", "MuktaMalar", LATIN + TAMIL),
):
    p = NPM / folder / "package"
    for style, cut in STYLES.items():
        f = p / cut / f"{name}_{cut}.ttf"
        if f.exists():  # Mukta Malar has no italic
            save(TTFont(f), f"{name}-{style}", letters)
    shutil.copyfile(p / "LICENSE_FONT", SRC / f"OFL-{folder.replace('-', '')}.txt")

for style, src, wght in (("Regular", "literata.ttf", 400), ("Bold", "literata.ttf", 700), ("Italic", "literata_italic.ttf", 400)):
    font = TTFont(KURAL / "fonts/source" / src)
    pins = {a.axisTag: {"wght": wght, "opsz": 14}.get(a.axisTag, a.defaultValue) for a in font["fvar"].axes}
    save(instantiateVariableFont(font, pins), f"Literata-{style}", LATIN)
shutil.copyfile(KURAL / "licenses/literata_OFL.txt", SRC / "OFL-literata.txt")
