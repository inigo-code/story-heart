"""Build the free comic: src/lib/peppercarrot.json, Pepper&Carrot's episodes in English and Tamil.

    python -I tools/library/make_peppercarrot.py

Pepper&Carrot is a webcomic by David Revoy, with translations by volunteers. Its episodes, translations and artwork
are under Creative Commons Attribution 4.0 (www.peppercarrot.com/en/license): anyone may share them, even in an app,
crediting the author and the translators. Story Heart shows the credit on each episode's page, and every episode ends
with its own credits page.

The app downloads an episode's pages (the site's "low-res" JPEGs, 1200 pixels wide) from peppercarrot.com when a
reader opens it, and keeps them together as one comic file. Nothing is copied or hosted by Story Heart.

The site is asked a handful of times: its episode list, its languages and translators, its licence page for the
episodes' English titles and dates, and each Tamil episode's page for its Tamil title.
"""

import html
import json
import re
import time
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src' / 'lib' / 'peppercarrot.json'
SITE = 'https://www.peppercarrot.com'
UA = {'User-Agent': 'StoryHeart-catalogue/0.1 (Story Heart reading app; builds its free comic list)'}
LANGS = ['en', 'ta']  # The app's languages, as Pepper&Carrot names them.


def get(url: str) -> str:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read().decode('utf-8', 'replace')


def text(s: str) -> str:
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def main():
    episodes = json.loads(get(f'{SITE}/0_sources/episodes-v1.json'))
    langs = json.loads(get(f'{SITE}/0_sources/langs.json'))
    licence = text(get(f'{SITE}/en/license/index.html'))
    # "Episode 1: The Potion of Flight (published on 2014-05-10)"
    titles = {int(n): (t.strip(), d) for n, t, d in re.findall(r'Episode (\d+): (.+?) \(published on (\d{4}-\d\d-\d\d)\)', licence)}

    out = []
    for ep in episodes:
        name = ep['name']  # ep01_Potion-of-Flight
        n = int(re.match(r'ep(\d+)', name).group(1))
        pages = ep['pages']
        story = sorted((k for k in pages if k.isdigit()), key=int)
        # The title page, the story's pages, then its credits page.
        order = [pages['title']] + [pages[k] for k in story] + ([pages['credits']] if 'credits' in pages else [])
        title, made = titles.get(n, (name.split('_', 1)[1].replace('-', ' '), ''))
        row = {'n': n, 'dir': name, 'title': title, 'date': made, 'pages': order, 'cover': pages.get('cover', ''), 'langs': {}}
        for lang in LANGS:
            if lang not in ep['translated_languages']:
                continue
            local = title
            if lang != 'en':
                time.sleep(1)
                try:
                    page = get(f'{SITE}/{lang}/webcomic/{name}.html')
                    t = re.search(r'<title>(.*?)</title>', page, re.S)
                    # "Pepper&Carrot - <episode title>" (or the other way round): the part that isn't the comic's name.
                    bits = [b.strip() for b in re.split(r'\s[-–|]\s', text(t.group(1)))] if t else []
                    bits = [b for b in bits if b and 'Pepper' not in b and 'Carrot' not in b]
                    if bits:
                        # Without its own "Episode 1:" (in Tamil, அத்தியாயம்): the app numbers episodes itself.
                        local = re.sub(r'^\S+\s*\d+\s*:\s*', '', bits[0])
                except Exception as e:  # The English title stands.
                    print(f'  {lang} {name}: {e}')
            row['langs'][lang] = local
        if row['langs']:
            out.append(row)

    translators = {lang: langs.get(lang, {}).get('translators', []) for lang in LANGS}
    data = {'made': date.today().isoformat(), 'site': SITE, 'translators': translators, 'episodes': out}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{OUT.relative_to(ROOT)}: {len(out)} episodes, ' + ', '.join(f'{l} {sum(l in e["langs"] for e in out)}' for l in LANGS))


if __name__ == '__main__':
    main()
