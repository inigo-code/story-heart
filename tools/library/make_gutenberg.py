"""Builds the English library, src/lib/gutenberg.json, from Project Gutenberg's catalogue.

Source: Gutenberg's machine-readable catalogue, rdf-files.tar.bz2 (one RDF record per book), which Gutenberg offers
for bulk use in place of crawling its site. The catalogue data is public domain. Download it from a mirror, never the
main site (Gutenberg's robot policy), for example:

    https://gutenberg.pglaf.org/cache/epub/feeds/rdf-files.tar.bz2

into a folder of its own, then run from the project folder:

    python -I tools/library/make_gutenberg.py <path to rdf-files.tar.bz2>

A book is offered only when everything about it is clear:
  - English text, "Public domain in the USA." in its record, and an EPUB 3 to read in the app;
  - every person on it (author, translator, illustrator, editor, introduction...) died in CUTOFF or earlier, so it is
    out of copyright in the EU (70 years after death) and India (60 years) as well as the US. CUTOFF moves each year.
    Someone with no death year counts only when born long enough ago (BORN_BY). "Anonymous" counts only beside a
    named, dated person (which dates the edition); "Various" (magazines, collections) never does;
  - not a reference work, a report, erotica or an index, and no slur in its title.
Editions of one book (the same title give or take a leading article, by the same author) keep the most downloaded. The TOP most downloaded are kept, most downloaded first.

The app downloads each book from the mirror too (src/lib/catalog.ts pgEpub): Gutenberg's terms keep apps off
www.gutenberg.org's book files.

Each book is a row: [number, title, author, translator, kind, tags, about, size in KB, text only]. The EPUB is
Gutenberg's illustrated EPUB 3 when it is at most IMAGES_MAX_KB, else its text-only EPUB (text only = 1). `tags` are indexes into
"tags", which use the words of the app's interests (src/lib/catalog.ts INTERESTS). `about` is Gutenberg's summary,
which its catalogue marks as written by machine; the book page says so.
"""

import datetime
import json
import os
import re
import sys
import tarfile
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'src', 'lib', 'gutenberg.json')

TOP = 5000
YEAR = datetime.date.today().year
# Copyright runs to the end of the 70th year after death (EU); India's 60 years end sooner.
CUTOFF = YEAR - 71
# Someone with no death year is taken to have died by CUTOFF only if born 110 years before it.
BORN_BY = CUTOFF - 110
ABOUT_MAX = 300
# Above this the illustrated EPUB is too much to download for a phone; the text-only one is used instead.
IMAGES_MAX_KB = 8 * 1024
SMALL_WORDS = {'a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'of', 'on', 'in', 'at', 'to', 'by', 'with', 'from', 'as', 'into', 'upon', 'vs'}
RANKS = {'Emperor', 'Empress', 'King', 'Queen', 'Pope', 'Earl', 'Duke', 'Duchess', 'Baron', 'Baroness', 'Viscount', 'Marquis', 'Count', 'Countess', 'Prince', 'Princess', 'Bishop', 'Archbishop', 'Cardinal'}
ABBREVIATIONS =re.compile(r'(\b(Mr|Mrs|Ms|Dr|St|Mt|Jr|Sr|Capt|Col|Gen|Lt|Rev|Prof|Hon|Gov|Sgt|vs|No|Vol|ca)|\b[A-Z])\.$')

NS = {
    'rdf': 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
    'dcterms': 'http://purl.org/dc/terms/',
    'pgterms': 'http://www.gutenberg.org/2009/pgterms/',
    'dcam': 'http://purl.org/dc/dcam/',
}
RDF = '{%s}' % NS['rdf']
MARCREL = 'http://id.loc.gov/vocabulary/relators/'

TAGS = [
    'Literary fiction', 'Mystery & thriller', 'Romance', 'Science fiction', 'Fantasy', 'Horror', 'Historical fiction',
    'Adventure', 'Classics', 'Short stories', 'Poetry', 'Children’s', 'Self-help', 'Business & money',
    'Biography & memoir', 'History', 'Science & nature', 'Psychology', 'Philosophy', 'Spirituality & religion',
    'Health & wellness', 'True crime', 'Travel', 'Politics & society',
]

LEAVE_OUT_CATEGORIES = {
    'Category: Encyclopedias/Dictionaries/Reference',
    'Category: Reports & Conference Proceedings',
    'Category: Sexuality & Erotica',
    'Category: Research Methods/Statistics/Information Sys',
}
# Slurs that some old titles carry; such a book isn't offered.
SLURS = re.compile(r'\b(nigger|niggers|nigga|coon|coons|darkey|darkeys|darky|jap|japs|chink|chinks|savages?)\b', re.I)


def text(el, path):
    found = el.find(path, NS)
    return found.text.strip() if found is not None and found.text else ''


def values(el, path):
    return [v.text.strip() for v in el.findall(path, NS) if v.text]


def year(s):
    """A year from a catalogue date: '1817' -> 1817, '-384' (BCE) -> -384."""
    try:
        return int(s)
    except (TypeError, ValueError):
        return None


def person_ok(agent):
    name = text(agent, 'pgterms:name')
    died = year(text(agent, 'pgterms:deathdate'))
    born = year(text(agent, 'pgterms:birthdate'))
    if name in ('Various', 'Unknown'):
        return name, False, False
    if name.startswith('Anonymous'):
        return name, None, False
    if died is not None:
        return name, died <= CUTOFF, True
    if born is not None:
        return name, born <= BORN_BY, True
    return name, False, False


def display_name(name):
    """'Austen, Jane' -> 'Jane Austen'; 'Wells, H. G. (Herbert George)' -> 'H. G. Wells'; 'Homer' -> 'Homer'."""
    full = re.search(r'\(([^)]*)\)', name)
    name = re.sub(r'\s*\([^)]*\)', '', name).strip()
    parts = [p.strip() for p in name.split(',') if p.strip()]
    # 'Marcus Aurelius, Emperor of Rome' -> 'Marcus Aurelius': a rank after the comma is not a first name.
    # 'Augustine, of Hippo, Saint' -> 'Augustine of Hippo'
    if len(parts) >= 2 and parts[1].startswith('of '):
        return f'{parts[0]} {parts[1]}'
    if len(parts) >= 2 and (' of ' in parts[1] or parts[1].split()[0] in RANKS):
        return parts[0]
    if len(parts) >= 2 and not re.search(r'\d', parts[1]) and parts[1] not in ('Sir', 'Lord', 'Saint', 'Jr.', 'Sr.'):
        first = parts[1]
        # 'Smollett, T. (Tobias)' -> 'Tobias Smollett'; 'Wells, H. G. (Herbert George)' keeps the initials people know.
        if full and re.fullmatch(r'[A-Z]\.', first):
            first = full.group(1).strip()
        # 'Macaulay, Thomas Babington Macaulay, Baron' -> 'Thomas Babington Macaulay'
        if first.endswith(' ' + parts[0]):
            return first
        return f'{first} {parts[0]}'
    return parts[0] if parts else name


def short_title(title):
    """The title as a reader would say it: no 'or, The Modern Prometheus', no second line."""
    t = title.split('\n')[0].split('\r')[0].strip()
    # '[Cambridge Edition] [Vol. 5 of 9]' -> ', Vol. 5 of 9'; ' — Complete' and ', Complete' say nothing.
    t = re.sub(r'\s*\[(Vol\.[^\]]*)\]', r', \1', t)
    t = re.sub(r'\s*\[[^\]]*\]', '', t)
    t = re.sub(r'(\s+[—–-]\s*|,\s*)Complete\b\.?', '', t)
    t = re.split(r';\s*[Oo]r,?\s|,\s+[Oo]r,?\s', t)[0]
    t = re.split(r'\s*;\s*', t)[0]
    if ':' in t and len(t.split(':')[0].strip()) >= 4:
        t = t.split(':')[0]
    return title_case(re.sub(r'\s+', ' ', t).strip(' .,'))


def title_case(t):
    """'Twenty years after' -> 'Twenty Years After'. Titles already in title case are left alone."""
    words = t.split(' ')
    if len(words) < 2 or not any(w[:1].islower() and w.lower() not in SMALL_WORDS for w in words[1:]):
        return t
    out = []
    for i, w in enumerate(words):
        small = w.lower() in SMALL_WORDS and 0 < i < len(words) - 1 and not out[-1].endswith((':', '—'))
        if small or not w[:1].isalpha() or any(c.isupper() for c in w[1:]):
            out.append(w.lower() if small else w)
        else:
            out.append(w[:1].upper() + w[1:])
    return ' '.join(out)


def is_fiction(subjects):
    return any(re.search(r'\bfiction\b', s, re.I) and not re.search(r'non-?fiction', s, re.I) for s in subjects)


def kind_of(cats, subjects):
    has = lambda *names: any(c in cats for c in names)  # noqa: E731
    if has('Category: Plays/Films/Dramas') or any('Drama' in s for s in subjects):
        return 'Play'
    if has('Category: Poetry'):
        return 'Poetry'
    if has('Category: Short Stories'):
        return 'Short stories'
    if has('Category: Novels'):
        return 'Novel'
    if has('Category: Children & Young Adult Reading') or (is_fiction(subjects) and 'juvenile' in ' '.join(subjects).lower()):
        return 'Children’s book'
    if is_fiction(subjects):
        return 'Novel'
    if has('Category: Biographies', 'Category: Journals'):
        return 'Biography'
    if has('Category: Essays, Letters & Speeches'):
        return 'Essays'
    if has('Category: Travel Writing'):
        return 'Travel'
    if has('Category: Philosophy & Ethics'):
        return 'Philosophy'
    if any(c.startswith('Category: History') for c in cats):
        return 'History'
    if has('Category: Religion/Spirituality'):
        return 'Religion'
    return 'Non-fiction'


def tags_of(cats, shelves, subjects):
    subj = ' | '.join(subjects).lower()
    shelf = ' | '.join(shelves).lower()
    has = lambda *names: any(c in cats for c in names)  # noqa: E731
    out = set()
    fiction = has('Category: Novels', 'Category: Short Stories') or is_fiction(subjects)
    if has('Category: Crime, Thrillers and Mystery') or 'detective and mystery' in subj or 'mystery' in shelf:
        out.add('Mystery & thriller')
    if has('Category: Romance') or 'love stories' in subj:
        out.add('Romance')
    if 'science fiction' in subj or 'science fiction' in shelf:
        out.add('Science fiction')
    if 'fantasy' in subj or 'fantasy fiction' in shelf:
        out.add('Fantasy')
    if 'horror' in subj or 'ghost stories' in subj or 'gothic' in shelf or 'horror' in shelf:
        out.add('Horror')
    if has('Category: Historical Novels') or 'historical fiction' in subj:
        out.add('Historical fiction')
    if has('Category: Adventure') or 'adventure stories' in subj or 'sea stories' in subj:
        out.add('Adventure')
    if has('Category: Classics of Literature') or 'best books ever' in shelf or 'harvard classics' in shelf:
        out.add('Classics')
    if has('Category: Short Stories') or 'short stories' in subj:
        out.add('Short stories')
    if has('Category: Poetry') or 'poetry' in subj:
        out.add('Poetry')
    if has('Category: Children & Young Adult Reading') or 'juvenile' in subj or "children's" in subj:
        out.add('Children’s')
    if any(w in subj for w in ('success', 'conduct of life', 'self-actualization', 'self-realization', 'new thought', 'self-culture')):
        out.add('Self-help')
    if has('Category: Business/Management', 'Category: Economics'):
        out.add('Business & money')
    # 'Autobiographical fiction' is a novel, not a memoir.
    if not fiction and (has('Category: Biographies', 'Category: Journals') or 'biography' in subj or 'autobiograph' in subj):
        out.add('Biography & memoir')
    if any(c.startswith('Category: History') for c in cats):
        out.add('History')
    # Not 'Category: Science-Fiction & Fantasy', and not a story about scientists.
    if not fiction and (any(c.startswith('Category: Science') and 'Fiction' not in c for c in cats) or has('Category: Nature/Gardening/Animals')):
        out.add('Science & nature')
    if has('Category: Psychiatry/Psychology'):
        out.add('Psychology')
    if has('Category: Philosophy & Ethics'):
        out.add('Philosophy')
    if has('Category: Religion/Spirituality'):
        out.add('Spirituality & religion')
    if has('Category: Health & Medicine', 'Category: Nutrition'):
        out.add('Health & wellness')
    if 'trials (murder)' in subj or 'murder -- case studies' in subj or 'criminals -- biography' in subj:
        out.add('True crime')
    if has('Category: Travel Writing') or 'description and travel' in subj:
        out.add('Travel')
    if has('Category: Politics', 'Category: Sociology'):
        out.add('Politics & society')
    if fiction:
        # Novels about success or conduct are not self-help books.
        out.discard('Self-help')
    genre = {'Mystery & thriller', 'Science fiction', 'Fantasy', 'Horror', 'Children’s'}
    if has('Category: Novels') and not out & genre:
        out.add('Literary fiction')
    return [TAGS.index(t) for t in TAGS if t in out]


def about_of(summary):
    s = re.sub(r'\s*\(This is an automatically generated summary\.\)\s*', '', summary).strip()
    if not s:
        return ''
    sentences = []
    for piece in re.split(r'(?<=[.!?])\s+(?=[A-Z“"‘\'])', s):
        # 'Mr.' or an initial doesn't end a sentence.
        if sentences and ABBREVIATIONS.search(sentences[-1]):
            sentences[-1] += ' ' + piece
        else:
            sentences.append(piece)
    # The first sentence often opens '"Title" by Author is a novel...': it becomes 'A novel...'.
    lead = re.sub(r'^["“].+?["”] by .+? (is|are|was) ', '', sentences[0])
    if lead != sentences[0]:
        sentences[0] = lead[:1].upper() + lead[1:]
    out = ''
    for s in sentences:
        if len(out) + len(s) + 1 > ABOUT_MAX:
            break
        out = f'{out} {s}'.strip()
    return out or sentences[0][: ABOUT_MAX - 1].rsplit(' ', 1)[0] + '…'


def read(path):
    with tarfile.open(path, 'r|bz2') as tar:
        for member in tar:
            if not member.isfile() or not member.name.endswith('.rdf'):
                continue
            data = tar.extractfile(member).read()
            try:
                yield ET.fromstring(data)
            except ET.ParseError:
                continue


def book_of(root):
    ebook = root.find('pgterms:ebook', NS)
    if ebook is None:
        return None, 'no record'
    number = int(re.sub(r'\D', '', ebook.get(RDF + 'about', '')) or 0)
    if values(ebook, 'dcterms:type/rdf:Description/rdf:value') != ['Text']:
        return None, 'not text'
    if values(ebook, 'dcterms:language/rdf:Description/rdf:value') != ['en']:
        return None, 'not English'
    if not text(ebook, 'dcterms:rights').startswith('Public domain in the USA'):
        return None, 'copyright in the US'
    title = text(ebook, 'dcterms:title')
    if not title or title.startswith('Index of') or SLURS.search(title):
        return None, 'title'
    shelves = values(ebook, 'pgterms:bookshelf/rdf:Description/rdf:value')
    cats = {s for s in shelves if s.startswith('Category:')}
    if cats & LEAVE_OUT_CATEGORIES:
        return None, 'kind left out'
    sizes = {}
    for f in ebook.findall('dcterms:hasFormat/pgterms:file', NS):
        about = f.get(RDF + 'about', '')
        for fmt in ('epub3.images', 'epub.noimages'):
            if about.endswith(f'/ebooks/{number}.{fmt}'):
                sizes[fmt] = round(int(text(f, 'dcterms:extent') or 0) / 1024)
    if sizes.get('epub3.images') and sizes['epub3.images'] <= IMAGES_MAX_KB:
        kb, plain = sizes['epub3.images'], 0
    elif sizes.get('epub.noimages'):
        kb, plain = sizes['epub.noimages'], 1
    else:
        return None, 'no EPUB'

    authors, translators, dated, anonymous = [], [], False, False
    for child in ebook:
        agent = child.find('pgterms:agent', NS)
        if agent is None:
            continue
        name, ok, has_date = person_ok(agent)
        if ok is False:
            return None, 'a person in copyright or undated'
        if ok is None:
            anonymous = True
        dated = dated or has_date
        if child.tag.endswith('}creator') and ok:
            authors.append(display_name(name))
        elif child.tag == '{%s}trl' % MARCREL and ok:
            translators.append(display_name(name))
    # Nobody dated (only "Anonymous", or no one at all): the edition's age can't be told.
    if not dated:
        return None, 'undated'
    if not authors:
        authors = ['Anonymous'] if anonymous else []
    if not authors:
        return None, 'no author'

    subjects = values(ebook, 'dcterms:subject/rdf:Description/rdf:value')
    author = authors[0] if len(authors) == 1 else f'{authors[0]} and {authors[1]}' if len(authors) == 2 else f'{authors[0]} and others'
    return {
        'n': number,
        'title': short_title(title),
        'author': author,
        'translator': ', '.join(translators[:2]),
        'kind': kind_of(cats, subjects),
        'tags': tags_of(cats, shelves, subjects),
        'about': about_of(text(ebook, 'pgterms:marc520')),
        'kb': kb,
        'plain': plain,
        'downloads': int(text(ebook, 'pgterms:downloads') or 0),
    }, 'kept'


def main() -> None:
    if len(sys.argv) < 2 or not os.path.exists(sys.argv[1]):
        sys.exit('Give the path to rdf-files.tar.bz2, downloaded from a Gutenberg mirror (see the top of this file).')
    counts: dict[str, int] = {}
    best: dict[tuple[str, str], dict] = {}
    for root in read(sys.argv[1]):
        b, why = book_of(root)
        counts[why] = counts.get(why, 0) + 1
        if not b:
            continue
        # Editions of one book: the same title, give or take a leading article, by the same author.
        key = (re.sub(r'[^a-z0-9]', '', re.sub(r'^(the|a|an)\s+', '', b['title'].lower())), b['author'].lower())
        if key not in best or b['downloads'] > best[key]['downloads']:
            best[key] = b
    books = sorted(best.values(), key=lambda b: -b['downloads'])[:TOP]
    out = {
        'made': datetime.date.today().isoformat(),
        'cutoff': CUTOFF,
        'source': 'Project Gutenberg catalogue (public domain)',
        'tags': TAGS,
        'books': [[b['n'], b['title'], b['author'], b['translator'], b['kind'], b['tags'], b['about'], b['kb'], b['plain']] for b in books],
    }
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    for why, n in sorted(counts.items(), key=lambda x: -x[1]):
        print(f'{n:6}  {why}')
    print(f'{len(best)} after editions, {len(books)} written to {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT) // 1024} KB)')


if __name__ == '__main__':
    main()
