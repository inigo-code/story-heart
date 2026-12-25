"""Picture books for the free library, from Pratham Books' StoryWeaver (CC BY 4.0), laid out again for a phone.

StoryWeaver gives its files only to signed-in readers, so the books come from Pratham's open channel on Kolibri
(studio.learningequality.org), published in 2018 and marked CC BY. Each is a PDF of wide pages, too small to read on a
phone: this takes out its pictures, words and credits and makes an EPUB of it, one page to a picture, words large under it.

    python -I -X utf8 tools/library/make_picturebooks.py get      # the PDFs of the books in picturebooks.json
    ... read      # words, pictures and credits out of each (picturebooks-work/read), and what looks wrong
    ... text ta   # every book's words, to proofread (en or ta, then slugs if not all)
    ... covers    # portrait covers from each book's own cover picture
    ... sheet     # all the covers on one picture
    ... epub      # the books, into picturebooks-work/books, checked
    ... list      # src/lib/picturebooks.json, for the app (with Book Dash's, make_bookdash.py)

picturebooks.json, beside this file, is written by hand: which books, the covers' cut and colours, and the corrections
(`fix`: the printed words, then ours). Needs pymupdf, fonttools, pillow, numpy."""
import html
import io
import json
import re
import subprocess
import sys
import tempfile
import time
import urllib.request
import zipfile
from pathlib import Path
from xml.etree import ElementTree

import numpy as np
import pymupdf
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from tamil_glyphs import glyph_names, in_order  # noqa: E402

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
WORK = HERE / "picturebooks-work"
PICKS = json.loads((HERE / "picturebooks.json").read_text("utf-8"))
STORE = "https://studio.learningequality.org/content/storage"
CHANNEL = None


def channel():
    """Pratham's channel: every book's title, file and publisher (k.json, from its Kolibri database)."""
    global CHANNEL
    if CHANNEL is None:
        CHANNEL = list(json.loads((WORK / "k.json").read_text("utf-8")).values())
    return CHANNEL


packed = lambda s: re.sub(r"\s+", "", s)


def find(title, lang, file=None):
    """A book by its title among Pratham's own, or by its `file` (its first letters) where a volunteer translated it."""
    if file:
        (o,) = [o for o in channel() if o["f"].startswith(file)]
        return o
    name = {"en": "English", "ta": "Tamil"}[lang]
    hits = [o for o in channel() if packed(o["t"]) == packed(title) and any(p[2] == "Pratham Books" and name in p[3].split("-")[-1] for p in o["paths"])]
    if not hits:
        raise SystemExit(f"not in the channel: {title}")
    return hits[0]


def books(only=()):
    """Every book to make: (id, slug, language, its line in picturebooks.json, its line in the channel)."""
    for slug, p in PICKS["books"].items():
        if only and slug not in only:
            continue
        for lang in ("en", "ta"):
            if p.get(lang):
                yield f"pb-{lang}-{slug}", slug, lang, p, find(p[lang], lang, p.get("from", {}).get(lang))


def get(only):
    (WORK / "pdf").mkdir(parents=True, exist_ok=True)
    for _, _, _, _, o in books(only):
        f = WORK / "pdf" / f"{o['f']}.pdf"
        if f.exists():
            continue
        url = f"{STORE}/{o['f'][0]}/{o['f'][1]}/{o['f']}.pdf"
        f.write_bytes(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "StoryHeart/1.0 (reading app)"}), timeout=90).read())
        print("got", o["t"])
        time.sleep(1)


# ---------------------------------------------------------------- reading

unsure = {}


def lines(doc, page, id_=""):
    """The page's lines from top to bottom: [top, left, right, size, runs], a run being [words, italic, bold]."""
    names = glyph_names(doc, page)
    rows = []
    for tr in page.get_texttrace():
        font = tr["font"].split("+")[-1]
        tamil = names.get(font, {})
        style = ("Italic" in font or "Oblique" in font, "Bold" in font)
        for code, glyph, origin, box in tr["chars"]:
            c = chr(code)
            if tamil and (code == 65533 or code < 32):
                sure, c = tamil.get(glyph, (0, "�"))
                if sure < 0.8:
                    unsure.setdefault(id_, set()).add((page.number + 1, glyph, round(sure, 2), c))
            elif code < 32 or code in (0x200B, 0xFEFF, 0xAD):
                continue
            for r in rows:
                if abs(r[0] - origin[1]) < 2.5:
                    break
            else:
                r = [origin[1], []]
                rows.append(r)
            r[1].append((origin[0], box[2], c, tr["size"], style))
    out = []
    for y, chars in sorted(rows, key=lambda r: r[0]):
        chars.sort(key=lambda c: c[0])
        runs = []
        for c in chars:
            if c[2].isspace() and runs:
                runs[-1][0] += " "
            elif runs and (runs[-1][1], runs[-1][2]) == c[4]:
                runs[-1][0] += c[2]
            else:
                runs.append([c[2], *c[4]])
        runs = [[re.sub(r"[ \xa0]+", " ", in_order(t)), i, b] for t, i, b in runs]
        if "".join(t for t, _, _ in runs).strip():
            solid = [c for c in chars if not c[2].isspace()]
            out.append([y, solid[0][0], max(c[1] for c in solid), solid[0][3], runs])
    return out


def words(line):
    return "".join(t for t, _, _ in line[4]).strip()


def picture(doc, page):
    """The page's picture (the largest on it) and where it stands."""
    best = None
    for x in page.get_images():
        for r in page.get_image_rects(x[0]):
            if x[2] >= 300 and r.width > 150 and (best is None or r.width * r.height > best[1].width * best[1].height):
                best = (x[0], r)
    return best


def paragraphs(ls, right, verse=False):
    """Lines into paragraphs. A gap starts a new one; inside one, a line that stopped early though the next word would have
    fitted was broken on purpose, and stays broken (a line break), as in a list, if a sentence ended there. Any other break
    mid-sentence only came from the page's width. (`verse`: every line that could have gone on is a line of a poem.)"""
    if len(ls) > 4 and not verse:
        right = min(right, max(ln[2] - ln[1] for ln in ls) + 4)
    out = []
    gaps = [(ln[0] - prev[0]) / ln[3] for prev, ln in zip(ls, ls[1:])]
    # Some pages are set with wide lines: there a paragraph's gap is wider than the page's own.
    wide = max(1.9, 1.2 * min(gaps)) if gaps else 1.9
    for n, ln in enumerate(ls):
        gap = gaps[n - 1] if n else 0
        ends = n and re.search(r"[.!?…:)\"”’*]$", words(ls[n - 1])) and ls[n - 1][2] - ls[n - 1][1] < 0.8 * right
        if n and gap <= (1.9 if ends else wide):
            prev = ls[n - 1]
            first = words(ln).split(" ")[0]
            width = (ln[2] - ln[1]) * len(first) / max(1, len(words(ln)))
            fits = (prev[2] - prev[1]) + width + 0.3 * ln[3] < right - 8
            ended = re.search(r"[.!?…:;)\"”’'*]$|\.\.\.$", words(prev))
            # The end of a speech and who said it stay on one line: "…” said Ammachi", "…” என்றார்".
            goes_on = re.match(r"[a-z]|என்[றபக]|புலம்பி|கிசுகிசு|மெல்ல", words(ln))
            if fits and verse or fits and not goes_on and (ended or re.match(r"(\d+[.)]|-|–) ", words(ln))):
                out[-1].append(["\n", False, False])
            else:
                # A word cut at its own hyphen goes back together.
                if not re.search(r"\w-$", words(prev)):
                    out[-1].append([" ", False, False])
        else:
            out.append([])
        out[-1] += [list(r) for r in ln[4]]
    return [p for p in (tidy(p) for p in out) if p]


def tidy(runs):
    """Runs joined where the style doesn't change, spaces kept outside the styled words, single, and none by a break."""
    marked = []
    for t, i, b in runs:
        lead, core, tail = re.fullmatch(r"(\s*)(.*?)(\s*)", t, re.S).groups()
        if lead:
            marked.append([lead, None, None])
        if core:
            marked.append([core, i, b])
        if tail:
            marked.append([tail, None, None])
    out = []
    for n, (t, i, b) in enumerate(marked):
        if i is None:
            t = "\n" if "\n" in t else " "
            if out and out[-1][1] is None:
                out[-1][0] = "\n" if "\n" in out[-1][0] + t else " "
                continue
            out.append([t, None, None])
        else:
            out.append([t, i, b])
    while out and out[0][1] is None:
        out.pop(0)
    while out and out[-1][1] is None:
        out.pop()
    done = []
    for n, (t, i, b) in enumerate(out):
        if i is None:
            before, after = out[n - 1][1:], out[n + 1][1:]
            i, b = before if before == after else (False, False)
        if done and done[-1][1:] == [i, b]:
            done[-1][0] += t
        else:
            done.append([t, i, b])
    return done


def credit_text(doc, first):
    """The credits pages' words, one after the other, without the notes around them."""
    out = []
    for p in list(doc)[first:-1] or [doc[-1]]:  # (now and then the credits come last of all)
        ls = [ln for ln in lines(doc, p) if 125 < ln[0] < 450]
        out.append(" ".join(words(ln) for ln in ls))
    return re.sub(r"\s+", " ", " ".join(out))


def read(only):
    (WORK / "read").mkdir(exist_ok=True)
    for id_, slug, lang, p, o in books(only):
        doc = pymupdf.open(WORK / "pdf" / f"{o['f']}.pdf")
        ends = [i for i, pg in enumerate(doc) if i and re.search("This book was made possible by|Story Attribution|Illustration Attributions", pg.get_text())]
        first = ends[0]
        cover = lines(doc, doc[0], id_)
        credit = credit_text(doc, first)
        foot = " ".join(pg.get_text() for pg in doc)
        pages = []
        for n in range(1, first):
            pg = doc[n]
            pic = picture(doc, pg)
            ls = lines(doc, pg, id_)
            ls = [ln for ln in ls if not (re.fullmatch(r"\d+", words(ln)) and ln[0] > 555)]
            # The words' column: the page's width, or what the picture leaves of it.
            right = 762
            if pic and pic[1].width < 560:
                right = 235 if pic[1].width > 450 else 365
            if n + 1 in p.get("drop", {}).get(lang, []):
                continue
            verse = p.get("verse") in (True, lang) and pic is not None
            if verse:
                right = 525
            # (Now and then a letter slipped past the comma: "a bal,l by Reshu Singh".)
            alt = re.search(rf"Page {n + 1}: (.*?), ?(\w?) ?by [^:]*?©", credit)
            pages.append({"pic": pic[0] if pic else None, "alt": (alt[1] + alt[2]).strip() if alt else "", "paras": paragraphs(ls, right, verse)})
        # A picture repeated over several pages (long words, in Tamil) is one page here, as is a page of words alone.
        joined = []
        for q in pages:
            # (A poem's notes after it are a page of their own.)
            if joined and (q["pic"] == joined[-1]["pic"] or q["pic"] is None and not p.get("verse") in (True, lang)):
                joined[-1]["paras"] += q["paras"]
            else:
                joined.append(q)
        pages = joined
        last = [ln for ln in lines(doc, doc[-1], id_) if 60 < ln[0] < 420 and ln[1] > 400]
        level = re.search(r"Level (\d)", doc[-1].get_text())
        who = lambda k: (re.search(rf"{k}s?: *(.+)", "\n".join(words(x) for x in cover)) or [None, ""])[1].strip()
        year = re.findall(r"© ?Pratham Books ?, ?(\d{4})", credit)
        support = re.findall(r"The development of this book has been supported by (.+?)\.(?= [A-Z]|$)", credit)
        got = {
            "id": id_, "title": o["t"].strip(), "author": who("Author"), "illustrator": who("Illustrator"), "translator": who("Translator"),
            "level": int(level[1]) if level else None, "about": " ".join(words(x) for x in last), "year": min(year) if year else "",
            "cover": picture(doc, doc[0])[0], "support": support[0].strip() if support else "", "credit": credit, "pages": pages,
        }
        (WORK / "read" / f"{id_}.json").write_text(json.dumps(got, ensure_ascii=False, indent=1), "utf-8")
        alone = sum(1 for q in pages if not q["paras"])
        print(f"{id_:38} {len(pages)} pages, {alone} without words, {sum(1 for q in pages if q['pic'] is None)} without picture, level {got['level']}, {got['year']}, {got['author']} / {got['illustrator']} / {got['translator']} | {got['support'][:90]}", "| UNSURE " + str(unsure[id_]) if id_ in unsure else "", flush=True)


TA = "\u0b80-\u0bff"


def cleaned(s, last=True):
    """Slips found all over the files: no space after a full stop or comma, one before it, one inside a quotation mark, and a
    word cut at its hyphen. (`last`: nothing follows in the paragraph, so a mark at the end closes.)"""
    s = re.sub(r"\s+([.,!?])(?!\.)", r"\1", s)
    s = re.sub(rf"(?<=[{TA}]) :(?=\s|$)", ":", s)
    s = re.sub(r"(\.\.) +([!?])", r"\1\2", s)
    s = re.sub(rf"([{TA}]{{4}}[.!?]|(?<=[^\s“\"])\.\.\.)(?=[{TA}“])", r"\1 ", s)
    s = re.sub(r"([a-z]{2}[.!?])(?=[A-Z])", r"\1 ", s)
    s = re.sub(rf",(?=[A-Za-z{TA}])", ", ", s)
    s = re.sub(rf"([.!?,][”\"])(?=[A-Za-z{TA}])", r"\1 ", s)
    s = re.sub(r"([a-z0-9])- (?=[a-z])", r"\1-", s)
    s = re.sub(r"\s*--\s*", " – ", s)
    s = re.sub(r"^- (?=\S)", "• ", s)
    s = re.sub(r"“\s+", "“", s)
    return re.sub(r"([.!?,…*]) +[”\"](?=\s|$)" if last else r"([.!?,…*]) +[”\"](?=\s\S)", r"\1”", s)


def quotes(s):
    """Straight marks into the curled ones the app sets everywhere, and closing ones that stand where one should open."""
    s = s.replace("‘‘", "“").replace("’’", "”").replace("''", '"')
    s = re.sub(r"(^|\s)”(?=\S)", r"\1“", s)
    s = re.sub(rf"(^|[\s(])’(?=[{TA}])", r"\1‘", s)
    s = re.sub(r"(^|[\s(\[—–-])\"(?=\S)", r"\1“", s)
    s = s.replace('"', "”")
    s = re.sub(r"(^|[\s(\[“])'(?=\S)", r"\1‘", s)
    return s.replace("'", "’")


def mended(b, fixes):
    """The book with picturebooks.json's corrections made; each must be found, so none goes stale unseen. A ¶ in a correction
    starts a new paragraph, a \n a new line; a third value keeps it to that page."""
    b["about"] = cleaned(b["about"])
    for q in b["pages"]:
        q["paras"] = [p for p in (tidy([[cleaned(t, n == len(p) - 1), i, b_] for n, (t, i, b_) in enumerate(p)]) for p in q["paras"]) if p]
    for old, new, *only in fixes:
        hits = 0
        for n, q in enumerate(b["pages"]):
            if only and n + 2 != only[0]:
                continue
            paras = []
            for para in q["paras"]:
                cut = [[]]
                for t, i, bold in para:
                    hits += t.count(old)
                    first, *more = t.replace(old, new).split("¶")
                    cut[-1].append([first, i, bold])
                    cut += [[[m, i, bold]] for m in more]
                paras += cut
            q["paras"] = [p for p in (tidy(p) for p in paras) if p]
        if old in b["about"]:
            b["about"] = b["about"].replace(old, new)
            hits += 1
        if not hits:
            raise SystemExit(f"{b['id']}: not found: {old!r}")
    for q in b["pages"]:
        for para in q["paras"]:
            # A paragraph all but wholly in one style is in it altogether (a stray bracket or mark).
            for k in (1, 2):
                if sum(len(r[0]) for r in para if r[k]) > 0.85 * sum(len(r[0]) for r in para):
                    for r in para:
                        r[k] = True
            whole = "".join(r[0] for r in para)
            curled = quotes(whole)
            if len(curled) == len(whole):
                for run in para:
                    run[0], curled = curled[: len(run[0])], curled[len(run[0]) :]
            else:
                for run in para:
                    run[0] = quotes(run[0])
            # A space typed after a mark that opens, within a run or where one ends.
            for i, run in enumerate(para):
                run[0] = re.sub(r"([“‘])\s+(?=\S)", r"\1", run[0])
                if i and re.search(r"[“‘]\s*$", para[i - 1][0]):
                    para[i - 1][0], run[0] = para[i - 1][0].rstrip(), run[0].lstrip()
        q["paras"] = [tidy(p) for p in q["paras"]]
        # An opening quotation mark set apart from its words goes back to them.
        for i in range(len(q["paras"]) - 2, -1, -1):
            if "".join(r[0] for r in q["paras"][i]).strip() in "“‘":
                q["paras"][i : i + 2] = [[["“" if "“" in q["paras"][i][0][0] else "‘", *q["paras"][i + 1][0][1:]], *q["paras"][i + 1]]]
    b["about"] = quotes(b["about"])
    for k in ("title", "author", "illustrator", "translator"):
        b[k] = quotes(b[k])
    return b


def plain(para):
    return "".join(f"_{t}_" if i else f"*{t}*" if b else t for t, i, b in para).replace("\n", " / ")


def ours():
    """picturewords.txt: whole pages set in Story Heart's own corrected words, {(slug, language): {page: words}}."""
    out, slug = {}, None
    for ln in (HERE / "picturewords.txt").read_text("utf-8").splitlines():
        if ln.startswith("#### "):
            slug = ln[5:].strip()
        elif slug and (m := re.fullmatch(r"(E?)(\d+)(?: (.*))?", ln)):
            pages = out.setdefault((slug, "en" if m[1] else "ta"), {})
            assert int(m[2]) not in pages, ln
            pages[int(m[2])] = m[3] or ""
        else:
            assert not slug or not ln, ln
    return out


OURS = ours()


def styled(words_):
    """A line of picturewords.txt as paragraphs of runs."""
    return [[[re.sub(r"\s*/\s*", "\n", t.strip("*_") if len(t) > 1 and t[0] == t[-1] and t[0] in "*_" else t), t[0] == "_", t[0] == "*"]
             for t in re.split(r"(\*[^*]+\*|_[^_]+_)", para) if t] for para in words_.split("¶") if para]


def named(who):
    """A name typed all in small letters, or all in capitals, with its capitals as names have them."""
    words_ = who.split(" ")
    if not any(w[:1].islower() for w in words_) and not any(len(w) > 4 and w.isupper() for w in words_) or len(words_) > 3:
        return who
    return " ".join(w if len(w) == 1 and w.isupper() else w[:1].upper() + (w[1:].lower() if w.isupper() else w[1:]) for w in words_)


def loaded(id_):
    lang, slug = id_.split("-", 2)[1:]
    b = json.loads((WORK / "read" / f"{id_}.json").read_text("utf-8"))
    p = PICKS["books"][slug]
    for n, words_ in OURS.get((slug, lang), {}).items():
        b["pages"][n - 2]["paras"] = styled(words_)
    # A book printed in both languages at once: its Tamil edition here is Tamil alone.
    if lang == "ta" and p.get("tamil_alone"):
        for q in b["pages"]:
            q["paras"] = [para for para in q["paras"] if re.search(f"[{TA}]", "".join(t for t, _, _ in para))]
    b["title"] = re.sub(r"\s+", " ", p.get("title", {}).get(lang, b["title"]))
    b.update(p.get("who", {}))
    for k in ("author", "illustrator", "translator"):
        b[k] = ", ".join(named(w) for w in b[k].split(", ")) if b[k] else b[k]
    return mended(b, p.get("fix", {}).get(lang, []))


def text(args):
    lang, only = args[0], args[1:]
    for id_, _, lg, _, _ in books(only):
        if lg != lang:
            continue
        b = loaded(id_)
        print(f"\n## {b['title']} | {b['about']}")
        for n, q in enumerate(b["pages"]):
            print(n + 2, " ¶ ".join(plain(x) for x in q["paras"]) or f"(picture: {q['alt']})")


# ---------------------------------------------------------------- covers

COVER = (600, 900)


def shots(page, boxes, size, scale=1):
    """Pictures of parts of an HTML file, (x, y, width, height) each, drawn by a browser (shots.mjs)."""
    with tempfile.TemporaryDirectory() as tmp:
        plan = {"width": size[0], "height": size[1], "scale": scale, "boxes": [[*b, str(Path(tmp) / f"{n}.png")] for n, b in enumerate(boxes)]}
        (Path(tmp) / "plan.json").write_text(json.dumps(plan), "utf-8")
        subprocess.run(["node", str(HERE / "shots.mjs"), str(page), str(Path(tmp) / "plan.json")], check=True)
        return [Image.open(b[4]).convert("RGB") for b in plan["boxes"]]


def rgb(doc, xref):
    """A picture from the PDF, in plain RGB."""
    px = pymupdf.Pixmap(doc, xref)
    if px.colorspace is None or px.colorspace.n != 3:
        px = pymupdf.Pixmap(pymupdf.csRGB, px)
    if px.alpha:
        px = pymupdf.Pixmap(px, 0)
    return Image.frombytes("RGB", (px.width, px.height), px.samples)


def covers(only):
    """A cover as the app's books have: two by three, the title large at the top, the book's own cover picture at the foot."""
    (WORK / "art").mkdir(exist_ok=True)
    (WORK / "covers").mkdir(exist_ok=True)
    W, H = COVER
    todo, tiles = list(books(only)), []
    font = lambda name, f: f"@font-face{{font-family:'{name}';src:url('{(ROOT / 'assets/fonts' / f).as_uri()}')}}"
    for n, (id_, slug, lang, p, o) in enumerate(todo):
        c, b = p["cover"], loaded(id_)
        art = WORK / "art" / f"{slug}.png"
        if not art.exists():
            rgb(pymupdf.open(WORK / "pdf" / f"{o['f']}.pdf"), b["cover"]).save(art)
        im = Image.open(art)
        if c.get("cut"):  # a ragged or empty strip at the picture's foot
            im = im.crop((0, 0, im.width, im.height - c["cut"]))
        k = W / c["w"]
        h = round(im.height * k)
        top = H - h
        ta = lang == "ta"
        drew = [w for w in b["illustrator"].split(", ") if w not in b["author"].split(", ")]
        by = " & ".join(w for w in (b["author"], ", ".join(drew)) if w)
        panel = "" if c.get("plain") else f'<svg width="{W}" height="{top + 46}"><path d="M0 0H{W}V{top + 8}Q{W * 0.55} {top + 62} 0 {top + 22}Z" fill="{c["bg"]}"/></svg>'
        tiles.append(f"""<div class="c" style="left:{n % 6 * W}px;top:{n // 6 * H}px;background:{c['bg']}">
<div class="a" style="top:{top}px;height:{h}px;background:url('{art.as_uri()}') {-c['x'] * k}px 0/{im.width * k}px auto;{'mix-blend-mode:multiply;' if c.get('tint') else ''}{'-webkit-mask:linear-gradient(transparent,#000 12px);' if c.get('plain') else ''}"></div>{panel}
<div class="t {lang}" data-room="{top - 46}" style="color:{c['fg']}"><h1 lang="{lang}">{whole(html.escape(b['title'], quote=False))}</h1><p>{html.escape(by, quote=False)}</p></div></div>""")
    page = WORK / "covers.html"
    page.write_text(f"""<!doctype html><meta charset="utf-8"><style>
{font('Title', 'Bricolage-Cover.ttf')}{font('Title Ta', 'NotoSansTamil-ExtraBold.ttf')}{font('By', 'DMSans-Cover.ttf')}
body{{margin:0}} .c{{position:absolute;width:{W}px;height:{H}px;overflow:hidden}} .a{{position:absolute;left:0;width:100%}} svg{{position:absolute;left:0;top:0}}
.t{{position:absolute;left:54px;right:44px;top:54px}} h1{{margin:0;font:400 100px/1.0 'Title';letter-spacing:-.02em;text-wrap:balance}} .ta h1{{font-family:'Title Ta';letter-spacing:0;line-height:1.28;margin-top:-.16em}}
p{{margin:18px 0 0;font:400 23px/1.3 'By';letter-spacing:.06em;text-transform:uppercase;opacity:.92}}
</style>{''.join(tiles)}<script>
document.fonts.ready.then(async()=>{{await Promise.all(['Title','Title Ta','By'].map(f=>document.fonts.load('40px "'+f+'"','aஅ')));
for(const t of document.querySelectorAll('.t')){{const h=t.querySelector('h1');let s=t.classList.contains('ta')?84:104;
do{{h.style.fontSize=s+'px';s-=2}}while(s>30&&(t.offsetHeight+54>+t.dataset.room||h.scrollWidth>h.clientWidth+1))}}
setTimeout(()=>window.ready=true,400)}})</script>""", "utf-8")
    rows = (len(todo) + 5) // 6
    for (id_, *_), im in zip(todo, shots(page, [(n % 6 * W, n // 6 * H, W, H) for n in range(len(todo))], (6 * W, rows * H))):
        im.save(WORK / "covers" / f"{id_}.webp", quality=84, method=6)
    print(len(todo), "covers,", sum(f.stat().st_size for f in (WORK / "covers").glob("*.webp")) // 1024, "KB")


def sheet(only):
    """All the covers on one picture, to look over."""
    todo = [(i, l) for i, _, l, _, _ in books(only)]
    w, h, gap = 260, 390, 18
    for lang in ("en", "ta"):
        ids = [i for i, l in todo if l == lang]
        im = Image.new("RGB", (6 * (w + gap) + gap, (len(ids) + 5) // 6 * (h + gap) + gap), "#F7F3EC")
        for n, i in enumerate(ids):
            im.paste(Image.open(WORK / "covers" / f"{i}.webp").resize((w, h), Image.LANCZOS), (gap + n % 6 * (w + gap), gap + n // 6 * (h + gap)))
        im.save(WORK / f"covers-{lang}.png")


# ---------------------------------------------------------------- the books

# The page is the reader's (reader/main.js, `picture-page`): the picture, then the words, balanced in the screen's height.
# What's here is the books' own: above all how large the words are for the level.
CSS = """body{margin:0}
figure{margin:0 auto;text-align:center}
figure img{display:block;width:100%;height:auto;margin:0 auto}
figure.in img{border-radius:12px}
p{margin:.62em 0 0}
.words{margin-top:1.1em;padding:0 24px}
.words>:first-child{margin-top:0}
.one .words{font-size:1.62em}
.two .words{font-size:1.36em}
.three .words{font-size:1.12em}
.four .words{font-size:1.06em}
.one .words:lang(ta){font-size:1.5em}
.two .words:lang(ta){font-size:1.24em}
.three .words:lang(ta),.four .words:lang(ta){font-size:1.04em}
.few .words p{text-align:center;text-wrap:balance}
.much .words:lang(en),.much .words:lang(ta){font-size:1em}
.words h2{margin:0;font-size:1.2em;line-height:1.3;text-align:start}
.words p+h2{margin-top:1em}
.words .also{font-size:.72em;opacity:.75;margin-top:.7em}
.card .words{margin:0 24px;padding:20px;border-radius:12px;--card:CARD}
.words .note{font-size:.85em;opacity:.8}
.title .words>*{text-align:center}
.title h1{margin:0;font-size:2em;line-height:1.15;text-wrap:balance}
.title .words p{margin:.7em 0 0;font-size:.95em}
.end .words{font-size:.95em}
.end p{margin:.7em 0 0}
"""
LEVEL = {1: "one", 2: "two", 3: "three", 4: "four"}
SAY = {
    "en": {"by": "Written by", "art": "Pictures by", "tr": "English translation by", "story": "The story", "about": "About this book"},
    "ta": {"by": "எழுதியவர்:", "art": "படங்கள்:", "tr": "தமிழில்:", "story": "கதை", "about": "இந்தப் புத்தகம் பற்றி"},
}
esc = lambda s: html.escape(s, quote=False)
# "Dum-a-Dum" stays on one line.
whole = lambda s: re.sub(r"\S+-\S+", r'<span style="white-space:nowrap">\g<0></span>', s)


def inline(para):
    out = "".join(f"<{'em' if i else 'strong'}>{esc(t)}</{'em' if i else 'strong'}>" if i or b else esc(t) for t, i, b in para)
    return out.replace("\n", "<br/>")


def shown(q, lang, level):
    """A page's words as XHTML, and how it stands: `few` words are centred, `much` are set at the reader's own size."""
    out, latin = [], []
    for para in q["paras"]:
        t = "".join(r[0] for r in para)
        # A heading: bold, short, and not a sound ("KRRR!"), a speech or a numbered line, unless it opens a page of several paragraphs.
        opens = para is q["paras"][0] and len(q["paras"]) > 1 and len(t) > 13
        heading = all(r[2] for r in para) and len(t) < 90 and not re.match(r"[\d“]", t) and (opens or (level > 2 and not re.search(r"[.!”]$", t.strip()))) and len(q["paras"]) > 1
        # The bilingual book gives the English first: here the Tamil leads, with the English under it.
        if lang == "ta" and not re.search(r"[\u0b80-\u0bff]", t) and re.search(r"[a-z]", t) and any(re.search(r"[\u0b80-\u0bff]", "".join(r[0] for r in p)) for p in q["paras"]):
            latin.append(f'<p class="also" lang="en">{inline(para)}</p>')
        elif heading:
            out.append(f"<h2>{inline([[r[0], r[1], False] for r in para])}</h2>")
        elif t.startswith("*") and len(t) < 260:
            out.append(f'<p class="note">{inline(para)}</p>')
        else:
            out.append(f"<p>{inline(para)}</p>")
    n = sum(len(r[0]) for para in q["paras"] for r in para)
    how = "few" if n <= 130 and len(q["paras"]) <= 3 and "<h2>" not in "".join(out) else "much" if n > 700 else ""
    return "".join(out + latin), how


def xhtml(lang, title, cls, body):
    return f"""<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="{lang}" xml:lang="{lang}">
<head><title>{esc(title)}</title><link rel="stylesheet" type="text/css" href="book.css"/></head>
<body class="picture-page {cls}">{body}</body>
</html>"""


def level_of(slug):
    return PICKS["books"][slug].get("level") or json.loads((WORK / "read" / f"pb-en-{slug}.json").read_text("utf-8"))["level"]


def theirs_of(b):
    """Whose the translation is, when a volunteer made it and kept it: "name, year"."""
    return [f"{esc(named(who))}, {year}" for who, year in re.findall(r"translation lies with ([^,]+?) ?, (\d{4})", b["credit"]) if who != "Pratham Books"]


def year_of(b):
    return re.search(r"© ?Pratham Books ?, ?(\d{4})", b["credit"].split("Based on Original story", 1)[-1])[1]


def webp(im):
    if im.width > 1200:
        im = im.resize((1200, round(im.height * 1200 / im.width)), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, "webp", quality=80, method=6)
    return out.getvalue()


def bare(im):
    """How much of a picture is one flat colour, and whether that's the paper's white."""
    a = np.asarray(im.resize((60, 60))).astype(int)[8:52, 8:52].reshape(-1, 3)
    mid = np.median(a, 0)
    return (np.abs(a - mid).max(1) < 28).mean(), mid.min() > 246


def trimmed(im):
    """A drawing on white without the white around it, and how much of the page's width it may take."""
    a = np.asarray(im).astype(int)
    if min(np.median(a[:, :4]), np.median(a[:, -4:]), np.median(a[:4]), np.median(a[-4:])) < 244:
        return im, 1
    ink = a.min(2) < 236
    down, across = np.flatnonzero(ink.mean(1) > 0.004), np.flatnonzero(ink.mean(0) > 0.004)
    if not len(down) or not len(across):
        return im, 1
    pad = round(im.width * 0.015)
    box = (max(0, across[0] - pad), max(0, down[0] - pad), min(im.width, across[-1] + pad), min(im.height, down[-1] + pad))
    if (box[2] - box[0]) * (box[3] - box[1]) > 0.9 * im.width * im.height:
        return im, 1
    w, h = float(box[2] - box[0]), float(box[3] - box[1])
    # A tall one takes less of the width, so its words still fit under it.
    return im.crop(box), min(1, round(1.5 * w / im.width, 2), round(0.85 * w / h, 2))


def laid(b, doc, p):
    """The book's pages for a phone. In print some words stand on a page of their own, over an empty panel or beside a tiny
    drawing, with the picture on the page facing them: here they go under that picture. An empty panel with no picture
    after it is left out (`card`: its colour, kept as a tint behind the words when the panel was a note card)."""
    out, held = [], []
    pages = [q for q in b["pages"] if q["pic"] is not None or q["paras"]]
    if p.get("facing"):  # the words stand opposite the picture before them, not the next
        met = []
        for q in pages:
            if met and q["paras"] and not met[-1]["paras"]:
                met[-1] = {**met[-1], "paras": q["paras"]}
            else:
                met.append(q)
        pages = met
    for n, q in enumerate(pages):
        if q["pic"] is None:
            out.append({**q, "im": None, "most": 1})
            continue
        im = rgb(doc, q["pic"])
        flat, white = bare(im)
        after = next((x for x in pages[n + 1 :] if x["pic"] is not None and not (x["paras"] and bare(rgb(doc, x["pic"]))[0] > 0.96)), None)
        joins = after is not None and not after["paras"]
        if q["paras"] and ((flat > 0.96 and not white) or (flat > 0.96 and joins) or n + 1 in p.get("join", [])):
            if joins:
                held += q["paras"]
            else:
                out.append({**q, "im": None, "most": 1})
            continue
        # `crop`: a page that's mostly bare paper keeps only the strip with the drawing (by its number in the made book; top and bottom).
        cut = p.get("crop", {}).get(str(len(out) + 1))
        # `edge`: slivers of other drawings left at a picture's rim are painted out, so much of its width all round.
        rim = round(im.width * p.get("edge", {}).get(str(len(out) + 1), 0))
        if rim:
            clean = Image.new("RGB", im.size, "white")
            clean.paste(im.crop((rim, rim, im.width - rim, im.height - rim)), (rim, rim))
            im = clean
        im, most = (im.crop((0, round(im.height * cut[0]), im.width, round(im.height * cut[1]))), 1) if cut else trimmed(im)
        out.append({**q, "im": im, "most": most, "paras": held + q["paras"]})
        held = []
    assert not held
    return out


def ending(b, lang, slug, p):
    """The last page: everyone who made the book, its licence, and what was changed (CC BY asks for all three)."""
    say, th = SAY[lang], p.get("thanks", {})
    both = th.get("editor") and th.get("editor") == th.get("art")
    years = sorted({year_of(b), *re.findall(r"translation lies with Pratham Books, (\d{4})", b["credit"])})
    rows = [f"{say['by']} {esc(b['author'])}", f"{say['art']} {esc(b['illustrator'])}"]
    if b["translator"]:
        rows.append(f"{say['tr']} {esc(b['translator'])}")
    if both:
        rows.append(f'<span lang="en">Guest editor and art director: {esc(th["editor"])}</span>')
    else:
        rows += [f'<span lang="en">{k}: {esc(th[x])}</span>' for k, x in (("Guest editor", "editor"), ("Art director", "art")) if th.get(x)]
    more = ["First published by Pratham Books on StoryWeaver."]
    if th.get("support"):
        more.append(f"Made with the support of {esc(th['support'])}" + ("" if th["support"].endswith(".") else "."))
    if th.get("print"):
        more.append(f"The printed book was made with the support of {esc(th['print'])}.")
    if th.get("note"):
        more.append(esc(th["note"]))
    theirs = theirs_of(b)
    if lang == "ta" and p.get("from") and not re.search("translation lies with Pratham", b["credit"]):
        assert theirs, (slug, b["credit"][:300])
    changed = "Story Heart set it out again for the phone, with the words larger, the pictures smaller in size and a few misprints put right."
    if lang in p.get("finished", []):  # a sentence or more missing from the publisher's own file
        changed += " Where words were missing from this edition, Story Heart filled them in" + (" from the English." if lang == "ta" else ".")
    if lang == "ta" and (slug, lang) in OURS:
        changed += " Story Heart went over the Tamil line by line against the English, and set much of it in new words."
    return (
        f'<div class="words"><h2>{say["about"]}</h2><p>{"<br/>".join(rows)}</p>'
        f'<p lang="en">{" ".join(more)}</p>'
        f'<p lang="en">© Pratham Books, {", ".join(years)}.{f" Tamil translation © {theirs[0]}." if lang == "ta" and theirs else ""} Shared under the Creative Commons Attribution 4.0 licence (CC BY 4.0, creativecommons.org/licenses/by/4.0): anyone may read it, share it and build on it, with credit.</p>'
        f'<p lang="en">{changed}</p></div>'
    )


def epub(only):
    (WORK / "books").mkdir(exist_ok=True)
    sizes = []
    for id_, slug, lang, p, o in books(only):
        b, say, level = loaded(id_), SAY[lang], level_of(slug)
        doc = pymupdf.open(WORK / "pdf" / f"{o['f']}.pdf")
        files, spine, toc = {}, [], []

        def page(name, cls, body, label=None):
            files[f"{name}.xhtml"] = xhtml(lang, b["title"], cls, body)
            spine.append(name)
            if label:
                toc.append((label, name))

        files["title.webp"] = webp(rgb(doc, b["cover"]))
        who = [f"{say['by']} {esc(b['author'])}", f"{say['art']} {esc(b['illustrator'])}"] if b["author"] != b["illustrator"] else [esc(b["author"])]
        if b["translator"]:
            who.append(f"{say['tr']} {esc(b['translator'])}")
        page("title", "title", f'<figure><img src="title.webp" alt=""/></figure><div class="words"><h1>{whole(esc(b["title"]))}</h1><p>{"<br/>".join(who)}</p></div>', b["title"])
        for n, q in enumerate(laid(b, doc, p)):
            if q["im"]:
                files[f"p{n + 1}.webp"] = webp(q["im"])
            said, how = shown(q, lang, level)
            alt = html.escape(re.sub(r"\s+", " ", q["alt"]))
            head = re.search(r"<h2>(.*?)</h2>", said)
            label = say["story"] if n == 0 else re.sub(r"<[^>]+>", " ", head[1]).strip(" :-") if head else None
            most = f' data-most="{q["most"]}"' if q["most"] < 1 else ""
            picture = f'<figure lang="en"{most}><img src="p{n + 1}.webp" alt="{alt}"/></figure>' if q["im"] else ""
            how += " card" if not q["im"] and "card" in p else ""
            page(f"p{n + 1}", f"{LEVEL[level]} {how}".strip(), picture + (f'<div class="words">{said}</div>' if said else ""), label)
        page("end", "end", ending(b, lang, slug, p), say["about"])

        cover = WORK / "covers" / f"{id_}.webp"
        files["cover.webp"] = cover.read_bytes()
        files["book.css"] = CSS.replace("CARD", p.get("card", "transparent"))
        files["nav.xhtml"] = f"""<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="{lang}" xml:lang="{lang}"><head><title>{esc(b['title'])}</title></head>
<body><nav epub:type="toc"><ol>{''.join(f'<li><a href="{f}.xhtml">{l}</a></li>' for l, f in toc)}</ol></nav></body></html>"""
        kind = {"xhtml": "application/xhtml+xml", "webp": "image/webp", "css": "text/css"}
        prop = {"nav.xhtml": ' properties="nav"', "cover.webp": ' properties="cover-image"'}
        items = "".join(f'<item id="{f.replace(".", "-")}" href="{f}" media-type="{kind[f.rsplit(".", 1)[1]]}"{prop.get(f, "")}/>' for f in files)
        tr = f"<dc:contributor>{esc(b['translator'])}</dc:contributor>" if b["translator"] else ""
        files["book.opf"] = f"""<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="{lang}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">story-heart:{id_}</dc:identifier><dc:title>{esc(b['title'])}</dc:title><dc:creator>{esc(b['author'])}</dc:creator><dc:contributor>{esc(b['illustrator'])}</dc:contributor>{tr}
<dc:language>{lang}</dc:language><dc:publisher>Pratham Books</dc:publisher><dc:date>{year_of(b)}</dc:date><dc:source>https://storyweaver.org.in</dc:source><dc:rights>© Pratham Books.{f" Tamil translation © {theirs_of(b)[0]}." if lang == "ta" and theirs_of(b) else ""} CC BY 4.0, https://creativecommons.org/licenses/by/4.0/</dc:rights>
<meta property="dcterms:modified">2026-12-20T00:00:00Z</meta></metadata>
<manifest>{items}</manifest><spine>{''.join(f'<itemref idref="{n}-xhtml"/>' for n in spine)}</spine></package>"""
        out = WORK / "books" / f"{id_}.epub"
        with zipfile.ZipFile(out, "w") as z:
            stamp = lambda n: zipfile.ZipInfo(n, (2026, 12, 20, 0, 0, 0))
            z.writestr(stamp("mimetype"), "application/epub+zip", zipfile.ZIP_STORED)
            z.writestr(stamp("META-INF/container.xml"), '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>', zipfile.ZIP_DEFLATED)
            for name, data in files.items():
                if not name.endswith(".webp"):
                    ElementTree.fromstring(data) if not name.endswith(".css") else None
                z.writestr(stamp(f"OEBPS/{name}"), data, zipfile.ZIP_STORED if name.endswith(".webp") else zipfile.ZIP_DEFLATED)
        sizes.append(out.stat().st_size)
        print(f"{id_:28} {len(spine)} pages, {sizes[-1] / 1e6:.2f} MB; {' | '.join(l for l, _ in toc)}", flush=True)
    print(len(sizes), "books,", round(sum(sizes) / 1e6, 1), "MB")


# Where the books and covers are kept once they're published. The app reads both addresses from its own list, so either can
# move with one update.
BASE = "https://github.com/inigo-code/story-heart/releases/download/picture-books/"


def listed(_=()):
    """src/lib/picturebooks.json, for the app, and src/lib/pictureCovers.json: each cover's ground colour, wanted at the
    app's start for any of these on the reader's shelves, when the list itself isn't loaded."""
    rows, tones = [], {}
    for id_, slug, lang, p, o in books():
        b = loaded(id_)
        made = WORK / "books" / f"{id_}.epub"
        size = made.stat().st_size
        pages = sum(bool(re.search(r"/p\d+\.xhtml$", f)) for f in zipfile.ZipFile(made).namelist())
        rows.append([slug, lang, b["title"], b["author"], b["illustrator"], b["translator"] or 0, year_of(b), pages, round(size / 1024)])
        tones[id_] = p["cover"]["bg"]
    n = len(PICKS["books"])
    # The easiest first, English and Tamil by turns, with the two editions of a story apart.
    at = {slug: i for i, slug in enumerate(PICKS["books"])}
    rows.sort(key=lambda r: (at[r[0]] * 2 if r[1] == "en" else ((at[r[0]] + 3) % n) * 2 + 1))
    about = {slug: [level_of(slug), p["about"], *([p["ta_about"]] if "ta_about" in p else [])] for slug, p in PICKS["books"].items()}
    # Book Dash's (make_bookdash.py), spread among them, the easiest first too.
    import make_bookdash

    more = make_bookdash.rows()
    step = len(rows) / (len(more) + 1)
    for i, (row, story, bg) in reversed(list(enumerate(more))):
        rows.insert(round((i + 1) * step), row)
        about[row[0]] = story
        tones[f"pb-en-{row[0]}"] = bg
    put = lambda name, d: (ROOT / "src" / "lib" / name).write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8", newline="\n")
    put("picturebooks.json", {"made": time.strftime("%Y-%m-%d"), "base": BASE, "stories": about, "books": rows})
    put("pictureCovers.json", tones)
    print(len(rows), "books listed")


if __name__ == "__main__":
    step, rest = sys.argv[1], sys.argv[2:]
    {"list": listed}.get(step, globals().get(step))(rest)
