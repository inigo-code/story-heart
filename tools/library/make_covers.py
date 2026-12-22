"""Real covers for the library's classics: Standard Ebooks' (a painting with the title on it, given to the public domain).

    python tools/library/make_covers.py list      the catalogue and the paintings in use, read politely (an hour or so; carries on where it stopped)
    python tools/library/make_covers.py match     books to covers, by title and writer, and covers.json's `hand` and `never`
    python tools/library/make_covers.py fetch     the matched covers (20 minutes or so)
    python tools/library/make_covers.py make      src/lib/realCovers.json, src/lib/coverFiles.ts, assets/covers and the site's covers/
    python tools/library/make_covers.py tamil     modern Tamil books' covers for the site, and src/lib/tamilCovers.json (after make_freetamil.py)
    python tools/library/make_covers.py sheet N   contact sheets in the work folder, to look over every cover by eye

Needs Pillow. Reads tools/library/covers.json:
  hand      book id -> Standard Ebooks path, for what the title and writer alone don't match
  never     book ids whose match is wrong, each with why
  bundled   book ids whose covers come with the app (with every hand-picked and Little library book that has one)

Licences, read 2026-12-20: standardebooks.org/about/standard-ebooks-and-the-public-domain (CC0, cover art included). The
paintings are checked there for the US only ("you must check your local laws"), so a cover counts here only when its
painter had died by the library's cutoff (make_gutenberg.py: life + 70, which covers India's 60 as well). A painter
with no known year of death counts only when the painting is over 120 years old. Robots.txt keeps crawlers from the book
files and texts, which this never asks for. LibriVox's covers (public domain too) were looked at and left out: homemade, square, in every style.
"""
import collections
import html
import json
import re
import shutil
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / 'tools' / 'library' / 'covers-work'  # not in git
LIB = ROOT / 'src' / 'lib'
SITE = ROOT.parent / 'Sites' / 'Story Heart' / 'covers'
BASE = 'https://heartapps.github.io/story-heart/covers/'
SE = 'https://standardebooks.org'
UA = {'User-Agent': 'StoryHeart/1.0 (reading app)'}
WIDTH, BUNDLED_WIDTH = 484, 400


def read(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


def write(p, v, **k):
    Path(p).write_text(json.dumps(v, ensure_ascii=False, **k), encoding='utf-8', newline='\n')


RULES = read(Path(__file__).with_name('covers.json'))
PG = read(LIB / 'gutenberg.json')


def get(url, raw=False):
    for t in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
            return b if raw else b.decode('utf-8', 'replace')
        except Exception as e:
            print('again', url, e, flush=True)
            time.sleep(15 * (t + 1))
    raise SystemExit(f'No answer from {url}')


def plain(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).strip()


def listing():
    WORK.mkdir(exist_ok=True)
    books, p = {}, 1
    while True:
        new = 0
        for about, b in re.findall(r'<li typeof="schema:Book" about="([^"]+)">(.*?)</li>', get(f'{SE}/ebooks?page={p}&per-page=48'), re.S):
            if about in books:
                continue
            new += 1
            img = re.search(r'/images/covers/([^"\s]+?)/([0-9a-f]{40})/cover@2x\.jpg', b)
            names = [html.unescape(x) for x in re.findall(r'property="schema:name">([^<]+)<', b)]
            books[about] = {'title': names[0], 'authors': names[1:], 'cover': f'{img[1]}/{img[2]}' if img else None}
        if not new:
            break
        p += 1
        time.sleep(3)
    write(WORK / 'se.json', books, indent=0)
    print(len(books), 'books')

    arts, p = [], 1
    while True:
        new = [a for a in dict.fromkeys(re.findall(r'href="(/artworks/[^"?/]+/[^"?/]+)"', get(f'{SE}/artworks?status=approved_in_use&per-page=80&page={p}'))) if a not in arts]
        if not new:
            break
        arts += new
        p += 1
        time.sleep(3)
    f = WORK / 'artinfo.json'
    done = read(f) if f.exists() else {}
    for i, a in enumerate(arts):
        if a in done:
            continue
        s = get(SE + a)

        def field(name):
            m = re.search(rf'<dt>{name}:</dt>\s*<dd>(.*?)</dd>', s, re.S)
            return plain(m[1]) if m else ''

        status = s[s.find('<dt>Status:'):]
        done[a] = {'title': field('Title'), 'artist': field('Artist'), 'year': field('Year completed'), 'books': re.findall(r'href="(/ebooks/[^"]+)"', status[: status.find('</dl>')])}
        if i % 20 == 0:
            write(f, done)
        time.sleep(1.5)
    write(f, done)
    print(len(done), 'paintings')


def flat(s):
    return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower().replace('&', 'and')


def key(title):
    return re.sub(r'[^a-z0-9]', '', re.sub(r'^(the|a|an)\s+', '', flat(title)))


def surname(a):
    w = [x for x in re.sub(r'[^a-z ]', '', flat(a).replace('-', ' ')).split() if x not in ('jr', 'sr', 'de', 'von')]
    return w[-1] if w else ''


def painter(a):
    """The painter's name and whether the painting is free here as well as in the US."""
    m = re.match(r'(.*?)(?:\s*\((?:d\.|.*?d\.)\s*(?:c\.\s*)?(\d{4})\))?$', a['artist'])
    name, died = (m[1] or '').strip(), m[2]
    if died:
        return name, int(died) <= PG['cutoff']
    made = re.search(r'\d{4}', a['year'])
    return name, bool(made) and int(made[0]) <= time.localtime().tm_year - 120


def matching():
    se = read(WORK / 'se.json')
    by = collections.defaultdict(list)
    for k, v in se.items():
        if v['cover']:
            for a in v['authors']:
                by[(surname(a), key(v['title']))].append(k)
    found = {}
    for r in PG['books']:
        for a in re.split(r'\s+and\s+|,\s*', r[2]):
            hit = by.get((surname(a), key(r[1])))
            if hit:
                found[f'pg-{r[0]}'] = hit[0]
                break
    for i, k in RULES['hand'].items():
        assert '/ebooks/' + k in se, k
        found[i] = '/ebooks/' + k
    for i in RULES['never']:
        found.pop(i, None)

    art = {b: a for a in read(WORK / 'artinfo.json').values() for b in a['books']}
    # Covers Standard Ebooks' own list of paintings misses, read from each book's colophon (their GitHub).
    art.update({'/ebooks/' + b: dict(zip(('title', 'artist', 'year'), a)) for b, a in RULES['paintings'].items()})
    kept, out = {}, []
    for i, k in found.items():
        a = art.get(k)
        name, free = painter(a) if a else ('', False)
        if free:
            kept[i] = [k, a['title'], '' if flat(name) in ('anonymous', 'unknown') else name]
        else:
            out.append((i, k, a and (a['artist'], a['year'])))
    write(WORK / 'match.json', kept, indent=0)
    write(WORK / 'left-out.json', out, indent=0)
    print(len(kept), 'books get a cover;', len(out), 'left out for their painting (left-out.json)')


def picture(k):
    return WORK / 'img' / (k[8:].replace('/', '__') + '.jpg')


def fetch():
    se = read(WORK / 'se.json')
    (WORK / 'img').mkdir(exist_ok=True)
    for k in sorted({v[0] for v in read(WORK / 'match.json').values()}):
        if not picture(k).exists():
            picture(k).write_bytes(get(f'{SE}/images/covers/{se[k]["cover"]}/cover@2x.jpg', raw=True))
            time.sleep(1.2)


def tone(im):
    """The painting's strongest colour, a little richer: what the page around the cover is lit by. The title's dark band is left out."""
    import colorsys
    w, h = im.size
    small = im.crop((0, 0, w, int(h * 0.78))).resize((60, 70)).quantize(12).convert('RGB')
    best, score = (90, 74, 58), 0.0
    for n, (r, g, b) in small.getcolors(5000):
        hue, sat, val = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        # Plenty of it, a colour rather than a grey, neither near black nor near white.
        s = (n / 4200) ** 0.6 * (sat + 0.08) * max(0.0, min(1.0, (val - 0.16) / 0.3)) * (1 - max(0.0, val - 0.85) * 2)
        if s > score:
            best, score = (r, g, b), s
    hue, sat, val = colorsys.rgb_to_hsv(*(c / 255 for c in best))
    r, g, b = colorsys.hsv_to_rgb(hue, min(0.82, sat * 1.15), min(0.82, max(0.34, val)))
    return '#%02X%02X%02X' % tuple(round(c * 255) for c in (r, g, b))


def make():
    from PIL import Image
    se, kept = read(WORK / 'se.json'), read(WORK / 'match.json')
    ids = set(RULES['bundled'])
    SITE.mkdir(exist_ok=True)
    ours = ROOT / 'assets' / 'covers'
    for f in [*ours.glob('*.webp'), *SITE.glob('*.webp')]:
        # The picture books' covers (make_picturebooks.py), the comics' (make_comics.py) and the Tamil books' (tamil, below) share the site's folder.
        if not f.name.startswith(('pb-', 'ft-', 'cx-')):
            f.unlink()
    rows, bundled, seen = {}, {}, {}
    for i, (k, painting, name) in sorted(kept.items()):
        if k not in seen:
            slug, mark = se[k]['cover'].split('/')
            # The mark changes when Standard Ebooks redoes a cover, so a kept picture is never an old one under the same name.
            file = f'{slug}-{mark[:6]}'
            im = Image.open(picture(k)).convert('RGB')
            im.resize((WIDTH, WIDTH * 3 // 2), Image.LANCZOS).save(SITE / f'{file}.webp', quality=78, method=6)
            seen[k] = (file, tone(im))
        file, colour = seen[k]
        rows[i] = [file, colour, painting, name]
        if i in ids and file not in bundled:
            Image.open(picture(k)).convert('RGB').resize((BUNDLED_WIDTH, BUNDLED_WIDTH * 3 // 2), Image.LANCZOS).save(ours / f'{file}.webp', quality=78, method=6)
            bundled[file] = True
    body = ',\n'.join(f'{json.dumps(i)}:{json.dumps(r, ensure_ascii=False, separators=(",", ":"))}' for i, r in rows.items())
    (LIB / 'realCovers.json').write_text(f'{{"made":"{time.strftime("%Y-%m-%d")}","source":"Standard Ebooks (CC0)","base":"{BASE}","covers":{{\n{body}\n}}}}\n', encoding='utf-8', newline='\n')
    lines = '\n'.join(f"  '{f}': require('../../assets/covers/{f}.webp')," for f in sorted(bundled))
    (LIB / 'coverFiles.ts').write_text(f'// Made by tools/library/make_covers.py: the real covers that come with the app.\nexport const BUNDLED: Record<string, number> = {{\n{lines}\n}};\n', encoding='utf-8', newline='\n')
    size = lambda d: sum(f.stat().st_size for f in d.glob('*.webp')) / 1e6
    print(f'{len(rows)} books, {len(seen)} covers; site {size(SITE):.1f} MB, with the app {len(bundled)} covers, {size(ours):.2f} MB')


def tamil():
    """FreeTamilEbooks' own covers, small, beside the classics': the Internet Archive took about 9 s to send each (2026-12-20).
    Whole, never cropped: some of the licences allow no changes but size and format. Each one's colour goes in tamilCovers.json."""
    from concurrent.futures import ThreadPoolExecutor
    from PIL import Image
    folder = WORK / 'tamil'
    folder.mkdir(parents=True, exist_ok=True)
    rows = [b for b in read(LIB / 'freetamil.json')['books'] if b[11]]

    def take(b):
        f = folder / f'ft-{b[0]}.jpg'
        if not f.exists():
            try:
                f.write_bytes(get(f'https://archive.org/download/{b[6]}/{b[11]}', raw=True))
            except SystemExit as e:
                print(e, flush=True)
        return f

    with ThreadPoolExecutor(4) as pool:
        files = list(pool.map(take, rows))
    tones = {}
    for f in files:
        if not f.exists():
            continue
        try:
            im = Image.open(f).convert('RGB')
        except Exception as e:
            print(f.stem, 'is no picture:', e)
            continue
        im.thumbnail((WIDTH, WIDTH * 2), Image.LANCZOS)
        im.save(SITE / f'{f.stem}.webp', quality=78, method=6)
        tones[f.stem] = tone(im)
    (LIB / 'tamilCovers.json').write_text(json.dumps(tones, indent=0) + '\n', encoding='utf-8', newline='\n')
    print(len(tones), 'of', len(rows), f'covers; {sum(f.stat().st_size for f in SITE.glob("ft-*.webp")) / 1e6:.1f} MB')


def sheet(per=60):
    from PIL import Image, ImageDraw, ImageFont
    kept = read(WORK / 'match.json')
    title = {f'pg-{r[0]}': (r[1], r[2]) for r in PG['books']}
    first = {}
    for i, v in kept.items():
        first.setdefault(v[0], i)
    ks = sorted(k for k in first if picture(k).exists())
    font = ImageFont.truetype('arial.ttf', 11)
    w, h, cols = 150, 225, 12
    for s in range(0, len(ks), per):
        part = ks[s : s + per]
        im = Image.new('RGB', (cols * (w + 10) + 10, -(-len(part) // cols) * (h + 46) + 10), '#FBF6EE')
        d = ImageDraw.Draw(im)
        for j, k in enumerate(part):
            x, y = 10 + j % cols * (w + 10), 10 + j // cols * (h + 46)
            im.paste(Image.open(picture(k)).convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
            t, a = title.get(first[k], (first[k], '(hand-picked)'))
            d.text((x, y + h + 3), f'{s + j} {t}'[:27], fill='#1C1712', font=font)
            d.text((x, y + h + 17), a[:27], fill='#6F665C', font=font)
            d.rectangle((x + w - 14, y + h + 4, x + w, y + h + 18), fill=tone(Image.open(picture(k)).convert('RGB')))
        im.save(WORK / f'sheet-{s // per}.png')
    print(-(-len(ks) // per), 'sheets')


if __name__ == '__main__':
    {'list': listing, 'match': matching, 'fetch': fetch, 'make': make, 'tamil': tamil, 'sheet': sheet}[sys.argv[1]]()
