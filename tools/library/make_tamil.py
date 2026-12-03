"""Build the Tamil library: src/lib/tamil.json, from Tamil Wikisource.

    python -I tools/library/make_tamil.py

Which books: every scanned book on Tamil Wikisource whose pages are proofread or validated (its Index page is in
"Index Proofread" or "Index Validated"), that the Tamil Nadu government nationalised (its Index is in the nationalised
books' category), and whose text is fully transcluded into a readable page of the main namespace. Dictionaries and
word lists are left out (they aren't read through), as are books whose scan names no author, and a second edition of
the same book. The licence is clear for all of them: the works are nationalised
(free for anyone to use), and Wikisource's transcribed text is CC BY-SA 4.0, credited inside each EPUB.

The app downloads each book, when a reader opens it, from Wikisource's own EPUB export (ws-export.wmcloud.org), which
builds the EPUB from the proofread page with its credits. Nothing is copied or hosted by Story Heart.

The API is asked politely: one request at a time, a second apart, with retries when it says to slow down, and a
User-Agent that says what this is. A run takes a few minutes.
"""

import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src' / 'lib' / 'tamil.json'
API = 'https://ta.wikisource.org/w/api.php'
UA = {'User-Agent': 'StoryHeart-catalogue/0.1 (Story Heart reading app; builds its Tamil book list; one request at a time)'}

NATIONALISED = {'தமிழ்நாடு அரசு நாட்டுடைமை நூல்களின் அட்டவணைகள்', 'நாட்டுடைமை நூல்கள்', 'தமிழ்நாடு அரசு நாட்டுடைமை நூல்கள்',
                'தமிழ்நாடு அரசு நாட்டுடைமை நூல்களின் எழுத்தாக்கங்கள்'}
TRANSCLUDED = 'முழுவதுமாக ஒருங்கிணைவு செய்யப்பட்டது'
NOT_READ_THROUGH = re.compile(r'அகராதி|அகரமுதலி|நிகண்டு|சொற்களஞ்சிய|கலைச்சொல்')

# The app's tags (the words the welcome offers), in the order of catalog.ts INTERESTS.
TAGS = ['Literary fiction', 'Historical fiction', 'Classics', 'Short stories', 'Poetry', 'Children’s',
        'Biography & memoir', 'History', 'Science & nature', 'Philosophy', 'Spirituality & religion', 'Politics & society',
        'Self-help', 'Health & wellness', 'Travel', 'Tamil literature']

# Wikisource's categories (in part: "சிறுகதை" matches every short-story category) to the book's kind and tags.
KINDS = [  # first match wins
    (r'சிறுவர்|குழந்தை', 'Children’s book', ['Children’s']),
    (r'சிறுகதை', 'Short stories', ['Short stories', 'Literary fiction']),
    (r'வரலாற்றுப் புதின|வரலாற்று நாவல்', 'Historical novel', ['Historical fiction']),
    (r'புதின|நாவல்', 'Novel', ['Literary fiction']),
    (r'கவிதை|பாடல்|செய்யுள்', 'Poetry', ['Poetry']),
    (r'நாடக', 'Play', ['Literary fiction']),
    (r'வாழ்க்கை வரலாறு|தன் வரலாறு|சுயசரிதை', 'Biography', ['Biography & memoir']),
    (r'சொற்பொழிவு|உரைகள்', 'Speeches', ['Politics & society']),
    (r'கடித', 'Letters', ['Biography & memoir']),
    (r'கட்டுரை', 'Essays', []),
]
MORE_TAGS = [
    (r'வரலா', 'History'),
    (r'அறிவியல்|மருத்துவ|உடல்நல', 'Science & nature'),
    (r'சமய|ஆன்மீக|பக்தி|சைவ|வைணவ|இசுலாமிய|கிறித்தவ|புத்த|சமண', 'Spirituality & religion'),
    (r'அரசியல்|சமூக|பொருளாதார', 'Politics & society'),
    (r'தத்துவ|மெய்யியல்|அறநெறி|அறம்', 'Philosophy'),
    (r'உடல்நல|யோக|உடற்பயிற்சி|விளையாட்டு', 'Health & wellness'),
    (r'பயண', 'Travel'),
    (r'இலக்கிய|சங்க', 'Classics'),
]


def api(**params):
    params.update(format='json', formatversion='2', maxlag='5')
    body = urllib.parse.urlencode(params).encode()
    for attempt in range(6):
        time.sleep(1.0)
        try:
            req = urllib.request.Request(API, data=body, headers=UA)
            return json.load(urllib.request.urlopen(req, timeout=90))
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503):
                raise
            time.sleep(10 * (attempt + 1))
    raise RuntimeError('Wikisource kept saying to slow down; try again later')


def members(cat, ns):
    res, cont = [], {}
    while True:
        d = api(action='query', list='categorymembers', cmtitle='பகுப்பு:' + cat, cmlimit=500, cmnamespace=ns, **cont)
        res += [m['title'] for m in d['query']['categorymembers']]
        if 'continue' not in d:
            return res
        cont = {'cmcontinue': d['continue']['cmcontinue']}


def pages(titles, **extra):
    got, moved = {}, {}
    for i in range(0, len(titles), 50):
        d = api(action='query', titles='|'.join(titles[i:i + 50]), redirects=1, **extra)
        for p in d['query']['pages']:
            got[p['title']] = p
        for r in d['query'].get('redirects', []):
            moved[r['from']] = r['to']
    return got, moved


def text(p):
    return p.get('revisions', [{}])[0].get('slots', {}).get('main', {}).get('content', '')


def field(t, k):
    m = re.search(r'\|\s*' + k + r'\s*=([^\n]*)', t)
    return m.group(1).strip() if m else ''


def plain(s):
    s = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r"'''?|<[^>]+>|\{\{[^}]*\}\}", '', s)
    return re.sub(r'\s+', ' ', s).strip(' .,')


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    quality = {}
    for cat in ('Index Validated', 'Index Proofread'):
        for t in members(cat, 252):
            quality.setdefault(t, cat)
    print(f'{len(quality)} proofread or validated scans')
    idx, _ = pages(sorted(quality), prop='revisions|categories', rvprop='content', rvslots='main', cllimit='max')
    cand = []
    for t in quality:
        p = idx.get(t, {})
        cats = {c['title'].split(':', 1)[1] for c in p.get('categories', [])}
        s = text(p)
        title_field = field(s, 'Title')
        m = re.search(r'\[\[([^|\]]+)', title_field)
        target = (m.group(1) if m else plain(title_field)).strip()
        if not target or not (cats & NATIONALISED):
            continue
        n = field(s, 'Number of pages')
        cand.append({'index': t, 'target': target, 'author': plain(field(s, 'Author')).replace('ஆசிரியர்:', ''),
                     'year': plain(field(s, 'Year')), 'pages': int(n) if n.isdigit() else 0, 'icats': cats})
    print(f'{len(cand)} nationalised')
    got, moved = pages(sorted({c['target'] for c in cand}), prop='info|categories', cllimit='max', clshow='!hidden')
    books, seen = [], set()
    for c in cand:
        p = got.get(moved.get(c['target'], c['target']), {})
        if not p or p.get('missing') or p.get('ns') != 0:
            continue
        cats = {x['title'].split(':', 1)[1] for x in p.get('categories', [])} | c['icats']
        if TRANSCLUDED not in cats or p['pageid'] in seen:
            continue
        joined = ' '.join(cats) + ' ' + p['title']
        if NOT_READ_THROUGH.search(joined):
            continue
        seen.add(p['pageid'])
        kind, tags = 'Book', []
        for pat, k, ts in KINDS:
            if re.search(pat, joined):
                kind, tags = k, list(ts)
                break
        for pat, t in MORE_TAGS:
            if re.search(pat, joined) and t not in tags:
                tags.append(t)
        tags.append('Tamil literature')
        year = c['year'] if re.fullmatch(r'\d{4}', c['year'] or '') else ''
        if not year:
            ys = sorted(int(m.group(1)) for x in cats if (m := re.fullmatch(r'(\d{4}) படைப்புகள்', x)))
            year = str(ys[0]) if ys else ''
        author = c['author'] or ''
        # A book with no author on its scan isn't offered: the book page must say whose it is.
        if not author:
            continue
        books.append([p['pageid'], p['title'], author, kind, [TAGS.index(t) for t in tags], year, c['pages'],
                      1 if quality[c['index']] == 'Index Validated' else 0])
    # Validated first, then the longer books (a fuller read), then by title.
    books.sort(key=lambda b: (-b[7], -min(b[6], 400), b[1]))
    # Two editions of one book ("…கடிதங்கள் 04, பூம்புகார் பதிப்பகம்" and "…04, தமிழ் அரசிப் பதிப்பகம், 2003"): the
    # first kept (validated, or the longer), its title without the publisher.
    kept, keys = [], set()
    for b in books:
        short = b[1].split(',')[0].strip()
        key = (short, b[2])
        if key in keys:
            continue
        keys.add(key)
        b.append(short)
        kept.append(b)
    books = kept
    data = {'made': date.today().isoformat(), 'source': 'Tamil Wikisource (nationalised books, proofread)',
            'tags': TAGS, 'books': books}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    from collections import Counter
    print(f'{len(books)} books -> {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)')
    print(Counter(b[3] for b in books).most_common())


if __name__ == '__main__':
    main()
