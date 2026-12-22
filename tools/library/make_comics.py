"""Build the free comics after Pepper&Carrot: src/lib/comics.json and their covers.

    python -I tools/library/make_comics.py

Every series is in SERIES below, with where its pages are and why they're free. Only what has been looked at page by page goes
in: tools/library/comics-work/picks.json (git-ignored with the pictures; the choices that matter are here too).

  * MiniFantasyTheater, by David Revoy: strips of four painted panels, CC BY-SA 4.0, read from www.peppercarrot.com a panel to
    a page. Ten strips to a book.
  * Old American comic books whose copyright wasn't renewed (checked against the renewals list at onlinebooks.library.upenn.edu),
    read from the Internet Archive a page at a time: issues in picks.json under "ia", as [number, year, first page, last page,
    pages left out].

Covers are made small for the app's own site, as the Archive takes some seconds to send one: ..\\Sites\\Story Heart\\covers, with
each one's colour in src/lib/comicCovers.json. Publish the site before the update that names them.
"""

import importlib.util
import json
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIB = ROOT / 'src' / 'lib'
WORK = Path(__file__).resolve().parent / 'comics-work'
spec = importlib.util.spec_from_file_location('covers', Path(__file__).with_name('make_covers.py'))
covers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(covers)

MFT = 'https://www.peppercarrot.com/0_sources/miniFantasyTheater/low-res/panels/'
# The panel on each MiniFantasyTheater book's cover, and the part of it: left edge, top, width, in its own 1280ths (the height
# follows). Wordless panels, or a wordless part of one.
MFT_FACES = {1: ('003d', 230, 0, 1000), 2: ('012b', 200, 0, 1000), 3: ('024c', 180, 0, 1000), 4: ('039a', 0, 0, 1000), 5: ('041b', 702, 398, 540), 6: ('059c', 180, 0, 1000), 7: ('061c', 0, 150, 560), 8: ('080c', 200, 0, 1000)}


def mft_cover(n):
    """The panel over a cream band with the series' name, as each strip signs itself."""
    from PIL import Image, ImageDraw, ImageFont
    panel, x, y, w = MFT_FACES[n]
    W, H = covers.WIDTH * 2, covers.WIDTH * 3
    band = round(H * 0.17)
    im = Image.open(WORK / 'mft' / f'en_{panel}_miniFantasyTheater.jpg').convert('RGB')
    h = round(w * (H - band) / W)
    assert x + w <= im.width and y + h <= 1280, (n, x + w, y + h)
    out = Image.new('RGB', (W, H), '#F4EAD9')
    out.paste(im.crop((x, y, x + w, y + h)).resize((W, H - band), Image.LANCZOS), (0, 0))
    d = ImageDraw.Draw(out)
    font = lambda name, size: ImageFont.truetype(str(ROOT / 'assets' / 'fonts' / name), size)  # noqa: E731
    size = 200
    while d.textlength('MiniFantasyTheater', font=font(TITLE_FONT, size)) > W * 0.84:
        size -= 1
    mid = H - band
    d.text((W / 2, mid + band * 0.37), 'MiniFantasyTheater', font=font(TITLE_FONT, size), fill='#1C1712', anchor='mm')
    d.text((W / 2, mid + band * 0.75), f'{n}', font=font(TITLE_FONT, round(size * 0.9)), fill='#8A5A2B', anchor='mm')
    return out.resize((covers.WIDTH, H // 2), Image.LANCZOS)


TITLE_FONT = 'Newsreader-Display.ttf'


def mft(picks):
    files = sorted(f.name for f in (WORK / 'mft').glob('en_*.jpg') if re.match(r'en_\d{3}[a-z]_', f.name))
    strips = {}
    for f in files:
        strips.setdefault(int(f[3:6]), []).append(f)
    for n in picks.get('mft_out', []):
        strips.pop(n, None)
    last = max(strips)
    # Tens; a short last ten joins the one before.
    parts = [(a, a + 9) for a in range(1, last + 1, 10)]
    if last - parts[-1][0] < 5:
        parts[-2:] = [(parts[-2][0], last)]
    issues = []
    for i, (a, b) in enumerate(parts, 1):
        mine = [f for n in sorted(strips) if a <= n <= b for f in strips[n]]
        issues.append([i, f'MiniFantasyTheater {i}', '', {'list': mine}])
    return {
        'id': 'mft', 'name': 'MiniFantasyTheater', 'author': 'David Revoy',
        'line': 'Four painted panels and a joke, from the maker of Pepper&Carrot',
        'about': 'Short, funny strips from a world of dragons, witches, knights and one very sure-of-itself parrot, each told in four painted panels. By David Revoy, who makes Pepper&Carrot.',
        'source': 'peppercarrot.com', 'licence': 'Creative Commons Attribution-ShareAlike 4.0', 'base': MFT, 'issues': issues,
    }


def main():
    picks = json.loads((WORK / 'picks.json').read_text(encoding='utf-8'))
    series = [mft(picks)]
    body = ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s in series)
    (LIB / 'comics.json').write_text(f'{{"made":"{date.today()}","series":[\n{body}\n]}}\n', encoding='utf-8', newline='\n')
    tones = {}
    for s in series:
        for i in s['issues']:
            im = mft_cover(i[0]) if s['id'] == 'mft' else None
            if im:
                im.save(covers.SITE / f'cx-{s["id"]}-{i[0]}.webp', quality=82, method=6)
                tones[f'cx-{s["id"]}-{i[0]}'] = covers.tone(im)
    (LIB / 'comicCovers.json').write_text(json.dumps(tones, indent=0) + '\n', encoding='utf-8', newline='\n')
    for s in series:
        print(s['name'], len(s['issues']), 'books', [len(i[3].get('list', [])) for i in s['issues']])


if __name__ == '__main__':
    main()
