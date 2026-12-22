"""Build the free comics after Pepper&Carrot: src/lib/comics.json and their covers.

    python -I tools/library/make_comics.py

Every series is in SERIES below, with where its pages are and why they're free. Only what has been looked at page by page goes
in: tools/library/comics-work/picks.json (git-ignored with the pictures; the choices that matter are here too).

  * MiniFantasyTheater, by David Revoy: strips of four painted panels, CC BY-SA 4.0, read from www.peppercarrot.com a panel to
    a page. Ten strips to a book.
  * Old American comic books whose copyright wasn't renewed (checked against the renewals list at onlinebooks.library.upenn.edu),
    read from the Internet Archive a page at a time: OLD below, with the pages left out in picks.json under "ia" (adverts, the
    scanner's own page, and strips that draw people as racist caricatures: Floogy the Fiji, Pen Miller, Dewey Drip).
    comics-work/fetch_ia.py brings small copies to look over, faces.py the covers.

Covers are made small for the app's own site, as the Archive takes some seconds to send one: ..\\Sites\\Story Heart\\covers, with
each one's colour in src/lib/comicCovers.json. Publish the site before the update that names them.
"""

import importlib.util
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIB = ROOT / 'src' / 'lib'
WORK = Path(__file__).resolve().parent / 'comics-work'
spec = importlib.util.spec_from_file_location('covers', Path(__file__).with_name('make_covers.py'))
covers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(covers)

# With --packed, the old comics come from the app's own files on GitHub (comics-work/pack.py makes them; upload them first),
# one file an issue: seconds, where the Archive takes most of a minute for its pages. Without it, from the Archive.
PACKED = '--packed' in sys.argv
RELEASE = 'https://github.com/inigo-code/story-heart/releases/download/picture-books/'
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


# The old series: each issue's year, the line under it, and `w`, the width asked for when a scan is needlessly large.
OLD = [
    {
        'id': 'crack', 'key': 'CrackComics', 'name': 'Crack Comics', 'author': 'Alfred Andriola, Reed Crandall and others',
        'line': 'Captain Triumph and his neighbours, from the 1940s',
        'about': 'Lance Gallant lost his twin brother Michael. When he touches the birthmark on his wrist the two become one: Captain Triumph, strong, swift and able to fly. With him come Hack O\'Hara, a taxi driver who can\'t stay out of trouble, Beezy, and the tiny Inkie. An American comic book of the 1940s, with its adverts and a few strips that have aged badly left out.',
        'issues': {
            41: (1946, 'A man, a ghost and a birthmark: how the twins fight as one.'),
            42: (1946, 'A gold mine that looks too good, and a brother who can see what others can\'t.'),
            43: (1946, 'A gangster who never says a word, and a whole city that obeys him.'),
            44: (1946, 'A fortune teller, a skull and the trickster Silvertip.'),
            45: (1946, 'King, the jack of all trades, has a trick for everything but Captain Triumph.'),
            46: (1947, 'Mr. Weary gathers a crew and won\'t say where they\'re sailing, or why.'),
            47: (1947, 'Khor can put anyone to sleep with a look. Almost anyone.'),
            50: (1947, 'Too many people have the key to box 999. The trail leads to an island on holiday.'),
            51: (1947, 'Nobody in this town opens a door after dark.'),
            52: (1948, 'The Porcupine: a thief nobody can lay a hand on.'),
            53: (1948, 'A murder, and a million dollars left to a man who is already dead.'),
            54: (1948, 'A king who runs a filling station doesn\'t want his crown back.'),
            58: (1949, 'A gang boss called Targets goes after the captain\'s friends.'),
            60: (1949, 'A country picnic, a mob, and a man blamed for a murder.'),
            61: (1949, 'Mr. Pointer has only to point a finger.'),
            62: (1949, 'Vandals who strike and vanish.'),
        },
        'w': {47: 1000, 58: 1000},
    },
    {
        # Out of every issue: Black X (his Indian servant), Lady Luck (first printed in a newspaper's own section, so its copyright isn't certain), Daffy, the text pages.
        'id': 'smash', 'key': 'SmashComics', 'name': 'Smash Comics', 'author': 'Jack Cole, Paul Gustavson and others',
        'line': 'Midnight, the Jester and a talking monkey, from the 1940s',
        'about': 'Dave Clark reads the news on the radio. When the news is bad he puts on a mask and becomes Midnight, with Gabby the talking monkey, Doc Wackey the inventor and Sniffer Snoop, the worst detective in town. The Jester, a young policeman in bells and stripes, laughs at crooks until they give up. An American comic book of the 1940s, funny and fast, with its adverts and a few strips that have aged badly left out.',
        'issues': {
            67: (1946, 'A murder with one witness, and she has moved in with Midnight.'),
            69: (1947, 'A parrot knows too much, and it won\'t stop talking.'),
            70: (1947, 'A killer runs into a school, and Midnight has to go back to class.'),
            72: (1947, 'Angela, the most beautiful cow at the fair, has vanished.'),
            73: (1947, 'A wild bull is loose in the stock exchange, and somebody let it in.'),
            74: (1947, 'Who is Masked Mayhem, the fighter nobody can beat?'),
            75: (1948, 'The radio station is looking for the oldest man in the world.'),
            76: (1948, 'Doc is carried off to be king, in a land where the queen gives the orders.'),
            77: (1948, 'A film star steps off a ship, and nobody has ever seen her face.'),
            78: (1948, 'An auction in an old mansion, live on the radio, with a killer in the house.'),
            79: (1948, 'Men from Mars have landed. Or somebody wants the police to think so.'),
            80: (1948, 'Big-Hearted Bosco will buy your land, whatever it is, and pay too much.'),
            81: (1949, 'The most feared outlaw of the old West is back in town, in a wheelchair.'),
            82: (1949, 'A boy from the woods has written a song that everyone wants to steal.'),
            83: (1949, 'One question, fifty thousand dollars, and a quiz show full of crooks.'),
            84: (1949, 'A thief who calls himself Father Time.'),
        },
    },
]


def old(s, picks):
    ids = json.loads((WORK / 'ia-series.json').read_text(encoding='utf-8'))[s['key']]
    issues = []
    for n, (year, about) in s['issues'].items():
        mine = picks['ia'][s['key']][str(n)]
        assert 'skip' not in mine, n
        item = ids[str(n)]
        last = json.loads((WORK / 'ia' / f'{item}.json').read_text(encoding='utf-8'))['pages'] - 1
        out = sorted(mine['out'])
        while last in out:
            out.remove(last)
            last -= 1
        pages = {'item': item, 'from': 0, 'to': last, 'out': out}
        if n in s.get('w', {}):
            pages['w'] = s['w'][n]
        pack = WORK / 'packs' / f'{s["key"].lower()}-{n}.cbz'
        if PACKED and pack.exists():
            pages = {'cbz': pack.name, 'n': last + 1 - len(out), 'kb': pack.stat().st_size // 1024}
        issues.append([n, f'{s["name"]} {n}', str(year), pages, about])
    return {
        **{k: s[k] for k in ('id', 'name', 'author', 'line', 'about')},
        **({'base': RELEASE} if PACKED else {}),
        'source': 'the Internet Archive', 'licence': 'Public domain (its copyright wasn\'t renewed)', 'issues': issues,
    }


def old_cover(series, n):
    """The issue's own cover, cut to a book cover's shape (a comic is a little wider)."""
    from PIL import Image
    key = next(s['key'] for s in OLD if s['id'] == series)
    item = json.loads((WORK / 'ia-series.json').read_text(encoding='utf-8'))[key][str(n)]
    im = Image.open(WORK / 'faces' / f'{item}_0.jpg').convert('RGB')
    w = min(im.width, im.height * 2 // 3)
    h = min(im.height, w * 3 // 2)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h)).resize((covers.WIDTH, covers.WIDTH * 3 // 2), Image.LANCZOS)


def main():
    picks = json.loads((WORK / 'picks.json').read_text(encoding='utf-8'))
    series = [mft(picks), *(old(s, picks) for s in OLD)]
    body = ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')).replace("'", '’') for s in series)
    (LIB / 'comics.json').write_text(f'{{"made":"{date.today()}","series":[\n{body}\n]}}\n', encoding='utf-8', newline='\n')
    tones = {}
    for s in series:
        for i in s['issues']:
            im = mft_cover(i[0]) if s['id'] == 'mft' else old_cover(s['id'], i[0])
            im.save(covers.SITE / f'cx-{s["id"]}-{i[0]}.webp', quality=82, method=6)
            tones[f'cx-{s["id"]}-{i[0]}'] = covers.tone(im)
    (LIB / 'comicCovers.json').write_text(json.dumps(tones, indent=0) + '\n', encoding='utf-8', newline='\n')
    for s in series:
        print(s['name'], len(s['issues']), 'books', [i[3]['n'] if 'cbz' in i[3] else len(i[3]['list']) if 'list' in i[3] else i[3]['to'] + 1 - i[3]['from'] - len(i[3]['out']) for i in s['issues']])


if __name__ == '__main__':
    main()
