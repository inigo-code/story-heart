"""Play's phone pictures (screenshots/01.png to 08.png) and the feature graphic, from phone.html and feature-graphic.html,
drawn by headless Chrome and saved as Play wants them: PNG, 24 bits, no transparency. Run from the project folder:

    python -I store/graphics/render.py
"""
import os, subprocess, tempfile
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'


def draw(page, w, h):
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        out = os.path.join(tmp, 'out.png')
        subprocess.run([CHROME, '--headless=new', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', f'--user-data-dir={tmp}/p', f'--window-size={w},{h}', '--virtual-time-budget=4000', f'--screenshot={out}', 'file:///' + os.path.join(HERE, page).replace('\\', '/')], check=True, capture_output=True, timeout=60)
        return Image.open(out).convert('RGB')


strip = draw('phone.html', 8640, 1920)
os.makedirs(os.path.join(HERE, 'screenshots'), exist_ok=True)
for i in range(8):
    strip.crop((i * 1080, 0, i * 1080 + 1080, 1920)).save(os.path.join(HERE, 'screenshots', f'{i + 1:02}.png'), optimize=True)
draw('feature-graphic.html', 1024, 500).save(os.path.join(HERE, 'feature-graphic.png'), optimize=True)
