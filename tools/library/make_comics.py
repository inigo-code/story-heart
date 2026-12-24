"""Build the free comics after Pepper&Carrot: src/lib/comics.json and their covers.

    python -I tools/library/make_comics.py

Every series is in SERIES below, with where its pages are and why they're free. Only what has been looked at page by page goes
in: tools/library/comics-work/picks.json (git-ignored with the pictures; the choices that matter are here too).

  * MiniFantasyTheater, by David Revoy: strips of four painted panels, CC BY-SA 4.0, read from www.peppercarrot.com a panel to
    a page. Ten strips to a book.
  * Old American comic books whose copyright wasn't renewed (checked against the renewals list at onlinebooks.library.upenn.edu),
    read from the Internet Archive a page at a time: OLD below, with the pages left out in picks.json under "ia" (adverts, the
    scanner's own page, text pages; strips that draw people as racist caricatures: Floogy the Fiji, Pen Miller, Dewey Drip, Wun
    Cloo, Abdul the Arab, Black X, some episodes of others; newspaper strips with a copyright of their own: Jane Arden, Ned
    Brant, Off the Record, Rube Goldberg's Side Show, They're Still Talking; spy, war and drug stories). Whole issues are out
    where the scan is blurred or too little is left: "skip" says which and why.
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

# The old comics come from the app's own files on GitHub (comics-work/pack.py makes them; upload them first), one file an issue,
# with the Archive's pages for when GitHub crawls (src/lib/bookFiles.ts, fetchComic). An issue without its file stops the build:
# on 2026-12-23 a rebuild without the old --packed switch quietly sent every reader to the Archive, 5 to 12 seconds a page.
# --archive leaves the files out on purpose.
PACKED = '--archive' not in sys.argv
RELEASE = 'https://github.com/inigo-code/story-heart/releases/download/picture-books/'
MFT = 'https://www.peppercarrot.com/0_sources/miniFantasyTheater/low-res/panels/'
# The panel on each MiniFantasyTheater book's cover, and the part of it: left edge, top, width, in its own 1280ths (the height
# follows). Wordless panels, or a wordless part of one.
MFT_FACES = {1: ('003d', 230, 0, 1000), 2: ('012b', 200, 0, 1000), 3: ('024c', 180, 0, 1000), 4: ('039a', 0, 0, 1000), 5: ('041b', 702, 398, 540), 6: ('059c', 180, 0, 1000), 7: ('061c', 0, 150, 560), 8: ('080c', 200, 0, 1000)}


def mft_cover(n):
    from PIL import Image
    panel, x, y, w = MFT_FACES[n]
    return banded(Image.open(WORK / 'mft' / f'en_{panel}_miniFantasyTheater.jpg').convert('RGB'), x, y, w, 'MiniFantasyTheater', n)


def banded(im, x, y, w, name, n):
    """A panel over a cream band with the series' name, as each MiniFantasyTheater strip signs itself."""
    from PIL import Image, ImageDraw, ImageFont
    W, H = covers.WIDTH * 2, covers.WIDTH * 3
    band = round(H * 0.17)
    h = round(w * (H - band) / W)
    assert x + w <= im.width and y + h <= im.height, (n, x + w, y + h)
    out = Image.new('RGB', (W, H), '#F4EAD9')
    out.paste(im.crop((x, y, x + w, y + h)).resize((W, H - band), Image.LANCZOS), (0, 0))
    d = ImageDraw.Draw(out)
    font = lambda name, size: ImageFont.truetype(str(ROOT / 'assets' / 'fonts' / name), size)  # noqa: E731
    size = 200
    # The size the longest name fits in, for all.
    while d.textlength('MiniFantasyTheater', font=font(TITLE_FONT, size)) > W * 0.84:
        size -= 1
    mid = H - band
    d.text((W / 2, mid + band * 0.37), name, font=font(TITLE_FONT, size), fill='#1C1712', anchor='mm')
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


# Little Nemo in Slumberland, a Sunday page at a time (comics-work/fetch_nemo.py), twelve to a book. It stops at the end of April
# 1907: from May the story goes to a jungle drawn as racist caricature, and the Imp it brings along stays for years. The Sundays
# left out before that have figures of the same kind. Each book's cover: its Sunday, and the panel's left edge, top and width.
NEMO_OUT = {'1906-09-23', '1906-09-30', '1906-11-11', '1906-11-25'}
NEMO = [
    ('1906-01-21', 1190, 1290, 520, 'Nemo sets out for Slumberland, past polar bears, acrobats and very tall clowns, and always wakes up too soon.'),
    ('1906-05-06', 270, 1575, 578, 'A bird as big as a house, fireworks above the clouds, and Nemo grown into a giant with a sword.'),
    ('1906-10-14', 985, 1009, 640, 'A carriage in a dragon\'s mouth, a swim with the mermaids, and a balloon fired from a cannon.'),
    ('1906-12-23', 470, 1640, 510, 'Flip gets into trouble, Santa Claus looks through his list, and the way leads into a palace of ice.'),
    ('1907-02-17', 597, 1480, 560, 'A toboggan down the mountains, a ship full of pirates, and a whale that doesn\'t want to be caught.'),
]


def nemo_days():
    days = sorted(f.stem for f in (WORK / 'nemo').glob('*.jpg') if '1906-01-14' <= f.stem <= '1907-04-28' and f.stem not in NEMO_OUT)
    assert len(days) == 12 * len(NEMO), len(days)
    return [days[i:i + 12] for i in range(0, len(days), 12)]


def nemo():
    issues = []
    for n, (days, face) in enumerate(zip(nemo_days(), NEMO, strict=True), 1):
        assert face[0] in days
        pages = {'list': [f'https://commons.wikimedia.org/wiki/Special:FilePath/Little_Nemo_{d}.jpg?width=1280' for d in days]}
        pack = WORK / 'packs' / f'littlenemo-{n}.cbz'
        if PACKED:
            pages |= {'cbz': pack.name, 'kb': pack.stat().st_size // 1024}
        issues.append([n, f'Little Nemo in Slumberland {n}', days[0][:4], pages, face[4]])
    return {
        'id': 'nemo', 'name': 'Little Nemo in Slumberland', 'author': 'Winsor McCay',
        'line': 'A boy\'s dreams, painted for the Sunday papers of 1906',
        'about': 'Every night Nemo falls asleep and sets out for Slumberland, where the King\'s daughter is waiting to play with him, and every page ends in his own bed. Winsor McCay painted one big page for each Sunday\'s New York Herald, and comics have been learning from them ever since. Zoom in, or go panel by panel, to read the words. A few Sundays whose pictures have aged badly are left out.',
        'source': 'Wikimedia Commons', 'licence': 'Public domain', **({'base': RELEASE} if PACKED else {}), 'issues': issues,
    }


def nemo_cover(n):
    from PIL import Image
    day, x, y, w, _ = NEMO[n - 1]
    return banded(Image.open(WORK / 'nemo' / f'{day}.jpg').convert('RGB'), x, y, w, 'Little Nemo', n)


# Mimi & Eunice, the strips picked by hand (picks.json, `mimi`), 26 to a book from the oldest on, each strip's panels one under the
# other as a page (comics-work/pack_mimi.py). Each book's cover: a strip and its panel, whose plain colour goes on up to a cover's shape.
MIMI = [
    (1329, 2, 'Flowers from the sky, a swarm of worries, and how to become an artist.'),
    (1432, 0, 'A tune that won\'t go away, and two friends who can\'t agree on how fast to run.'),
    (1710, 0, 'Keep moving, or the feelings catch up.'),
    (1906, 1, 'Theories, brands and other things that sounded better in somebody\'s head.'),
    (2438, 2, 'Love, a very heavy balloon, and a good deal of pity.'),
    (2654, 1, 'Focus on yourself, says the wall. Eunice has questions.'),
]
MIMI_EACH = 26
# Covers whose balloon hangs from the top of the panel, and is left off.
MIMI_QUIET = {3}
# Three even panels with a painter's palette or a bag across the gutters, which hides them from mimi_panels().
MIMI_THIRDS = {1357, 1374, 1452, 1469}


def mimi_books():
    ids = json.loads((WORK / 'picks.json').read_text(encoding='utf-8'))['mimi']
    when = {x['id']: x['date'] for x in json.loads((WORK / 'mimi.json').read_text(encoding='utf-8'))}
    ids = sorted(ids, key=lambda i: (when[i], i))
    assert len(ids) == MIMI_EACH * len(MIMI), len(ids)
    return [(when[ids[i]][:4], ids[i:i + MIMI_EACH]) for i in range(0, len(ids), MIMI_EACH)]


def mimi_panels(i):
    """A strip's panels, each with where its own colour starts and ends: what stands between the strip's white gutters.
    A gutter goes with the panel before it, as its maker's address is written up one of them."""
    from PIL import Image
    im = Image.open(next((WORK / 'mimi').glob(f'{i}.*'))).convert('RGB')
    w = im.width
    # A gutter has no colour from top to bottom, even with black letters in it; a panel always has some.
    px = im.resize((w, 60), Image.BOX).load()
    white = [sum(max(px[x, y]) - min(px[x, y]) > 14 for y in range(60)) <= 1 for x in range(w)]
    if i in MIMI_THIRDS:
        cuts = [0, round(w * 0.338), round(w * 0.6713), w]
    else:
        cuts, x = [0], 0
        while x < w:
            if white[x]:
                a = x
                while x < w and white[x]:
                    x += 1
                if x - a >= w * 0.004 and a > w * 0.1 and x < w * 0.95:
                    cuts.append(x - round(w * 0.001))
            x += 1
        cuts.append(w)
    out = []
    for a, b in zip(cuts, cuts[1:]):
        if i in MIMI_THIRDS:
            left, right = (a + round(w * 0.001) if a else round(w * 0.0055)), (b - round(w * 0.0105) if b < w else round(w * 0.994))
        else:
            inked = [x for x in range(a, b) if not white[x]]
            left, right = inked[0], inked[-1] + 1
        out.append((im.crop((a, 0, b, im.height)), left - a, right - a))
    return out


def mimi():
    issues = []
    for n, ((year, ids), face) in enumerate(zip(mimi_books(), MIMI, strict=True), 1):
        assert face[0] in ids, face
        pack = WORK / 'packs' / f'mimieunice-{n}.cbz'
        pages = {'count': len(ids), 'cbz': pack.name, 'kb': pack.stat().st_size // 1024}
        issues.append([n, f'Mimi & Eunice {n}', year, pages, face[2]])
    return {
        'id': 'mimi', 'name': 'Mimi & Eunice', 'author': 'Nina Paley',
        'line': 'Two small friends and one big argument, three panels at a time',
        'about': 'Mimi has the long ears. Eunice has the short ones. Between them they get to the bottom of love, money, art, ownership and why nobody listens, and it never takes more than a few panels. By Nina Paley, for grown-ups. Story Heart has laid each strip out again for a phone, its panels one under the other.',
        'source': 'mimiandeunice.com', 'licence': 'Creative Commons Attribution-ShareAlike 3.0', 'base': RELEASE, 'issues': issues,
    }


def mimi_cover(n):
    """One panel on its own flat colour, everybody whole and in the middle, standing on the band."""
    import numpy as np
    from PIL import Image, ImageDraw
    i, k, _ = MIMI[n - 1]
    p, left, right = mimi_panels(i)[k]
    a = np.asarray(p.convert('RGB')).astype(float)
    mid = a[round(p.height * 0.1):round(p.height * 0.5), left + 20:right - 20]
    ground = np.median(mid.reshape(-1, 3), axis=0)
    # The panel's own edges, found by its colour. The first book's figures stand a hair over theirs: there the white
    # paper takes the panel's colour and the ink stays.
    ys, xs = np.nonzero(np.abs(a - ground).max(axis=2) < 12)
    top, bottom, lo, hi = ys.min() + 3, ys.max() - 2, xs.min() + 3, xs.max() - 2
    over = round(p.width * 0.012) if n == 1 else 0
    for side in (slice(max(0, lo - over), lo), slice(hi, hi + over)):
        a[:, side] = ground * (a[:, side].min(axis=2, keepdims=True) / (ground.min() * 0.8)).clip(0, 1)
    a = a[top:bottom, max(0, lo - over):hi + over]
    if n in MIMI_QUIET:
        # Words that hang from the top of the panel would be cut by the taller cover: the balloon goes.
        m = Image.fromarray(((np.abs(a - ground).max(axis=2) > 6) * 255).astype('uint8')).convert('L')
        for x in range(0, m.width, 2):
            if m.getpixel((x, 0)) == 255:
                ImageDraw.floodfill(m, (x, 0), 128)
        balloon = np.asarray(m) == 128
        # And all inside it: the letters.
        for y in range(balloon.shape[0]):
            on = np.nonzero(balloon[y])[0]
            if len(on):
                a[y, max(0, on.min() - 2):on.max() + 3] = ground
    ink = np.nonzero((np.abs(a - ground).max(axis=2) > 40).sum(axis=0) > 2)[0]
    first, last = ink.min(), ink.max() + 1
    p = Image.fromarray(a.clip(0, 255).astype('uint8'))
    w = max(round((last - first) * 1.14), round(p.width * 0.72))
    h = round(w * 1.245) + 2
    out = Image.new('RGB', (w, h), tuple(int(v) for v in ground))
    out.paste(p.crop((first, 0, last, p.height)), ((w - (last - first)) // 2, h - p.height))
    return banded(out, 0, 0, w, 'Mimi & Eunice', n)


# NASA's First Woman (comics-work/pack_nasa.py). NASA's own work is free for everyone, but its badge and name may not look like its blessing: the
# covers are panels from the story, without the badge. "Not for sale", say the comics: never behind Premium. Each: pages, the page of the pack the
# cover is on, its left edge, top and width, and the line.
NASA = [
    (2021, 42, 7, 120, 805, 500, 'Callie grew up in her father\'s garage. Now she\'s on the Moon, with a robot who talks too much and a storm on its way from the Sun.'),
    (2023, 50, 35, 800, 1400, 640, 'Stuck halfway down a tunnel on the Moon. Then, years later, a telescope to build, falling rocks, and somebody new to lead the way.'),
]


def nasa():
    issues = []
    for n, (year, count, *_, line) in enumerate(NASA, 1):
        pack = WORK / 'packs' / f'firstwoman-{n}.cbz'
        issues.append([n, f'First Woman {n}', str(year), {'count': count, 'cbz': pack.name, 'kb': pack.stat().st_size // 1024}, line])
    return {
        'id': 'firstwoman', 'name': 'First Woman', 'author': 'Brad Gann, Steven List and Brent Donoho',
        'line': 'The first woman on the Moon, and her robot',
        'about': 'Callie Rodriguez is the first woman to walk on the Moon, and RT is the robot who won\'t stop doing his film announcer\'s voice. Two full-length comics made by NASA with the people who plan the real journeys. Callie is made up. The spacesuits, rovers and tunnels aren\'t. Drawn with Kaitlin Reid.',
        'source': 'NASA', 'licence': 'Free for everyone, made by NASA', 'base': RELEASE, 'issues': issues,
    }


def nasa_cover(n):
    import io
    import zipfile
    from PIL import Image
    _, _, page, x, y, w, _ = NASA[n - 1]
    im = Image.open(io.BytesIO(zipfile.ZipFile(WORK / 'packs' / f'firstwoman-{n}.cbz').read(f'{page:03d}.webp')))
    return banded(im.convert('RGB'), x, y, w, 'First Woman', n)


# The first funnies: books and pages from before 1931, free by their age, packed by pack_early.py (Krazy Kat's pages by fetch_krazy.py).
# Each one's title and years, its pages, the cover's panel (x, y, w; from the page before, or the picture named), and the line under it.
EARLY = [
    ('Dreams of the Rarebit Fiend', '1905', 52, 1, 0, 0, 1500, 'Winsor McCay, before he drew Little Nemo. Everybody in this book has eaten melted cheese before bed, and every page is the nightmare that follows: a bed that falls out of the sky, a motor car that drives upside down, a lion who wants to be an actor. In the last picture they wake up and promise never to do it again.'),
    ('Buster Brown, His Dog Tige and Their Troubles', '1904', 29, 27, 118, 45, 360, 'Richard F. Outcault\'s rich little boy means well, and every week the house ends in ruins. Tige the dog sees it coming and says so. Each story closes with Buster\'s resolution to be good. His mother\'s hairbrush comes out rather often, as it did in 1904.'),
    ('Bringing Up Father', '1919', 44, 1, 217, 235, 1172, 'Jiggs laid bricks until he won a fortune. His wife Maggie wants to live like society people, and he wants to slip out to Dinty Moore\'s with his old friends. George McManus\'s first book of the two of them, with the rolling pins.'),
    ('Krazy Kat', '1916–1922', 25, 'krazy/08.jpg', .1016, .7957, .163, 'Krazy the cat loves Ignatz the mouse. Ignatz throws bricks at Krazy, who takes each one for a sign of love, and Officer Pupp tries to keep the peace. George Herriman drew them under a desert sky that changes from one picture to the next. Twenty-five whole pages, one of them in colour.'),
]


def early():
    issues = []
    for n, (title, year, count, *_, line) in enumerate(EARLY, 1):
        pack = WORK / 'packs' / f'funnies-{n}.cbz'
        issues.append([n, title, year, {'count': count, 'cbz': pack.name, 'kb': pack.stat().st_size // 1024}, line])
    return {
        'id': 'funnies', 'name': 'The First Funnies', 'author': 'Winsor McCay, R. F. Outcault, George McManus and George Herriman',
        'line': 'Rarebit Fiend, Buster Brown, Bringing Up Father and Krazy Kat',
        'about': 'One of four from the first years of newspaper comics. A few pages whose jokes about other peoples have aged badly are left out.',
        'source': 'the Internet Archive and Wikimedia Commons', 'licence': 'Public domain (published more than 95 years ago)', 'base': RELEASE, 'issues': issues,
    }


def early_cover(n):
    import io
    import zipfile
    from PIL import Image
    title, year, _, page, x, y, w, _ = EARLY[n - 1]
    if isinstance(page, str):
        im = Image.open(WORK / page).convert('RGB')
        x, y, w = round(x * im.width), round(y * im.height), round(w * im.width)
    else:
        im = Image.open(io.BytesIO(zipfile.ZipFile(WORK / 'packs' / f'funnies-{n}.cbz').read(f'{page:03d}.webp'))).convert('RGB')
    return banded(im, x, y, w, {1: 'Rarebit Fiend', 2: 'Buster Brown'}.get(n, title), year)


# The old series: each issue's year, the line under it, and `w`, the width asked for when a scan is needlessly large.
OLD = [
    {
        'id': 'crack', 'key': 'CrackComics', 'name': 'Crack Comics', 'author': 'Lou Fine, Reed Crandall and others',
        'line': 'The Black Condor, the Clock and Captain Triumph, from the 1940s',
        'about': 'The first issues belong to the Black Condor, who was raised by birds and learned to fly, and to the Clock, a gentleman in a mask who leaves his card. Later on they belong to Captain Triumph. Lance Gallant lost his twin brother Michael. When he touches the birthmark on his wrist the two become one: Captain Triumph, strong, swift and able to fly. With him come Hack O\'Hara, a taxi driver who can\'t stay out of trouble, Beezy, and the tiny Inkie. An American comic book of the 1940s, with its adverts and the strips that have aged badly left out.',
        'issues': {
            1: (1940, 'An actor puts on a grey wig and goes after the man who took his daughter.'),
            3: (1940, 'A ruby, a girl in danger, and a man who flies past the Empire State Building.'),
            6: (1940, 'Men on kites bring lightning down on the city, and only the Black Condor can reach them.'),
            9: (1941, 'A crook lives off families who are afraid of being sent away, until the Black Condor comes in through the skylight.'),
            11: (1941, 'A senator is offered money to vote the wrong way, and says no.'),
            14: (1941, 'Somebody is wearing the Black Condor\'s cape, and it isn\'t the Black Condor.'),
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
        'line': 'A robot called Bozo, then Midnight and a talking monkey, from 1939 on',
        'about': 'It starts with Hugh Hazzard, who climbs inside a robot called Bozo and flies off after crooks, and the Invisible Hood, whose cloak hides him from everybody. In the later issues Dave Clark reads the news on the radio. When the news is bad he puts on a mask and becomes Midnight, with Gabby the talking monkey, Doc Wackey the inventor and Sniffer Snoop, the worst detective in town. The Jester, a young policeman in bells and stripes, laughs at crooks until they give up. An American comic book from 1939 to 1949, funny and fast, with its adverts and the strips that have aged badly left out.',
        'issues': {
            1: (1939, 'A robot is terrorising the city, until Hugh Hazzard finds out how to climb inside.'),
            4: (1939, 'A lamp that kills, a bomb caught in mid-air, and a robot against a shark.'),
            5: (1939, 'More for Bozo the Robot, the Invisible Hood and Archie O\'Toole, the king who plays the bagpipes.'),
            6: (1940, 'A million-dollar emerald, and trucks of helium that never arrive.'),
            7: (1940, 'Arsonists in fireproof suits, and a room with no floor.'),
            8: (1940, 'The Voodoo Master wants a steel town for himself.'),
            9: (1940, 'Pirates and quicksand on a treasure island, and buses that vanish with everyone aboard.'),
            10: (1940, 'A diving bell, an octopus, and a giant bat over London.'),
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
    {
        # Out of every issue: Bob and Swab, some of Big Brother's neighbours; 43, 45, 51 and 52 whole.
        'id': 'hit', 'key': 'HitComics', 'name': 'Hit Comics', 'author': 'Al McWilliams and others',
        'line': 'Kid Eternity, who can call up anybody from history',
        'about': 'A boy was taken into eternity by mistake, seventy-five years too soon. To make up for it he was sent back with one word, “Eternity”, and whoever he calls on comes to help: Davy Crockett, Louis Pasteur, even Bayard, the horse of the old legends. His keeper, Mr. Keeper, worries all the way. In the last issues Jeb Rivers takes over with his showboat on the Mississippi. An American comic book of the 1940s, with its adverts and the strips that have aged badly left out.',
        'issues': {
            46: (1947, 'Davy Crockett meets a guardian who isn\'t what he seems.'),
            47: (1947, 'A man says he can make diamonds. Diamond Jim would like a look at them.'),
            50: (1948, 'Martians send a green mould over the Earth, and Kid Eternity sends for Pasteur.'),
            54: (1948, 'A ghost town, and a killer with a beam of light.'),
            55: (1948, 'A brute of a man, a stolen load of bad medicine, and a masked swordsman.'),
            56: (1949, 'A steeplechase to save the family home, on the best horse in history.'),
            60: (1949, 'The mummy of Ra-Kut won\'t lie down.'),
            61: (1949, 'Jeb Rivers and his showboat race to St. Louis.'),
            64: (1950, 'Something in the swamp is luring people in.'),
        },
    },
    {
        # Out of every issue: Rusty Ryan (his trips lean on caricatures), Roscoe, Lala Palooza (a newspaper strip); 118 and 135 (shrunken pages) and 122 whole. From 140 on Doll Man is gone.
        'id': 'feature', 'key': 'FeatureComics', 'name': 'Feature Comics', 'author': 'Quality Comics\' artists',
        'line': 'Doll Man, a hero who fights crime a foot high',
        'about': 'Darrel Dane is a young scientist who can shrink by an effort of will until he stands about a foot tall, as strong as ever. As Doll Man he hides in baskets, rides on birds and knocks out men many times his size. Only Martha Roberts and her father know who he is. Swing Sisson and his dance band, Shenanigan the policeman and the clowns of Big Top fill the pages between. An American comic book of the 1940s, with its adverts and the strips that have aged badly left out.',
        'issues': {
            119: (1948, 'The Crimson Claw has taken a girl to get at a secret, and left Doll Man tied up among the crates.'),
            120: (1948, 'A detective posts a letter to his friend Darrel Dane on the night he dies.'),
            121: (1948, 'The Hag, the most dangerous woman in the underworld, has guns to sell.'),
            123: (1948, 'Why would the Undertaker pay a million dollars for one dead man?'),
            124: (1948, 'A soldier brings home a black box from a bombed factory, and finds out what it does.'),
            125: (1948, 'The Undertaker is back, in a hearse that flies.'),
            126: (1948, 'Doctor Pike has a tank full of sea monsters, and he drops Doll Man in.'),
            127: (1948, 'Vibro can hear what people are thinking.'),
            128: (1948, 'Tom Thumb, the smallest crook in the world, learns to grow six feet tall.'),
            129: (1948, 'The Vulture thinks he can tip the scales of justice.'),
            130: (1949, 'A man called the Barrel wants to steal a whole city, starting with the mayor.'),
            131: (1949, 'Scientists meet to share a secret, and somebody among them is selling it.'),
            132: (1949, 'A blow on the head, and Darrel can\'t remember how to be Doll Man.'),
            133: (1949, 'Doll Man and Darrel Dane in the same room? One of them has a double.'),
            134: (1949, 'Mr. Stringer\'s puppets do more than dance.'),
            136: (1949, 'Big Boy Nast means to run every gang in town.'),
            137: (1949, 'Tools Tanner builds a car that nothing can stop.'),
            138: (1949, 'The Minstrel sings on the radio and robs wherever he goes.'),
            139: (1949, 'Skeel grows a mandrake root that gets up and walks. Doll Man\'s last case here.'),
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
        if PACKED:
            assert pack.exists(), f'{pack.name} is missing: make it with comics-work/pack.py and upload it first (or --archive)'
            pages |= {'cbz': pack.name, 'kb': pack.stat().st_size // 1024}
        issues.append([n, f'{s["name"]} {n}', str(year), pages, about])
    return {
        **{k: s[k] for k in ('id', 'name', 'author', 'line', 'about')},
        **({'base': RELEASE} if PACKED else {}),
        'source': 'the Internet Archive', 'licence': 'Public domain (its copyright wasn\'t renewed)', 'issues': issues,
    }


FACE = {('feature', 125): 2}


def old_cover(series, n):
    """The issue's own cover, cut to a book cover's shape (a comic is a little wider)."""
    from PIL import Image
    key = next(s['key'] for s in OLD if s['id'] == series)
    item = json.loads((WORK / 'ia-series.json').read_text(encoding='utf-8'))[key][str(n)]
    # An issue whose cover is torn or missing in the scan shows the first page of its first story.
    page = FACE.get((series, n))
    im = Image.open(WORK / 'full' / item / f'{page:03d}.jpg' if page else WORK / 'faces' / f'{item}_0.jpg').convert('RGB')
    w = min(im.width, im.height * 2 // 3)
    h = min(im.height, w * 3 // 2)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h)).resize((covers.WIDTH, covers.WIDTH * 3 // 2), Image.LANCZOS)


def main():
    picks = json.loads((WORK / 'picks.json').read_text(encoding='utf-8'))
    series = [mft(picks), nasa(), nemo(), early(), mimi(), *(old(s, picks) for s in OLD)]
    body = ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')).replace("'", '’') for s in series)
    (LIB / 'comics.json').write_text(f'{{"made":"{date.today()}","series":[\n{body}\n]}}\n', encoding='utf-8', newline='\n')
    tones = {}
    for s in series:
        for i in s['issues']:
            im = mft_cover(i[0]) if s['id'] == 'mft' else nemo_cover(i[0]) if s['id'] == 'nemo' else mimi_cover(i[0]) if s['id'] == 'mimi' else nasa_cover(i[0]) if s['id'] == 'firstwoman' else early_cover(i[0]) if s['id'] == 'funnies' else old_cover(s['id'], i[0])
            im.save(covers.SITE / f'cx-{s["id"]}-{i[0]}.webp', quality=82, method=6)
            tones[f'cx-{s["id"]}-{i[0]}'] = covers.tone(im)
    (LIB / 'comicCovers.json').write_text(json.dumps(tones, indent=0) + '\n', encoding='utf-8', newline='\n')
    for s in series:
        print(s['name'], len(s['issues']), 'books', [len(i[3]['list']) if 'list' in i[3] else i[3]['count'] if 'count' in i[3] else i[3]['to'] + 1 - i[3]['from'] - len(i[3]['out']) for i in s['issues']])


if __name__ == '__main__':
    main()
