# Story Heart icon ideas, round 3: five marks, each built on one visual idea rather than a book with things around it.
#   python make_round3.py   (writes r3-*.svg here)

ROSE, AMBER, DEEP_AMBER = "#FF4D6D", "#F2B84B", "#D99A2B"
CREAM, CREAM2, CREAM3, INKLINE = "#FBF3E2", "#F1E3C6", "#E4D2AE", "#C9B48E"


def bg(c1, c2):
    return (f'<defs><radialGradient id="bg" cx="50%" cy="36%" r="80%"><stop offset="0" stop-color="{c1}"/>'
            f'<stop offset="1" stop-color="{c2}"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#bg)"/>')


def svg(note, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">\n  <!-- {note} -->\n  {body}\n</svg>\n'


HEART = ("M512 812 C392 726 236 616 236 452 C236 352 304 284 392 284 C446 284 488 312 512 352 "
         "C536 312 578 284 632 284 C720 284 788 352 788 452 C788 616 632 726 512 812 Z")

# 1. Bookshelf heart: a row of book spines whose tops and bottoms trace a heart. One rose book in the middle.
spines = []
colours = [AMBER, "#5FB3A8", CREAM2, DEEP_AMBER, ROSE, CREAM2, "#5FB3A8", AMBER, DEEP_AMBER]
w, gap, x = 54, 8, 236
for i, c in enumerate(colours):
    spines.append(f'<rect x="{x}" y="200" width="{w}" height="700" fill="{c}"/>'
                  f'<rect x="{x}" y="560" width="{w}" height="16" fill="#000" opacity=".16"/>'
                  f'<rect x="{x}" y="596" width="{w}" height="8" fill="#000" opacity=".16"/>'
                  f'<rect x="{x + 14}" y="420" width="{w - 28}" height="70" rx="6" fill="#fff" opacity=".28"/>')
    x += w + gap
bookshelf = svg(
    "R3-1, the bookshelf heart: book spines whose tops and bottoms trace a heart, a rose book at its centre.",
    bg("#145055", "#0a2a2e")
    + f'<defs><clipPath id="h"><path d="{HEART}"/></clipPath></defs>'
    + f'<g clip-path="url(#h)">{"".join(spines)}</g>')

# 2. Story heartbeat: words (text) run into a heartbeat that draws a heart, then go on as a sound wave.
bars = []
for bx, h in zip(range(612, 900, 46), [70, 150, 230, 130, 190, 90, 50]):
    bars.append(f'<path d="M{bx} {700 - h / 2:.0f} L{bx} {700 + h / 2:.0f}"/>')
heartbeat = svg(
    "R3-2, the story heartbeat: lines of text become a heartbeat that draws a heart, then a sound wave.",
    bg("#252c52", "#11152a")
    + f'<g fill="none" stroke="{CREAM2}" stroke-width="40" stroke-linecap="round"><path d="M132 700 L196 700"/><path d="M244 700 L344 700"/></g>'
    + f'<path d="M392 700 L470 700 L512 740 C430 668 300 590 300 452 C300 368 360 314 432 314 C472 314 500 336 512 370 '
      f'C524 336 552 314 592 314 C664 314 724 368 724 452 C724 590 594 668 512 740 L560 700" fill="none" stroke="{ROSE}" '
      f'stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>'
    + f'<g fill="none" stroke="{AMBER}" stroke-width="30" stroke-linecap="round">{"".join(bars)}</g>')

# 3. Story flame: a campfire of stories. A flame rises from an open book, and its core is a heart.
book3 = ('<path d="M512 690 C416 640 284 634 176 660 L176 846 C284 822 416 828 512 878 C608 828 740 822 848 846 L848 660 C740 634 608 640 512 690 Z" fill="#B97A1E"/>'
         '<path d="M512 676 C420 628 296 622 196 646 L196 828 C296 806 420 812 512 860 Z" fill="#E9D9B8"/>'
         '<path d="M512 676 C604 628 728 622 828 646 L828 828 C728 806 604 812 512 860 Z" fill="#DCC9A3"/>'
         f'<path d="M512 664 C424 616 306 608 214 632 L214 812 C306 790 424 798 512 844 Z" fill="{CREAM}"/>'
         f'<path d="M512 664 C600 616 718 608 810 632 L810 812 C718 790 600 798 512 844 Z" fill="{CREAM2}"/>'
         f'<g stroke="{INKLINE}" stroke-width="18" stroke-linecap="round" fill="none"><path d="M268 700 C334 686 398 692 452 716"/>'
         '<path d="M268 760 C334 746 398 752 452 776"/><path d="M572 716 C626 692 690 686 756 700"/><path d="M572 776 C626 752 690 746 756 760"/></g>')
flame = svg(
    "R3-3, the story flame: a campfire of stories rising from an open book, with a heart at its core.",
    '<defs><radialGradient id="bg" cx="50%" cy="40%" r="80%"><stop offset="0" stop-color="#3b1d4a"/><stop offset="1" stop-color="#170a22"/></radialGradient>'
    '<linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD66E"/><stop offset="1" stop-color="#F2843A"/></linearGradient></defs>'
    '<rect width="1024" height="1024" fill="url(#bg)"/>'
    '<g fill="#FFD66E"><circle cx="380" cy="262" r="12"/><circle cx="660" cy="214" r="10"/><circle cx="626" cy="140" r="7"/><circle cx="420" cy="170" r="8" opacity=".8"/></g>'
    '<path d="M512 150 C548 236 668 300 676 450 C684 580 604 664 512 680 C420 664 340 580 348 450 C352 380 388 330 424 292 C430 344 450 376 478 392 C466 300 484 220 512 150 Z" fill="url(#fl)"/>'
    f'<path d="M512 640 C456 596 410 560 410 506 C410 468 438 440 474 440 C492 440 506 450 512 464 C518 450 532 440 550 440 C586 440 614 468 614 506 C614 560 568 596 512 640 Z" fill="{ROSE}"/>'
    + book3)

# 4. Origami page heart: a printed page folded into a heart. The paper's back is rose, so the folded corners show it.
origami = svg(
    "R3-4, the origami page: a printed page folded into a heart; its rose back shows at the folded corners.",
    bg("#21485a", "#0e2430")
    + '<ellipse cx="512" cy="862" rx="250" ry="34" fill="#000" opacity=".28"/>'
    + '<defs><clipPath id="f3"><polygon points="196,514 196,392 280,300 400,300 512,400 512,514"/></clipPath>'
      '<clipPath id="f4"><polygon points="828,514 828,392 744,300 624,300 512,400 512,514"/></clipPath></defs>'
    + f'<polygon points="196,514 512,514 512,836" fill="{CREAM2}"/>'
    + f'<polygon points="828,514 512,514 512,836" fill="{CREAM3}"/>'
    + f'<polygon points="196,514 196,392 280,300 400,300 512,400 512,514" fill="{CREAM}"/>'
    + '<polygon points="828,514 828,392 744,300 624,300 512,400 512,514" fill="#F4E8CF"/>'
    + f'<g clip-path="url(#f3)" stroke="{INKLINE}" stroke-width="16" stroke-linecap="round"><path d="M250 440 L470 440"/><path d="M240 480 L480 480"/><path d="M290 400 L440 400"/></g>'
    + f'<g clip-path="url(#f4)" stroke="{INKLINE}" stroke-width="16" stroke-linecap="round"><path d="M554 440 L774 440"/><path d="M544 480 L784 480"/><path d="M584 400 L734 400"/></g>'
    + f'<polygon points="196,392 280,300 280,392" fill="{ROSE}"/>'
    + '<polygon points="828,392 744,300 744,392" fill="#E23B5C"/>'
    + f'<polygon points="400,300 512,400 624,300 512,350" fill="{ROSE}"/>'
    + '<path d="M196 514 L828 514 M512 400 L512 836" stroke="#000" stroke-opacity=".08" stroke-width="4"/>')

# 5. Listening heart: earbuds whose cables draw a heart, and the cable ends as a bookmark in a book.
earbuds = svg(
    "R3-5, the listening heart: earbud cables draw a heart and end as the bookmark in a book.",
    bg("#4a1a29", "#250b14")
    + '<rect x="292" y="716" width="440" height="34" rx="14" fill="#D99A2B"/>'
    + f'<rect x="304" y="748" width="416" height="58" fill="{CREAM}"/>'
    + f'<g stroke="{INKLINE}" stroke-width="6"><path d="M310 764 L714 764"/><path d="M310 780 L714 780"/><path d="M310 796 L714 796"/></g>'
    + '<rect x="292" y="804" width="440" height="36" rx="14" fill="#B97A1E"/>'
    + f'<path d="M512 760 L512 690" stroke="{ROSE}" stroke-width="34" stroke-linecap="round"/>'
    + f'<path d="M512 694 C440 640 316 560 300 448 C292 392 314 356 344 340" fill="none" stroke="{ROSE}" stroke-width="30" stroke-linecap="round"/>'
    + f'<path d="M512 694 C584 640 708 560 724 448 C732 392 710 356 680 340" fill="none" stroke="{ROSE}" stroke-width="30" stroke-linecap="round"/>'
    + f'<g><circle cx="392" cy="312" r="74" fill="{AMBER}"/><circle cx="392" cy="312" r="44" fill="#3a2a1a"/><circle cx="378" cy="298" r="12" fill="{CREAM}" opacity=".55"/>'
      f'<rect x="318" y="328" width="56" height="44" rx="20" fill="{AMBER}" transform="rotate(30 346 350)"/></g>'
    + f'<g><circle cx="632" cy="312" r="74" fill="{AMBER}"/><circle cx="632" cy="312" r="44" fill="#3a2a1a"/><circle cx="618" cy="298" r="12" fill="{CREAM}" opacity=".55"/>'
      f'<rect x="650" y="328" width="56" height="44" rx="20" fill="{AMBER}" transform="rotate(-30 678 350)"/></g>'
    + f'<path d="M496 840 L528 840 L528 902 L512 886 L496 902 Z" fill="{ROSE}"/>')

for name, text in {"r3-1-bookshelf-heart.svg": bookshelf, "r3-2-story-heartbeat.svg": heartbeat, "r3-3-story-flame.svg": flame,
                   "r3-4-origami-page.svg": origami, "r3-5-listening-heart.svg": earbuds}.items():
    with open(name, "w", encoding="utf-8") as f:
        f.write(text)
    print("wrote", name)
