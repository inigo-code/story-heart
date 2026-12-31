// The page inside the reader's WebView (an iframe in the web preview). foliate-js lays the book out; this file only
// talks to the app: it takes the book's bytes, the look and where to go, and reports where the reader is, taps on the
// page's three zones, and the lines the reader selects. Built into src/reader/page.ts by scripts/make-reader.mjs.

import '../vendor/foliate-js/view.js'
import { compare } from '../vendor/foliate-js/epubcfi.js'
import { Overlayer } from '../vendor/foliate-js/overlayer.js'
import { isComicName, liveComic, openComic, pageCFI, pageOfCFI, pictureOf, Strip } from './comic.js'
import { Pages, TONES } from './comicPages.js'
import { isDocument, makeDocument } from './documents.js'

/** @param {Record<string, unknown>} msg */
const post = (msg) => {
    const s = JSON.stringify(msg)
    // @ts-ignore: set by react-native-webview
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s)
    else window.parent.postMessage({ storyHeart: s }, '*')
}

/** @type {any} */
let view = null
/** The comic open (its pages, how it reads), and what shows it: its pages (Pages) or one long strip (Strip). */
let comic = null
let strip = null
let look = null
let fontCSS = ''
// The fonts come packed into their rules (the page can't reach the app's files). They're unpacked once, here, for every
// chapter to point at: read again with each chapter's styles, they held up its first frame, and a picture book's every page.
const unpacked = (css) => css.replace(/url\(data:(font\/ttf);base64,([^)]+)\)/g, (whole, type, data) => {
    try {
        return `url(${URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type }))})`
    } catch {
        return whole
    }
})
let parts = []
let lastSelection = ''
/** The book open is one of the library's picture books, whose pictures run from edge to edge. */
let pictureBook = false
/** The book's bookmarks (CFIs), from the app, to say whether the page in view holds one. */
let marks = []
let lastDetail = null
/** The book's highlights, from the app: CFI to colour. */
let highlights = new Map()
/** When a tap last landed on a highlight, so the same tap doesn't also turn the page or bring the controls. */
let highlightTapAt = 0
/** Search in the book: the newest search's number, and the one running (a newer one waits for it to stop). */
let searchToken = 0
let searchRun = Promise.resolve()
/** Past this many places a search stops: a word that common needs more words with it. */
const SEARCH_MAX = 500
/** Read aloud: whether it's on, so a page turned by the reader starts it from the new page. */
let aloudOn = false

const FAMILIES = {
    serif: "'Story Serif', 'Story Tamil Serif', Georgia, serif",
    sans: "'Story Sans Tamil', system-ui, Roboto, sans-serif",
    clear: "'Story Clear', 'Story Sans Tamil', system-ui, sans-serif",
    classic: "'Story Classic', 'Story Tamil Serif', Georgia, serif",
    novel: "'Story Novel', 'Story Tamil Serif', Georgia, serif",
    slab: "'Story Slab', 'Story Tamil Serif', Georgia, serif",
    malar: "'Story Malar', 'Story Sans Tamil', sans-serif",
}

// The page's own CSS, laid over the book's. Publisher's styles stay, except colours, the family and the size.
const css = (l) => `
${fontCSS}
@namespace epub "http://www.idpf.org/2007/ops";
html {
    color-scheme: ${l.dark ? 'dark' : 'light'};
    background: ${l.bg} !important;
    color: ${l.fg} !important;
    font-size: ${l.size}px !important;
    -webkit-text-size-adjust: none;
}
body {
    background: transparent !important;
    color: inherit !important;
    font-family: ${FAMILIES[l.family] ?? FAMILIES.serif} !important;
}
body *:not(code):not(pre):not(kbd):not(samp) {
    font-family: inherit !important;
}
body * { color: inherit !important; background-color: transparent !important; border-color: ${l.line} !important; }
p, li, blockquote, dd, div {
    line-height: ${l.leading} !important;
    text-align: ${l.justify ? 'justify' : 'start'};
    -webkit-hyphens: auto;
    hyphens: auto;
    widows: 2;
    orphans: 2;
}
:lang(ta), :lang(ta) * {
    line-height: ${(l.leading * 1.3).toFixed(2)} !important;
    -webkit-hyphens: manual;
    hyphens: manual;
    /* Tamil has no italic: never slant or embolden it by machine. */
    font-synthesis: none;
}
/* List numbers stay inside their own page, even at large sizes ("12." is wide). */
ol, ul { padding-inline-start: 2.4em !important; }
/* Wikisource's poems are indented in em, which at large sizes leaves half a line; keep it small. */
.poem { margin-inline-start: min(1.5em, 24px) !important; margin-inline-end: 0 !important; }
[align="center"] { text-align: center; }
a:link, a:visited { color: inherit !important; text-decoration-color: ${l.accent}; }
/* Gutenberg gives many pictures a box of a fixed width, wider than a phone: their captions ran off the page. */
:is(div, p, figure, span, table, blockquote)[style*="width"] { max-width: 100% !important; }
img, svg { ${l.dark ? 'filter: brightness(0.86);' : ''} }
/* A picture book's page (tools/library/make_picturebooks.py): the picture and its words stand together in the screen's
   height, a little above the middle, at any type size; what doesn't fit runs on to the next page. */
body.picture-page {
    display: flex;
    flex-direction: column;
    min-height: ${l.flow === 'scrolled' ? '0' : `calc(100vh - ${2 * (l.margin ?? 40) + 2}px)`};
}
body.picture-page::before { content: ''; flex: 1 0 0px; }
body.picture-page::after { content: ''; flex: 1.8 0 0px; }
/* Until fitPage has measured it (a frame), the page isn't shown: nothing moves under the reader's eyes. */
body.picture-page:not([data-fit]) { visibility: hidden; }
/* A note card keeps the tint its book gives it (every other ground is the reader's). */
body.picture-page.card .words { background-color: var(--card) !important; }
body.picture-page :is(p, h1, h2, div) { -webkit-hyphens: manual; hyphens: manual; }
body.picture-page :is(p, h1, h2):lang(ta) { line-height: ${(l.leading * 1.12).toFixed(2)} !important; }
pre { white-space: pre-wrap !important; }
::selection { background: ${l.select}; }
::highlight(story-aloud) { background-color: ${l.select}; color: inherit; }
aside[epub|type~="endnote"], aside[epub|type~="footnote"], aside[epub|type~="note"], aside[epub|type~="rearnote"] {
    display: none;
}
`

const applyLook = () => {
    if (!view || !look) return
    document.documentElement.style.background = look.bg
    document.body.style.background = look.bg // The page starts white; a comic shows it round its pages.
    document.documentElement.style.setProperty('--overlayer-highlight-opacity', String(look.highlightOpacity ?? 0.4))
    document.documentElement.style.setProperty('--overlayer-highlight-blend-mode', look.highlightBlend ?? 'multiply')
    const r = view.renderer
    r.setAttribute('flow', look.flow === 'scrolled' ? 'scrolled' : 'paginated')
    r.setAttribute('margin', `${look.margin ?? 40}px`)
    r.setAttribute('gap', pictureBook ? '0%' : `${look.gap ?? 6}%`)
    // A picture book's next page is drawn before it's turned to, so its picture slides in with it.
    r.toggleAttribute('ahead', pictureBook)
    r.setAttribute('max-inline-size', '720px')
    r.setAttribute('max-column-count', '1')
    // A page slides over when turned (a tap, a volume key, a swipe let go), unless the phone asks for less motion.
    r.toggleAttribute('animated', !matchMedia('(prefers-reduced-motion: reduce)').matches)
    r.setStyles?.(css(look))
    if (pictureBook) requestAnimationFrame(fitPages)
}

// A picture book's page is kept whole: where the words would run over, the picture gives way to them, then the type, each
// a little. A page with more words than that keeps its picture full and runs on to the next. A small drawing says how much
// of the page's width it may take (`data-most`), so it isn't blown up.
const fitPage = (doc) => {
    const body = doc?.body
    const win = doc?.defaultView
    if (!win || !body?.classList.contains('picture-page')) return
    const figure = body.querySelector('figure')
    const img = figure?.querySelector('img')
    const said = body.querySelector('.words')
    const most = Number(figure?.dataset.most) || 1
    // The title is set as large as keeps its longest word whole.
    const title = body.querySelector('h1')
    if (title) {
        title.style.setProperty('overflow-wrap', 'normal', 'important')
        for (const size of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) {
            title.style.setProperty('zoom', String(size))
            if (title.scrollWidth <= title.clientWidth + 1) break
        }
        title.style.removeProperty('overflow-wrap')
    }
    const set = (width, type) => {
        figure?.style.setProperty('width', `${Math.floor(width * 100)}%`)
        figure?.classList.toggle('in', width < 1)
        if (type < 1) said?.style.setProperty('zoom', String(type))
        else said?.style.removeProperty('zoom')
    }
    set(most, 1)
    const ready = img?.naturalWidth && look.flow !== 'scrolled'
    if (ready && said) {
        const room = win.innerHeight - 2 * (look.margin ?? 40) - 4
        const full = (body.clientWidth * img.naturalHeight) / img.naturalWidth
        const wordsHigh = () => [...said.getClientRects()].reduce((n, r) => n + r.height, 0) + parseFloat(win.getComputedStyle(said).marginTop)
        let done = false
        for (const [type, least] of [[1, 0.74], [0.94, 0.66], [0.88, 0.56]]) {
            set(1, type)
            const width = Math.min(most, (room - wordsHigh()) / full)
            if (width < least * most) continue
            set(width > 0.97 ? 1 : width, type)
            done = true
            break
        }
        if (!done) set(most, 1)
    } else if (ready) set(Math.min(most, (win.innerHeight - 2 * (look.margin ?? 40) - 4) / ((body.clientWidth * img.naturalHeight) / img.naturalWidth)), 1)
    body.dataset.fit = ''
}
const fitPages = () => {
    for (const { doc } of view?.renderer?.getContents?.() ?? []) fitPage(doc)
}
// At the first frame it's laid out, so a turned page is never blank, then once more if its type or picture came later.
const fitSoon = (doc) => {
    if (!doc?.body?.classList.contains('picture-page')) return
    requestAnimationFrame(() => {
        fitPage(doc)
        const img = doc.querySelector('figure img')
        const late = doc.fonts?.status === 'loading' || (img && !img.complete)
        // Unpacked now even when it came in time: a page drawn ahead should have no work left when it's turned to.
        const ready = Promise.all([doc.fonts?.ready, img?.decode().catch(() => {})])
        if (late) ready.then(() => requestAnimationFrame(() => fitPage(doc)))
    })
}
window.addEventListener('resize', () => requestAnimationFrame(fitPages))

// A story told in numbered parts ("I. A Scandal in Bohemia", with I, II and III under it): the page says which story's
// part it is, and the contents "Part II" under the story's name. A bare number anywhere else is a chapter's (look.ts).
const BARE = /^([IVXLCDM]+|\d+)\.?$/
const NUMBERED = /^([IVXLCDM]+|\d+)\.\s+(?=\S)/
const nameParts = (items, parent = '') => {
    for (const item of items ?? []) {
        const label = (item.label ?? '').trim()
        if (BARE.test(label) && NUMBERED.test(parent)) {
            const part = label.replace(/\.$/, '')
            item.short = `Part ${part}`
            item.label = `${parent.replace(NUMBERED, '')} · ${part}`
        }
        nameParts(item.subitems, label)
    }
}

// Some illustrated books (Pride and Prejudice among them) name a chapter in the contents by the picture over it: "He rode
// a black horse. CHAPTER III." among plain "CHAPTER IV."s. The picture's words go when most are plain and the number is
// the next one, so a part's or a volume's name before a chapter stays.
const CHAPTER = /^(.*?)\s*\b(chapter)\s*([ivxlcdm]+|\d+)(\.?)$/i
const roman = (s) => /^\d+$/.test(s) ? +s : [...s.toLowerCase()].reduce((n, c, i, all) => {
    const v = (x) => ({ i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 })[x] ?? 0
    return n + (v(c) < v(all[i + 1]) ? -v(c) : v(c))
}, 0)
const plainChapters = (toc) => {
    const all = []
    const walk = (items) => { for (const item of items ?? []) { all.push(item); walk(item.subitems) } }
    walk(toc)
    const found = all.map((item) => [item, CHAPTER.exec((item.label ?? '').replace(/\s+/g, ' ').trim())]).filter(([, m]) => m)
    if (found.filter(([, m]) => !m[1]).length < Math.max(3, found.length / 4)) return
    let last = 0
    for (const [item, m] of found) {
        const n = roman(m[3])
        if (m[1] && n > 1 && n === last + 1 && !/\b(book|part|volume|vol|act)\b/i.test(m[1])) item.label = `${m[2]} ${m[3]}${m[4]}`
        last = n
    }
}

const flatten = (items, depth = 0, out = []) => {
    for (const item of items ?? []) {
        out.push({ label: (item.short ?? item.label ?? '').trim(), full: item.short ? item.label : undefined, href: item.href, depth })
        if (item.subitems?.length) flatten(item.subitems, depth + 1, out)
    }
    return out
}

const decode = (b64) => {
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return bytes
}

// The book, from its parts. The browser unpacks each one itself, far faster than a loop here does for a book full of
// photographs, and the parts are never joined into one long string.
const bookOf = async (all, name) => {
    const bytes = await Promise.all(all.map((b64) => fetch(`data:application/octet-stream;base64,${b64}`).then((r) => r.arrayBuffer()).catch(() => decode(b64))))
    return new File(bytes, name)
}

// Taps on the left third turn back, the right third forward (the other way in a right-to-left book), the middle shows the controls. A tap that ends a
// selection, or lands on a link, is left alone.
const onTap = (doc, e) => {
    if (e.defaultPrevented || e.target?.closest?.('a[href]')) return
    const sel = doc.getSelection()
    if (sel && !sel.isCollapsed) return
    const frame = doc.defaultView?.frameElement
    // A comic's page is drawn at its own size and scaled to fit, so the tap's place in it is scaled the same way.
    const box = frame?.getBoundingClientRect()
    const scale = box && frame.offsetWidth ? box.width / frame.offsetWidth : 1
    const x = (box?.left ?? 0) + e.clientX * scale
    const w = window.innerWidth
    const at = Date.now()
    // A tap on a highlight opens it instead (foliate's overlayer hears the same click, in either order).
    setTimeout(() => {
        if (highlightTapAt >= at - 50) return
        if (x < w * 0.3) view.goLeft()
        else if (x > w * 0.7) view.goRight()
        else post({ type: 'tap' })
    }, 0)
}

/** Draw the app's highlights afresh: those gone are wiped, new or recoloured ones drawn. */
const setHighlights = async (list) => {
    const next = new Map(list.map((h) => [h.cfi, h.color]))
    const old = highlights
    highlights = next
    if (!view?.book) return
    for (const cfi of old.keys()) if (!next.has(cfi)) await view.deleteAnnotation({ value: cfi }).catch(() => {})
    for (const [cfi, color] of next) if (old.get(cfi) !== color) await view.addAnnotation({ value: cfi }).catch(() => {})
}

// The word at a point, or the nearest one on its line within a few letters: a long press that lands on a space or a
// comma still means the word beside it.
const wordNear = (doc, x, y) => {
    const at = doc.caretRangeFromPoint?.(x, y)
    const node = at?.startContainer
    if (!node || node.nodeType !== 3) return null
    const text = node.data
    const offset = at.startOffset
    const lang = doc.documentElement.lang || undefined
    let best = null
    for (const s of new Intl.Segmenter(lang, { granularity: 'word' }).segment(text)) {
        if (!s.isWordLike) continue
        const end = s.index + s.segment.length
        const gap = offset < s.index ? s.index - offset : offset > end ? offset - end : 0
        if (gap <= 2 && (!best || gap < best.gap)) best = { start: s.index, end, gap }
        if (s.index > offset + 2) break
    }
    if (!best) return null
    const range = doc.createRange()
    range.setStart(node, best.start)
    range.setEnd(node, best.end)
    return range
}

// Two fingers spread or pinched change the type size, as in the reading apps: the app shows the size as they move and
// sets it when they lift. Only in books whose text flows (a comic zooms its picture instead).
const spread = (t) => Math.hypot(t[0].screenX - t[1].screenX, t[0].screenY - t[1].screenY)
const listenForPinch = (doc) => {
    let pinch = null
    doc.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2 && view?.renderer?.setStyles) pinch = { from: spread(e.touches) || 1, scale: 1 }
    }, { passive: true })
    doc.addEventListener('touchmove', (e) => {
        if (!pinch || e.touches.length !== 2) return
        e.preventDefault()
        const scale = spread(e.touches) / pinch.from
        if (Math.abs(scale - pinch.scale) < 0.03) return
        pinch.scale = scale
        post({ type: 'pinch', scale, done: false })
    }, { passive: false })
    const end = (e) => {
        if (!pinch || e.touches.length >= 2) return
        post({ type: 'pinch', scale: pinch.scale, done: true })
        pinch = null
    }
    doc.addEventListener('touchend', end)
    doc.addEventListener('touchcancel', end)
}

const onLoad = ({ detail: { doc, index } }) => {
    doc.addEventListener('click', (e) => onTap(doc, e))
    listenForPinch(doc)
    fitSoon(doc)
    // A long press selects the word under the finger, but one that lands between words selects nothing (the browser
    // leaves an invisible caret). Then it takes the nearest word, so a press a little off still works.
    doc.addEventListener('contextmenu', (e) => {
        if (e.target?.closest?.('a[href]')) return
        const { clientX: x, clientY: y } = e
        setTimeout(() => {
            const sel = doc.getSelection()
            if (!sel || !sel.isCollapsed) return
            const word = wordNear(doc, x, y)
            if (!word) return
            sel.removeAllRanges()
            sel.addRange(word)
        }, 80)
    })
    let timer = 0
    doc.addEventListener('selectionchange', () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
            const sel = doc.getSelection()
            const text = sel && !sel.isCollapsed ? sel.toString().replace(/\s+/g, ' ').trim() : ''
            if (text === lastSelection) return
            lastSelection = text
            let cfi = ''
            try {
                if (text) cfi = view.getCFI(index, sel.getRangeAt(0))
            } catch {
                cfi = ''
            }
            post({ type: 'selection', text: text.slice(0, 2000), cfi })
        }, 350)
    })
}

const excerptOf = (range) => {
    try {
        return range?.toString().replace(/\s+/g, ' ').trim().slice(0, 140) ?? ''
    } catch {
        return ''
    }
}

/** The bookmark whose place lies on the page in view (from its first character up to the next page's), if any. */
const markOnPage = (detail) => {
    if (!marks.length || !detail?.cfi) return null
    let end = null
    try {
        const r = detail.range.cloneRange()
        r.collapse(false)
        end = view.getCFI(detail.section?.current ?? 0, r)
    } catch {
        end = null
    }
    return marks.find((m) => {
        try {
            return compare(m, detail.cfi) >= 0 && (end ? compare(m, end) <= 0 : compare(m, detail.cfi) === 0)
        } catch {
            return m === detail.cfi
        }
    }) ?? null
}

// The next place shown was jumped to (Contents, the place bar, a search result, a note's link), not turned to: the app
// doesn't take a jump into the notes at the back for having read the book.
let jumped = false
const wasJump = () => {
    const was = jumped
    jumped = false
    return was
}

const onRelocate = ({ detail }) => {
    lastDetail = detail
    post({
        type: 'relocate',
        jumped: wasJump(),
        cfi: detail.cfi,
        fraction: detail.fraction ?? 0,
        chapter: detail.tocItem?.label?.trim() ?? '',
        location: detail.location ?? null,
        section: detail.section ?? null,
        // Minutes left, from foliate's estimate of characters (1,600 a minute); the app scales it by the reader's pace.
        left: detail.time ? { section: detail.time.section, total: detail.time.total } : null,
        // The page's first words, for a bookmark.
        excerpt: excerptOf(detail.range),
        marked: markOnPage(detail),
    })
}

/**
 * Find a word or phrase through the whole book, chapter by chapter, reporting each chapter's places as it goes
 * ('searching' with how far it got, 'found' with a chapter's places, 'searched' at the end). Case and accents are
 * ignored. foliate outlines every place on the page, in the page's ink, until the search is cleared.
 */
const search = async (id, query) => {
    const token = ++searchToken
    await searchRun
    if (token !== searchToken || !view?.book) return
    let finish = () => {}
    searchRun = new Promise((r) => (finish = r))
    try {
        view.clearSearch()
        const q = String(query ?? '').replace(/\s+/g, ' ').trim()
        if (!q) return
        let count = 0
        let more = false
        const drawOptions = { color: look?.fg ?? '#888', width: 1.5, radius: 3 }
        for await (const r of view.search({ query: q, drawOptions })) {
            if (token !== searchToken || r === 'done') break
            if (r.progress != null) {
                post({ type: 'searching', id, progress: r.progress })
                continue
            }
            if (!r.subitems) continue
            const items = r.subitems.slice(0, SEARCH_MAX - count).map(({ cfi, excerpt }) => ({
                cfi, pre: excerpt.pre, match: excerpt.match, post: excerpt.post,
            }))
            count += items.length
            post({ type: 'found', id, label: r.label?.trim() ?? '', items })
            if (count >= SEARCH_MAX) {
                more = true
                break
            }
        }
        if (token === searchToken) post({ type: 'searched', id, more })
    } finally {
        finish()
    }
}

const clearSearch = async () => {
    searchToken++
    await searchRun
    view?.clearSearch()
}

/**
 * Read aloud. foliate splits the chapter into blocks and each block into sentences, marked; the app's voice speaks
 * the sentences ('aloud' with the block's sentences and their marks), says each one as it starts ('aloud-mark': it is
 * lit and the page turns to it), and asks for the next block ('aloud-next'). At a chapter's end the next chapter opens.
 */
const sentencesOf = (ssml) => {
    if (!ssml) return []
    const doc = new DOMParser().parseFromString(ssml, 'application/xml')
    const out = []
    let cur = { mark: null, text: '' }
    const walk = (node) => {
        for (const n of node.childNodes) {
            if (n.nodeType === 3) cur.text += n.nodeValue
            else if (n.nodeType === 1) {
                if (n.localName === 'mark') {
                    if (cur.text.trim()) out.push(cur)
                    cur = { mark: n.getAttribute('name'), text: '' }
                } else if (n.localName === 'break') cur.text += ' '
                else walk(n)
            }
        }
    }
    walk(doc.documentElement)
    if (cur.text.trim()) out.push(cur)
    return out.map((x) => ({ mark: x.mark, text: x.text.replace(/\s+/g, ' ').trim() }))
}

const lightAloud = (range) => {
    try {
        const win = range.startContainer.ownerDocument.defaultView
        win.CSS.highlights.set('story-aloud', new win.Highlight(range))
    } catch {
        // An older WebView reads without the light.
    }
    // Turned to as a place, not a selection: foliate selects a 'selection' anchor, and the app would take the spoken
    // sentence for the reader's own pick (Highlight up, the read-aloud bar hidden).
    view.renderer.scrollToAnchor(range)
}

const unlightAloud = () => {
    for (const { doc } of view?.renderer?.getContents?.() ?? []) {
        try {
            doc.defaultView.CSS.highlights.delete('story-aloud')
        } catch {
            // Nothing lit.
        }
    }
}

const ttsReady = async () => {
    await view.initTTS('sentence', lightAloud)
    return view.tts
}

/** Speak on from here: the page in view (or where it was paused), then block after block. */
const aloudFrom = async (how) => {
    if (!view) return
    aloudOn = true
    const tts = await ttsReady()
    let ssml = null
    if (how === 'resume') ssml = tts.resume()
    else {
        const range = lastDetail?.range
        ssml = range ? tts.from(range) : tts.start()
    }
    return sendBlock(ssml)
}

const sendBlock = async (ssml) => {
    let items = sentencesOf(ssml)
    // A block with nothing to say (an image, a rule): on to the next one.
    for (let i = 0; !items.length && ssml && i < 50; i++) {
        ssml = view.tts.next()
        items = sentencesOf(ssml)
    }
    if (items.length) return post({ type: 'aloud', items, lang: view.tts.doc?.documentElement?.lang || view.book?.metadata?.language?.[0] || '' })
    // The chapter's end: the next chapter, or the book's end.
    const { index } = view.renderer.getContents()[0] ?? {}
    if (index == null || index + 1 >= view.book.sections.length) {
        aloudOn = false
        unlightAloud()
        return post({ type: 'aloud-end' })
    }
    await view.renderer.nextSection()
    const tts = await ttsReady()
    return sendBlock(tts.start())
}

/** A text from the book's metadata, which may be a string, a name, a list or a map of languages. */
const textOf = (x) =>
    typeof x === 'string' ? x
    : Array.isArray(x) ? x.map(textOf).filter(Boolean).join(', ')
    : x?.name ? textOf(x.name)
    : x && typeof x === 'object' ? textOf(Object.values(x)[0])
    : ''

/** The book's cover, small, as a JPEG data URL (for the reader's own books, which come without one). */
const coverOf = async (book) => {
    try {
        const blob = await book.getCover?.()
        if (!blob) return null
        const bmp = await createImageBitmap(blob)
        const w = Math.min(360, bmp.width)
        const h = Math.round((bmp.height / bmp.width) * w)
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        c.getContext('2d').drawImage(bmp, 0, 0, w, h)
        return c.toDataURL('image/jpeg', 0.82)
    } catch {
        return null
    }
}

/** A fresh foliate view, listened to, in place of the last one (or of a comic's strip). */
const newView = () => {
    strip?.close()
    strip = null
    view?.close()
    view?.remove()
    view = document.createElement('foliate-view')
    document.body.append(view)
    view.addEventListener('load', onLoad)
    view.addEventListener('relocate', onRelocate)
    // Highlights: drawn as each section's overlay is made, in the colour the app gave; a tap on one opens it.
    view.addEventListener('create-overlay', () => {
        for (const cfi of highlights.keys()) view.addAnnotation({ value: cfi }).catch(() => {})
    })
    view.addEventListener('draw-annotation', ({ detail: { draw, annotation } }) => {
        const color = highlights.get(annotation.value)
        if (color) draw(Overlayer.highlight, { color })
    })
    view.addEventListener('show-annotation', ({ detail: { value } }) => {
        if (!highlights.has(value)) return
        highlightTapAt = Date.now()
        post({ type: 'highlight', cfi: value })
    })
    view.addEventListener('link', () => { jumped = true })
    // Everything stays in the app: links out of the book go nowhere.
    view.addEventListener('external-link', (e) => e.preventDefault())
    return view
}

/** Where a comic's strip is, said as foliate says it for a page. */
const onStripPlace = ({ index, fraction, total }) => {
    const cfi = pageCFI(index)
    lastDetail = null
    post({ type: 'relocate', jumped: wasJump(), cfi, fraction, chapter: '', location: null, section: { current: index, total }, left: null, excerpt: '', marked: marks.includes(cfi) ? cfi : null })
}

/** How the reader likes every comic shown: { fit, trim, panels, two, tone }. */
let comicLook = {}
let thumbsWanted = []
let thumbsBusy = false

/** Show the open comic from page `index`: as a strip, or as pages (left to right or right to left). */
const showComic = async (index) => {
    view?.close()
    view?.remove()
    view = null
    strip?.close()
    const told = {
        loader: comic.loader,
        files: comic.files,
        onPlace: onStripPlace,
        onTap: () => post({ type: 'tap' }),
        onHold: (page) => post({ type: 'hold', page }),
        onEnd: () => post({ type: 'end' }),
        onCover: (on) => post({ type: 'covered', on }),
        onComing: (on) => post({ type: 'coming', on }),
    }
    strip = comic.strip ? new Strip(told) : new Pages({ ...told, how: { ...comicLook, dir: comic.dir }, inset: look?.margin ?? 40 })
    strip.box.style.filter = TONES[comicLook.tone] ?? ''
    await strip.start(index)
}

/** Small pictures of the pages asked for, one at a time. A new asking replaces what was still waiting. */
const sendThumbs = async (list) => {
    thumbsWanted = [...list]
    if (thumbsBusy) return
    thumbsBusy = true
    while (comic && thumbsWanted.length) {
        const page = thumbsWanted.shift()
        // One still on its way is drawn when it's here, and holds up none of the others.
        const { loader, files } = comic
        if (loader.coming?.(files[page])) {
            void loader.loadBlob(files[page]).then(() => comic?.loader === loader && sendThumbs([...thumbsWanted, page]))
            continue
        }
        try {
            post({ type: 'thumb', page, ...(await pictureOf(comic.loader, comic.files[page], 260, 0.72)) })
        } catch {
            // A page that can't be drawn keeps its number.
        }
        // A breath between two, so a page turned meanwhile stays smooth.
        await new Promise((r) => setTimeout(r, 8))
    }
    thumbsBusy = false
}

/** The page the comic is on now. */
const comicPage = () => strip?.here().index ?? 0

/** Pages that came before the comic was opened. */
const early = new Map()

async function open({ name, bytes, cfi, meta, comic: chosen, comicLook: liked, count }) {
    try {
        const all = parts
        parts = []
        const file = count ? null : bytes ? new File([bytes], name) : await bookOf(all, name)
        comic = null
        let book
        if (count) {
            // A comic whose pages are still coming (the commands 'page' and 'panels' bring them).
            comicLook = liked ?? {}
            comic = liveComic(count, chosen)
            for (const [i, blob] of early) comic.put(i, blob)
            early.clear()
            await showComic(pageOfCFI(cfi) ?? 0)
            book = comic.makeBook(comic.dir)
        } else if (isComicName(name)) {
            comicLook = liked ?? {}
            comic = await openComic(file, name, chosen)
            await showComic(pageOfCFI(cfi) ?? 0)
            book = comic.makeBook(comic.dir)
        } else {
            await newView().open(isDocument(name) ? await makeDocument(file) : file)
            plainChapters(view.book.toc)
            nameParts(view.book.toc)
            pictureBook = String(view.book.metadata?.identifier ?? '').startsWith('story-heart:pb-')
            applyLook()
            await view.init({ lastLocation: cfi || null, showTextStart: !cfi })
            book = view.book
        }
        post({
            type: 'opened',
            title: book.metadata?.title ?? '',
            dir: book.dir ?? 'ltr',
            toc: comic ? [] : flatten(book.toc),
            marks: comic ? [] : (view.getSectionFractions?.() ?? []),
            comic: !!comic || book.rendition?.layout === 'pre-paginated',
            comicDir: comic?.dir,
            comicStrip: comic?.strip,
        })
        // The reader's own books learn their title, author, language and cover from the file.
        if (meta) {
            const md = book.metadata ?? {}
            post({ type: 'meta', title: textOf(md.title), author: textOf(md.author ?? md.creator), lang: textOf(md.language), cover: await coverOf(book) })
        }
    } catch (err) {
        post({ type: 'error', what: 'open', detail: String(err?.message ?? err).slice(0, 200) })
    }
}

const receive = async (cmd) => {
    try {
        switch (cmd.cmd) {
            case 'part':
                return void parts.push(cmd.s)
            case 'fonts':
                fontCSS = unpacked(cmd.css ?? parts.join(''))
                parts = []
                return applyLook()
            case 'look':
                look = cmd.look
                document.documentElement.style.background = look.bg
                document.body.style.background = look.bg // The page starts white; a comic shows it round its pages.
                strip?.paint?.()
                return applyLook()
            case 'open':
                return await open(cmd)
            case 'page': {
                const blob = new Blob([decode(cmd.data)])
                return void (comic?.put ? comic.put(cmd.page, blob) : early.set(cmd.page, blob))
            }
            case 'panels':
                comic?.putPanels?.(JSON.parse(new TextDecoder().decode(decode(cmd.data))))
                return void strip?.studyAgain?.()
            case 'go':
                jumped = true
                if (strip) return strip.goTo(pageOfCFI(cmd.target) ?? Math.max(0, comic.files.indexOf(cmd.target)))
                return await view?.goTo(cmd.target)
            case 'fraction':
                jumped = true
                if (strip) return strip.goToFraction(cmd.value)
                return await view?.goToFraction(cmd.value)
            case 'next':
                return strip ? strip.next() : await view?.next()
            case 'prev':
                return strip ? strip.prev() : await view?.prev()
            case 'comic': {
                // The reader chose how this comic reads: from the page they're on.
                if (!comic) return
                const at = comicPage()
                const was = comic.strip
                if (cmd.dir === 'ltr' || cmd.dir === 'rtl') comic.dir = cmd.dir
                if (typeof cmd.strip === 'boolean') comic.strip = cmd.strip
                if (cmd.look) comicLook = cmd.look
                if (was || comic.strip) {
                    if (was !== comic.strip) await showComic(at)
                } else await strip.change({ ...comicLook, dir: comic.dir })
                strip.box.style.filter = TONES[comicLook.tone] ?? ''
                return post({ type: 'comic', dir: comic.dir, strip: comic.strip })
            }
            case 'thumbs':
                return void sendThumbs(cmd.pages ?? [])
            case 'picture':
                if (!comic) return
                return post({ type: 'picture', page: cmd.page, ...(await pictureOf(comic.loader, comic.files[cmd.page], 1600, 0.9, cmd.credit)) })
            case 'marks':
                marks = cmd.marks ?? []
                if (strip) {
                    const cfi = pageCFI(strip.here().index)
                    return post({ type: 'marked', cfi: marks.includes(cfi) ? cfi : null })
                }
                return post({ type: 'marked', cfi: markOnPage(lastDetail) })
            case 'highlights':
                return await setHighlights(cmd.list ?? [])
            case 'search':
                return await search(cmd.id, cmd.query)
            case 'clear-search':
                return await clearSearch()
            case 'aloud':
                return await aloudFrom(cmd.how)
            case 'aloud-mark':
                return view?.tts?.setMark(cmd.mark)
            case 'aloud-next':
                if (!aloudOn || !view?.tts) return
                return await sendBlock(view.tts.next())
            // A paragraph back (or the chapter's first, from its first) and a paragraph on.
            case 'aloud-back':
                if (!aloudOn || !view?.tts) return
                return await sendBlock(view.tts.prev() ?? view.tts.start())
            case 'aloud-skip':
                if (!aloudOn || !view?.tts) return
                return await sendBlock(view.tts.next())
            case 'aloud-stop':
                aloudOn = false
                return unlightAloud()
            case 'deselect':
                lastSelection = ''
                return view?.deselect()
        }
    } catch (err) {
        post({ type: 'error', what: cmd.cmd, detail: String(err?.message ?? err).slice(0, 200) })
    }
}

// The app sends commands as JSON, and large strings (the book, the fonts) in parts first.
// @ts-ignore
window.storyHeart = {
    receive: (json) => receive(typeof json === 'string' ? JSON.parse(json) : json),
    part: (s) => void parts.push(s),
}
window.addEventListener('message', (e) => {
    const cmd = e.data?.storyHeartCmd
    if (cmd) receive(cmd)
})
document.addEventListener('keydown', (e) => {
    const page = strip ?? view
    if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowUp') page?.prev()
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === 'ArrowDown' || e.key === ' ') page?.next()
})
post({ type: 'ready' })
