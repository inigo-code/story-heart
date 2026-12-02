"""Builds the reader's offline English dictionary, assets/dictionary/en.db, from Open English WordNet.

Source: https://github.com/globalwordnet/english-wordnet, the 2025 edition (english-wordnet-2025.xml.gz, WN-LMF),
CC BY 4.0. Download it into tools/dictionary/source/ (ignored by git), then run from the project folder:

    python -I tools/dictionary/make_dictionary.py

Tables (the app reads them in src/lib/dictionary.ts):
  entry(word, pos, rank, synset, shown)  every sense of every word, `rank` in WordNet's order (most common first);
                                         `shown` only where the word isn't all lower case (London, DNA)
  synset(id, def, ex)                    a meaning: its definition and one example
  form(form, word, pos)                  irregular forms: went -> go (verb), mice -> mouse (noun)
  say(word, ipa)                         one pronunciation per word (British, else American)
  meta(k, v)                             source, edition and licence, shown under every definition
"""

import gzip
import os
import sqlite3
import sys
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SOURCE = os.path.join(HERE, 'source', 'english-wordnet-2025.xml.gz')
OUT = os.path.join(ROOT, 'assets', 'dictionary', 'en.db')

POS = {'n': 'noun', 'v': 'verb', 'a': 'adjective', 's': 'adjective', 'r': 'adverb'}


def main() -> None:
    if not os.path.exists(SOURCE):
        sys.exit(f'Missing {SOURCE}: download english-wordnet-2025.xml.gz from the 2025-edition release.')

    synset_ids: dict[str, int] = {}
    synsets: list[tuple[int, str, str]] = []
    entries: list[tuple[str, str, str, int, str]] = []
    forms: dict[str, tuple[str, str]] = {}
    says: dict[str, str] = {}

    def sid(key: str) -> int:
        if key not in synset_ids:
            synset_ids[key] = len(synset_ids) + 1
        return synset_ids[key]

    with gzip.open(SOURCE, 'rb') as f:
        for _, el in ET.iterparse(f, events=('end',)):
            if el.tag == 'LexicalEntry':
                lemma = el.find('Lemma')
                if lemma is None:
                    continue
                shown = lemma.get('writtenForm', '')
                word = shown.lower()
                pos = POS.get(lemma.get('partOfSpeech', ''), '')
                if not word or not pos:
                    el.clear()
                    continue
                if word not in says:
                    ipa = {p.get('variety'): (p.text or '').strip() for p in lemma.findall('Pronunciation')}
                    pick = ipa.get('GB') or ipa.get('US') or next((v for v in ipa.values() if v), '')
                    if pick:
                        says[word] = pick
                for i, sense in enumerate(el.findall('Sense')):
                    entries.append((word, shown, pos, i, sense.get('synset', '')))
                for form in el.findall('Form'):
                    w = (form.get('writtenForm') or '').lower()
                    if w and w != word:
                        forms.setdefault(w, (word, pos))
                el.clear()
            elif el.tag == 'Synset':
                d = el.find('Definition')
                ex = el.find('Example')
                synsets.append((sid(el.get('id', '')), (d.text or '').strip() if d is not None else '', (ex.text or '').strip() if ex is not None else ''))
                el.clear()

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    if os.path.exists(OUT):
        os.remove(OUT)
    db = sqlite3.connect(OUT)
    db.executescript(
        """
        PRAGMA page_size = 4096;
        CREATE TABLE entry (word TEXT NOT NULL, pos TEXT NOT NULL, rank INTEGER NOT NULL, synset INTEGER NOT NULL, shown TEXT,
                            PRIMARY KEY (word, pos, rank)) WITHOUT ROWID;
        CREATE TABLE synset (id INTEGER PRIMARY KEY, def TEXT NOT NULL, ex TEXT NOT NULL);
        CREATE TABLE form (form TEXT PRIMARY KEY, word TEXT NOT NULL, pos TEXT NOT NULL) WITHOUT ROWID;
        CREATE TABLE say (word TEXT PRIMARY KEY, ipa TEXT NOT NULL) WITHOUT ROWID;
        CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
        """
    )
    db.executemany('INSERT INTO synset VALUES (?, ?, ?)', synsets)
    # A word can be listed twice with one part of speech (adjective 'a' and satellite 's'): keep the first of each rank.
    rows: dict[tuple[str, str, int], tuple[int, str | None]] = {}
    seen: dict[tuple[str, str], int] = {}
    for w, shown, p, _, k in entries:
        n = seen.get((w, p), 0)
        seen[(w, p)] = n + 1
        rows[(w, p, n)] = (sid(k), shown if shown != w else None)
    db.executemany('INSERT INTO entry VALUES (?, ?, ?, ?, ?)', [(w, p, r, k, sh) for (w, p, r), (k, sh) in rows.items()])
    db.executemany('INSERT INTO form VALUES (?, ?, ?)', sorted((f, w, p) for f, (w, p) in forms.items()))
    db.executemany('INSERT INTO say VALUES (?, ?)', sorted(says.items()))
    db.executemany(
        'INSERT INTO meta VALUES (?, ?)',
        [
            ('source', 'Open English WordNet'),
            ('edition', '2025'),
            ('licence', 'CC BY 4.0'),
            ('url', 'https://en-word.net'),
        ],
    )
    db.executescript(
        """
        CREATE INDEX entry_synset ON entry (synset);
        """
    )
    db.commit()
    db.execute('VACUUM')
    db.close()
    print(f'{OUT}: {len(entries)} senses, {len(synsets)} meanings, {len(forms)} forms, {os.path.getsize(OUT) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
