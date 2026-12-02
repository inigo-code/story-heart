# Draws the second round of Story Heart icon ideas: four takes on C, the story signal.
#   python make_signal_set.py   (writes c1-*.svg to c4-*.svg here)
import math

ROSE = "#FF4D6D"
AMBER = "#F2B84B"
DEEP_AMBER = "#D99A2B"
PAGE_L, PAGE_R, LINES = "#FBF3E2", "#F3E6CB", "#C9B48E"

HEART = ("M512 520 C440 462 382 418 382 352 C382 302 420 268 464 268 C488 268 504 280 512 296 "
         "C520 280 536 268 560 268 C604 268 642 302 642 352 C642 418 584 462 512 520 Z")  # centre about (512, 390)


def bg(c1, c2):
    return (f'<defs><radialGradient id="bg" cx="50%" cy="38%" r="78%"><stop offset="0" stop-color="{c1}"/>'
            f'<stop offset="1" stop-color="{c2}"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#bg)"/>')


def book(cover, top=640, lines=LINES):
    d = top - 640
    def y(v):
        return v + d
    return (f'<path d="M512 {y(640)} C416 {y(590)} 284 {y(584)} 176 {y(610)} L176 {y(830)} C284 {y(806)} 416 {y(812)} 512 {y(862)} '
            f'C608 {y(812)} 740 {y(806)} 848 {y(830)} L848 {y(610)} C740 {y(584)} 608 {y(590)} 512 {y(640)} Z" fill="{cover}"/>'
            f'<path d="M512 {y(618)} C424 {y(566)} 306 {y(558)} 214 {y(582)} L214 {y(796)} C306 {y(774)} 424 {y(782)} 512 {y(832)} Z" fill="{PAGE_L}"/>'
            f'<path d="M512 {y(618)} C600 {y(566)} 718 {y(558)} 810 {y(582)} L810 {y(796)} C718 {y(774)} 600 {y(782)} 512 {y(832)} Z" fill="{PAGE_R}"/>'
            f'<g stroke="{lines}" stroke-width="20" stroke-linecap="round" fill="none">'
            f'<path d="M268 {y(650)} C334 {y(636)} 398 {y(642)} 452 {y(666)}"/><path d="M268 {y(720)} C334 {y(706)} 398 {y(712)} 452 {y(736)}"/>'
            f'<path d="M572 {y(666)} C626 {y(642)} 690 {y(636)} 756 {y(650)}"/><path d="M572 {y(736)} C626 {y(712)} 690 {y(706)} 756 {y(720)}"/></g>')


def side_waves(cx, cy, radii, spread, colour, width=44):
    out = [f'<g fill="none" stroke="{colour}" stroke-width="{width}" stroke-linecap="round">']
    a = math.radians(spread)
    for r in radii:
        dx, dy = r * math.cos(a), r * math.sin(a)
        out.append(f'<path d="M{cx-dx:.1f} {cy-dy:.1f} A{r} {r} 0 0 0 {cx-dx:.1f} {cy+dy:.1f}"/>')
        out.append(f'<path d="M{cx+dx:.1f} {cy-dy:.1f} A{r} {r} 0 0 1 {cx+dx:.1f} {cy+dy:.1f}"/>')
    out.append("</g>")
    return "".join(out)


def top_waves(cx, cy, radii, spread, colour, width=44):
    out = [f'<g fill="none" stroke="{colour}" stroke-width="{width}" stroke-linecap="round">']
    a = math.radians(spread)
    for r in radii:
        dx, dy = r * math.sin(a), r * math.cos(a)
        out.append(f'<path d="M{cx-dx:.1f} {cy-dy:.1f} A{r} {r} 0 0 1 {cx+dx:.1f} {cy-dy:.1f}"/>')
    out.append("</g>")
    return "".join(out)


def svg(note, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">\n  <!-- {note} -->\n  {body}\n</svg>\n'


files = {
    # C1: the original, tidied. Waves are arcs round the heart's centre, pulled in for round icons; the heart is bigger.
    "c1-signal-refined.svg": svg(
        "C1: the story signal, refined. Night blue.",
        bg("#232a48", "#11152a")
        + side_waves(512, 396, [204, 288], 33, AMBER)
        + f'<path d="{HEART}" fill="{ROSE}" transform="translate(512 392) scale(1.08) translate(-512 -392)"/>'
        + book(DEEP_AMBER)),
    # C2: A and C together. The heart book (pages shaped as a heart, rose ribbon) sends out sound waves. Burgundy.
    "c2-heart-book-signal.svg": svg(
        "C2: the heart book, with sound waves. Burgundy.",
        bg("#4a1a29", "#2a0d17")
        + side_waves(512, 520, [292, 372], 34, AMBER, 42)
        + '<g transform="translate(512 520) scale(0.6) translate(-512 -520)">'
        + '<path d="M512 846 C300 700 150 560 168 400 C182 270 300 210 410 236 C462 248 496 276 512 304 C528 276 562 248 614 236 C724 210 842 270 856 400 C874 560 724 700 512 846 Z" fill="#F2B84B"/>'
        + '<path d="M512 800 C318 668 196 548 212 410 C224 304 318 258 404 278 C452 289 490 316 512 352 Z" fill="#FBF3E2"/>'
        + '<path d="M512 800 C706 668 828 548 812 410 C800 304 706 258 620 278 C572 289 534 316 512 352 Z" fill="#F3E6CB"/>'
        + '<g stroke="#C9B48E" stroke-width="26" stroke-linecap="round" fill="none"><path d="M286 400 C350 388 410 394 462 418"/><path d="M276 476 C346 464 412 470 466 494"/>'
        + '<path d="M562 418 C614 394 674 388 738 400"/><path d="M558 494 C612 470 678 464 748 476"/></g>'
        + '<path d="M484 330 L540 330 L540 910 L512 878 L484 910 Z" fill="#FF4D6D"/></g>'),
    # C3: the signal rises. Arcs above the heart, like a broadcast, with the heart sitting on the open book. Bottle green.
    "c3-signal-rising.svg": svg(
        "C3: the signal rising above the heart. Bottle green.",
        bg("#174238", "#0b241e")
        + top_waves(512, 476, [196, 286], 44, AMBER)
        + f'<path d="{HEART}" fill="{ROSE}" transform="translate(0 112)"/>'
        + book(DEEP_AMBER, top=652)),
    # C4: the refined signal on the Heart Apps amber, with a night-blue book and waves. Ties it to the family tile.
    "c4-signal-amber.svg": svg(
        "C4: the story signal on Heart Apps amber.",
        bg("#F6C866", "#E5A23A")
        + side_waves(512, 396, [204, 288], 33, "#1b2140")
        + f'<path d="{HEART}" fill="{ROSE}" transform="translate(512 392) scale(1.08) translate(-512 -392)"/>'
        + book("#1b2140", lines="#B9A989")),
}

for name, text in files.items():
    with open(name, "w", encoding="utf-8") as f:
        f.write(text)
    print("wrote", name)
