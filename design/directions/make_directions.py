# Story Heart, stage 3: three design directions, each drawn as three phone screens (Shelf, a book page, the reader).
#   python make_directions.py      writes a-endpapers.html, b-name-label.html, c-reading-line.html here
# Content is demonstration data: real public-domain books, a sample podcast, a sample reading year.

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family={fams}&family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0..1,0&display=block" rel="stylesheet">')

OPENING = ("ஆதி அந்தமில்லாத கால வெள்ளத்தில் கற்பனை ஓடத்தில் ஏறி, நம்முடன் சிறிது நேரம் பிரயாணம் செய்யுமாறு "
           "நேயர்களை அழைக்கிறோம்.")
NEXT = ("விநாடிக்கு ஒரு நூற்றாண்டு வீதம் எளிதில் கடந்து, இன்றைக்குத் தொள்ளாயிரத்து எண்பது ஆண்டுகளுக்கு முந்திய "
        "காலத்துக்குச் செல்வோமாக.")
NEXT2 = ("தொண்டை நாட்டுக்கும் சோழ நாட்டுக்கும் இடையில் உள்ள திருமுனைப்பாடி நாட்டின் தென்பகுதியில், தில்லைச் சிற்றம்பலத்துக்கு "
         "மேற்கே இரண்டு காததூரத்தில், அலை கடல் போன்ற ஓர் ஏரி விரிந்து பரந்து கிடக்கிறது.")

# Months of a sample reading year: minutes read and listened, January to December (only to November so far).
YEAR = [320, 410, 180, 520, 610, 240, 90, 450, 700, 380, 560, 0]


def page(title, fams, css, body):
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{title}</title>{FONTS.format(fams=fams)}'
            '<style>*{box-sizing:border-box;margin:0;padding:0}'
            '.ms{font-family:"Material Symbols Rounded";font-weight:400;font-style:normal;font-size:24px;line-height:1;'
            'letter-spacing:normal;text-transform:none;display:inline-block;white-space:nowrap;-webkit-font-feature-settings:"liga";'
            'font-feature-settings:"liga";-webkit-font-smoothing:antialiased;font-variation-settings:"FILL" 0}'
            '.ms.f{font-variation-settings:"FILL" 1}'
            'body{width:1280px;height:1100px;overflow:hidden}'
            '.board{width:1280px;height:1100px;padding:44px 48px;display:flex;flex-direction:column;gap:22px}'
            '.head{display:flex;justify-content:space-between;gap:40px;align-items:flex-end}'
            '.head h1{font-size:34px;line-height:1.1;letter-spacing:-0.01em}.head p{font-size:16px;line-height:1.5;max-width:620px;margin-top:8px}'
            '.chips{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;max-width:470px}'
            '.chip{display:flex;align-items:center;gap:8px;font-size:12px;padding:6px 10px 6px 6px;border-radius:999px;background:rgba(255,255,255,.7)}'
            '.chip i{width:22px;height:22px;border-radius:50%;display:block;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}'
            '.phones{display:flex;gap:36px;justify-content:center}'
            '.phone{width:360px;height:780px;border-radius:34px;overflow:hidden;position:relative;display:flex;flex-direction:column;'
            'box-shadow:0 24px 50px -24px rgba(0,0,0,.45),0 0 0 8px #1c1c1f,0 0 0 9px #444}'
            '.sb{height:30px;display:flex;justify-content:space-between;align-items:center;padding:0 20px;font-size:13px;font-weight:600}'
            '.sb .ms{font-size:16px}.gest{height:22px;display:flex;justify-content:center;align-items:center}.gest i{width:110px;height:4px;border-radius:4px;display:block}'
            '.scroll{flex:1;overflow:hidden}'
            '.nav{height:76px;display:flex;justify-content:space-around;align-items:center;padding-top:4px}'
            '.nav div{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;font-weight:600;width:64px}'
            '.nav .pill{width:56px;height:30px;border-radius:15px;display:flex;align-items:center;justify-content:center}'
            '.foot{display:flex;justify-content:space-between;gap:30px;font-size:14px;line-height:1.5}.foot b{font-weight:700}'
            + css + '</style></head><body>' + body + '</body></html>')


def nav(active, on, off, pill):
    items = [('auto_stories', 'Shelf'), ('local_library', 'Library'), ('podcasts', 'Podcasts'), ('format_quote', 'Quotes'), ('person', 'You')]
    out = []
    for icon, label in items:
        a = label == active
        out.append(f'<div style="color:{on if a else off}"><span class="pill" style="background:{pill if a else "transparent"}">'
                   f'<span class="ms{" f" if a else ""}">{icon}</span></span>{label}</div>')
    return '<div class="nav">' + ''.join(out) + '</div>'


def sb(color):
    return (f'<div class="sb" style="color:{color}"><span>10:24</span><span><span class="ms f">signal_cellular_alt</span> '
            '<span class="ms f">wifi</span> <span class="ms f">battery_5_bar</span></span></div>')


def gest(color):
    return f'<div class="gest"><i style="background:{color}"></i></div>'


# ---------------------------------------------------------------- A. Endpapers ----------------------------------------
# Block-printed endpapers: the decorated paper inside a hardback. Free Tamil books have no covers, so the app prints one.
A = dict(ind='#25307F', ind2='#3A47A3', mad='#C2303B', tur='#E9A21A', leaf='#2D7A4E', ground='#F7F7F4', ink='#191B2B',
         mute='#545768', line='#E3E3EA', rose='#FF4D6D')


def motif(pid, bg, fg, dot, size=30):
    s = size
    h = s / 2
    return (f'<pattern id="{pid}" width="{s}" height="{s}" patternUnits="userSpaceOnUse"><rect width="{s}" height="{s}" fill="{bg}"/>'
            f'<g fill="{fg}"><ellipse cx="{h}" cy="{h - s * .17}" rx="{s * .08}" ry="{s * .15}"/><ellipse cx="{h}" cy="{h + s * .17}" rx="{s * .08}" ry="{s * .15}"/>'
            f'<ellipse cx="{h - s * .17}" cy="{h}" rx="{s * .15}" ry="{s * .08}"/><ellipse cx="{h + s * .17}" cy="{h}" rx="{s * .15}" ry="{s * .08}"/></g>'
            f'<circle cx="{h}" cy="{h}" r="{s * .07}" fill="{dot}"/>'
            f'<g fill="{fg}" opacity=".7"><circle cx="0" cy="0" r="{s * .05}"/><circle cx="{s}" cy="0" r="{s * .05}"/><circle cx="0" cy="{s}" r="{s * .05}"/><circle cx="{s}" cy="{s}" r="{s * .05}"/></g></pattern>')


def a_cover(w, h, title, by, bg, fg, dot, pid, ts=15, tamil=True):
    lw = w * .74
    return (f'<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="display:block;border-radius:4px 8px 8px 4px;box-shadow:0 6px 14px -8px rgba(0,0,0,.5)">'
            f'<defs>{motif(pid, bg, fg, dot, 26 if w > 100 else 18)}</defs><rect width="{w}" height="{h}" fill="url(#{pid})"/>'
            f'<rect x="0" y="0" width="{w * .06}" height="{h}" fill="#000" opacity=".18"/>'
            f'<rect x="{(w - lw) / 2}" y="{h * .3}" width="{lw}" height="{h * .4}" rx="3" fill="#FFFDF8"/>'
            f'<rect x="{(w - lw) / 2 + 3}" y="{h * .3 + 3}" width="{lw - 6}" height="{h * .4 - 6}" rx="2" fill="none" stroke="{bg}" stroke-width="1"/>'
            f'<foreignObject x="{(w - lw) / 2 + 4}" y="{h * .3 + 4}" width="{lw - 8}" height="{h * .4 - 8}"><div xmlns="http://www.w3.org/1999/xhtml" '
            f'style="height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:2px;color:#191B2B">'
            f'<div style="font-family:{"Arima" if tamil else "Arima"};font-weight:700;font-size:{ts}px;line-height:1.15">{title}</div>'
            f'<div style="font-family:Hind Madurai;font-size:{max(8, ts * .55):.0f}px;color:#545768">{by}</div></div></foreignObject></svg>')


def a_shelf():
    c = A
    year = ''.join(
        f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px"><span style="width:{6 + m / 700 * 16:.0f}px;height:{6 + m / 700 * 16:.0f}px;'
        f'border-radius:50%;background:{c["ind"] if m else "transparent"};box-shadow:{"none" if m else "inset 0 0 0 1.5px " + c["line"]}"></span>'
        f'<span style="font-size:10px;color:{c["mute"]}">{"JFMAMJJASOND"[i]}</span></div>' for i, m in enumerate(YEAR))
    return f'''<div class="phone" style="background:{c['ground']};color:{c['ink']}">
  <div style="background:url(#) {c['ind']};position:relative">
    <svg width="360" height="118" style="position:absolute;inset:0"><defs>{motif('hdr', c['ind'], c['ind2'], c['tur'], 30)}</defs><rect width="360" height="118" fill="url(#hdr)"/></svg>
    <div style="position:relative">{sb('#fff')}
      <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 18px 22px;color:#fff">
        <span style="font-family:Arima;font-weight:700;font-size:26px">Story Heart</span>
        <span style="display:flex;gap:18px"><span class="ms">search</span><span class="ms">add</span></span></div></div></div>
  <div class="scroll" style="padding:0 16px">
    <div style="background:#fff;border-radius:16px;margin-top:-6px;position:relative;padding:14px;display:flex;gap:14px;box-shadow:0 10px 24px -16px rgba(25,27,43,.5)">
      {a_cover(84, 124, 'பொன்னியின் செல்வன்', 'கல்கி', c['mad'], '#E0626A', c['tur'], 'cv1', 8.5)}
      <div style="flex:1;display:flex;flex-direction:column;gap:6px;min-width:0">
        <span style="font-size:13px;font-weight:600;color:{c['ind']}">Reading</span>
        <span style="font-family:Arima;font-weight:700;font-size:19px;line-height:1.2">பொன்னியின் செல்வன்</span>
        <span style="font-size:13px;color:{c['mute']}">Part 1 · Chapter 23 of 57</span>
        <span style="font-size:30px;font-weight:700;letter-spacing:-0.02em;line-height:1">41%</span>
        <div style="height:4px;border-radius:2px;background:{c['line']}"><div style="width:41%;height:4px;border-radius:2px;background:{c['ind']}"></div></div>
        <span style="margin-top:4px;align-self:flex-start;background:{c['ind']};color:#fff;font-weight:600;font-size:14px;padding:9px 16px;border-radius:20px;display:flex;gap:6px;align-items:center"><span class="ms" style="font-size:18px">menu_book</span>Continue</span>
      </div></div>
    <div style="display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid {c['line']}">
      <div style="width:44px;height:44px;border-radius:10px;background:{c['leaf']};color:#fff;display:flex;align-items:center;justify-content:center"><span class="ms">headphones</span></div>
      <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:15px">The Adventures of Sherlock Holmes</div><div style="font-size:13px;color:{c['mute']}">Audiobook · 4 h 12 min left · 1.25×</div></div>
      <span class="ms f" style="color:{c['ind']};font-size:34px">play_circle</span></div>
    <div style="display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid {c['line']}">
      <div style="width:44px;height:44px;border-radius:10px;background:{c['tur']};color:{c['ink']};display:flex;align-items:center;justify-content:center"><span class="ms">podcasts</span></div>
      <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:15px;display:flex;gap:8px;align-items:center">New episode <span style="width:8px;height:8px;border-radius:50%;background:{c['tur']}"></span></div><div style="font-size:13px;color:{c['mute']}">Kadhai Neram · Ep. 48 · 32 min</div></div>
      <span class="ms" style="color:{c['mute']}">download</span></div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;padding:12px 4px 8px"><span style="font-family:Arima;font-weight:700;font-size:18px">Want to read</span><span style="font-size:13px;color:{c['ind']};font-weight:600">See all 12</span></div>
    <div style="display:flex;gap:12px">
      {a_cover(70, 100, 'சிவகாமியின் சபதம்', 'கல்கி', c['ind'], c['ind2'], c['tur'], 'cv2', 8)}
      {a_cover(70, 100, 'Pride and Prejudice', 'Jane Austen', c['leaf'], '#4A9A6C', c['tur'], 'cv3', 9, False)}
      {a_cover(70, 100, 'சிலப்பதி காரம்', 'இளங்கோ', c['tur'], '#F3C35C', c['mad'], 'cv4', 8)}
      {a_cover(70, 100, 'The Jungle Book', 'Kipling', c['mad'], '#E0626A', c['tur'], 'cv5', 9, False)}
    </div>
    <div style="margin-top:12px;padding:10px 14px;border-radius:14px;background:#fff">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-weight:600;font-size:15px">2026 · 18 of 30 books</span><span style="font-size:12px;color:{c['mute']}">minutes, by month</span></div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:8px;height:36px">{year}</div></div>
  </div>
  {nav('Shelf', c['ind'], c['mute'], '#E1E3F5')}{gest(c['ink'])}</div>'''


def a_book():
    c = A
    return f'''<div class="phone" style="background:{c['ground']};color:{c['ink']}">
  <div style="position:relative;height:300px">
    <svg width="360" height="300" style="position:absolute;inset:0"><defs>{motif('bk', c['ind'], c['ind2'], c['tur'], 30)}</defs><rect width="360" height="300" fill="url(#bk)"/></svg>
    <div style="position:relative">{sb('#fff')}<div style="display:flex;justify-content:space-between;padding:10px 16px;color:#fff"><span class="ms">arrow_back</span><span style="display:flex;gap:18px"><span class="ms">favorite</span><span class="ms">more_vert</span></span></div></div>
    <div style="position:absolute;left:50%;transform:translateX(-50%);top:92px">{a_cover(128, 188, 'சிவகாமியின் சபதம்', 'கல்கி', c['mad'], '#E0626A', c['tur'], 'bkc', 12)}</div></div>
  <div class="scroll" style="padding:18px 20px 0;display:flex;flex-direction:column;gap:12px">
    <div style="text-align:center"><div style="font-family:Arima;font-weight:700;font-size:24px;line-height:1.2">சிவகாமியின் சபதம்</div>
      <div style="font-size:14px;color:{c['mute']};margin-top:4px">Sivagamiyin Sabatham · Kalki · 4 parts</div></div>
    <div style="display:flex;gap:6px;justify-content:center;font-size:12px"><span style="padding:5px 10px;border-radius:12px;background:#E9F2EC;color:{c['leaf']};font-weight:600">Free · nationalised</span><span style="padding:5px 10px;border-radius:12px;background:#ECEDF6;color:{c['ind']};font-weight:600">Tamil Wikisource</span></div>
    <div style="display:flex;border-radius:22px;border:1px solid #C9CBDA;overflow:hidden;font-size:14px;font-weight:600">
      <span style="flex:1;text-align:center;padding:9px 0;background:#F6DDDF;color:{c['mad']};display:flex;gap:4px;justify-content:center;align-items:center"><span class="ms" style="font-size:18px">check</span>Want to read</span>
      <span style="flex:1;text-align:center;padding:9px 0;border-left:1px solid #C9CBDA;color:{c['mute']}">Reading</span><span style="flex:1;text-align:center;padding:9px 0;border-left:1px solid #C9CBDA;color:{c['mute']}">Read</span></div>
    <div style="display:flex;gap:10px"><span style="flex:1.3;background:{c['ind']};color:#fff;border-radius:22px;padding:12px 0;text-align:center;font-weight:600;font-size:15px;display:flex;gap:6px;justify-content:center;align-items:center"><span class="ms" style="font-size:20px">menu_book</span>Read</span>
      <span style="flex:1;border:1px solid #C9CBDA;border-radius:22px;padding:12px 0;text-align:center;font-weight:600;font-size:15px;color:{c['ind']};display:flex;gap:6px;justify-content:center;align-items:center"><span class="ms" style="font-size:20px">record_voice_over</span>Listen</span>
      <span style="width:46px;border:1px solid #C9CBDA;border-radius:22px;display:flex;align-items:center;justify-content:center;color:{c['ind']}"><span class="ms">download</span></span></div>
    <p style="font-size:14px;line-height:1.55;color:#33364A">A historical novel set in the Pallava kingdom, in the time of Mahendravarman and Narasimhavarman. Listen uses your phone's Tamil voice.</p>
    <div style="display:flex;justify-content:space-between;padding:12px 0;border-top:1px solid {c['line']};font-size:14px"><span style="font-weight:600">Your quotes</span><span style="color:{c['mute']}">None yet</span></div>
  </div>{gest(c['ink'])}</div>'''


def reader(theme, chrome, accent, hl, font_ui, prog):
    return f'''<div class="phone" style="background:{theme['bg']};color:{theme['ink']}">
  {sb(theme['ink'])}
  <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 16px 10px;border-bottom:1px solid {theme['line']}">
    <span class="ms">arrow_back</span><span style="font-size:14px;font-weight:600;font-family:{font_ui}">பொன்னியின் செல்வன்</span>
    <span style="display:flex;gap:16px;color:{accent}"><span class="ms">headphones</span><span class="ms">text_fields</span><span class="ms">bookmark</span></span></div>
  <div class="scroll" style="padding:22px 24px 0">
    <div style="font-size:13px;color:{theme['mute']};font-family:{font_ui}">அத்தியாயம் 1</div>
    <div style="font-family:Arima;font-weight:700;font-size:26px;margin:4px 0 16px;color:{chrome}">ஆடித் திருநாள்</div>
    <p style="font-family:'Noto Serif Tamil';font-size:17px;line-height:1.9">{OPENING} <span style="background:{hl};border-radius:3px;padding:1px 0">{NEXT}</span></p>
    <p style="font-family:'Noto Serif Tamil';font-size:17px;line-height:1.9;margin-top:12px">{NEXT2}</p></div>
  <div style="padding:10px 18px 6px;border-top:1px solid {theme['line']};font-family:{font_ui}">{prog}</div>{gest(theme['ink'])}</div>'''


def a_reader():
    c = A
    prog = (f'<div style="display:flex;justify-content:space-between;font-size:12px;color:{c["mute"]}"><span>Chapter 1 · page 3 of 14</span><span>11 min left in chapter</span></div>'
            f'<div style="height:4px;border-radius:2px;background:{c["line"]};margin-top:8px"><div style="width:21%;height:4px;border-radius:2px;background:{c["ind"]}"></div></div>')
    return reader(dict(bg='#FFFFFF', ink=c['ink'], mute=c['mute'], line=c['line']), c['ind'], c['ind'], '#FBE4B0', 'Hind Madurai', prog)


def board(title, thesis, chips, phones, foot, bg, fams, css, ink):
    ch = ''.join(f'<span class="chip"><i style="background:{v}"></i>{k}</span>' for k, v in chips)
    body = (f'<div class="board" style="background:{bg};color:{ink}"><div class="head"><div><h1>{title}</h1><p>{thesis}</p></div>'
            f'<div class="chips">{ch}</div></div><div class="phones">{phones}</div><div class="foot">{foot}</div></div>')
    return page(title, fams, css, body)


a = board('A. Endpapers',
          'The printed paper inside a hardback, as the app\'s world. Indigo block print on the shell, white pages for reading. '
          'Free Tamil books come without covers, so Story Heart prints one for each: a pattern and a white label with the title.',
          [('Indigo', A['ind']), ('Madder', A['mad']), ('Turmeric', A['tur']), ('Leaf', A['leaf']), ('Page', A['ground']), ('Ink', A['ink'])],
          a_shelf() + a_book() + a_reader(),
          '<span><b>Type:</b> Arima for titles (Tamil and English), Hind Madurai for the interface, Noto Serif Tamil in the reader.</span>'
          '<span><b>Risk:</b> the pattern must stay on the shell and covers; if it spreads to every card, it turns busy.</span>',
          '#ECEDF4', 'Arima:wght@500;700&family=Hind+Madurai:wght@400;500;600;700&family=Noto+Serif+Tamil:wght@400;500', 'body{font-family:"Hind Madurai",sans-serif}', A['ink'])

# ---------------------------------------------------------------- B. Name label -----------------------------------------
# Brown-paper school book covers with a name label: every book on your shelf is yours, covered and labelled.
B = dict(kraft='#B5835A', kraft2='#A77650', paper='#FFFFFF', ground='#F4F1EC', ink='#22201D', mute='#6A635B', line='#E4DED5',
         pen='#1F3FBF', red='#D7263D', stamp='#6B3FA0', rose='#FF4D6D')


def b_cover(w, h, title, by, part, border, ts=13):
    lw, lh = w * .8, h * .42
    return (f'<div style="width:{w}px;height:{h}px;border-radius:3px 7px 7px 3px;background:{B["kraft"]};position:relative;flex:none;'
            f'box-shadow:0 6px 14px -8px rgba(0,0,0,.5);background-image:repeating-linear-gradient(115deg,rgba(255,255,255,.05) 0 2px,transparent 2px 7px)">'
            f'<div style="position:absolute;left:{(w - lw) / 2}px;top:{h * .26}px;width:{lw}px;height:{lh}px;background:#fff;border-radius:5px;'
            f'box-shadow:inset 0 0 0 2px {border},inset 0 0 0 4px #fff,inset 0 0 0 5px {border};padding:6px 6px;display:flex;flex-direction:column;justify-content:center;gap:2px">'
            f'<div style="font-family:Catamaran;font-weight:800;font-size:{ts * .6:.0f}px;color:{border};letter-spacing:.02em">NAME</div>'
            f'<div style="font-family:Kavivanar;font-size:{ts}px;line-height:1.15;color:{B["pen"]}">{title}</div>'
            f'<div style="font-family:Kavivanar;font-size:{ts * .7:.0f}px;color:{B["pen"]}">{by}{(" · " + part) if part else ""}</div></div></div>')


def b_shelf():
    c = B
    stamp = (f'<div style="position:absolute;right:-6px;top:22px;transform:rotate(-12deg);border:2px solid {c["stamp"]};color:{c["stamp"]};border-radius:6px;'
             f'padding:2px 6px;font-family:Catamaran;font-weight:800;font-size:12px;line-height:1.1;text-align:center;opacity:.85;background:rgba(255,255,255,.55)">READ<br><span style="font-size:9px">12 NOV 2026</span></div>')
    return f'''<div class="phone" style="background:{c['ground']};color:{c['ink']}">
  <div style="background:{c['kraft']};background-image:repeating-linear-gradient(115deg,rgba(255,255,255,.05) 0 2px,transparent 2px 7px)">{sb('#fff')}
    <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 18px 18px;color:#fff">
      <span style="font-family:Catamaran;font-weight:800;font-size:26px;letter-spacing:-.01em">Story Heart</span><span style="display:flex;gap:18px"><span class="ms">search</span><span class="ms">add</span></span></div></div>
  <div class="scroll" style="padding:14px 16px 0">
    <div style="background:#fff;border-radius:16px;padding:14px;display:flex;gap:14px;box-shadow:0 10px 24px -18px rgba(34,32,29,.6)">
      {b_cover(84, 124, 'பொன்னியின் செல்வன்', 'கல்கி', 'Part 1', c['red'], 9.5)}
      <div style="flex:1;display:flex;flex-direction:column;gap:6px;min-width:0">
        <span style="font-size:13px;font-weight:700;color:{c['red']}">Reading</span>
        <span style="font-family:Catamaran;font-weight:800;font-size:19px;line-height:1.2">பொன்னியின் செல்வன்</span>
        <span style="font-size:13px;color:{c['mute']}">Part 1 · Chapter 23 of 57</span>
        <span style="font-size:30px;font-weight:800;line-height:1;font-family:Catamaran">41%</span>
        <div style="height:4px;border-radius:2px;background:{c['line']}"><div style="width:41%;height:4px;border-radius:2px;background:{c['red']}"></div></div>
        <span style="margin-top:4px;align-self:flex-start;background:{c['ink']};color:#fff;font-weight:700;font-size:14px;padding:9px 16px;border-radius:20px;display:flex;gap:6px;align-items:center"><span class="ms" style="font-size:18px">menu_book</span>Continue</span></div></div>
    <div style="display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid {c['line']}">
      <div style="width:44px;height:44px;border-radius:10px;background:{c['pen']};color:#fff;display:flex;align-items:center;justify-content:center"><span class="ms">headphones</span></div>
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:15px">The Adventures of Sherlock Holmes</div><div style="font-size:13px;color:{c['mute']}">Audiobook · 4 h 12 min left · 1.25×</div></div>
      <span class="ms f" style="color:{c['ink']};font-size:34px">play_circle</span></div>
    <div style="display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid {c['line']}">
      <div style="width:44px;height:44px;border-radius:10px;background:{c['kraft']};color:#fff;display:flex;align-items:center;justify-content:center"><span class="ms">podcasts</span></div>
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:15px;display:flex;gap:8px;align-items:center">New episode <span style="width:8px;height:8px;border-radius:50%;background:{c['red']}"></span></div><div style="font-size:13px;color:{c['mute']}">Kadhai Neram · Ep. 48 · 32 min</div></div>
      <span class="ms" style="color:{c['mute']}">download</span></div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;padding:12px 4px 8px"><span style="font-family:Catamaran;font-weight:800;font-size:18px">Finished this month</span><span style="font-family:Kavivanar;font-size:19px;color:{c['pen']}">18 of 30 in 2026</span></div>
    <div style="display:flex;gap:12px">
      <div style="position:relative">{b_cover(70, 100, 'Pride and Prejudice', 'Austen', '', c['red'], 9)}{stamp}</div>
      {b_cover(70, 100, 'Gitanjali', 'Tagore', '', c['pen'], 9)}
      {b_cover(70, 100, 'சிலப்பதி காரம்', 'இளங்கோ', '', c['pen'], 8)}
      {b_cover(70, 100, 'The Jungle Book', 'Kipling', '', c['red'], 9)}</div>
  </div>
  {nav('Shelf', c['ink'], c['mute'], '#EADFD3')}{gest(c['ink'])}</div>'''


def b_book():
    c = B
    return f'''<div class="phone" style="background:{c['ground']};color:{c['ink']}">
  <div style="background:{c['kraft']};height:300px;position:relative;background-image:repeating-linear-gradient(115deg,rgba(255,255,255,.05) 0 2px,transparent 2px 7px)">{sb('#fff')}
    <div style="display:flex;justify-content:space-between;padding:10px 16px;color:#fff"><span class="ms">arrow_back</span><span style="display:flex;gap:18px"><span class="ms">favorite</span><span class="ms">more_vert</span></span></div>
    <div style="position:absolute;left:50%;transform:translateX(-50%);top:92px">{b_cover(128, 188, 'சிவகாமியின் சபதம்', 'கல்கி', '4 parts', c['red'], 13)}</div></div>
  <div class="scroll" style="padding:18px 20px 0;display:flex;flex-direction:column;gap:12px">
    <div style="text-align:center"><div style="font-family:Catamaran;font-weight:800;font-size:24px;line-height:1.2">சிவகாமியின் சபதம்</div>
      <div style="font-size:14px;color:{c['mute']};margin-top:4px">Sivagamiyin Sabatham · Kalki · 4 parts</div></div>
    <div style="display:flex;gap:6px;justify-content:center;font-size:12px"><span style="padding:5px 10px;border-radius:12px;background:#E7ECFB;color:{c['pen']};font-weight:700">Free · nationalised</span><span style="padding:5px 10px;border-radius:12px;background:#EFE7DE;color:#7A5434;font-weight:700">Tamil Wikisource</span></div>
    <div style="display:flex;border-radius:22px;border:1px solid #D5CCC0;overflow:hidden;font-size:14px;font-weight:700">
      <span style="flex:1;text-align:center;padding:9px 0;background:#FBE3E6;color:{c['red']};display:flex;gap:4px;justify-content:center;align-items:center"><span class="ms" style="font-size:18px">check</span>Want to read</span>
      <span style="flex:1;text-align:center;padding:9px 0;border-left:1px solid #D5CCC0;color:{c['mute']}">Reading</span><span style="flex:1;text-align:center;padding:9px 0;border-left:1px solid #D5CCC0;color:{c['mute']}">Read</span></div>
    <div style="display:flex;gap:10px"><span style="flex:1.3;background:{c['ink']};color:#fff;border-radius:22px;padding:12px 0;text-align:center;font-weight:700;font-size:15px;display:flex;gap:6px;justify-content:center;align-items:center"><span class="ms" style="font-size:20px">menu_book</span>Read</span>
      <span style="flex:1;border:1px solid #D5CCC0;border-radius:22px;padding:12px 0;text-align:center;font-weight:700;font-size:15px;display:flex;gap:6px;justify-content:center;align-items:center"><span class="ms" style="font-size:20px">record_voice_over</span>Listen</span>
      <span style="width:46px;border:1px solid #D5CCC0;border-radius:22px;display:flex;align-items:center;justify-content:center"><span class="ms">download</span></span></div>
    <div style="background:#fff;border-radius:12px;padding:12px 14px;box-shadow:inset 0 0 0 1px {c['line']}">
      <div style="font-size:12px;font-weight:700;color:{c['mute']}">Your note</div>
      <div style="font-family:Kavivanar;font-size:17px;color:{c['pen']};line-height:1.4;margin-top:4px">Amma said start this after Ponniyin Selvan.</div></div>
  </div>{gest(c['ink'])}</div>'''


def b_reader():
    c = B
    prog = (f'<div style="display:flex;justify-content:space-between;font-size:12px;color:{c["mute"]}"><span>Chapter 1 · page 3 of 14</span><span>11 min left in chapter</span></div>'
            f'<div style="height:4px;border-radius:2px;background:{c["line"]};margin-top:8px"><div style="width:21%;height:4px;border-radius:2px;background:{c["red"]}"></div></div>')
    return reader(dict(bg='#FFFFFF', ink=c['ink'], mute=c['mute'], line=c['line']), c['ink'], c['pen'], '#DCE3FB', 'Catamaran', prog)


b = board('B. Name label',
          'The brown-paper cover and name label every Indian student puts on a new book. Each book on your shelf is covered '
          'and labelled as yours; your own notes and goal are in ballpoint blue, and a finished book gets a dated READ stamp.',
          [('Kraft', B['kraft']), ('Paper', B['paper']), ('Ballpoint', B['pen']), ('Label red', B['red']), ('Stamp', B['stamp']), ('Ink', B['ink'])],
          b_shelf() + b_book() + b_reader(),
          '<span><b>Type:</b> Catamaran for titles and the interface (Tamil and English), Kavivanar for your own handwriting, Noto Serif Tamil in the reader.</span>'
          '<span><b>Risk:</b> the most familiar of the three; kraft brown is warm, so it must stay clear of Kural Heart\'s ivory and clay.</span>',
          '#EFE9E1', 'Catamaran:wght@400;500;700;800&family=Kavivanar&family=Noto+Serif+Tamil:wght@400;500', 'body{font-family:Catamaran,sans-serif}', B['ink'])

# ---------------------------------------------------------------- C. Reading line ---------------------------------------
# A metro map of your reading: each book is a coloured line, its chapters are stations, and you are a ring on it.
C = dict(night='#16224A', ground='#F6F7FA', ink='#141A2E', mute='#5A6075', line='#E1E4EC', scarlet='#E23B3B', cobalt='#1F5FD6',
         amber='#F2A100', green='#23965A', rose='#FF4D6D')


def c_line(n, at, color, w=300, done_to=None, labels=None):
    xs = [i * (w - 16) / (n - 1) + 8 for i in range(n)]
    xa = xs[at]
    ticks = ''.join(f'<circle cx="{x}" cy="14" r="{4 if i % 5 else 5}" fill="#fff" stroke="{color if i <= at else "#C3C8D6"}" stroke-width="2.5"/>' for i, x in enumerate(xs) if i != at)
    lab = ''
    if labels:
        lab = ''.join(f'<text x="{xs[i]}" y="40" font-size="11" text-anchor="{"start" if i == 0 else "end" if i == n - 1 else "middle"}" fill="{C["mute"]}" font-family="Mukta Malar">{t}</text>' for i, t in labels)
    return (f'<svg width="{w}" height="{46 if labels else 28}" style="display:block"><line x1="8" y1="14" x2="{xa}" y2="14" stroke="{color}" stroke-width="6" stroke-linecap="round"/>'
            f'<line x1="{xa}" y1="14" x2="{w - 8}" y2="14" stroke="#C3C8D6" stroke-width="6" stroke-linecap="round"/>{ticks}'
            f'<circle cx="{xa}" cy="14" r="10" fill="#fff" stroke="{C["ink"]}" stroke-width="3"/><circle cx="{xa}" cy="14" r="4" fill="{color}"/>{lab}</svg>')


def c_cover(w, h, title, by, color, ts=12):
    return (f'<div style="width:{w}px;height:{h}px;border-radius:4px 8px 8px 4px;background:#fff;flex:none;position:relative;overflow:hidden;'
            f'box-shadow:0 6px 14px -8px rgba(0,0,0,.45),inset 0 0 0 1px {C["line"]}">'
            f'<div style="position:absolute;left:0;right:0;top:{h * .18}px;height:{max(6, h * .08):.0f}px;background:{color}"></div>'
            f'<div style="position:absolute;left:8px;right:8px;top:{h * .34}px;font-family:Mukta Malar;font-weight:800;font-size:{ts}px;line-height:1.15;color:{C["ink"]}">{title}</div>'
            f'<div style="position:absolute;left:8px;right:8px;bottom:8px;font-family:Mukta Malar;font-size:{max(8, ts * .7):.0f}px;color:{C["mute"]}">{by}</div></div>')


def c_shelf():
    c = C
    return f'''<div class="phone" style="background:{c['ground']};color:{c['ink']}">
  <div style="background:{c['night']}">{sb('#fff')}
    <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 18px 16px;color:#fff">
      <span style="font-family:Mukta Malar;font-weight:800;font-size:25px">Story Heart</span><span style="display:flex;gap:18px"><span class="ms">search</span><span class="ms">add</span></span></div></div>
  <div class="scroll" style="padding:14px 16px 0">
    <div style="background:#fff;border-radius:16px;padding:14px 14px 10px;box-shadow:0 10px 24px -18px rgba(20,26,46,.6)">
      <div style="display:flex;gap:12px;align-items:flex-start">
        {c_cover(70, 102, 'பொன்னியின் செல்வன்', 'கல்கி', c['scarlet'], 9)}
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px">
          <span style="display:flex;gap:6px;align-items:center;font-size:13px;font-weight:700;color:{c['scarlet']}"><span style="width:18px;height:6px;border-radius:3px;background:{c['scarlet']}"></span>Reading</span>
          <span style="font-weight:800;font-size:19px;line-height:1.2">பொன்னியின் செல்வன்</span>
          <span style="font-size:13px;color:{c['mute']}">Part 1 · next stop: Chapter 24</span>
          <span style="font-size:30px;font-weight:800;line-height:1">41%</span></div>
        <span class="ms f" style="color:{c['scarlet']};font-size:44px">play_circle</span></div>
      <div style="margin-top:10px">{c_line(12, 5, c['scarlet'], 316, labels=[(0, 'Ch 1'), (5, 'Ch 23'), (11, 'Ch 57')])}</div></div>
    <div style="background:#fff;border-radius:16px;padding:12px 14px 6px;margin-top:12px;box-shadow:0 10px 24px -18px rgba(20,26,46,.6)">
      <div style="display:flex;align-items:center;gap:10px"><span class="ms" style="color:{c['cobalt']}">headphones</span>
        <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:15px">The Adventures of Sherlock Holmes</div><div style="font-size:13px;color:{c['mute']}">Audiobook · story 7 of 12 · 1.25×</div></div></div>
      <div style="margin-top:6px">{c_line(12, 6, c['cobalt'], 316)}</div></div>
    <div style="display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid {c['line']}">
      <span style="width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 0 0 3px {c['amber']}"></span>
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:15px">New episode · Kadhai Neram</div><div style="font-size:13px;color:{c['mute']}">Ep. 48 · 32 min</div></div>
      <span class="ms" style="color:{c['mute']}">download</span></div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;padding:12px 4px 8px"><span style="font-weight:800;font-size:18px">Want to read</span><span style="font-size:13px;color:{c['cobalt']};font-weight:700">See all 12</span></div>
    <div style="display:flex;gap:12px">
      {c_cover(74, 108, 'சிவகாமியின் சபதம்', 'கல்கி', c['green'], 9)}{c_cover(74, 108, 'Pride and Prejudice', 'Jane Austen', c['cobalt'], 11)}
      {c_cover(74, 108, 'சிலப்பதி காரம்', 'இளங்கோ', c['amber'], 9)}{c_cover(74, 108, 'The Jungle Book', 'Rudyard Kipling', c['scarlet'], 11)}</div>
  </div>
  {nav('Shelf', c['night'], c['mute'], '#DCE3F6')}{gest(c['ink'])}</div>'''


def c_book():
    c = C
    seg = f"<span style='width:6px;height:30px;background:{c['green']}'></span>"
    parts = ''.join(
        f'<div style="display:flex;gap:12px;align-items:flex-start"><div style="display:flex;flex-direction:column;align-items:center;width:20px">'
        f'<span style="width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 3px {c["green"]}"></span>'
        f'{"" if i == 3 else seg}</div>'
        f'<div style="font-size:14px;line-height:1.2;padding-top:0"><b>{n}</b><div style="font-size:12px;color:{c["mute"]}">Part {i + 1}</div></div></div>'
        for i, n in enumerate(['பரஞ்சோதி யாத்திரை', 'காஞ்சி முற்றுகை', 'பிக்ஷுவின் காதல்', 'சிதைந்த கனவு']))
    return f'''<div class="phone" style="background:{c['ground']};color:{c['ink']}">
  <div style="background:{c['night']};color:#fff">{sb('#fff')}<div style="display:flex;justify-content:space-between;padding:10px 16px 14px"><span class="ms">arrow_back</span><span style="display:flex;gap:18px"><span class="ms">favorite</span><span class="ms">more_vert</span></span></div></div>
  <div class="scroll" style="padding:18px 20px 0;display:flex;flex-direction:column;gap:12px">
    <div style="display:flex;gap:16px">{c_cover(104, 152, 'சிவகாமியின் சபதம்', 'கல்கி', c['green'], 12)}
      <div style="display:flex;flex-direction:column;gap:6px;padding-top:4px"><div style="font-weight:800;font-size:22px;line-height:1.2">சிவகாமியின் சபதம்</div>
        <div style="font-size:14px;color:{c['mute']}">Sivagamiyin Sabatham<br>Kalki · 4 parts</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:12px;margin-top:4px"><span style="padding:4px 9px;border-radius:12px;background:#E3F3EA;color:#16703F;font-weight:700">Free · nationalised</span><span style="padding:4px 9px;border-radius:12px;background:#E4EAF8;color:{c['cobalt']};font-weight:700">Tamil Wikisource</span></div></div></div>
    <div style="display:flex;border-radius:22px;border:1px solid #CBD0DD;overflow:hidden;font-size:14px;font-weight:700">
      <span style="flex:1;text-align:center;padding:9px 0;background:#E3F3EA;color:#16703F;display:flex;gap:4px;justify-content:center;align-items:center"><span class="ms" style="font-size:18px">check</span>Want to read</span>
      <span style="flex:1;text-align:center;padding:9px 0;border-left:1px solid #CBD0DD;color:{c['mute']}">Reading</span><span style="flex:1;text-align:center;padding:9px 0;border-left:1px solid #CBD0DD;color:{c['mute']}">Read</span></div>
    <div style="display:flex;gap:10px"><span style="flex:1.3;background:{c['night']};color:#fff;border-radius:22px;padding:12px 0;text-align:center;font-weight:700;font-size:15px;display:flex;gap:6px;justify-content:center;align-items:center"><span class="ms" style="font-size:20px">menu_book</span>Read</span>
      <span style="flex:1;border:1px solid #CBD0DD;border-radius:22px;padding:12px 0;text-align:center;font-weight:700;font-size:15px;display:flex;gap:6px;justify-content:center;align-items:center"><span class="ms" style="font-size:20px">record_voice_over</span>Listen</span>
      <span style="width:46px;border:1px solid #CBD0DD;border-radius:22px;display:flex;align-items:center;justify-content:center"><span class="ms">download</span></span></div>
    <div style="font-weight:800;font-size:16px;margin-top:4px">The line</div>
    <div style="display:flex;flex-direction:column">{parts}</div>
  </div>{gest(c['ink'])}</div>'''


def c_reader():
    c = C
    prog = (f'<div style="display:flex;justify-content:space-between;font-size:12px;color:{c["mute"]};margin-bottom:2px"><span>Chapter 1 · page 3 of 14</span><span>next stop: Chapter 2</span></div>'
            + c_line(14, 2, c['scarlet'], 324))
    return reader(dict(bg='#FFFFFF', ink=c['ink'], mute=c['mute'], line=c['line']), c['scarlet'], c['night'], '#FCE1E1', 'Mukta Malar', prog)


cboard = board('C. Reading line',
               'A metro map of your reading. Each book, audiobook and show is a coloured line, its chapters are stations, '
               'and you are the ring on it: the next stop is always in view. Porcelain white with a night-blue bar.',
               [('Night', C['night']), ('Scarlet', C['scarlet']), ('Cobalt', C['cobalt']), ('Amber', C['amber']), ('Green', C['green']), ('Porcelain', C['ground'])],
               c_shelf() + c_book() + c_reader(),
               '<span><b>Type:</b> Mukta Malar throughout (Tamil and English, a clear signage sans), Noto Serif Tamil in the reader.</span>'
               '<span><b>Risk:</b> the most diagram-like; books get plain coloured covers, so it is less warm and bookish than A or B.</span>',
               '#E9ECF3', 'Mukta+Malar:wght@400;500;700;800&family=Noto+Serif+Tamil:wght@400;500', 'body{font-family:"Mukta Malar",sans-serif}', C['ink'])

for name, html in {'a-endpapers.html': a, 'b-name-label.html': b, 'c-reading-line.html': cboard}.items():
    with open(name, 'w', encoding='utf-8') as f:
        f.write(html)
    print('wrote', name)
