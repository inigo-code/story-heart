"""NASA's own e-books, set again for a phone: its science books about Earth and Hubble, free for everyone.

NASA's work isn't under copyright in the United States, and it asks to be named as the source and never to seem to bless anything.
So each book keeps its words and every picture's credit, and leaves out what isn't NASA's to give: the commercial fonts packed in the
files, NASA's badge, and links out of the app. The videos go too (up to 250 MB a book); their stills would say nothing. The last page
says all this. Only books whose picture credits were read through are here (nasa.json); "Not Yet Imagined" has a newspaper cartoon in it.

The files are NASA's own, from nasa.gov/ebooks and science.nasa.gov/mission/hubble/multimedia/e-books, in nasa-work/from/.

    python -I -X utf8 tools/library/make_nasa.py covers|epub|sheet|listed [slugs]"""
import html
import io
import json
import posixpath
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree

from lxml import etree
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_picturebooks as M  # noqa: E402

W = M.HERE / "nasa-work"
PICKS = json.loads((M.HERE / "nasa.json").read_text("utf-8"))["books"]
esc = M.esc
WIDE = 1280
H1 = r"Chapter-Title|MainSection|h1|title-gray|Heading-1-title|EM-headings|Appendix-title"
H2 = r"title-yellow|SubHed|Chapter-Section|h2|Hurricane-heading|Appendix-Section"
H3 = r"Chapter-Subheading|Featured-Image|SubHed2"
OUT = r"(?i)toc.*|contents|pagebreak|copyright.*|Green-heading-2|Appendix-entries|video-title-gray|learnMoreURL|For-more-info"
ENDS = r"(?i)more information|further reading|contents"


def chosen(only):
    return [(s, p) for s, p in PICKS.items() if not only or s in only]


def said(e):
    """An element's words, with its italics."""
    t = html.escape(e.text or "", quote=False)
    for c in e:
        if not isinstance(c.tag, str):
            t += html.escape(c.tail or "", quote=False)
            continue
        k = etree.QName(c).localname
        inner = said(c)
        if k == "br":
            inner = " "
        elif k in ("em", "i") and inner.strip():
            inner = f"<i>{inner}</i>"
        elif k in ("img", "video", "table"):
            inner = ""
        t += inner + html.escape(c.tail or "", quote=False)
    return t


def parts(slug):
    """The book in reading order: (what, words or file, what it shows)."""
    z = zipfile.ZipFile(W / "from" / f"{slug}.epub")
    opf = next(n for n in z.namelist() if n.endswith(".opf"))
    o = z.read(opf).decode("utf-8")
    at = lambda base, href: posixpath.normpath(posixpath.join(posixpath.dirname(base), href))
    man = {re.search(r'\bid="([^"]+)"', i)[1]: re.search(r'href="([^"]+)"', i)[1] for i in re.findall(r"<item\b[^>]+>", o)}
    for i in re.findall(r'<itemref[^>]*idref="([^"]+)"', o):
        n = at(opf, man[i])
        root = etree.fromstring(z.read(n), etree.XMLParser(recover=True, resolve_entities=False, encoding="utf-8"))
        yield "file", n, ""
        for e in root.iter():
            if not isinstance(e.tag, str):
                continue
            k = etree.QName(e).localname
            if k == "table":
                yield "table", [[" ".join(" ".join(td.itertext()).split()) for td in tr if etree.QName(td).localname in ("td", "th")] for tr in e.iter("{*}tr")], ""
            elif k in ("p", "h1", "h2", "h3", "h4", "li") and not any(etree.QName(a).localname == "table" for a in e.iterancestors()):
                if k == "li" and e.find(".//{*}p") is not None:
                    continue
                t = re.sub(r"\s+", " ", said(e)).strip().replace("––", "—")
                c = re.sub(r"\s*(ParaOverride|_idGen\w*)-?\d*", "", e.get("class") or "").strip()
                if t:
                    yield c or k, t, ""
            elif k == "img":
                yield "img", at(n, e.get("src")), e.get("alt") or ""
            elif k == "video":
                yield "video", "", ""


def row(r):
    """One row of a table: a row with only its first cell filled heads the rows under it, and a satellite keeps its number beside it."""
    if len(r) > 1 and r[0] and not any(r[1:]):
        return f'<tr><td class="over" colspan="{len(r)}">{esc(r[0])}</td></tr>'
    return "<tr>" + "".join(f"<td>{esc(re.sub(r'(?<=[a-z]) (?=[0-9]$)', chr(160), x))}</td>" for x in r) + "</tr>"


def in_order(slug, p):
    """The parts, with a place's name before its picture, its words and then its map, where a book has a page a place (`plates`:
    the word its maps' files start with)."""
    if not p.get("plates"):
        yield from parts(slug)
        return
    page = []
    rank = lambda x: 0 if is_(H1, x[0]) else 1 if x[0] == "Heading-1-place" else (4 if posixpath.basename(x[1]).startswith(p["plates"]) else 2) if x[0] == "img" else 3
    for x in [*parts(slug), ("file", "", "")]:
        if x[0] == "file":
            yield from sorted(page, key=rank)
            page = []
            yield x
        else:
            page.append(x)


def is_(rule, c):
    return re.fullmatch(rule, c) is not None


def chapters(slug, p):
    """[title, [html…]] a chapter, and the pictures they use."""
    z = zipfile.ZipFile(W / "from" / f"{slug}.epub")
    out, pics, skip, fig, quote, film = [], {}, True, None, False, False
    drop = set(p.get("without", []))

    def add(x):
        if not out:
            out.append([None, []])
        out[-1][1].append(x)

    def close():
        nonlocal fig, quote
        if quote:
            out[-1][1][-1] += "</blockquote>"
            quote = False
        if fig:
            add(f'<figure{fig[3]}><img src="{fig[0]}" alt="{html.escape(fig[1])}"/>' + (f'<figcaption>{"".join(fig[2])}</figcaption>' if fig[2] else "") + "</figure>")
            fig = None

    for c, t, alt in in_order(slug, p):
        plain = re.sub(r"<[^>]+>", "", t) if isinstance(t, str) else ""
        if c == "file":
            film = False
            # A book whose chapters' names are drawn as pictures: named here by the file each starts in.
            name = p.get("starts", {}).get(posixpath.basename(t))
            if name is not None:
                close()
                skip = not name
                if name:
                    out.append([name, []])
            continue
        if plain and out and plain.strip() == out[-1][0] and not out[-1][1]:
            continue
        if c != "img" and is_(H1, c):
            close()
            if c == "Heading-1-place" or not plain:
                continue
            skip = is_(ENDS, plain.strip()) or plain.strip() in p.get("leave", [])
            if not skip:
                name = plain.strip()
                name = re.sub(r"^(Chapter \d+):\s*", r"\1: ", name, flags=re.I)
                name = name.capitalize() if name.isupper() else name
                name = p.get("names", {}).get(name, name)
                out.append([name, []])
            film = False
            continue
        if is_(OUT, c) or skip:
            continue
        if c == "video":
            close()
            film = True
            continue
        if c == "img":
            close()
            film = False
            if posixpath.basename(t) in drop:
                continue
            im = Image.open(io.BytesIO(z.read(t)))
            im = (im.convert("RGBA") if im.mode in ("P", "LA", "RGBA") else im.convert("RGB"))
            if im.width < p.get("least", 260) or im.height < 120:
                continue
            if im.width > 3 * im.height and im.convert("L").resize((1, 1), Image.BOX).getpixel((0, 0)) > 150:
                continue  # the row of badges
            if im.mode == "RGBA":
                flat = Image.new("RGB", im.size, "white")
                flat.paste(im, (0, 0), im)
                im = flat
            if t not in pics:
                if max(im.size) > WIDE:
                    im.thumbnail((WIDE, WIDE), Image.LANCZOS)
                kept = W / "pics" / slug / f"{posixpath.basename(t)}.webp"  # made once: hundreds of large pictures
                if not kept.exists():
                    kept.parent.mkdir(parents=True, exist_ok=True)
                    im.save(kept, "webp", quality=76, method=4)
                pics[t] = (f"i{len(pics) + 1}.webp", kept.read_bytes())
            # A map of where it is (nearly all white and pale grey, and small) stands small under the picture.
            tiny = im.width < 600 and im.resize((1, 1), Image.BOX).convert("L").getpixel((0, 0)) > 195
            fig = [pics[t][0], "" if re.fullmatch(r'(?i)images?|""|.*\.(png|jpe?g)', alt.strip()) else alt.strip(), [], ' class="map"' if tiny else ""]
            continue
        if re.match(r"(?i)learn more|for more info", plain) or re.search(r"https?://|www\.", plain):
            close()
            continue
        credit = is_(r"(?i)credits?|credits-yellow", c)
        if is_(r"quote-text|Box-Text", c):
            close()
            add(f'<blockquote><p>{t}</p>')
            quote = True
            continue
        if quote:
            quote = False
            if is_(r"quote-name|box-credit", c):
                out[-1][1][-1] += f'<p class="who">{t}</p></blockquote>'
                continue
            out[-1][1][-1] += "</blockquote>"
        if credit or is_(r"(?i)caption|quote-name", c):
            if film:
                continue
            if fig:
                fig[2].append(f'<p class="credit">{t}</p>' if credit else f"<p>{t}</p>")
            else:
                add(f'<p class="{"credit" if credit else "note"}">{t}</p>')
            continue
        film = False
        close()
        if c == "table":
            rows = [r for r in t if any(r)]
            if rows:
                add('<table>' + "".join(row(r) for r in rows) + "</table>")
        elif c == "Heading-1-place":
            add(f'<p class="place">{t}</p>')
        elif is_(H2, c) or is_(H3, c):
            add(f"<h{2 if is_(H2, c) else 3}>{t}</h{2 if is_(H2, c) else 3}>")
        elif c == "TimeLineNumber":
            add(f'<p class="year">{t}</p>')
        elif is_(r"attribution|reviewers.*|opening-quotation-attribution", c):
            add(f'<p class="who">{t}</p>')
        else:
            add(f"<p>{t}</p>")
    close()
    return [c for c in out if c[1]], dict(pics.values())


CSS = """h1{font-size:1.6em;line-height:1.2;margin:0 0 .8em}h2{font-size:1.25em;line-height:1.25;margin:1.8em 0 .6em;break-after:avoid}h3{font-size:1.05em;margin:1.5em 0 .5em;break-after:avoid}
p{margin:0 0 .8em}figure{margin:1.2em 0;break-inside:avoid}figure img{display:block;width:100%;height:auto;max-height:78vh;object-fit:contain;border-radius:6px}figcaption{margin-top:.5em;font-size:.82em;line-height:1.4;opacity:.85}figcaption p{margin:0 0 .3em}
.map{margin:.6em 0 1em}.map img{width:auto;max-width:46%;max-height:7.5em;margin:0}
.credit{font-size:.92em;opacity:.75}.note{font-size:.88em;opacity:.85}.place{opacity:.7;margin-top:-.8em}.who{font-size:.88em;opacity:.75;margin:0 0 .2em}.year{font-weight:bold;margin:1em 0 .1em}
blockquote{margin:1.2em 0;padding-left:1em;border-left:3px solid currentColor}blockquote p{font-style:italic}blockquote .who{font-style:normal}
table{font-size:.72em;border-collapse:collapse;width:100%;margin:1em 0}td{padding:.35em .4em;border-top:1px solid;vertical-align:top}td.over{font-weight:bold;padding-top:1.1em}
"""


def doc(title, body, cls=""):
    return f"""<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="en" xml:lang="en"><head><title>{esc(title)}</title><link rel="stylesheet" type="text/css" href="book.css"/></head>
<body{f' class="{cls}"' if cls else ""}>{body}</body></html>"""


def epub(only):
    (W / "books").mkdir(exist_ok=True)
    for slug, p in chosen(only):
        chs, pics = chapters(slug, p)
        files, toc = {}, []
        files["title.xhtml"] = doc(p["title"], f'<figure><img src="cover.webp" alt="{html.escape(p["title"])}, by {html.escape(p["by"])}"/></figure>')
        for n, (name, body) in enumerate(chs):
            f = f"c{n + 1}.xhtml"
            files[f] = doc(name or p["title"], (f"<h1>{esc(name)}</h1>" if name else "") + "\n".join(body))
            toc.append((name or "Opening picture", f))
        files["end.xhtml"] = doc("About this edition", f"""<h1>About this edition</h1><p>{esc(p["title"])} is NASA’s own book, first published by NASA in {p["year"]} and free from nasa.gov. NASA’s work isn’t under copyright in the United States. Pictures made with others keep their credits beneath them.</p>
<p>Story Heart set it again for the phone: the videos, the links and NASA’s badge are left out, and the pictures are made smaller. NASA hasn’t endorsed Story Heart or this edition.</p>""")
        toc.append(("About this edition", "end.xhtml"))
        spine = list(files)
        used = "".join(files.values())
        files.update({n: b for n, b in pics.items() if f'"{n}"' in used})
        cover = W / "covers" / f"nasa-{slug}.webp"
        if cover.exists():
            files["cover.webp"] = cover.read_bytes()
        files["book.css"] = CSS
        files["nav.xhtml"] = f"""<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><title>{esc(p['title'])}</title></head>
<body><nav epub:type="toc"><ol>{''.join(f'<li><a href="{f}">{esc(l)}</a></li>' for l, f in toc)}</ol></nav></body></html>"""
        kind = {"xhtml": "application/xhtml+xml", "webp": "image/webp", "css": "text/css"}
        prop = {"nav.xhtml": ' properties="nav"', "cover.webp": ' properties="cover-image"'}
        items = "".join(f'<item id="{f.replace(".", "-")}" href="{f}" media-type="{kind[f.rsplit(".", 1)[1]]}"{prop.get(f, "")}/>' for f in files)
        files["book.opf"] = f"""<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">story-heart:nasa-{slug}</dc:identifier><dc:title>{esc(p['title'])}</dc:title><dc:creator>{esc(p['by'])}</dc:creator>
<dc:language>en</dc:language><dc:publisher>NASA</dc:publisher><dc:date>{p['year']}</dc:date><dc:source>{p['from']}</dc:source>
<meta property="dcterms:modified">2026-12-25T00:00:00Z</meta></metadata>
<manifest>{items}</manifest><spine>{''.join(f'<itemref idref="{n.replace(".", "-")}"/>' for n in spine)}</spine></package>"""
        out = W / "books" / f"nasa-{slug}.epub"
        stamp = lambda n: zipfile.ZipInfo(n, (2026, 12, 25, 0, 0, 0))
        with zipfile.ZipFile(out, "w") as z:
            z.writestr(stamp("mimetype"), "application/epub+zip", zipfile.ZIP_STORED)
            z.writestr(stamp("META-INF/container.xml"), '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>', zipfile.ZIP_DEFLATED)
            for name, data in files.items():
                if not name.endswith((".webp", ".css")):
                    ElementTree.fromstring(data)
                z.writestr(stamp(f"OEBPS/{name}"), data, zipfile.ZIP_STORED if name.endswith(".webp") else zipfile.ZIP_DEFLATED)
        words = len(re.sub(r"<[^>]+>", " ", used).split())
        print(f"{slug:48} {len(chs)} chapters, {words} words, {sum(f.endswith('.webp') for f in files)} pictures, {out.stat().st_size / 1e6:.1f} MB", flush=True)


def listed(only):
    """The app's list (src/lib/nasaBooks.json), once every book and cover is made."""
    rows = []
    for slug, p in PICKS.items():
        made = W / "books" / f"nasa-{slug}.epub"
        n = sum(f.endswith(".webp") and "/i" in f for f in zipfile.ZipFile(made).namelist())
        rows.append({"id": f"nasa-{slug}", "title": p["title"], "author": p["by"], "year": p["year"], "parts": f"{n} pictures", "about": p["about"], "size": round(made.stat().st_size / 1024), "tone": p["cover"]["tone"]})
    (M.ROOT / "src/lib/nasaBooks.json").write_text(json.dumps({"base": "https://github.com/inigo-code/story-heart/releases/download/picture-books/", "books": rows}, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(len(rows), "books listed")


def covers(only):
    """A picture from the book from edge to edge, with its name over the top."""
    CW, CH = M.COVER
    (W / "covers").mkdir(exist_ok=True)
    todo, tiles = chosen(only), []
    font = lambda name, f: f"@font-face{{font-family:'{name}';src:url('{(M.ROOT / 'assets/fonts' / f).as_uri()}')}}"
    for n, (slug, p) in enumerate(todo):
        c = p["cover"]
        z = zipfile.ZipFile(W / "from" / f"{slug}.epub")
        (pic,) = [f for f in z.namelist() if f.endswith("/" + c["pic"])]
        im = Image.open(io.BytesIO(z.read(pic))).convert("RGB")
        im.thumbnail((2400, 2400), Image.LANCZOS)
        art = W / "covers" / f"{slug}.png"
        im.save(art)
        k = c.get("h", CH) / im.height  # x is a share of the picture's width
        shade = c.get("shade", "0,0,0")
        tiles.append(f"""<div class="c" style="left:{n % 6 * CW}px;top:{n // 6 * CH}px;background:{c.get('bg', '#000')}">
<div class="a" style="background:url('{art.as_uri()}') {-c['x'] * im.width * k}px {c.get('y', 0)}px/{im.width * k}px auto no-repeat"></div>
<div class="s" style="background:linear-gradient(rgba({shade},.82),rgba({shade},.6) 26%,rgba({shade},0) 56%)"></div>
<div class="t" style="color:{c['fg']}"><h1>{M.whole(html.escape(p['title'], quote=False))}</h1><p>{html.escape(p['by'], quote=False)}</p></div></div>""")
    page = W / "covers.html"
    page.write_text(f"""<!doctype html><meta charset="utf-8"><style>
{font('Title', 'Bricolage-Cover.ttf')}{font('By', 'DMSans-Cover.ttf')}
body{{margin:0}} .c{{position:absolute;width:{CW}px;height:{CH}px;overflow:hidden}} .a,.s{{position:absolute;inset:0}}
.t{{position:absolute;left:54px;right:44px;top:54px}} h1{{margin:0;font:400 100px/1.0 'Title';letter-spacing:-.02em;text-wrap:balance}}
p{{margin:20px 0 0;font:400 23px/1.3 'By';letter-spacing:.06em;text-transform:uppercase;opacity:.92}}
</style>{''.join(tiles)}<script>
document.fonts.ready.then(async()=>{{await Promise.all(['Title','By'].map(f=>document.fonts.load('40px "'+f+'"','aç')));
for(const t of document.querySelectorAll('.t')){{const h=t.querySelector('h1');let s=106;
do{{h.style.fontSize=s+'px';s-=2}}while(s>30&&(h.offsetHeight>330||h.scrollWidth>h.clientWidth+1))}}
setTimeout(()=>window.ready=true,600)}})</script>""", "utf-8")
    rows = (len(todo) + 5) // 6
    for (slug, _), im in zip(todo, M.shots(page, [(n % 6 * CW, n // 6 * CH, CW, CH) for n in range(len(todo))], (6 * CW, rows * CH))):
        im.save(W / "covers" / f"nasa-{slug}.webp", quality=84, method=6)


def sheet(only):
    s = [x for x, _ in chosen(only)]
    im = Image.new("RGB", (len(s) * 278 + 18, 426), "#F7F3EC")
    for n, x in enumerate(s):
        im.paste(Image.open(W / "covers" / f"nasa-{x}.webp").resize((260, 390), Image.LANCZOS), (18 + n * 278, 18))
    im.save(W / "covers.png")


if __name__ == "__main__":
    globals()[sys.argv[1]](sys.argv[2:])
