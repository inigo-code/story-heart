"""Builds the English library, src/lib/gutenberg.json, from Project Gutenberg's catalogue.

Source: Gutenberg's machine-readable catalogue, rdf-files.tar.bz2 (one RDF record per book), which Gutenberg offers
for bulk use in place of crawling its site. The catalogue data is public domain. Download it from a mirror, never the
main site (Gutenberg's robot policy), for example:

    https://gutenberg.pglaf.org/cache/epub/feeds/rdf-files.tar.bz2

into a folder of its own, then run from the project folder:

    python -I tools/library/make_gutenberg.py <path to rdf-files.tar.bz2> <recordings.json>

The records are read once (some minutes) into a .records.json beside the archive, so changing a rule and running again
takes seconds. recordings.json is LibriVox's list, saved by make_librivox.py --save (run that first, then this, then
make_librivox.py again to match the new books).

A book is offered only when everything about it is clear:
  - English text, "Public domain in the USA." in its record, and an EPUB 3 to read in the app;
  - every person on it (author, translator, illustrator, editor, introduction...) died in CUTOFF or earlier, so it is
    out of copyright in the EU (70 years after death) and India (60 years) as well as the US. CUTOFF moves each year.
    Someone with no death year counts only when born long enough ago (BORN_BY). "Anonymous" counts only beside a
    named, dated person (which dates the edition); "Various" (magazines, collections) never does;
  - not a reference work, a report, erotica or an index, and no slur in its title.
Editions of one book (the same title give or take a leading article, by the same author) keep the most downloaded.
ANCIENT lists, by number, the old classics the rules would drop only because their author has no dates in the catalogue
(Laozi, Sun Tzu) or isn't named (the Gita): everyone since is still checked.

Which are kept, up to TOP, most downloaded first: every book already in the library (a reader's diary may hold it), then
the ANCIENT ones, those with a LibriVox recording, the thin genres' (THIN) up to FLOOR each, and the most downloaded of
the rest. A volume out of a set (ODD_VOLUME) comes in only if it's already here.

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

TOP = 15000
# Genres with few books take their most downloaded up to FLOOR before the rest are filled by downloads alone.
FLOOR = 800
# number: who wrote it, as a reader knows them.
ANCIENT = {
    44024: 'Sun Tzu',
    216: 'Laozi',
    2017: 'The Buddha',
    2388: 'Vyasa',
    3283: 'Anonymous',
    2526: 'Patanjali',
    59709: 'Zhuangzi',
}
# The names readers look for them by, where Gutenberg's title is another.
ANCIENT_TITLES = {44024: 'The Art of War', 216: 'Tao Te Ching', 2017: 'The Dhammapada', 2388: 'The Bhagavad Gita', 59709: 'Chuang Tzu'}
ODD_VOLUME = re.compile(r'\b(vol(ume|\.)?|part|book|tome|no\.|number|issue|series)\s*\.?\s*([0-9]+|[ivxl]+\b)', re.I)
YEAR = datetime.date.today().year
# Copyright runs to the end of the 70th year after death (EU); India's 60 years end sooner.
CUTOFF = YEAR - 71
# Someone with no death year is taken to have died by CUTOFF only if born 110 years before it.
BORN_BY = CUTOFF - 110
ABOUT_MAX = 300
# Above this the illustrated EPUB is too much to download for a phone; the text-only one is used instead.
IMAGES_MAX_KB = 8 * 1024
# A text this long (its EPUB without pictures) is a whole novel.
YOUNG_ADULT_KB = 160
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
    'Health & wellness', 'True crime', 'Travel', 'Politics & society', 'Young adult',
]

THIN = ('Self-help', 'Business & money', 'Psychology', 'Health & wellness', 'True crime', 'Horror', 'Science fiction', 'Fantasy', 'Politics & society', 'Young adult')

LEAVE_OUT_CATEGORIES = {
    'Category: Encyclopedias/Dictionaries/Reference',
    'Category: Reports & Conference Proceedings',
    'Category: Sexuality & Erotica',
    'Category: Research Methods/Statistics/Information Sys',
}
# Slurs that some old titles carry; such a book isn't offered.
SLURS = re.compile(r'\b(nigger|niggers|nigga|coon|coons|darkey|darkeys|darky|jap|japs|chink|chinks|savages?)\b', re.I)

# Never offered, though free (2026-12-22): works that preach hatred of a people, or argue for slavery or for breeding and
# sterilising people; and old medical and legal writing on suicide and sex, wrong and harmful as advice. Books that answer
# them (Chesterton on eugenics, Bernstein on the Protocols, Douglass on lynching) stay.
NEVER = {
    37539,  # The International Jew
    26240, 54765, 48089, 49648, 50898,  # The Clansman, The Leopard's Spots, The Fall of a Nation, Red Rock, Paul Rundel (the Ku Klux Klan as heroes)
    68185, 60145, 37408,  # The Passing of the Great Race, The Conquest of a Continent, The Rising Tide of Color
    61063, 25277, 35481, 47422, 11490, 70834,  # for slavery, or for its ideas of race
    904,  # Her Father's Daughter (against the Japanese)
    61729,  # Sex and Character
    35244, 42913, 47976, 16254,  # for eugenics
    5734,  # Life in the Grey Nunnery (a hoax against Catholics)
    58766, 50907, 27752, 57459, 61621, 65003, 66693, 67557, 68077,
}
NEVER_SUBJECTS = re.compile(r'^(Slavery -- Justification|White supremacy|Suicide( --|$)|Masturbation|Sexually transmitted diseases)', re.I)
ANSWERS = {19200}  # books against such things, whatever their headings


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
    # 'Leonardo, da Vinci', 'Pliny, the Elder', 'Thomas, Aquinas, Saint': what follows is part of the name, in that order.
    if len(parts) >= 2 and (re.match(r'(of|the|da|de|von|à) \S', parts[1]) or parts[1] == 'Aquinas'):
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
        return re.sub(r'^abbé', 'Abbé', f'{first} {parts[0]}')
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


def tags_of(cats, shelves, subjects, text_kb=0):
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
    if has('Category: Travel Writing') or 'description and travel' in subj:
        out.add('Travel')
    if has('Category: Politics', 'Category: Sociology'):
        out.add('Politics & society')
    if not fiction:
        # The subjects name these more often than Gutenberg's categories do: by a heading's main part ("Character", never
        # "Lear, King (Legendary character)"), or by its last ("Women -- Conduct of life"). Plays and verse aren't these.
        made_up = has('Category: Plays/Films/Dramas', 'Category: Poetry') or 'drama' in subj
        heads = [] if made_up else [h.lower() for h in subjects if not re.search(r'poetry|drama|romances|in literature|legends|juvenile literature', h, re.I)]
        first = lambda rule: any(re.match(rule, h) for h in heads)  # noqa: E731
        last = lambda rule: any(re.search(r' -- (' + rule + r')( -- .*)?$', h) for h in heads)  # noqa: E731
        if first(r'(business|success in business|finance|money|banks and banking|sales|selling|advertising|accounting|investments|saving and|thrift|capitalists|commerce)\b'):
            out.add('Business & money')
        if first(r'((\w+ )?psychology|dreams|memory|hypnotism|mind and body|mental healing|attention|emotions)\b') or last('psychology|psychological aspects'):
            out.add('Psychology')
        if first(r'((\w+ )?hygiene|(public |mental )?health(?! resorts)|diet|exercise|physical (fitness|education)|nutrition|nursing|sleep|vegetarian\w*|beauty, personal)\b(?!s)') or last('(mental )?health and hygiene|care and hygiene|nutrition|health aspects'):
            out.add('Health & wellness')
        if first(r'(crime|criminals|murder|murderers|trials \((murder|witchcraft|treason)\)|trials --|trials$|swindlers|outlaws|brigands|pirates|poisoning|executions|prisons --|prisons$|detectives|police)') and not has('Category: Religion/Spirituality'):
            out.add('True crime')
        if first(r'(conduct of life|new thought|success|self-(culture|actualization|realization|control|reliance|esteem|confidence)|happiness|character( --|$)|etiquette|mental discipline|friendship|contentment|time management|maxims|courtesy|courage|ambition)\b') and 'children’s' not in {t.lower() for t in out} or last('conduct of life'):
            out.add('Self-help')
    else:
        out.discard('True crime')
        if any(w in subj for w in ('interplanetary', 'time travel', 'utopias', 'dystopia', 'mars (planet)', 'moon -- fiction', 'end of the world', 'extraterrestrial')):
            out.add('Science fiction')
        if any(w in subj for w in ('fairies', 'magic --', 'imaginary places', 'wizards', 'dragons', 'arthurian romances')):
            out.add('Fantasy')
        if 'juvenile fiction' not in subj and any(w in subj for w in ('supernatural', 'vampires', 'occult fiction', 'paranormal fiction', 'haunted', 'werewolves', 'monsters')):
            out.add('Horror')
        # A whole novel written for the young (not a picture book or a first reader): Henty, Alger, Alcott.
        if 'juvenile fiction' in subj and text_kb >= YOUNG_ADULT_KB:
            out.add('Young adult')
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


def records(path):
    """What the rules need from each English text's record, kept beside the archive after the first reading."""
    kept = path + '.records.json'
    if not os.path.exists(kept):
        rows = [x for x in map(record_of, read(path)) if x]
        with open(kept + '.part', 'w', encoding='utf-8') as f:
            json.dump(rows, f, ensure_ascii=False)
        os.replace(kept + '.part', kept)
    with open(kept, encoding='utf-8') as f:
        return json.load(f)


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


def record_of(root):
    ebook = root.find('pgterms:ebook', NS)
    if ebook is None:
        return None
    number = int(re.sub(r'\D', '', ebook.get(RDF + 'about', '')) or 0)
    if values(ebook, 'dcterms:type/rdf:Description/rdf:value') != ['Text']:
        return None
    if values(ebook, 'dcterms:language/rdf:Description/rdf:value') != ['en']:
        return None
    sizes = {}
    for f in ebook.findall('dcterms:hasFormat/pgterms:file', NS):
        about = f.get(RDF + 'about', '')
        for fmt in ('epub3.images', 'epub.noimages'):
            if about.endswith(f'/ebooks/{number}.{fmt}'):
                sizes[fmt] = round(int(text(f, 'dcterms:extent') or 0) / 1024)
    people = []
    for child in ebook:
        agent = child.find('pgterms:agent', NS)
        if agent is not None:
            role = 'author' if child.tag.endswith('}creator') else 'translator' if child.tag == '{%s}trl' % MARCREL else 'other'
            people.append([role, *person_ok(agent)])
    return {
        'n': number,
        'title': text(ebook, 'dcterms:title'),
        'rights': text(ebook, 'dcterms:rights'),
        'shelves': values(ebook, 'pgterms:bookshelf/rdf:Description/rdf:value'),
        'subjects': values(ebook, 'dcterms:subject/rdf:Description/rdf:value'),
        'sizes': sizes,
        'people': people,
        'summary': text(ebook, 'pgterms:marc520'),
        'downloads': int(text(ebook, 'pgterms:downloads') or 0),
    }


def book_of(rec):
    number, title, sizes = rec['n'], rec['title'], rec['sizes']
    if not rec['rights'].startswith('Public domain in the USA'):
        return None, 'copyright in the US'
    if not title or title.startswith('Index of') or SLURS.search(title):
        return None, 'title'
    if number in NEVER or (number not in ANSWERS and not is_fiction(rec['subjects']) and any(NEVER_SUBJECTS.search(x) for x in rec['subjects'])):
        return None, 'never offered'
    shelves = rec['shelves']
    cats = {s for s in shelves if s.startswith('Category:')}
    if cats & LEAVE_OUT_CATEGORIES:
        return None, 'kind left out'
    if sizes.get('epub3.images') and sizes['epub3.images'] <= IMAGES_MAX_KB:
        kb, plain = sizes['epub3.images'], 0
    elif sizes.get('epub.noimages'):
        kb, plain = sizes['epub.noimages'], 1
    else:
        return None, 'no EPUB'

    authors, translators, dated, anonymous = [], [], False, False
    for role, name, ok, has_date in rec['people']:
        if number in ANCIENT and role == 'author' and not has_date:
            continue
        if ok is False:
            return None, 'a person in copyright or undated'
        if ok is None:
            anonymous = True
        dated = dated or has_date
        if role == 'author' and ok:
            authors.append(display_name(name))
        elif role == 'translator' and ok:
            translators.append(display_name(name))
    # Nobody dated (only "Anonymous", or no one at all): the edition's age can't be told.
    if not dated:
        return None, 'undated'
    if number in ANCIENT:
        authors = [ANCIENT[number]]
    if not authors:
        authors = ['Anonymous'] if anonymous else []
    if not authors:
        return None, 'no author'

    subjects = rec['subjects']
    author = authors[0] if len(authors) == 1 else f'{authors[0]} and {authors[1]}' if len(authors) == 2 else f'{authors[0]} and others'
    return {
        'n': number,
        'title': ANCIENT_TITLES.get(number) or short_title(title),
        'odd': bool(ODD_VOLUME.search(title)),
        'author': author,
        'translator': ', '.join(translators[:2]),
        'kind': kind_of(cats, subjects),
        'tags': tags_of(cats, shelves, subjects, sizes.get('epub.noimages') or 0),
        'about': about_of(rec['summary']),
        'kb': kb,
        'plain': plain,
        'downloads': rec['downloads'],
    }, 'kept'


def choose(books, here, heard):
    kept = {b['n'] for b in books if b['n'] in here or b['n'] in ANCIENT}
    whole = [b for b in books if not b['odd']]
    kept |= {b['n'] for b in whole if b['n'] in heard}
    for t in THIN:
        i = TAGS.index(t)
        have = sum(1 for b in books if b['n'] in kept and i in b['tags'])
        kept |= {b['n'] for b in [b for b in whole if i in b['tags'] and b['n'] not in kept][: max(0, FLOOR - have)]}
    for b in whole:
        if len(kept) >= TOP:
            break
        if b['tags']:
            kept.add(b['n'])
    return [b for b in books if b['n'] in kept]


def main() -> None:
    if len(sys.argv) < 3 or not all(os.path.exists(p) for p in sys.argv[1:3]):
        sys.exit('Give the paths to rdf-files.tar.bz2, downloaded from a Gutenberg mirror, and to recordings.json (see the top of this file).')
    counts: dict[str, int] = {}
    best: dict[tuple[str, str], dict] = {}
    with open(OUT, encoding='utf-8') as f:
        here = {row[0] for row in json.load(f)['books']}
    with open(sys.argv[2], encoding='utf-8') as f:
        heard = {int(m.group(1)) for r in json.load(f) if r.get('language') == 'English' and int(r.get('totaltimesecs') or 0) >= 600
                 and (m := re.search(r'gutenberg\.(?:org|net)/(?:etext|ebooks|files)/(\d+)', r.get('url_text_source') or ''))}
    for rec in records(sys.argv[1]):
        b, why = book_of(rec)
        counts[why] = counts.get(why, 0) + 1
        if not b:
            continue
        # Editions of one book: the same title, give or take a leading article, by the same author.
        key = (re.sub(r'[^a-z0-9]', '', re.sub(r'^(the|a|an)\s+', '', b['title'].lower())), b['author'].lower())
        # An edition already in the library stays, then the one with a recording, then the most downloaded.
        rank = lambda x: (x['n'] in here, x['n'] in ANCIENT, x['n'] in heard, x['downloads'])  # noqa: E731
        if key not in best or rank(b) > rank(best[key]):
            best[key] = b
    books = choose(sorted(best.values(), key=lambda b: -b['downloads']), here, heard)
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
