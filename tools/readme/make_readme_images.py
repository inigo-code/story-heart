"""Compose Story Heart's README pictures from real screenshots: docs/hero.png and docs/gallery.png.

    python -I tools/readme/make_readme_images.py <screens dir>

Run from the project folder. The screens dir holds full-height emulator screenshots (1080 wide) of the demo diary,
public-domain books only, named as in GALLERY and HERO below. Kural Heart's tools/make_readme_images.py is the model;
this one keeps Story Heart's look (DESIGN.md, warm and bold): warm paper, near-black ink, the flame's orange for the
italic word and the block the phones stand on, Newsreader and Inter.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

SHOTS = Path(sys.argv[1])
REPO = Path.cwd()
FONTS = REPO / "assets" / "fonts"
OUT = REPO / "docs"

WHITE = (251, 246, 236)  # the app's paper (C.paper)
CHIP = (255, 255, 255)
BAND = (244, 236, 221)  # C.paper2
INK = (28, 23, 18)  # C.ink
INK2 = (90, 80, 71)
OUTLINE = (228, 217, 199)
FLAME = (255, 107, 44)  # C.flame
# Spine colours: the app's colour blocks (BLOCKS in src/ui/theme.ts) and the flame.
SPINES = [(255, 201, 60), (255, 90, 60), (47, 91, 234), (205, 185, 255), (143, 227, 181), (255, 184, 203), (255, 107, 44),
          (28, 23, 18)]


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def rounded(im, r):
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.size[0] - 1, im.size[1] - 1), r, fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def phone(shot: Path, width: int) -> Image.Image:
    """A screenshot in a black phone frame with a soft shadow, [width] wide (frame included)."""
    bez = max(10, width // 34)
    sw = width - 2 * bez
    im = Image.open(shot).convert("RGB")
    sh = round(im.height * sw / im.width)
    im = im.resize((sw, sh), Image.LANCZOS)
    screen = rounded(im, sw // 9)
    w, h = width, sh + 2 * bez
    frame = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(frame).rounded_rectangle((0, 0, w - 1, h - 1), w // 8, fill=(17, 17, 17, 255))
    frame.alpha_composite(screen, (bez, bez))
    pad = width // 6
    out = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    shadow = Image.new("RGBA", out.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((pad, pad + width // 30, pad + w, pad + h + width // 30), w // 8, fill=(0, 0, 0, 80))
    shadow = shadow.filter(ImageFilter.GaussianBlur(width // 18))
    out.alpha_composite(shadow)
    out.alpha_composite(frame, (pad, pad))
    return out


def shelf(draw, x0, x1, base):
    """A row of book spines standing on a plank: Story Heart's band, as the kolam is Kural Heart's."""
    x, i = x0, 0
    heights = [30, 24, 34, 27, 22, 32, 26, 29, 23, 33, 27]
    widths = [10, 13, 9, 12, 14, 10, 12, 11]
    while x < x1:
        w = widths[i % len(widths)]
        h = heights[i % len(heights)]
        if x + w > x1:
            break
        draw.rounded_rectangle((x, base - h, x + w, base), 3, fill=soft(SPINES[(i * 3) % len(SPINES)]))
        x += w + 3
        i += 1
    draw.rounded_rectangle((x0 - 6, base + 2, x + 3, base + 8), 3, fill=(232, 229, 224))


def soft(c, k=0.72):
    """A spine's colour, lightened toward white so the band stays quiet beside the text."""
    return tuple(round(v * k + 255 * (1 - k)) for v in c)


def centred(draw, text, f, cx, y, fill):
    w = draw.textlength(text, font=f)
    draw.text((cx - w / 2, y), text, font=f, fill=fill)


def wrap(draw, text, f, width):
    words, lines, line = text.split(), [], ""
    for wd in words:
        t = (line + " " + wd).strip()
        if draw.textlength(t, font=f) <= width:
            line = t
        else:
            lines.append(line)
            line = wd
    lines.append(line)
    return lines


GALLERY = [
    ("home.png", "Your diary", "Continue and your streak"),
    ("book.png", "A free library", "English and Tamil classics"),
    ("reader.png", "A real reader", "Pages, themes, dictionary"),
    ("listen.png", "Listen", "Audiobooks and podcasts"),
    ("diary.png", "Every book", "Progress, ratings, quotes"),
    ("recap.png", "Your Recap", "A month or a year to share"),
]


def gallery():
    W, H = 2400, 1300
    im = Image.new("RGBA", (W, H), WHITE + (255,))
    d = ImageDraw.Draw(im)
    shelf(d, 40, W - 40, 62)
    n = len(GALLERY)
    slot = W / n
    pw = int(slot * 0.86)
    title = font("Newsreader-Title.ttf", 46)
    sub = font("Inter-Regular.ttf", 28)
    top = 110
    y = top
    for i, (f, t, s) in enumerate(GALLERY):
        p = phone(SHOTS / f, pw)
        cx = slot * i + slot / 2
        pad = pw // 6
        im.alpha_composite(p, (int(cx - p.width / 2), top - pad))
        y = top + p.height - 2 * pad + 40
        for line in wrap(d, t, title, slot - 30):
            centred(d, line, title, cx, y, INK)
            y += 56
        y += 2
        for line in wrap(d, s, sub, slot - 30):
            centred(d, line, sub, cx, y, INK2)
            y += 38
    im.crop((0, 0, W, int(y) + 60)).convert("RGB").save(OUT / "gallery.png", optimize=True)


def hero():
    W, H = 2400, 1290
    im = Image.new("RGBA", (W, H), WHITE + (255,))
    # The phones stand on an orange block, as the feature graphic's books do.
    panel = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(panel).rounded_rectangle((1300, 90, W + 120, H - 90), 80, fill=FLAME + (255,))
    im.alpha_composite(panel)
    d = ImageDraw.Draw(im)
    shelf(d, 130, 1150, 150)
    icon = Image.open(REPO / "assets" / "icon.png").convert("RGBA").resize((170, 170), Image.LANCZOS)
    im.alpha_composite(rounded(icon, 40), (130, 215))
    d.text((330, 200), "Story", font=font("Newsreader-Display.ttf", 124), fill=INK)
    d.text((330, 312), "Heart", font=font("Newsreader-Italic.ttf", 124), fill=FLAME)
    d.text((130, 500), "Every story you read", font=font("Newsreader-Display.ttf", 76), fill=INK)
    lead = font("Newsreader-Display.ttf", 76)
    d.text((130, 588), "and hear, ", font=lead, fill=INK)
    d.text((130 + d.textlength("and hear, ", font=lead), 584), "in one place.", font=font("Newsreader-Italic.ttf", 80), fill=FLAME)
    body = font("Inter-Regular.ttf", 38)
    y = 712
    for line in wrap(d, "A diary for your books, with a free library of English and Tamil books, audiobooks and podcasts, read and heard inside the app.", body, 1040):
        d.text((130, y), line, font=body, fill=INK2)
        y += 56
    chips = ["5,000 English classics", "500 Tamil books", "1,800 audiobooks", "No ads, no tracking"]
    cf = font("Inter-Medium.ttf", 33)
    x, y = 130, y + 46
    for c in chips:
        w = d.textlength(c, font=cf) + 60
        if x + w > 1200:
            x, y = 130, y + 88
        d.rounded_rectangle((x, y, x + w, y + 68), 34, fill=CHIP, outline=OUTLINE, width=2)
        d.text((x + 30, y + 15), c, font=cf, fill=INK)
        x += w + 18
    # Three phones: a book behind, the Recap at the side, Home in front.
    back = phone(SHOTS / "book.png", 450).rotate(6, resample=Image.BICUBIC, expand=True)
    side = phone(SHOTS / "recap.png", 420).rotate(-7, resample=Image.BICUBIC, expand=True)
    front = phone(SHOTS / "home.png", 520)
    im.alpha_composite(back, (1240, 70))
    im.alpha_composite(side, (1880, 170))
    im.alpha_composite(front, (1510, 0))
    im.convert("RGB").save(OUT / "hero.png", optimize=True)


OUT.mkdir(exist_ok=True)
gallery()
hero()
print("wrote", OUT / "gallery.png", OUT / "hero.png")
