"""Match the free library's books to LibriVox's recordings: src/lib/librivox.json.

    python -I tools/library/make_librivox.py [recordings.json]
    python -I tools/library/make_librivox.py --save recordings.json   # only LibriVox's own list, for make_gutenberg.py

With a saved list it isn't asked for again.

LibriVox volunteers record public-domain books, and their recordings are public domain too. Its API lists every
finished recording with the text it was read from; this keeps the ones read from a book Story Heart offers:
- a Project Gutenberg book in gutenberg.json, by its number in the recording's text link, and
- a hand-picked book in catalog.ts, by title and the author's last name (they come from Standard Ebooks or Wikisource).
When a book has several recordings (a solo and a group reading, or a later one), the one with the fewest sections per
hour of audio wins (usually the solo, read straight through), then the newer.

What's kept per book: the recording's id, its length in seconds and how many sections. The sections, their audio
(archive.org) and the readers' names are fetched when someone listens.

The API is asked politely, one page of 500 at a time with a pause between. A run takes about a minute.
"""

import json
import re
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src' / 'lib' / 'librivox.json'
UA = {'User-Agent': 'StoryHeart-catalogue/0.1 (Story Heart reading app; matches its free books to LibriVox)'}
API = 'https://librivox.org/api/feed/audiobooks/?format=json&limit=500&offset={}&fields={{id,title,language,url_text_source,totaltimesecs,num_sections,authors}}'


def fetch_all():
    out, offset = [], 0
    while True:
        for attempt in range(5):
            try:
                req = urllib.request.Request(API.format(offset), headers=UA)
                data = json.load(urllib.request.urlopen(req, timeout=120))
                break
            except Exception:
                if attempt == 4:
                    raise
                time.sleep(10 * (attempt + 1))
        books = data.get('books') or []
        out += books
        print(f'{len(out)} recordings', end='\r')
        if len(books) < 500:
            print()
            return out
        offset += 500
        time.sleep(1.0)


def key(title, last):
    t = re.sub(r'^(the|a|an)\s+', '', title.lower())
    return re.sub(r'[^a-z0-9]', '', t) + '|' + re.sub(r'[^a-z]', '', last.lower())


def hand_picked():
    """The hand-picked books' ids, titles and authors, read from catalog.ts's BOOKS."""
    src = (ROOT / 'src' / 'lib' / 'catalog.ts').read_text(encoding='utf-8')
    body = src[src.index('export const BOOKS'):src.index('];', src.index('export const BOOKS'))]
    out = []
    for block in re.split(r'\n  \{\n', body)[1:]:
        f = dict(re.findall(r"^\s{4}(\w+): '((?:[^'\\]|\\.)*)'", block, re.M))
        if f.get('lang') != 'en':
            continue
        author = f.get('author', '')
        out.append((f['id'], f.get('title', ''), author.split(' and ')[0].split()[-1] if author else ''))
    return out


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    if sys.argv[1:2] == ['--save']:
        Path(sys.argv[2]).write_text(json.dumps(fetch_all()), encoding='utf-8')
        return
    pg = {row[0] for row in json.loads((ROOT / 'src' / 'lib' / 'gutenberg.json').read_text(encoding='utf-8'))['books']}
    picked = hand_picked()
    by_key = {key(t, a): i for i, t, a in picked}
    best = {}

    def offer(k, rec):
        secs = int(rec.get('totaltimesecs') or 0)
        n = int(rec.get('num_sections') or 0)
        if secs < 600 or not n:
            return
        score = (n / (secs / 3600), -int(rec['id']))
        if k not in best or score < best[k][0]:
            best[k] = (score, [int(rec['id']), secs, n])

    recs = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8')) if len(sys.argv) > 1 else fetch_all()
    for r in recs:
        if (r.get('language') or '') != 'English':
            continue
        m = re.search(r'gutenberg\.(?:org|net)/(?:etext|ebooks|files)/(\d+)', r.get('url_text_source') or '')
        if m and int(m.group(1)) in pg:
            offer(f'pg:{m.group(1)}', r)
        last = ((r.get('authors') or [{}])[0].get('last_name') or '')
        title = re.sub(r'\s*\((?:version|dramatic reading)[^)]*\)\s*$', '', r.get('title') or '', flags=re.I)
        slug = by_key.get(key(title, last))
        if slug:
            offer(f'id:{slug}', r)
    books = {k: v[1] for k, v in sorted(best.items())}
    data = {'made': date.today().isoformat(), 'source': 'LibriVox (public domain recordings)', 'books': books}
    OUT.write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')
    print(f'{sum(k.startswith("pg:") for k in books)} Gutenberg books and {sum(k.startswith("id:") for k in books)} '
          f'hand-picked books have a recording -> {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)')
    print('hand-picked:', sorted(k for k in books if k.startswith('id:')))


if __name__ == '__main__':
    main()
