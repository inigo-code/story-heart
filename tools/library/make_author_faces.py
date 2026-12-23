"""The photos of the writers people look for most, for src/lib/authorFaces.ts.

Who: the authors of the 12,000 books most kept on Open Library's shelves, writers known in many languages, India's
writers, and the writers of the app's own library. Each is matched by who they are (Open Library's number for them on
Wikidata), never by name alone: there are two Robert Greenes. The photo is the one Wikipedia shows, else Wikidata's;
free ones only. Where neither has one, a well-read author gets Open Library's own photo.

  python -I -X utf8 tools/library/make_author_faces.py          writes src/lib/authorFaces.json from author-faces/people.json
  author-faces/people.json   what was gathered (names, picture, how read), made 2026-12-23
  author-faces/leave-out.json   pictures that aren't of a face (signatures, buildings, book pages), found by looking at every one

To gather again: author-faces/gather/ holds the steps, in order: ol.py, wd.py and wd2.py, pick.py, more2.py. Ask gently:
Wikipedia turns away anyone who asks quickly. Look at every new face before it goes in.
"""
import hashlib, json, os, re, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, 'author-faces')
LIB = os.path.join(HERE, '..', '..', 'src', 'lib')
load = lambda *p: json.load(open(os.path.join(*p), encoding='utf8'))


def key(name):
    """As faceKey in authorFaces.ts."""
    s = unicodedata.normalize('NFC', ''.join(c for c in unicodedata.normalize('NFD', name) if not '\u0300' <= c <= '\u036f')).lower()
    return ''.join(c for c in s if unicodedata.category(c)[0] in 'LMN')


def place(p):
    if p.get('ol'):
        return p['ol']
    f = p['file'].replace(' ', '_')
    h = hashlib.md5(f.encode()).hexdigest()
    return f"{'~' if p.get('en') else ''}{'=' if p.get('whole') else ''}{h[0]}/{h[:2]}/{f}"


people, out = load(WORK, 'people.json'), set(load(WORK, 'leave-out.json'))
taken, faces = set(), []
for p in people:  # the best read first, so theirs is the name when two share it
    if (p.get('file') or '').replace(' ', '_') in out or p.get('ol') in out:
        continue
    names = [k for k in dict.fromkeys(key(n) for n in p['names']) if len(k) > 2 and k not in taken]
    # Somebody else's already, and better read: not theirs under any other way of writing it either.
    if not names or key(p['names'][0]) in taken:
        continue
    taken.update(names)
    # The name to show, for the ones people read: they come up as it's typed (searchKnown).
    faces.append(['|'.join(names), place(p), *([p['names'][0]] if p['r'] else [])])
with open(os.path.join(LIB, 'authorFaces.json'), 'w', encoding='utf8', newline='\n') as f:
    # One line a writer, in two long strings: thousands of small ones made the app 2 MB bigger. The plain-letter one
    # takes a byte a letter in the app and the other two, so the few with Tamil or accents stand apart, by their place.
    line = ['\t'.join(x) for x in faces]
    json.dump({'made': '2026-12-23', 'plain': '\n'.join(l if l.isascii() else '' for l in line), 'other': '\n'.join(f'{i}\t{l}' for i, l in enumerate(line) if not l.isascii())}, f, ensure_ascii=False, separators=(',', ':'))
print(len(faces), 'writers,', len(taken), 'names,', os.path.getsize(os.path.join(LIB, 'authorFaces.json')) // 1024, 'KB')
