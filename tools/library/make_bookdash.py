"""Picture books from Book Dash (bookdash.org, South Africa), CC BY 4.0, set out for a phone like Pratham's.

Book Dash asks apps to carry its books, and for four things: the people who made each one named, a link to bookdash.org, its
logo where it can be seen, and a word on what was changed (bookdash.org/re-using-the-book-dash-content). All four are on each
book's last page. The words and pictures come from its GitHub (bookdash/bookdash-books), copied into
picturebooks-work/bookdash/<slug>. Only the books whose pictures there are sharp enough for a phone are taken: the square ones
are 567 px. English only: there are no Tamil editions.

    python -I -X utf8 tools/library/make_bookdash.py covers|epub|sheet [slugs]
    python -I -X utf8 tools/library/make_picturebooks.py list      # the app's list, these included

bookdash.json is written by hand: the makers (from each book's page on bookdash.org), the covers' cut, and the corrections."""
import html
import io
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_picturebooks as M  # noqa: E402

PICKS = json.loads((M.HERE / "bookdash.json").read_text("utf-8"))["books"]
FROM = M.WORK / "bookdash"
esc = M.esc
id_of = lambda slug: f"pb-en-bd-{slug}"


def books(only=()):
    return [(id_of(s), s, p) for s, p in PICKS.items() if not only or s in only]


def picture(slug, name):
    (f,) = [f for f in (FROM / slug / "images").glob(f"{name}.*")]
    return Image.open(f).convert("RGB")


def pages(slug, p):
    """[picture's name, what it shows, its paragraphs] for each page."""
    t = (FROM / slug / "index.md").read_text("utf-8").replace("\r", "")
    t = re.sub(r"(?s)^---.*?---", "", t)
    for a, b in p.get("fix", []):
        assert t.count(a) == 1, (slug, a, t.count(a))
        t = t.replace(a, b)
    t = re.sub(r"(?<=\w)'(?=\w)", "’", re.sub(r"(?<=\w)'(?=\s)", "’", t))
    out = []
    for part in re.split(r"(?=!\[)", t)[1:]:
        m = re.match(r"!\[([^\]]*)\]\([^)]*?([\w-]+)\.(?:jpg|png)\)(?:\{[^}]*\})?", part)
        paras = [re.sub(r"[ \t]+", " ", x).strip() for x in re.split(r"\n\s*\n", part[m.end():])]
        paras = [re.sub(r"\s*(?:\\\\)?\n\s*", "\n", re.sub(r"\{[:.][^}]*\}", "", x)).strip() for x in paras]
        out.append([m[2], m[1].replace("'", "’"), [x for x in paras if x]])
    left = [x for q in out for x in q[2] if re.search(r"[*_#<>{}\\\[\]]|'|\"", x)]
    assert not left, (slug, left)
    return out


def covers(only):
    """As the other picture books' covers: the title large at the top, a picture from the book at the foot."""
    W, H = M.COVER
    todo, tiles = books(only), []
    font = lambda name, f: f"@font-face{{font-family:'{name}';src:url('{(M.ROOT / 'assets/fonts' / f).as_uri()}')}}"
    for n, (id_, slug, p) in enumerate(todo):
        c = p["cover"]
        im = picture(slug, c["pic"])
        art = FROM / f"{slug}.png"
        im.save(art)
        k = W / c["w"]
        h = round(im.height * k) - c.get("drop", 0)  # drop: the picture slid down, its foot out of sight
        top = H - h
        by = " & ".join(dict.fromkeys((p["author"], p["illustrator"])))
        tiles.append(f"""<div class="c" style="left:{n % 6 * W}px;top:{n // 6 * H}px;background:{c['bg']}">
<div class="a" style="top:{top}px;height:{h}px;background:url('{art.as_uri()}') {-c['x'] * k}px 0/{im.width * k}px auto"></div><svg width="{W}" height="{top + 46}"><path d="M0 0H{W}V{top + 8}Q{W * 0.55} {top + 62} 0 {top + 22}Z" fill="{c["bg"]}"/></svg>
<div class="t" data-room="{top - 46}" style="color:{c['fg']}"><h1>{M.whole(html.escape(p['title'], quote=False))}</h1><p>{html.escape(by, quote=False)}</p></div></div>""")
    page = M.WORK / "covers-bd.html"
    page.write_text(f"""<!doctype html><meta charset="utf-8"><style>
{font('Title', 'Bricolage-Cover.ttf')}{font('By', 'DMSans-Cover.ttf')}
body{{margin:0}} .c{{position:absolute;width:{W}px;height:{H}px;overflow:hidden}} .a{{position:absolute;left:0;width:100%}} svg{{position:absolute;left:0;top:0}}
.t{{position:absolute;left:54px;right:44px;top:54px}} h1{{margin:0;font:400 100px/1.0 'Title';letter-spacing:-.02em;text-wrap:balance}}
p{{margin:18px 0 0;font:400 23px/1.3 'By';letter-spacing:.06em;text-transform:uppercase;opacity:.92}}
</style>{''.join(tiles)}<script>
document.fonts.ready.then(async()=>{{await Promise.all(['Title','By'].map(f=>document.fonts.load('40px "'+f+'"','aç')));
for(const t of document.querySelectorAll('.t')){{const h=t.querySelector('h1');let s=104;
do{{h.style.fontSize=s+'px';s-=2}}while(s>30&&(t.offsetHeight+54>+t.dataset.room||h.scrollWidth>h.clientWidth+1))}}
setTimeout(()=>window.ready=true,400)}})</script>""", "utf-8")
    rows = (len(todo) + 5) // 6
    for (id_, *_), im in zip(todo, M.shots(page, [(n % 6 * W, n // 6 * H, W, H) for n in range(len(todo))], (6 * W, rows * H))):
        im.save(M.WORK / "covers" / f"{id_}.webp", quality=84, method=6)
    print(len(todo), "covers")


def sheet(only):
    """All the covers on one picture, to look over."""
    ids = [i for i, *_ in books(only)]
    w, h, gap = 260, 390, 18
    im = Image.new("RGB", (6 * (w + gap) + gap, (len(ids) + 5) // 6 * (h + gap) + gap), "#F7F3EC")
    for n, i in enumerate(ids):
        im.paste(Image.open(M.WORK / "covers" / f"{i}.webp").resize((w, h), Image.LANCZOS), (gap + n % 6 * (w + gap), gap + n // 6 * (h + gap)))
    im.save(M.WORK / "covers-bd.png")


def logo():
    """Book Dash's logo on a white card of its own, so it stands on a dark page too."""
    im = Image.open(FROM / "logo.png").convert("RGBA")
    card = Image.new("RGB", (im.width + 40, im.height + 40), "white")
    card.paste(im, (20, 20), im)
    out = io.BytesIO()
    card.save(out, "webp", lossless=True)
    return out.getvalue()


def ending(p):
    made = [("Written by", p["author"]), ("Pictures by", p["illustrator"]), ("Designed by", p["designer"])]
    if p.get("editor"):
        made.append(("Edited by", p["editor"]))
    note = f"<p>{esc(p['note'])}</p>" if p.get("note") else ""
    return (
        f'<div class="words"><h2>About this book</h2><p>{"<br/>".join(f"{a} {esc(b)}" for a, b in made)}</p>{note}'
        '<div class="mark"><img src="logo.webp" alt="Book Dash"/></div>'
        "<p>Originally published by Book Dash under a Creative Commons CC BY 4.0 licence (creativecommons.org/licenses/by/4.0): anyone may read it, share it and build on it, with credit. "
        "This book can be read for free on www.bookdash.org.</p>"
        "<p>Story Heart set it out again for the phone, with the words under the pictures, a new cover made from one of them, and a few misprints put right.</p></div>"
    )


def epub(only):
    sizes = []
    for id_, slug, p in books(only):
        files, spine, toc = {}, [], []

        def page(name, cls, body, label=None):
            files[f"{name}.xhtml"] = M.xhtml("en", p["title"], cls, body)
            spine.append(name)
            if label:
                toc.append((label, name))

        front = Image.open(next((FROM / slug / "images").glob("cover.*"))).convert("RGB")
        files["title.webp"] = M.webp(front)
        page("title", "title", f'<figure><img src="title.webp" alt=""/></figure><div class="words"><h1>{M.whole(esc(p["title"]))}</h1><p>Written by {esc(p["author"])}<br/>Pictures by {esc(p["illustrator"])}</p></div>', p["title"])
        for n, (name, alt, paras) in enumerate(pages(slug, p)):
            im, most = M.trimmed(picture(slug, name))
            files[f"p{n + 1}.webp"] = M.webp(im)
            said, how = M.shown({"paras": [[[x, False, False]] for x in paras]}, "en", p["level"])
            wide = f' data-most="{most}"' if most < 1 else ""
            page(f"p{n + 1}", f"{M.LEVEL[p['level']]} {how}".strip(), f'<figure{wide}><img src="p{n + 1}.webp" alt="{html.escape(alt)}"/></figure>' + (f'<div class="words">{said}</div>' if said else ""), "The story" if n == 0 else None)
        files["logo.webp"] = logo()
        page("end", "end", ending(p), "About this book")
        files["cover.webp"] = (M.WORK / "covers" / f"{id_}.webp").read_bytes()
        files["book.css"] = M.CSS.replace("CARD", "transparent") + ".mark{margin:1em 0 0}.mark img{display:block;width:9em;height:auto;border-radius:10px}\n"
        files["nav.xhtml"] = f"""<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><title>{esc(p['title'])}</title></head>
<body><nav epub:type="toc"><ol>{''.join(f'<li><a href="{f}.xhtml">{esc(l)}</a></li>' for l, f in toc)}</ol></nav></body></html>"""
        kind = {"xhtml": "application/xhtml+xml", "webp": "image/webp", "css": "text/css"}
        prop = {"nav.xhtml": ' properties="nav"', "cover.webp": ' properties="cover-image"'}
        items = "".join(f'<item id="{f.replace(".", "-")}" href="{f}" media-type="{kind[f.rsplit(".", 1)[1]]}"{prop.get(f, "")}/>' for f in files)
        others = "".join(f"<dc:contributor>{esc(p[k])}</dc:contributor>" for k in ("illustrator", "designer", "editor") if p.get(k))
        files["book.opf"] = f"""<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">story-heart:{id_}</dc:identifier><dc:title>{esc(p['title'])}</dc:title><dc:creator>{esc(p['author'])}</dc:creator>{others}
<dc:language>en</dc:language><dc:publisher>Book Dash</dc:publisher><dc:date>{p['year']}</dc:date><dc:source>https://bookdash.org</dc:source><dc:rights>Originally published by Book Dash. CC BY 4.0, https://creativecommons.org/licenses/by/4.0/</dc:rights>
<meta property="dcterms:modified">2026-12-25T00:00:00Z</meta></metadata>
<manifest>{items}</manifest><spine>{''.join(f'<itemref idref="{n}-xhtml"/>' for n in spine)}</spine></package>"""
        out = M.WORK / "books" / f"{id_}.epub"
        stamp = lambda n: zipfile.ZipInfo(n, (2026, 12, 25, 0, 0, 0))
        with zipfile.ZipFile(out, "w") as z:
            z.writestr(stamp("mimetype"), "application/epub+zip", zipfile.ZIP_STORED)
            z.writestr(stamp("META-INF/container.xml"), '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>', zipfile.ZIP_DEFLATED)
            for name, data in files.items():
                if not name.endswith((".webp", ".css")):
                    ElementTree.fromstring(data)
                z.writestr(stamp(f"OEBPS/{name}"), data, zipfile.ZIP_STORED if name.endswith(".webp") else zipfile.ZIP_DEFLATED)
        sizes.append(out.stat().st_size)
        print(f"{id_:36} {len(spine)} pages, {sizes[-1] / 1e6:.2f} MB", flush=True)
    print(len(sizes), "books,", round(sum(sizes) / 1e6, 1), "MB")


def rows():
    """For the app's list (make_picturebooks.py list): each book's row, its story, and its cover's ground."""
    out = []
    for id_, slug, p in books():
        made = M.WORK / "books" / f"{id_}.epub"
        n = sum(bool(re.search(r"/p\d+\.xhtml$", f)) for f in zipfile.ZipFile(made).namelist())
        out.append((["bd-" + slug, "en", p["title"], p["author"], p["illustrator"], 0, p["year"], n, round(made.stat().st_size / 1024), "Book Dash"], [p["level"], p["about"]], p["cover"]["bg"]))
    return out


if __name__ == "__main__":
    globals()[sys.argv[1]](sys.argv[2:])
