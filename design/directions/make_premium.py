# Story Heart, stage 3, round 2: look A (Endpapers) taken to a premium finish.
#   python make_premium.py   writes a-endpapers-premium.html here (Shelf, a book page, the reader, the listening player)
# English covers are Standard Ebooks' (released to the public domain), linked from their site for this mock-up.
# Tamil books have no covers, so Story Heart prints one: a fine two-colour block print with a title plate.
# All content is demonstration data.

SE = 'https://standardebooks.org/images/covers/'
COVERS = {
    'sherlock': SE + 'arthur-conan-doyle_the-adventures-of-sherlock-holmes/a8e833d443c0db97e1e05312725bbf2a406f0df8/cover@2x.jpg',
    'pride': SE + 'jane-austen_pride-and-prejudice/495dd49502f1fd5609a27a16f5af2f0a387accb4/cover@2x.jpg',
    'jungle': SE + 'rudyard-kipling_the-jungle-book/4d3d870b2c7a93b6d2fdb83776d22b4451cde89b/cover@2x.jpg',
    'gitanjali': SE + 'rabindranath-tagore_gitanjali/337bdd3d8aaf8d3700e9bfc1b9eb354fe56d718f/cover@2x.jpg',
}

K = dict(ink='#17192B', ink2='#4B4E64', mute='#7C7F92', hair='#E7E6E1', ground='#FAF9F6', card='#FFFFFF',
         ind='#24307C', ind_soft='#ECEEF8', mad='#A9303A', mad_soft='#F6E9E6', tur='#E2A11B', tur_soft='#FBEFD3',
         leaf='#2C6C4D')

OPENING = ("ஆதி அந்தமில்லாத கால வெள்ளத்தில் கற்பனை ஓடத்தில் ஏறி, நம்முடன் சிறிது நேரம் பிரயாணம் செய்யுமாறு "
           "நேயர்களை அழைக்கிறோம்.")
NEXT = ("விநாடிக்கு ஒரு நூற்றாண்டு வீதம் எளிதில் கடந்து, இன்றைக்குத் தொள்ளாயிரத்து எண்பது ஆண்டுகளுக்கு முந்திய "
        "காலத்துக்குச் செல்வோமாக.")
NEXT2 = ("தொண்டை நாட்டுக்கும் சோழ நாட்டுக்கும் இடையில் உள்ள திருமுனைப்பாடி நாட்டின் தென்பகுதியில், தில்லைச் சிற்றம்பலத்துக்கு "
         "மேற்கே இரண்டு காததூரத்தில், அலை கடல் போன்ற ஓர் ஏரி விரிந்து பரந்து கிடக்கிறது.")
YEAR = [320, 410, 180, 520, 610, 240, 90, 450, 700, 380, 560, 0]

# A lotus in a 24 box, placed twice per 48 tile (a half-drop repeat, as real block prints are cut).
LOTUS = ('<path d="M12 3C14.6 6.4 14.6 10.2 12 14C9.4 10.2 9.4 6.4 12 3Z"/>'
         '<path d="M12 14C8.2 13.2 5.6 10.4 4.8 6.6C8.2 7.6 10.8 10 12 14Z"/>'
         '<path d="M12 14C15.8 13.2 18.4 10.4 19.2 6.6C15.8 7.6 13.2 10 12 14Z"/>'
         '<path d="M6 16.5Q12 19.6 18 16.5" fill="none" stroke-width="1.4" stroke-linecap="round"/>')


def block_print(pid, ground, ink, dot, scale=1.0):
    t = 48 * scale
    g = f'<g fill="{ink}" stroke="{ink}">{LOTUS}<circle cx="12" cy="21.5" r="1.3" fill="{dot}" stroke="none"/></g>'
    return (f'<pattern id="{pid}" width="{t}" height="{t}" patternUnits="userSpaceOnUse">'
            f'<rect width="{t}" height="{t}" fill="{ground}"/>'
            f'<g transform="scale({scale})">{g}<g transform="translate(24 24)">{g}</g>'
            f'<g fill="{dot}"><circle cx="24" cy="0" r="1"/><circle cx="0" cy="24" r="1"/><circle cx="24" cy="48" r="1"/><circle cx="48" cy="24" r="1"/></g></g></pattern>')


GRAIN = ('<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/>'
         '<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .09 0"/></filter>')


def printed_cover(w, h, title, by, ground, ink, dot, pid, ts):
    """Story Heart's own cover for a book that has none."""
    pw, ph = w * .86, h * .36
    px, py = (w - pw) / 2, h * .32
    return (f'<div class="book" style="width:{w}px;height:{h}px"><svg width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<defs>{block_print(pid, ground, ink, dot, max(.42, w / 260))}{GRAIN}</defs>'
            f'<rect width="{w}" height="{h}" fill="url(#{pid})"/><rect width="{w}" height="{h}" filter="url(#grain)"/>'
            f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" fill="#FFFDF9"/>'
            f'<rect x="{px + 3}" y="{py + 3}" width="{pw - 6}" height="{ph - 6}" fill="none" stroke="{ground}" stroke-width=".8"/>'
            f'<rect x="{px + 5}" y="{py + 5}" width="{pw - 10}" height="{ph - 10}" fill="none" stroke="{ground}" stroke-width=".4"/>'
            f'<foreignObject x="{px + 6}" y="{py + 6}" width="{pw - 12}" height="{ph - 12}"><div xmlns="http://www.w3.org/1999/xhtml" class="plate">'
            f'<div style="font-family:\'Noto Serif Tamil\';font-weight:600;font-size:{ts}px;line-height:1.25;color:{K["ink"]}">{title}</div>'
            f'<div style="width:{pw * .22:.0f}px;height:1px;background:{ground};margin:{ts * .35:.0f}px auto"></div>'
            f'<div style="font-family:\'Noto Sans Tamil\';font-size:{max(6.5, ts * .52):.1f}px;letter-spacing:.06em;color:{K["ink2"]}">{by}</div></div></foreignObject>'
            f'</svg></div>')


def real_cover(w, h, key, alt):
    return f'<div class="book" style="width:{w}px;height:{h}px"><img src="{COVERS[key]}" alt="{alt}" width="{w}" height="{h}"></div>'


CSS = f'''
*{{box-sizing:border-box;margin:0;padding:0}}
:root{{--serif:"Source Serif 4","Noto Serif Tamil",Georgia,serif;--sans:"Figtree","Noto Sans Tamil",system-ui,sans-serif}}
body{{width:1660px;height:1120px;overflow:hidden;font-family:var(--sans);color:{K['ink']};-webkit-font-smoothing:antialiased}}
.ms{{font-family:"Material Symbols Rounded";font-weight:400;font-style:normal;font-size:24px;line-height:1;display:inline-block;white-space:nowrap;
  font-feature-settings:"liga";font-variation-settings:"FILL" 0,"wght" 400,"opsz" 24}}
.ms.f{{font-variation-settings:"FILL" 1,"wght" 400,"opsz" 24}}
.board{{width:1660px;height:1120px;padding:48px 56px;background:#EEEDE8;display:flex;flex-direction:column;gap:26px}}
.head{{display:flex;justify-content:space-between;align-items:flex-end;gap:48px}}
.head h1{{font-family:var(--serif);font-weight:600;font-size:38px;letter-spacing:-.01em;line-height:1.1}}
.head p{{font-size:17px;line-height:1.55;color:{K['ink2']};max-width:760px;margin-top:10px}}
.chips{{display:flex;gap:8px}}
.chip{{display:flex;align-items:center;gap:8px;font-size:12.5px;padding:6px 12px 6px 6px;border-radius:999px;background:#fff;color:{K['ink2']}}}
.chip i{{width:20px;height:20px;border-radius:50%;display:block;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}}
.phones{{display:flex;gap:40px;justify-content:center}}
.phone{{width:360px;height:780px;border-radius:44px;overflow:hidden;position:relative;display:flex;flex-direction:column;background:{K['ground']};
  box-shadow:0 0 0 10px #111216,0 0 0 11px #3a3b40,0 40px 70px -30px rgba(20,22,40,.55)}}
.sb{{height:34px;flex:none;display:flex;justify-content:space-between;align-items:center;padding:4px 26px 0;font-size:13.5px;font-weight:600}}
.sb .ms{{font-size:15px}}
.gest{{height:24px;flex:none;display:flex;justify-content:center;align-items:center}}.gest i{{width:108px;height:4px;border-radius:4px;background:{K['ink']};opacity:.85}}
.book{{position:relative;flex:none;border-radius:2px 5px 5px 2px;overflow:hidden;
  box-shadow:0 1px 1px rgba(23,25,43,.10),0 6px 10px -4px rgba(23,25,43,.22),0 18px 28px -14px rgba(23,25,43,.35)}}
.book img,.book svg{{display:block;object-fit:cover}}
.book::after{{content:"";position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(90deg,rgba(0,0,0,.28) 0,rgba(255,255,255,.22) 2.2%,rgba(255,255,255,0) 6%,rgba(0,0,0,.05) 8%,rgba(0,0,0,0) 12%),
  linear-gradient(180deg,rgba(255,255,255,.08),rgba(0,0,0,.06))}}
.plate{{height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}}
.nav{{height:80px;flex:none;display:flex;justify-content:space-around;align-items:center;background:{K['ground']};border-top:1px solid {K['hair']}}}
.nav div{{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;font-weight:600;color:{K['mute']};width:64px}}
.nav .pill{{width:60px;height:32px;border-radius:16px;display:flex;align-items:center;justify-content:center}}
.nav .on{{color:{K['ind']}}}.nav .on .pill{{background:{K['ind_soft']}}}
.btn{{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:44px;padding:0 20px;border-radius:22px;font-weight:600;font-size:15px}}
.btn .ms{{font-size:20px}}
.fill{{background:{K['ind']};color:#fff}}.tonal{{background:{K['ind_soft']};color:{K['ind']}}}
.h2{{font-family:var(--serif);font-weight:600;font-size:20px;letter-spacing:-.005em}}
.meta{{font-size:13px;color:{K['ink2']}}}
.icon-btn{{width:40px;height:40px;border-radius:20px;display:flex;align-items:center;justify-content:center}}
.foot{{display:flex;gap:48px;font-size:14.5px;line-height:1.55;color:{K['ink2']}}}.foot b{{color:{K['ink']};font-weight:600}}
'''


def sb(color=K['ink']):
    return (f'<div class="sb" style="color:{color}"><span>10:24</span><span><span class="ms f">signal_cellular_alt</span> '
            '<span class="ms f">wifi</span> <span class="ms f">battery_full</span></span></div>')


def nav():
    items = [('auto_stories', 'Shelf'), ('local_library', 'Library'), ('podcasts', 'Podcasts'), ('format_quote', 'Quotes'), ('person', 'You')]
    return '<div class="nav">' + ''.join(
        f'<div class="{"on" if i == 0 else ""}"><span class="pill"><span class="ms{" f" if i == 0 else ""}">{ic}</span></span>{lb}</div>'
        for i, (ic, lb) in enumerate(items)) + '</div>'


def shelf():
    dots = ''.join(
        f'<div style="display:flex;flex-direction:column;align-items:center;gap:7px;width:16px">'
        f'<div style="height:22px;display:flex;align-items:center"><span style="display:block;width:{5 + m / 700 * 15:.1f}px;height:{5 + m / 700 * 15:.1f}px;border-radius:50%;'
        f'background:{K["ind"] if m else "transparent"};{"" if m else "box-shadow:inset 0 0 0 1.5px #C9CCE0"}"></span></div>'
        f'<span style="font-size:10px;font-weight:600;color:{K["mute"]}">{"JFMAMJJASOND"[i]}</span></div>' for i, m in enumerate(YEAR))
    return f'''<div class="phone">{sb()}
  <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 22px 14px">
    <span style="font-family:var(--serif);font-weight:600;font-size:32px;letter-spacing:-.015em">Shelf</span>
    <span style="display:flex;gap:4px;align-items:center"><span class="icon-btn"><span class="ms">search</span></span>
      <span class="icon-btn" style="color:{K['ind']}"><span class="ms f" style="font-size:30px">account_circle</span></span></span></div>
  <div style="flex:1;overflow:hidden;padding:0 18px;display:flex;flex-direction:column;gap:14px">
    <div style="background:{K['mad_soft']};border-radius:22px;padding:16px;display:flex;gap:16px;align-items:stretch">
      {printed_cover(100, 150, 'பொன்னியின் செல்வன்', 'கல்கி', K['mad'], '#C65A61', K['tur'], 'c1', 8.6)}
      <div style="flex:1;min-width:0;display:flex;flex-direction:column">
        <div style="font-family:var(--serif);font-weight:600;font-size:19px;line-height:1.35">பொன்னியின் செல்வன்</div>
        <div class="meta" style="margin-top:3px">Kalki · Part 1</div>
        <div style="margin-top:auto">
          <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:12.5px;color:{K['ink2']}"><span>Chapter 23 of 57</span><span style="font-weight:700;color:{K['ink']}">41%</span></div>
          <div style="height:3px;border-radius:2px;background:rgba(169,48,58,.16);margin:7px 0 12px"><div style="width:41%;height:3px;border-radius:2px;background:{K['mad']}"></div></div>
          <span class="btn fill" style="height:40px;padding:0 18px;font-size:14px"><span class="ms" style="font-size:18px">menu_book</span>Continue</span></div></div></div>
    <div style="background:{K['card']};border-radius:18px;padding:10px 12px 10px 10px;display:flex;gap:12px;align-items:center;position:relative;overflow:hidden;box-shadow:0 1px 2px rgba(23,25,43,.06),0 8px 20px -14px rgba(23,25,43,.35)">
      <div class="book" style="width:46px;height:46px;border-radius:8px"><img src="{COVERS['sherlock']}" alt="" width="46" height="46" style="object-fit:cover;object-position:center 20%"></div>
      <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">The Adventures of Sherlock Holmes</div>
        <div style="font-size:12.5px;color:{K['ink2']};margin-top:2px">A Scandal in Bohemia · 18 min left</div></div>
      <span style="width:40px;height:40px;border-radius:20px;background:{K['ind']};color:#fff;display:flex;align-items:center;justify-content:center;flex:none"><span class="ms f">play_arrow</span></span>
      <div style="position:absolute;left:0;right:0;bottom:0;height:2px;background:{K['hair']}"><div style="width:62%;height:2px;background:{K['ind']}"></div></div></div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:4px"><span class="h2">Want to read</span><span style="font-size:13.5px;font-weight:600;color:{K['ind']}">See all</span></div>
    <div style="display:flex;gap:14px;margin-right:-18px">
      {real_cover(90, 135, 'pride', 'Pride and Prejudice')}
      {printed_cover(90, 135, 'சிவகாமியின் சபதம்', 'கல்கி', K['ind'], '#5560A6', K['tur'], 'c2', 7.8)}
      {real_cover(90, 135, 'gitanjali', 'Gitanjali')}
      {real_cover(90, 135, 'jungle', 'The Jungle Book')}</div>
    <div style="background:{K['ind_soft']};border-radius:20px;padding:14px 16px 12px;margin-top:2px">
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <div style="font-family:var(--serif);font-weight:600;font-size:26px;line-height:1;color:{K['ind']}">18<span style="font-size:15px;color:{K['ink2']};font-weight:500"> of 30 books in 2026</span></div>
        <span style="font-size:12.5px;font-weight:600;color:{K['ink2']}">12 to go</span></div>
      <div style="display:flex;justify-content:space-between;margin-top:10px">{dots}</div></div>
  </div>{nav()}<div class="gest"><i></i></div></div>'''


def book():
    return f'''<div class="phone">
  <div style="position:absolute;left:0;right:0;top:0;height:330px;-webkit-mask-image:linear-gradient(180deg,#000 55%,transparent);mask-image:linear-gradient(180deg,#000 55%,transparent)">
    <svg width="360" height="330"><defs>{block_print('hero', K['ind'], '#3A4790', K['tur'], .9)}{GRAIN}</defs><rect width="360" height="330" fill="url(#hero)"/><rect width="360" height="330" filter="url(#grain)"/></svg></div>
  <div style="position:relative;display:flex;flex-direction:column;height:100%">{sb('#fff')}
    <div style="display:flex;justify-content:space-between;padding:6px 16px">
      <span class="icon-btn" style="background:#fff;color:{K['ink']}"><span class="ms">arrow_back</span></span>
      <span style="display:flex;gap:10px"><span class="icon-btn" style="background:#fff;color:{K['ink']}"><span class="ms">favorite</span></span><span class="icon-btn" style="background:#fff;color:{K['ink']}"><span class="ms">more_vert</span></span></span></div>
    <div style="display:flex;justify-content:center;margin-top:10px">{printed_cover(146, 219, 'சிவகாமியின் சபதம்', 'கல்கி', K['mad'], '#C65A61', K['tur'], 'c3', 13.5)}</div>
    <div style="padding:20px 24px 0;text-align:center">
      <div style="font-family:var(--serif);font-weight:600;font-size:25px;line-height:1.3">சிவகாமியின் சபதம்</div>
      <div style="font-family:var(--serif);font-style:italic;font-size:15.5px;color:{K['ink2']};margin-top:3px">Sivagamiyin Sabatham</div>
      <div style="font-size:14px;font-weight:600;color:{K['ind']};margin-top:6px">Kalki</div></div>
    <div style="display:flex;margin:18px 22px 0;padding:12px 0;border-top:1px solid {K['hair']};border-bottom:1px solid {K['hair']}">
      <div style="flex:1;text-align:center"><div style="font-weight:700;font-size:15px">4</div><div style="font-size:11.5px;color:{K['mute']};margin-top:2px">parts</div></div>
      <div style="flex:1;text-align:center;border-left:1px solid {K['hair']}"><div style="font-weight:700;font-size:15px">Tamil</div><div style="font-size:11.5px;color:{K['mute']};margin-top:2px">language</div></div>
      <div style="flex:1;text-align:center;border-left:1px solid {K['hair']}"><div style="font-weight:700;font-size:15px;color:{K['leaf']}">Free</div><div style="font-size:11.5px;color:{K['mute']};margin-top:2px">nationalised</div></div></div>
    <p style="margin:14px 24px 0;font-size:14.5px;line-height:1.6;color:{K['ink2']}">A historical novel of the Pallava kingdom, in the time of Mahendravarman and Narasimhavarman.</p>
    <div style="margin:10px 24px 0;display:flex;align-items:center;gap:6px;font-size:13px;color:{K['mute']}"><span class="ms" style="font-size:16px">public</span>Tamil Wikisource</div>
    <div style="margin-top:auto;background:{K['ground']};border-top:1px solid {K['hair']};padding:12px 16px 4px;display:flex;gap:10px;align-items:center">
      <span class="icon-btn" style="border:1px solid #D6D7E0;width:44px;height:44px;border-radius:22px;color:{K['ind']}"><span class="ms">bookmark_add</span></span>
      <span class="btn tonal" style="flex:1"><span class="ms">headphones</span>Listen</span>
      <span class="btn fill" style="flex:1.25"><span class="ms">menu_book</span>Read</span></div>
    <div class="gest"><i></i></div></div></div>'''


def reader():
    return f'''<div class="phone" style="background:#FFFFFF">{sb()}
  <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 14px 0;color:{K['mute']}">
    <span class="icon-btn"><span class="ms">arrow_back</span></span>
    <span style="font-size:12.5px;font-weight:600;letter-spacing:.01em">பொன்னியின் செல்வன்</span>
    <span style="display:flex"><span class="icon-btn"><span class="ms">headphones</span></span><span class="icon-btn"><span class="ms">text_fields</span></span></span></div>
  <div style="flex:1;overflow:hidden;padding:26px 28px 0">
    <div style="font-size:12px;font-weight:600;color:{K['mad']};letter-spacing:.04em">அத்தியாயம் 1</div>
    <div style="font-family:'Noto Serif Tamil';font-weight:600;font-size:27px;line-height:1.35;margin:6px 0 18px">ஆடித் திருநாள்</div>
    <p style="font-family:'Noto Serif Tamil';font-size:17.5px;line-height:1.95;color:#222433">{OPENING}
      <span style="background:{K['tur_soft']};box-shadow:0 0 0 2px {K['tur_soft']};border-radius:2px">{NEXT}</span></p>
    <p style="font-family:'Noto Serif Tamil';font-size:17.5px;line-height:1.95;color:#222433;margin-top:14px">{NEXT2}</p></div>
  <div style="position:absolute;left:16px;right:16px;bottom:74px;background:{K['ink']};color:#fff;border-radius:12px;padding:12px 14px 12px 16px;display:flex;align-items:center;gap:10px;box-shadow:0 10px 24px -10px rgba(0,0,0,.5)">
    <span class="ms" style="font-size:20px;color:{K['tur']}">format_quote</span><span style="flex:1;font-size:14px">Saved to Quotes</span><span style="font-size:14px;font-weight:700;color:#C9CEF5">Undo</span></div>
  <div style="padding:12px 28px 6px;background:#fff">
    <div style="height:2px;border-radius:1px;background:{K['hair']}"><div style="width:21%;height:2px;border-radius:1px;background:{K['ink']}"></div></div>
    <div style="display:flex;justify-content:space-between;font-size:11.5px;color:{K['mute']};margin-top:8px"><span>Page 3 of 14</span><span>11 min left in chapter</span></div></div>
  <div class="gest"><i></i></div></div>'''


def player():
    return f'''<div class="phone" style="background:linear-gradient(180deg,#EFD5D1 0%,#F6E6E3 38%,{K['ground']} 78%)">{sb()}
  <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 14px 0">
    <span class="icon-btn"><span class="ms">keyboard_arrow_down</span></span>
    <span style="text-align:center;font-size:12.5px;line-height:1.3;color:{K['ink2']}"><b style="color:{K['ink']};font-weight:600">Read aloud</b><br>Your phone's Tamil voice</span>
    <span class="icon-btn"><span class="ms">more_vert</span></span></div>
  <div style="display:flex;justify-content:center;margin-top:22px">{printed_cover(224, 336, 'பொன்னியின் செல்வன்', 'கல்கி', K['mad'], '#C65A61', K['tur'], 'c4', 19)}</div>
  <div style="padding:26px 28px 0;display:flex;justify-content:space-between;align-items:flex-end">
    <div><div style="font-family:var(--serif);font-weight:600;font-size:22px;line-height:1.3">பொன்னியின் செல்வன்</div>
      <div class="meta" style="margin-top:3px">Part 1 · Chapter 23 of 57</div></div>
    <span class="ms" style="color:{K['mad']};margin-bottom:4px">bookmark</span></div>
  <div style="padding:18px 28px 0">
    <div style="height:4px;border-radius:2px;background:rgba(23,25,43,.12);position:relative"><div style="width:36%;height:4px;border-radius:2px;background:{K['ink']}"></div>
      <span style="position:absolute;left:36%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:{K['ink']}"></span></div>
    <div style="display:flex;justify-content:space-between;font-size:12px;color:{K['ink2']};margin-top:8px;font-variant-numeric:tabular-nums"><span>7:42</span><span>−13:51</span></div></div>
  <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 34px 0">
    <span class="ms" style="font-size:30px">skip_previous</span><span class="ms" style="font-size:32px">replay_10</span>
    <span style="width:74px;height:74px;border-radius:37px;background:{K['ind']};color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 12px 24px -10px rgba(36,48,124,.6)"><span class="ms f" style="font-size:40px">pause</span></span>
    <span class="ms" style="font-size:32px">forward_30</span><span class="ms" style="font-size:30px">skip_next</span></div>
  <div style="margin-top:auto;display:flex;justify-content:space-around;padding:0 18px 10px;font-size:12px;font-weight:600;color:{K['ink2']}">
    <span style="display:flex;flex-direction:column;align-items:center;gap:4px"><span style="font-size:17px;font-weight:700;color:{K['ink']};height:24px;line-height:24px">1.0×</span>Speed</span>
    <span style="display:flex;flex-direction:column;align-items:center;gap:4px"><span class="ms">bedtime</span>Sleep</span>
    <span style="display:flex;flex-direction:column;align-items:center;gap:4px"><span class="ms">format_list_bulleted</span>Chapters</span>
    <span style="display:flex;flex-direction:column;align-items:center;gap:4px"><span class="ms">article</span>Text</span></div>
  <div class="gest"><i></i></div></div>'''


fonts = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Noto+Sans+Tamil:wght@400;500;600;700'
         '&family=Noto+Serif+Tamil:wght@400;500;600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,500;0,8..60,600;1,8..60,400'
         '&family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0..1,0&display=block" rel="stylesheet">')
chips = ''.join(f'<span class="chip"><i style="background:{v}"></i>{k}</span>' for k, v in
                [('Indigo', K['ind']), ('Madder', K['mad']), ('Turmeric', K['tur']), ('Page', K['ground']), ('Ink', K['ink'])])
html = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Story Heart, Endpapers</title>{fonts}<style>{CSS}</style></head><body>
<div class="board">
  <div class="head"><div><h1>A. Endpapers, made premium</h1>
    <p>Real covers, room to breathe and one indigo. The block print lives only where it means something: on the covers Story Heart prints for Tamil books that have none, and as the endpaper you see when you open a book.</p></div>
    <div class="chips">{chips}</div></div>
  <div class="phones">{shelf()}{book()}{reader()}{player()}</div>
  <div class="foot"><span><b>Type:</b> Source Serif and Noto Serif Tamil for titles and reading, Figtree and Noto Sans Tamil for the interface.</span>
    <span><b>Colour:</b> each book's own colour tints its card and its player, the way Spotify takes colour from the cover art.</span>
    <span><b>Covers:</b> English covers are Standard Ebooks' public-domain art.</span></div>
</div></body></html>'''
with open('a-endpapers-premium.html', 'w', encoding='utf-8') as f:
    f.write(html)
print('wrote a-endpapers-premium.html')
