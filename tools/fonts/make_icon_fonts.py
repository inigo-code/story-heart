"""Make the app's two icon fonts from Solar's icons (480 Design, CC BY 4.0; the credit is in About, Credits).

Run from the project root:  python -I tools/fonts/make_icon_fonts.py [--fetch]   (needs fonttools and skia-pathops)
--fetch first refreshes tools/fonts/solar/*.json from Iconify's public API (only the icons named in MAP).

Writes assets/fonts/SolarLinear.otf (Linear: icons at rest) and assets/fonts/SolarSolid.otf (Bold: a chosen
tab, a filled state) and src/ui/iconGlyphs.ts (generated: each name's place in the fonts). The app keeps Material
Icons' names (MAP's keys), so code reads as before; each name is drawn by the Solar icon on its right.

Each icon is two glyphs at the same place: its main lines, and its second tone (half-opacity parts, which the one-tone
Linear and Bold sets don't have; the Duotone sets did, and read as half-lit buttons) with no width, set just before it. `Icon` draws the tone in the same colour at half strength, so an icon stays one text view.
Solar's line icons are strokes; they are outlined here (skia-pathops), so the fonts draw exactly as the SVGs do.
"""
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "tools/fonts/solar"
S = 40  # font units per SVG unit: Solar's 24 x 24 box becomes a 960-unit em, the whole line box, as Material's was.
EM = 24 * S
FIRST = 0xE000  # private use: name i is FIRST + 2i (its main glyph) and FIRST + 2i + 1 (its tone)

# Material name (used in code) -> Solar icon. Several names may share one icon.
MAP = {
    # The tab bar and the pages' heads
    "home": "home-2", "library-books": "library", "podcasts": "microphone-3", "format-quote": "quote",
    "search": "magnifer", "account-circle": "user-circle", "settings": "settings", "more-horiz": "menu-dots",
    "more-vert": "menu-dots-vertical", "arrow-back": "arrow-left", "arrow-forward": "arrow-right", "close": "close",
    "chevron-left": "alt-arrow-left", "chevron-right": "alt-arrow-right", "expand-less": "alt-arrow-up",
    "expand-more": "alt-arrow-down", "keyboard-arrow-down": "alt-arrow-down", "keyboard-arrow-up": "alt-arrow-up",
    "open-in-new": "square-arrow-right-up", "ios-share": "share", "refresh": "refresh", "sync": "refresh-circle",
    "swap-horiz": "transfer-horizontal", "swap-vert": "sort-vertical", "apps": "widget",
    # Adding, choosing, removing
    "add": "add", "add-circle-outline": "add-circle", "remove": "minus", "remove-circle-outline": "minus-circle",
    "check": "check", "done": "check", "done-all": "check-read", "check-circle": "check-circle",
    "check-circle-outline": "check-circle", "task-alt": "check-circle", "cancel": "close-circle",
    "radio-button-unchecked": "circle", "circle": "circle", "remove-done": "undo-left-round",
    "delete": "trash-bin-trash", "delete-outline": "trash-bin-trash", "delete-forever": "trash-bin-2",
    "clear-all": "list-cross-minimalistic", "cleaning-services": "broom", "edit": "pen-2", "edit-note": "pen-new-square",
    "border-color": "pen", "label": "tag", "style": "palette", "restore": "history-2", "history": "history",
    # Books, the diary and reading
    "book": "book", "menu-book": "book-2", "local-library": "book-2", "auto-stories": "book-bookmark", "class": "notebook",
    "shelves": "bookmark-square-minimalistic", "library-add": "add-square", "bookmark": "bookmark",
    "bookmark-border": "bookmark", "bookmark-add": "bookmark", "bookmark-remove": "bookmark", "bookmarks": "bookmark-opened",
    "collections-bookmark": "folder-favorite-bookmark", "highlight": "highlighter", "notes": "notes",
    "note": "notes-minimalistic", "note-add": "document-add", "article": "document-text", "description": "document-text",
    "short-text": "document", "summarize": "clipboard-text", "text-fields": "text-field", "format-align-justify": "hamburger-menu",
    "format-list-bulleted": "list", "list": "list", "view-day": "posts-carousel-vertical", "translate": "translation",
    "touch-app": "cursor-click", "reviews": "chat-square-like", "flag": "flag", "local-fire-department": "fire",
    "bar-chart": "chart-2", "trending-up": "graph-up", "schedule": "clock-circle", "hourglass-empty": "hourglass",
    "all-inclusive": "infinite", "percent": "sale", "auto-awesome": "stars", "lightbulb": "lightbulb",
    "psychology": "lightbulb-bolt", "favorite": "heart", "favorite-border": "heart", "volunteer-activism": "hand-heart",
    "monitor-heart": "heart-pulse",
    # Listening
    "headphones": "headphones-round", "play-arrow": "play", "play-circle": "play-circle", "play-circle-outline": "play-circle",
    "pause": "pause", "stop": "stop", "stop-circle": "stop-circle", "skip-next": "skip-next", "skip-previous": "skip-previous",
    "fast-forward": "rewind-forward", "fast-rewind": "rewind-back", "forward-30": "rewind-30-seconds-forward",
    "replay-10": "rewind-10-seconds-back", "replay": "restart", "speed": "speedometer-middle", "volume-up": "volume-loud",
    "record-voice-over": "user-speak", "radio": "radio", "queue": "playlist-minimalistic", "queue-music": "music-library-2",
    "playlist-add": "list-arrow-down", "playlist-play": "playlist", "playlist-remove": "list-cross-minimalistic",
    "rss-feed": "rss", "feed": "feed", "bedtime": "moon-sleep",
    # Files, downloads and servers
    "download": "download-minimalistic", "save-alt": "download-minimalistic", "downloading": "download-minimalistic",
    "download-done": "check-circle", "folder": "folder", "folder-open": "folder-open", "folder-off": "folder-error",
    "create-new-folder": "add-folder", "sd-storage": "sd-card", "dns": "server", "hub": "structure", "html": "code",
    "link": "link", "link-off": "link-broken", "image": "gallery-minimalistic", "image-not-supported": "gallery-remove",
    "collections": "gallery", "photo-library": "gallery", "photo-camera": "camera", "backup": "cloud-upload",
    "cloud-done": "cloud-check", "cloud-off": "cloud-cross", "wifi": "wi-fi", "wifi-off": "wi-fi-off",
    "system-update": "smartphone-update", "smartphone": "smartphone", "phone-android": "smartphone", "android": "smartphone",
    # People and friends
    "person": "user", "person-outline": "user", "person-add-alt": "user-plus", "person-remove": "user-minus",
    "person-off": "user-block-rounded", "group": "users-group-rounded", "groups": "users-group-two-rounded",
    "people": "users-group-two-rounded", "group-add": "user-plus-rounded", "add-reaction": "smile-circle",
    "chat-bubble-outline": "chat-round-dots", "forum": "chat-round-line", "reply": "reply", "send": "plain",
    "email": "letter", "mail-outline": "letter",
    # Settings, the account and the lock
    "lock": "lock-keyhole-minimalistic", "lock-open": "lock-keyhole-minimalistic-unlocked", "fingerprint": "fingerprint",
    "key": "key", "login": "login-2", "logout": "logout-2", "notifications-none": "bell", "notifications-off": "bell-off",
    "dark-mode": "moon", "light-mode": "sun", "wb-sunny": "sun", "brightness-auto": "contrast", "nights-stay": "moon-stars",
    "info": "info-circle", "error": "danger-circle", "public": "global", "web": "global", "explore": "compass",
    "travel-explore": "map", "place": "map-point", "room": "map-point", "search-off": "magnifer-bug",
    # Kinds of books and podcasts
    "castle": "crown-minimalistic", "child-care": "balloon", "sailing": "ship", "spa": "leaf", "eco": "leaf",
    "history-edu": "feather", "science": "test-tube", "school": "square-academic-cap", "self-improvement": "meditation-round",
    "business": "case", "account-balance": "bank", "gavel": "gavel", "rocket-launch": "rocket", "flight": "plane",
    "directions-bus": "bus", "coffee": "cup-hot", "weekend": "sofa", "backpack": "backpack", "bolt": "bolt",
    # Scan a paper book
    "barcode-scan": "scanner", "flashlight-on": "flashlight-on",
}

# Icons added after 1.0.6, in the order they came, at the end of the fonts. The places of the ones before them never move,
# so an update over the air still finds them in the font an older build carries (which lacks these: use a new one only
# where that build can't go, or give the fonts a new name).
ADDED = ["barcode-scan", "flashlight-on"]

# The fonts' names change whenever their drawings do: app.json builds them into the app, and Android always draws a
# name with the built-in copy, so an over-the-air update can bring new icons only under a new name.
VARIANTS = {"SolarLinear": "linear", "SolarSolid": "bold"}


def fetch():
    names = sorted(set(MAP.values()))
    DATA.mkdir(parents=True, exist_ok=True)
    for suffix in VARIANTS.values():
        url = "https://api.iconify.design/solar.json?icons=" + ",".join(f"{n}-{suffix}" for n in names)
        req = urllib.request.Request(url, headers={"User-Agent": "story-heart-icon-build"})
        data = json.load(urllib.request.urlopen(req))
        missing = [n for n in names if f"{n}-{suffix}" not in data.get("icons", {}) and f"{n}-{suffix}" not in data.get("aliases", {})]
        if missing:
            sys.exit(f"Not in Solar: {missing}")
        (DATA / f"{suffix}.json").write_text(json.dumps(data, indent=0, sort_keys=True), encoding="utf-8")


def body_of(data, name):
    while name not in data["icons"]:
        name = data["aliases"][name]["parent"]
    return data["icons"][name]["body"]


def num(v, default=0.0):
    return float(v) if v not in (None, "") else default


def shape_d(el):
    tag = el.tag.split("}")[-1]
    a = el.attrib
    if tag == "path":
        return a["d"]
    if tag in ("circle", "ellipse"):
        cx, cy = num(a.get("cx")), num(a.get("cy"))
        rx = num(a.get("r")) if tag == "circle" else num(a.get("rx"))
        ry = num(a.get("r")) if tag == "circle" else num(a.get("ry"))
        return f"M{cx - rx} {cy}A{rx} {ry} 0 1 0 {cx + rx} {cy}A{rx} {ry} 0 1 0 {cx - rx} {cy}Z"
    if tag == "rect":
        x, y, w, h = num(a.get("x")), num(a.get("y")), num(a.get("width")), num(a.get("height"))
        rx = num(a.get("rx"), num(a.get("ry")))
        ry = num(a.get("ry"), rx)
        if not rx:
            return f"M{x} {y}H{x + w}V{y + h}H{x}Z"
        return (f"M{x + rx} {y}H{x + w - rx}A{rx} {ry} 0 0 1 {x + w} {y + ry}V{y + h - ry}A{rx} {ry} 0 0 1 {x + w - rx} {y + h}"
                f"H{x + rx}A{rx} {ry} 0 0 1 {x} {y + h - ry}V{y + ry}A{rx} {ry} 0 0 1 {x + rx} {y}Z")
    raise ValueError(f"unknown shape {tag}")


CAPS = {"round": pathops.LineCap.ROUND_CAP, "square": pathops.LineCap.SQUARE_CAP, "butt": pathops.LineCap.BUTT_CAP}
JOINS = {"round": pathops.LineJoin.ROUND_JOIN, "bevel": pathops.LineJoin.BEVEL_JOIN, "miter": pathops.LineJoin.MITER_JOIN}
INHERITED = ("fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill-rule")


def layers_of(body):
    """The icon's two layers as outlines: main (full strength) and tone (Solar's half-opacity parts)."""
    root = ET.fromstring(f'<svg xmlns="http://www.w3.org/2000/svg">{body}</svg>')
    masks = {el.get("id"): el for el in root.iter() if el.tag.split("}")[-1] == "mask"}
    out = {"main": [], "tone": []}

    def add(el, st, layer):
        p = pathops.Path()
        parse_path(shape_d(el), p.getPen())
        if st.get("fill", "currentColor") not in ("none",):
            f = pathops.Path()
            f.addPath(p)
            if st.get("fill-rule") == "evenodd":
                f.fillType = pathops.FillType.EVEN_ODD
            f.simplify()
            out[layer].append(f)
        if st.get("stroke", "none") != "none":
            s = pathops.Path()
            s.addPath(p)
            s.stroke(num(st.get("stroke-width"), 1.0), CAPS[st.get("stroke-linecap", "butt")], JOINS[st.get("stroke-linejoin", "miter")], 4)
            s.convertConicsToQuads(0.01)
            s.simplify()
            out[layer].append(s)

    def walk(el, st, opacity, in_mask):
        tag = el.tag.split("}")[-1]
        if tag in ("defs", "clipPath", "mask") and not in_mask:
            return
        st = dict(st)
        for k in INHERITED:
            if k in el.attrib:
                st[k] = el.attrib[k]
        opacity *= num(el.get("opacity"), 1.0)
        if el.get("mask"):
            # Solar's magnifier: a full square shown through a mask of strokes, white for main and grey for the tone.
            mask = masks[re.search(r"#([^)]+)", el.get("mask")).group(1)]
            for child in mask:
                walk(child, {}, 1.0, True)
            return
        if tag in ("path", "circle", "ellipse", "rect"):
            if in_mask:
                colour = st.get("stroke") if st.get("stroke", "none") != "none" else st.get("fill")
                layer = "main" if colour in ("#fff", "#ffffff", "white") else "tone"
            else:
                layer = "main" if opacity > 0.75 else "tone"
            add(el, st, layer)
        for child in el:
            walk(child, st, opacity, in_mask)

    for child in root:
        walk(child, {}, 1.0, False)
    result = {}
    for layer, paths in out.items():
        if not paths:
            result[layer] = None
            continue
        u = pathops.Path()
        for p in paths:
            u.addPath(p)
        u.simplify(fix_winding=True, clockwise=True)
        result[layer] = u
    return result


def charstring(path, advance):
    pen = T2CharStringPen(advance, None)
    bounds = BoundsPen(None)
    if path is not None:
        flip = (S, 0, 0, -S, 0, EM)
        path.draw(TransformPen(pen, flip))
        path.draw(TransformPen(bounds, flip))
    return pen.getCharString(), (round(bounds.bounds[0]) if bounds.bounds else 0)


def build(family, suffix, names):
    data = json.loads((DATA / f"{suffix}.json").read_text(encoding="utf-8"))
    order, cmap, strings, metrics, toned = [".notdef"], {}, {}, {}, set()
    strings[".notdef"], _ = charstring(None, EM)
    metrics[".notdef"] = (EM, 0)
    for i, name in enumerate(names):
        layers = layers_of(body_of(data, f"{MAP[name]}-{suffix}"))
        main, tone = f"i{i}", f"i{i}.tone"
        strings[main], lsb = charstring(layers["main"], EM)
        metrics[main] = (EM, lsb)
        strings[tone], lsb = charstring(layers["tone"], 0)
        metrics[tone] = (0, lsb)
        if layers["tone"] is not None:
            toned.add(name)
        order += [main, tone]
        cmap[FIRST + 2 * i], cmap[FIRST + 2 * i + 1] = main, tone
    fb = FontBuilder(EM, isTTF=False)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupCFF(family, {"FullName": family}, strings, {})
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=EM, descent=0)
    fb.setupNameTable({"familyName": family, "styleName": "Regular", "copyright": "Icons: Solar by 480 Design, CC BY 4.0"})
    fb.setupOS2(sTypoAscender=EM, sTypoDescender=0, sTypoLineGap=0, usWinAscent=EM, usWinDescent=0, fsSelection=0x80, version=4)
    fb.setupPost()
    fb.font["head"].yMin, fb.font["head"].yMax = 0, EM
    fb.save(ROOT / f"assets/fonts/{family}.otf")
    return toned


def main():
    if "--fetch" in sys.argv:
        fetch()
    names = sorted(set(MAP) - set(ADDED)) + ADDED
    toned = {family: build(family, suffix, names) for family, suffix in VARIANTS.items()}
    # Each entry: the main glyph's code point, plus 1 when the line icon has a tone and 2 when the bold one has.
    lines = []
    for i, name in enumerate(names):
        flags = (1 if name in toned["SolarLinear"] else 0) | (2 if name in toned["SolarSolid"] else 0)
        lines.append(f"  '{name}': [0x{FIRST + 2 * i:X}, {flags}],")
    (ROOT / "src/ui/iconGlyphs.ts").write_text(
        "// Generated by tools/fonts/make_icon_fonts.py from its MAP (Material names drawn by Solar's icons); don't edit.\n"
        "// Each name: its main glyph's code point (the tone is the next one) and which fonts give it a tone (1 line, 2 bold).\n\n"
        "export const GLYPHS = {\n" + "\n".join(lines) + "\n} as const satisfies Record<string, readonly [number, number]>;\n",
        encoding="utf-8", newline="\n")
    print(f"{len(names)} icons, {len(set(MAP.values()))} drawings")


if __name__ == "__main__":
    main()
