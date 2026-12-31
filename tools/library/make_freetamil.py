"""Build the FreeTamilEbooks library: src/lib/freetamil.json, from FreeTamilEbooks.com.

    python -I tools/library/make_freetamil.py

FreeTamilEbooks.com (run by the Kaniyam Foundation) publishes modern Tamil books whose writers gave them a Creative
Commons licence, and keeps each EPUB on the Internet Archive. Which books: every one whose EPUB states a licence the
app can offer: CC BY, CC BY-SA, CC BY-ND or public domain. Books under a NonCommercial licence are left out (Story Heart
sells an optional Premium, so it keeps clear of them), as are books whose EPUB names no particular licence.

The licence is read from each EPUB itself: its metadata (dc:rights) or the credits page's "காப்புரிமை:" line. Only the
parts of the file that hold them are fetched (HTTP ranges), not the whole book.

The app downloads each EPUB, when a reader opens it, from the Internet Archive. Nothing is copied or hosted by Story
Heart. The list comes from the site's WordPress API (its OPDS feed is behind a bot wall, so it isn't used).

Asked politely: one request at a time, half a second apart, with retries when told to slow down, and a User-Agent
that says what this is. A run takes a few hours. Each book's answer is kept in tools/library/freetamil-cache.json (not
in git) as it goes, so a run that stops (the Internet Archive down, the connection lost) carries on where it left off
when started again; a book is never left out because a server didn't answer.
"""

import html
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src' / 'lib' / 'freetamil.json'
CACHE = Path(__file__).resolve().parent / 'freetamil-cache.json'
SITE = 'https://freetamilebooks.com/wp-json/wp/v2'
# A page that links to another book's Internet Archive item: the item its own download button goes to.
# Other Japanese Stories linked to a Sherlock Holmes story (found 2026-12-31).
RIGHT_ITEM = {14581: 'other_japanese_stories_202304'}
UA = {'User-Agent': 'StoryHeart-catalogue/0.1 (Story Heart reading app; builds its Tamil book list; one request at a time)'}

# The app's tags, in the order of catalog.ts INTERESTS (the same list as make_tamil.py).
TAGS = ['Literary fiction', 'Historical fiction', 'Classics', 'Short stories', 'Poetry', 'Children’s',
        'Biography & memoir', 'History', 'Science & nature', 'Philosophy', 'Spirituality & religion', 'Politics & society',
        'Self-help', 'Health & wellness', 'Travel', 'Tamil literature']

# The site's genres to the book's kind (first match wins) and the app's tags.
KINDS = [
    (r'சிறுவர்', 'Children’s book', ['Children’s']),
    (r'சிறுகதை', 'Short stories', ['Short stories', 'Literary fiction']),
    (r'வரலாற்று நாவல்', 'Historical novel', ['Historical fiction']),
    (r'நாவல்', 'Novel', ['Literary fiction']),
    (r'கவிதை', 'Poetry', ['Poetry']),
    (r'நாடக', 'Play', ['Literary fiction']),
    (r'வாழ்க்கை வரலாறு|ஆளுமைகள்', 'Biography', ['Biography & memoir']),
    (r'கடித', 'Letters', ['Biography & memoir']),
    (r'கட்டுரை|குறும்பதிவு', 'Essays', []),
]
MORE_TAGS = [
    (r'^வரலாறு$', 'History'),
    (r'அறிவியல்', 'Science & nature'),
    (r'ஆன்மிக', 'Spirituality & religion'),
    (r'அரசியல்|சமூக|சட்டம்', 'Politics & society'),
    (r'மெய்யியல்', 'Philosophy'),
    (r'நலம்|உணவு|விளையாட்டு', 'Health & wellness'),
    (r'பயண', 'Travel'),
    (r'கல்வி', 'Self-help'),
]

# A licence as the app shows it, by code. NonCommercial and unknown licences are never offered.
LICENCES = {'by': 'CC BY', 'by-sa': 'CC BY-SA', 'by-nd': 'CC BY-ND', 'pd': 'Public domain'}


def wait():
    time.sleep(0.5)


def fetch(url, headers=None, timeout=90):
    """A GET, retried when the server says to slow down or the connection drops."""
    for attempt in range(6):
        wait()
        try:
            req = urllib.request.Request(url, headers={**UA, **(headers or {})})
            return urllib.request.urlopen(req, timeout=timeout)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504):
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            pass
        time.sleep(10 * (attempt + 1))
    raise Unreachable(f'{url} kept failing; try again later (what was read so far is kept)')


class Unreachable(RuntimeError):
    """A server that doesn't answer at all: the run stops instead of leaving books out."""


def wp(path, **params):
    """Every item of a WordPress list, a hundred at a time."""
    out, page = [], 1
    while True:
        q = urllib.parse.urlencode({'per_page': 100, 'page': page, **params})
        r = fetch(f'{SITE}/{path}?{q}')
        out += json.load(r)
        if page >= int(r.headers.get('X-WP-TotalPages', '1')):
            return out
        page += 1


class Remote(io.RawIOBase):
    """A file on a server, read in 64 KB blocks with HTTP ranges, so zipfile can open an EPUB without downloading it."""
    BLOCK = 65536

    def __init__(self, url, size):
        self.url, self.size, self.pos, self.blocks = url, size, 0, {}

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos

    def block(self, n):
        if n not in self.blocks:
            a = n * self.BLOCK
            b = min(a + self.BLOCK, self.size) - 1
            r = fetch(self.url, {'Range': f'bytes={a}-{b}'})
            data = r.read()
            if r.status != 206 and len(data) > self.BLOCK:
                data = data[a:b + 1]
            self.blocks[n] = data
        return self.blocks[n]

    def read(self, n=-1):
        if n < 0:
            n = self.size - self.pos
        out = bytearray()
        while n > 0 and self.pos < self.size:
            blk, off = divmod(self.pos, self.BLOCK)
            chunk = self.block(blk)[off:off + n]
            if not chunk:
                break
            out += chunk
            self.pos += len(chunk)
            n -= len(chunk)
        return bytes(out)

    def readinto(self, b):
        data = self.read(len(b))
        b[:len(data)] = data
        return len(data)


def plain(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' | ', s))).strip()


def licence_text(z):
    """What the EPUB says its licence is: dc:rights, else the credits page's line after "காப்புரிமை"."""
    names = z.namelist()
    opf = next((n for n in names if n.endswith('.opf')), None)
    found = []
    if opf:
        t = z.read(opf).decode('utf-8', 'replace')
        found += [plain(m) for m in re.findall(r'<dc:rights[^>]*>(.*?)</dc:rights>', t, re.S)]
        # The first pages in reading order, where the credits are.
        ids = dict(re.findall(r'<item[^>]+id="([^"]+)"[^>]+href="([^"]+)"', t)) | {
            a: b for b, a in re.findall(r'<item[^>]+href="([^"]+)"[^>]+id="([^"]+)"', t)}
        spine = re.findall(r'<itemref[^>]+idref="([^"]+)"', t)
        base = opf.rsplit('/', 1)[0] + '/' if '/' in opf else ''
        pages = [urllib.parse.unquote(base + ids[i]) for i in spine[:5] if i in ids]
    else:
        pages = [n for n in names if n.endswith(('.xhtml', '.html'))][:5]
    for p in pages:
        if p not in names:
            continue
        t = plain(z.read(p).decode('utf-8', 'replace'))
        for m in re.finditer(r'காப்புரிமை\s*[:：|]?\s*\|?\s*([^|]{4,200})', t):
            found.append(m.group(1).strip())
        for m in re.finditer(r'(Creative Commons[^|]{0,150}|CC[- ]?BY[^|]{0,40}|Public Domain[^|]{0,40})', t, re.I):
            found.append(m.group(1).strip())
    return found


def classify(texts):
    """The licence code for what the EPUB says, or None when it isn't one the app offers (NonCommercial or unclear).
    The site's general line ("Creative Commons எனும் உரிமத்தின் கீழ்", "published under Creative Commons") names no
    licence, so it doesn't count."""
    codes = []
    for raw in texts:
        t = raw.lower().replace('‐', '-').replace('–', '-')
        if 'எனும் உரிமத்தின்' in raw or 'உரிமத்தின் கீழ் வெளியிட' in raw:
            continue
        if re.search(r'non[- ]?commercial|\bnc\b|-nc\b|nc-|விற்பனை கூடாது|வணிக', t):
            return None, raw
        if re.search(r'public domain|பொதுக்களம்|cc0', t):
            codes.append('pd')
        elif re.search(r'share[- ]?alike|by[- ]sa\b|\bsa\b', t):
            codes.append('by-sa')
        elif re.search(r'no[- ]?deriv|by[- ]nd\b|\bnd\b', t):
            codes.append('by-nd')
        elif re.search(r'attribution|cc[- ]?by\b|\bby\b \d', t):
            codes.append('by')
    if not codes:
        return None, texts[0] if texts else ''
    # The most specific wins: SA or ND over a bare "Attribution" said elsewhere.
    for c in ('by-sa', 'by-nd', 'by', 'pd'):
        if c in codes:
            return c, ''
    return None, ''


def version(texts):
    m = re.search(r'\b([1-4]\.0)\b', ' '.join(texts))
    return m.group(1) if m else ''


class Stay(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


STAY = urllib.request.build_opener(Stay)


def ia_from_download(content):
    """Older pages link only to the site's own download; it redirects to the Internet Archive, so read where to."""
    links = re.findall(r'<a[^>]+href="([^"]+/download/[^"]+)"[^>]*>(.*?)</a>', content, re.S)
    epub = [h for h, t in links if 'epub' in (h + t).lower()]
    if not epub:
        return []
    wait()
    try:
        STAY.open(urllib.request.Request(html.unescape(epub[0]), headers=UA), timeout=60)
        return []
    except urllib.error.HTTPError as e:
        where = e.headers.get('Location', '') if e.code in (301, 302, 303, 307, 308) else ''
    except Exception:
        return []
    m = re.search(r'archive\.org/(?:download|details|\d+/items)/([^/?#]+)', where) or re.search(r'/items/([^/?#]+)/', where)
    return [m.group(1)] if m else []


def about_of(item):
    t = plain(item.get('content', {}).get('rendered', ''))
    t = re.sub(r'\s*\|\s*', ' ', t)
    t = re.split(r'(?:மின்னூல் வெளியீடு|அட்டைப்படம்|Download|பதிவிறக்க)', t)[0].strip()
    if len(t) > 260:
        cut = t[:260]
        end = max(cut.rfind('. '), cut.rfind('। '))
        t = cut[:end + 1] if end > 120 else cut.rsplit(' ', 1)[0] + '…'
    return t


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    genres = {g['id']: html.unescape(g['name']) for g in wp('genres')}
    authors = {a['id']: html.unescape(a['name']) for a in wp('authors')}
    items = wp('ebooks', _fields='id,date,title,content,genres,authors')
    print(f'{len(items)} books on the site, {len(genres)} genres, {len(authors)} authors')
    seen = json.loads(CACHE.read_text(encoding='utf-8')) if CACHE.exists() else {}
    print(f'{len(seen)} books already read in an earlier run')
    books, why = [], Counter()

    def keep(it, row=None, reason=None):
        seen[str(it['id'])] = {'row': row} if row else {'why': reason}
        CACHE.write_text(json.dumps(seen, ensure_ascii=False), encoding='utf-8')
        if row:
            books.append(row)
        else:
            why[reason] += 1

    for i, it in enumerate(items):
        had = seen.get(str(it['id']))
        if had:
            if had.get('row'):
                books.append(had['row'])
            else:
                why[had['why']] += 1
            continue
        try:
            row, reason = read_book(it, genres, authors)
        except Unreachable as e:
            print(f'Stopped at {i}/{len(items)}: {e}')
            sys.exit(1)
        keep(it, row, reason)
        if (i + 1) % 25 == 0:
            print(f'  {i + 1}/{len(items)}: {len(books)} kept', flush=True)
    # Newest first, as the site lists them.
    books.sort(key=lambda b: -b[0])
    data = {'made': date.today().isoformat(), 'source': 'FreeTamilEbooks.com', 'tags': TAGS,
            'licences': LICENCES, 'books': books}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{len(books)} books -> {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)')
    print('left out:', dict(why))
    print('licences:', Counter(b[8] for b in books).most_common())
    print('kinds:', Counter(b[3] for b in books).most_common())


def read_book(it, genres, authors):
    """A book's row and None, or None and why it is left out. A server that doesn't answer at all raises Unreachable,
    so the book is read again next run instead of being left out."""
    title = plain(it['title']['rendered']).replace(' | ', ' ')
    content = it['content']['rendered']
    ia = re.findall(r'archive\.org/details/([^"/?#\s]+)', content) or ia_from_download(content)
    if not ia:
        return None, 'no Internet Archive copy'
    ident = RIGHT_ITEM.get(it['id'], ia[0])
    try:
        meta = json.load(fetch(f'https://archive.org/metadata/{ident}'))
    except Unreachable:
        raise
    except Exception:
        return None, 'Internet Archive item missing'
    if not meta:
        # The Internet Archive answers {} for an item it doesn't have.
        return None, 'Internet Archive item missing'
    files = meta.get('files', [])
    epubs = [f for f in files if f['name'].lower().endswith('.epub')]
    if not epubs:
        return None, 'no EPUB'
    ep = epubs[0]
    size = int(ep.get('size', 0))
    server, folder = meta.get('d1') or meta.get('server'), meta.get('dir')
    url = f'https://{server}{folder}/{urllib.parse.quote(ep["name"])}' if server and folder else         f'https://archive.org/download/{ident}/{urllib.parse.quote(ep["name"])}'
    try:
        texts = licence_text(zipfile.ZipFile(Remote(url, size)))
    except Unreachable:
        raise
    except Exception as e:
        print('  unreadable', ident, str(e)[:80])
        return None, 'EPUB unreadable'
    code, said = classify(texts)
    if not code:
        nc = said and re.search(r'non[- ]?commercial|\bnc\b|-nc|nc-|விற்பனை கூடாது|வணிக', said.lower())
        return None, 'NonCommercial' if nc else 'no licence named'
    names = [genres.get(g, '') for g in it.get('genres', [])]
    joined = ' '.join(names) + ' ' + title
    kind, tags = 'Book', []
    for pat, k, ts in KINDS:
        if re.search(pat, joined):
            kind, tags = k, list(ts)
            break
    for name in names:
        for pat, t in MORE_TAGS:
            if re.search(pat, name) and t not in tags:
                tags.append(t)
    tags.append('Tamil literature')
    author = ', '.join(authors[a] for a in it.get('authors', []) if a in authors)
    if not author:
        return None, 'no author'
    cover = 'cover.jpg' if any(f['name'] == 'cover.jpg' for f in files) else ''
    return [it['id'], title, author, kind, [TAGS.index(t) for t in tags], it['date'][:4], ident, ep['name'],
            code, version(texts), size // 1024, cover, about_of(it)], None


if __name__ == '__main__':
    main()
