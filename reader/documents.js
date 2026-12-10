// Story Heart's documents: plain text, Markdown, web pages, Word (DOCX), OpenDocument (ODT) and RTF files, each turned
// into a simple book for foliate-js (PLAN.md section 3: "one reader serves them all"). Each becomes clean HTML: no
// scripts, forms, frames or images from the internet, cut into sections at its headings so the contents, search,
// highlights and read-aloud work as they do in an EPUB.

import { Readability } from '@mozilla/readability'

const DOCS = /\.(txt|text|md|markdown|html?|xhtml|docx|odt|rtf)$/i
export const isDocument = (name) => DOCS.test(name)

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/** Text from bytes: UTF-8 (or UTF-16 with its mark), else the Windows Latin page older files use. */
const decode = (buf) => {
    const b = new Uint8Array(buf)
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b)
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b)
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^﻿/, '')
    } catch {
        return new TextDecoder('windows-1252').decode(b)
    }
}

// ---------- Plain text ----------

const CHAPTER = /^\s*((chapter|book|part|canto|act|volume)\b[^\n]{0,60}|[IVXLC]{1,7}\.?|அத்தியாயம்[^\n]{0,40}|பாகம்[^\n]{0,40}|\d{1,3}\.)\s*$/i

const fromText = (text) => {
    const lines = text.replace(/\r\n?/g, '\n').split('\n')
    // Paragraphs are blank-line separated; a file without blank lines has one paragraph a line.
    const blankLines = lines.filter((l) => !l.trim()).length
    const paras = blankLines > lines.length / 20 ? text.replace(/\r\n?/g, '\n').split(/\n\s*\n/) : lines
    return paras
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => (CHAPTER.test(p) && p.length < 80 ? `<h2>${esc(p)}</h2>` : `<p>${esc(p).replace(/\n/g, '<br/>')}</p>`))
        .join('\n')
}

// ---------- Markdown (the common part of it) ----------

const inline = (s) =>
    esc(s)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (_, a, b) => `<strong>${a ?? b}</strong>`)
        .replace(/\*([^*\s][^*]*)\*|\b_([^_]+)_\b/g, (_, a, b) => `<em>${a ?? b}</em>`)
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, (_, t, href) => (href.startsWith('#') ? `<a href="${href}">${t}</a>` : t))

const fromMarkdown = (md) => {
    const out = []
    const lines = md.replace(/\r\n?/g, '\n').split('\n')
    let para = []
    let list = null
    const flush = () => {
        if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`)
        para = []
        if (list) out.push(`</${list}>`)
        list = null
    }
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        if (/^\s*```/.test(line)) {
            flush()
            const code = []
            while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i])
            out.push(`<pre>${esc(code.join('\n'))}</pre>`)
            continue
        }
        const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
        if (h) {
            flush()
            const n = h[1].length
            out.push(`<h${n}>${inline(h[2])}</h${n}>`)
            continue
        }
        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
            flush()
            out.push('<hr/>')
            continue
        }
        const li = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(line)
        if (li) {
            if (para.length) {
                out.push(`<p>${inline(para.join(' '))}</p>`)
                para = []
            }
            const kind = /\d/.test(li[1]) ? 'ol' : 'ul'
            if (list !== kind) {
                if (list) out.push(`</${list}>`)
                out.push(`<${kind}>`)
                list = kind
            }
            out.push(`<li>${inline(li[2])}</li>`)
            continue
        }
        const q = /^\s*>\s?(.*)$/.exec(line)
        if (q) {
            flush()
            out.push(`<blockquote><p>${inline(q[1])}</p></blockquote>`)
            continue
        }
        if (!line.trim()) {
            flush()
            continue
        }
        if (list) {
            out.push(`</${list}>`)
            list = null
        }
        para.push(line.trim())
    }
    flush()
    return out.join('\n')
}

// ---------- Web pages ----------

const DROP = 'script, style, link, meta, iframe, frame, frameset, object, embed, form, input, button, select, textarea, noscript, template, svg foreignObject, base'

/** A document's body, made safe to show: nothing that runs, nothing fetched from the internet, links only within. */
const clean = (doc) => {
    for (const el of doc.querySelectorAll(DROP)) el.remove()
    for (const el of doc.querySelectorAll('*')) {
        for (const a of [...el.attributes]) {
            const n = a.name.toLowerCase()
            if (n.startsWith('on') || n === 'style' || n === 'srcset' || n === 'background') el.removeAttribute(a.name)
            else if ((n === 'src' || n === 'href' || n === 'xlink:href' || n === 'poster') && !/^(#|data:image\/)/i.test(a.value.trim())) {
                if (n === 'href') el.removeAttribute(a.name)
                else el.remove()
            }
        }
    }
    return doc.body?.innerHTML ?? ''
}

// An article saved from the web (Read later, src/lib/articles.ts marks it): only the article, as Instapaper and
// Firefox's Reader View show it, found by Mozilla's Readability (Apache 2.0), with its title, site, writer and date
// at the top.
const ARTICLE = 'meta[name="story-heart-article"]'

/** A page's title without its site's name after it ("… - BBC News", "… | The Guardian"). */
const untail = (title, site) => {
    const t = title.trim()
    const parts = t.split(/\s+[-|–—:]\s+/)
    if (parts.length < 2) return t
    const last = parts[parts.length - 1].toLowerCase()
    const s = (site ?? '').toLowerCase()
    return s && last.length > 2 && (last === s || s.includes(last) || last.includes(s)) ? t.slice(0, t.length - parts[parts.length - 1].length).replace(/\s+[-|–—:]\s*$/, '') : t
}

const fromArticle = (doc) => {
    const meta = doc.querySelector(ARTICLE)
    const saved = meta?.getAttribute('content') ?? ''
    // Text only screen readers hear ("Image caption,"), and what the page hides, isn't the article.
    const copy = doc.cloneNode(true)
    for (const el of copy.querySelectorAll('[hidden], [aria-hidden="true"], .sr-only, .screen-reader-text, [class*="visually-hidden" i], [class*="VisuallyHidden"], [class*="offscreen" i]')) el.remove()
    const a = new Readability(copy, { charThreshold: 300, keepClasses: false }).parse()
    const lang = doc.documentElement.getAttribute('lang') ?? a?.lang ?? ''
    if (!a?.content) return null
    const body = new DOMParser().parseFromString(`<body>${a.content}</body>`, 'text/html')
    // Icons drawn in the page (a heading's link, a share button) aren't the article.
    for (const s of body.querySelectorAll('svg')) {
        const box = (s.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number)
        if (s.closest('a, button') || (box.length === 4 && box[2] <= 64 && box[3] <= 64)) s.remove()
    }
    // Its own first heading is the title again.
    const h1 = body.querySelector('h1')
    if (h1 && [a.title, untail(a.title ?? '', a.siteName ?? '')].some((t) => (t ?? '').trim() === h1.textContent.trim())) h1.remove()
    const site = a.siteName || (doc.querySelector('meta[name="story-heart-site"]')?.getAttribute('content') ?? '')
    const title = untail(a.title ?? '', site)
    const line = [site, a.byline !== site ? a.byline : '', saved].filter(Boolean).map((s) => esc(String(s).trim())).join(' · ')
    // Its lead picture, fetched by the app when it was saved (the page itself fetches nothing).
    const lead = doc.querySelector('meta[name="story-heart-image"]')?.getAttribute('content') ?? ''
    // Not when the article's own pictures came with it and it opens with one (most often the same picture).
    const kept = (n) => n.localName === 'img' && /^data:image\//i.test(n.getAttribute('src') ?? '')
    const opener = [...body.querySelectorAll('p, img')].find((n) => kept(n) || n.textContent.trim().length > 40)
    const shown = (opener && kept(opener)) || [...body.querySelectorAll('img')].some((i) => i.getAttribute('src') === lead)
    const picture = !shown && /^data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+$/i.test(lead) ? `<p class="lead"><img src="${lead}" alt=""/></p>` : ''
    const head = `<h1 class="title">${esc(title)}</h1>${line ? `<p class="byline"><small>${line}</small></p>` : ''}${picture}`
    return { html: head + clean(body), title, author: a.byline ?? a.siteName ?? '', lang }
}

// A Tamil Wikisource book the app put together from Wikisource's pages (src/lib/wikisource.ts): Wikisource's own
// navigation bars, page numbers and hidden data go; the pages' wrappers are opened, so each chapter's heading stands at
// the top and the book is cut there; and a chapter's printed heading goes when it only repeats the chapter's name.
const WIKISOURCE = 'meta[name="story-heart-wikisource"]'
const WS_NOISE = '#toc, .toc, .ws-noexport, .noprint, .mw-editsection, .ws-pagenum, .pagenum, .searchaux, .headertemplate, #headerContainer, .wst-dhr, .mw-empty-elt, [style*="display:none"], [style*="display: none"]'
const fromWikisource = (doc) => {
    for (const el of doc.querySelectorAll(WS_NOISE)) el.remove()
    for (const el of [...doc.querySelectorAll('.mw-parser-output, .prp-pages-output')].reverse()) el.replaceWith(...el.childNodes)
    const norm = (s) => s.replace(/[\u200b\ufeff\u00a0\s]+/g, ' ').trim()
    for (const h of doc.body.querySelectorAll(':scope > h2')) {
        const name = norm(h.textContent)
        let n = h.nextElementSibling
        while (n && n.localName !== 'h2' && !norm(n.textContent) && !n.querySelector('img')) {
            const empty = n
            n = n.nextElementSibling
            empty.remove()
        }
        const first = n && n.localName !== 'h2' ? norm(n.textContent) : ''
        if (first && first.length < 160 && (first === name || first.endsWith(name) || name.endsWith(first))) n.remove()
    }
    const title = doc.querySelector('title')?.textContent?.trim() ?? ''
    const author = doc.querySelector('meta[name="author" i]')?.getAttribute('content')?.trim() ?? ''
    return { html: clean(doc), title, author, lang: 'ta' }
}

const fromHTML = (text) => {
    const doc = new DOMParser().parseFromString(text, 'text/html')
    if (doc.querySelector(WIKISOURCE)) return fromWikisource(doc)
    if (doc.querySelector(ARTICLE)) {
        try {
            const got = fromArticle(doc)
            if (got) return got
        } catch {
            // Read as the whole page instead.
        }
    }
    const title = doc.querySelector('title')?.textContent?.trim() ?? ''
    const author = doc.querySelector('meta[name="author" i]')?.getAttribute('content')?.trim() ?? ''
    const lang = doc.documentElement.getAttribute('lang') ?? ''
    return { html: clean(doc), title, author, lang }
}

// ---------- Word (DOCX) and OpenDocument (ODT) ----------

const unzip = async (file) => {
    const { configure, ZipReader, BlobReader, TextWriter, BlobWriter } = await import('../vendor/foliate-js/vendor/zip.js')
    configure({ useWebWorkers: false })
    const entries = await new ZipReader(new BlobReader(file)).getEntries()
    const map = new Map(entries.map((e) => [e.filename, e]))
    return {
        text: (n) => map.get(n)?.getData(new TextWriter()) ?? null,
        dataURL: async (n, type) => {
            const e = map.get(n)
            if (!e) return null
            const blob = await e.getData(new BlobWriter(type))
            return new Promise((resolve) => {
                const r = new FileReader()
                r.onload = () => resolve(r.result)
                r.onerror = () => resolve(null)
                r.readAsDataURL(blob)
            })
        },
    }
}

const xml = (s) => (s ? new DOMParser().parseFromString(s, 'application/xml') : null)
const IMAGE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' }
const imageType = (n) => IMAGE[n.split('.').pop().toLowerCase()]

/** The core properties both formats share (Dublin Core). */
const coreOf = (doc) => {
    const get = (local) => [...(doc?.getElementsByTagName('*') ?? [])].find((e) => e.localName === local)?.textContent?.trim() ?? ''
    return { title: get('title'), author: get('creator') || get('initial-creator'), lang: get('language') }
}

const fromDOCX = async (file) => {
    const z = await unzip(file)
    const doc = xml(await z.text('word/document.xml'))
    if (!doc) throw new Error('not a docx')
    const rels = xml(await z.text('word/_rels/document.xml.rels'))
    const target = new Map([...(rels?.getElementsByTagName('Relationship') ?? [])].map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]))
    const kids = (el, name) => [...el.children].filter((c) => c.localName === name)
    const attr = (el, name) => el?.getAttribute(`w:${name}`) ?? el?.getAttribute(name)
    const find = (el, name) => [...el.getElementsByTagName('*')].find((c) => c.localName === name)

    const run = async (r) => {
        let s = ''
        for (const c of r.children) {
            if (c.localName === 't') s += esc(c.textContent)
            else if (c.localName === 'tab') s += ' '
            else if (c.localName === 'br') s += '<br/>'
            else if (c.localName === 'drawing' || c.localName === 'pict') {
                const blip = find(c, 'blip') ?? find(c, 'imagedata')
                const id = blip?.getAttribute('r:embed') ?? blip?.getAttribute('r:id')
                const t = id && target.get(id)
                const type = t && imageType(t)
                const url = type && (await z.dataURL(`word/${t.replace(/^\/?word\//, '')}`, type))
                if (url) s += `<img src="${url}" alt=""/>`
            }
        }
        const pr = kids(r, 'rPr')[0]
        if (pr && s) {
            if (kids(pr, 'b').length && attr(kids(pr, 'b')[0], 'val') !== '0') s = `<strong>${s}</strong>`
            if (kids(pr, 'i').length && attr(kids(pr, 'i')[0], 'val') !== '0') s = `<em>${s}</em>`
            if (kids(pr, 'u').length && attr(kids(pr, 'u')[0], 'val') !== 'none') s = `<u>${s}</u>`
            const v = attr(kids(pr, 'vertAlign')[0], 'val')
            if (v === 'superscript') s = `<sup>${s}</sup>`
            else if (v === 'subscript') s = `<sub>${s}</sub>`
        }
        return s
    }
    const para = async (p) => {
        let s = ''
        for (const c of p.children) {
            if (c.localName === 'r') s += await run(c)
            else if (c.localName === 'hyperlink' || c.localName === 'ins' || c.localName === 'smartTag') for (const r of kids(c, 'r')) s += await run(r)
        }
        const pr = kids(p, 'pPr')[0]
        const style = (attr(pr && kids(pr, 'pStyle')[0], 'val') ?? '').toLowerCase()
        const level = /^(heading|berschrift|titre|título|titolo)\s*(\d)/.exec(style)?.[2] ?? (style === 'title' ? '1' : style === 'subtitle' ? '2' : null)
        if (level) return s ? `<h${Math.min(6, Number(level))}>${s}</h${Math.min(6, Number(level))}>` : ''
        if (pr && kids(pr, 'numPr').length) return `<li>${s}</li>`
        return s ? `<p>${s}</p>` : ''
    }
    const block = async (el) => {
        if (el.localName === 'p') return para(el)
        if (el.localName === 'tbl') {
            let t = '<table>'
            for (const tr of kids(el, 'tr')) {
                t += '<tr>'
                for (const tc of kids(tr, 'tc')) {
                    let cell = ''
                    for (const c of tc.children) cell += await block(c)
                    t += `<td>${cell}</td>`
                }
                t += '</tr>'
            }
            return t + '</table>'
        }
        if (el.localName === 'sdt') {
            let s = ''
            for (const c of kids(el, 'sdtContent')[0]?.children ?? []) s += await block(c)
            return s
        }
        return ''
    }
    const body = [...doc.getElementsByTagName('*')].find((e) => e.localName === 'body')
    let html = ''
    let inList = false
    for (const el of body?.children ?? []) {
        const b = await block(el)
        if (!b) continue
        // Runs of numbered or bulleted paragraphs become one list.
        const li = b.startsWith('<li>')
        if (li && !inList) html += '<ul>'
        if (!li && inList) html += '</ul>'
        inList = li
        html += b
    }
    if (inList) html += '</ul>'
    return { html, ...coreOf(xml(await z.text('docProps/core.xml'))) }
}

const fromODT = async (file) => {
    const z = await unzip(file)
    const doc = xml(await z.text('content.xml'))
    if (!doc) throw new Error('not an odt')
    const text = [...doc.getElementsByTagName('*')].find((e) => e.localName === 'text' && e.parentElement?.localName === 'body')
    const inlineOf = async (el) => {
        let s = ''
        for (const n of el.childNodes) {
            if (n.nodeType === 3) s += esc(n.textContent)
            else if (n.nodeType !== 1) continue
            else if (n.localName === 's') s += ' '.repeat(Number(n.getAttribute('text:c') ?? 1))
            else if (n.localName === 'tab') s += ' '
            else if (n.localName === 'line-break') s += '<br/>'
            else if (n.localName === 'note') continue
            else if (n.localName === 'frame') {
                const img = [...n.children].find((c) => c.localName === 'image')
                const href = img?.getAttribute('xlink:href')
                const type = href && imageType(href)
                const url = type && (await z.dataURL(href, type))
                if (url) s += `<img src="${url}" alt=""/>`
            } else s += await inlineOf(n)
        }
        return s
    }
    const block = async (el) => {
        switch (el.localName) {
            case 'h': {
                const n = Math.min(6, Number(el.getAttribute('text:outline-level') ?? 1))
                const s = await inlineOf(el)
                return s ? `<h${n}>${s}</h${n}>` : ''
            }
            case 'p': {
                const s = await inlineOf(el)
                return s ? `<p>${s}</p>` : ''
            }
            case 'list': {
                let s = '<ul>'
                for (const item of el.children) {
                    let inner = ''
                    for (const c of item.children) inner += await block(c)
                    s += `<li>${inner.replace(/^<p>([\s\S]*)<\/p>$/, '$1')}</li>`
                }
                return s + '</ul>'
            }
            case 'table': {
                let s = '<table>'
                for (const row of el.getElementsByTagName('*')) {
                    if (row.localName !== 'table-row') continue
                    s += '<tr>'
                    for (const cell of row.children) {
                        if (cell.localName !== 'table-cell') continue
                        let inner = ''
                        for (const c of cell.children) inner += await block(c)
                        s += `<td>${inner}</td>`
                    }
                    s += '</tr>'
                }
                return s + '</table>'
            }
            case 'section': {
                let s = ''
                for (const c of el.children) s += await block(c)
                return s
            }
            default:
                return ''
        }
    }
    let html = ''
    for (const el of text?.children ?? []) html += await block(el)
    return { html, ...coreOf(xml(await z.text('meta.xml'))) }
}

// ---------- RTF ----------

/** The text of an RTF file, its paragraphs, bold and italics; pictures, fonts and the rest are left out. */
const fromRTF = (s) => {
    const SKIP = /^(fonttbl|colortbl|stylesheet|listtable|listoverridetable|revtbl|rsidtbl|generator|pict|object|header|footer|headerl|headerr|footerl|footerr|footnote|xmlnstbl|themedata|colorschememapping|latentstyles|datastore|mmathPr|pgdsctbl|filetbl|nonshppict|bkmkstart|bkmkend|field|fldinst)$/
    let out = ''
    let para = ''
    let title = ''
    let author = ''
    const stack = []
    let state = { skip: false, b: false, i: false, uc: 1, dest: '' }
    let pendingSkip = 0
    const emit = (t) => {
        if (state.skip || !t) return
        if (state.dest === 'title') return void (title += t)
        if (state.dest === 'author') return void (author += t)
        if (state.dest === 'info') return
        let x = esc(t)
        if (state.b) x = `<strong>${x}</strong>`
        if (state.i) x = `<em>${x}</em>`
        para += x
    }
    const endPara = () => {
        const p = para.replace(/<\/strong><strong>|<\/em><em>/g, '').trim()
        if (p) out += `<p>${p}</p>\n`
        para = ''
    }
    for (let i = 0; i < s.length; i++) {
        const c = s[i]
        if (c === '{') {
            stack.push(state)
            state = { ...state }
            continue
        }
        if (c === '}') {
            state = stack.pop() ?? state
            continue
        }
        if (c === '\\') {
            const next = s[i + 1]
            if (next === '\\' || next === '{' || next === '}') {
                if (pendingSkip > 0) pendingSkip--
                else emit(next)
                i++
                continue
            }
            if (next === "'") {
                const code = parseInt(s.substr(i + 2, 2), 16)
                i += 3
                if (pendingSkip > 0) {
                    pendingSkip--
                    continue
                }
                emit(new TextDecoder('windows-1252').decode(new Uint8Array([code])))
                continue
            }
            if (next === '*') {
                state.skip = true
                i++
                continue
            }
            if (next === '~') {
                emit(' ')
                i++
                continue
            }
            if (next === '\n' || next === '\r') {
                endPara()
                i++
                continue
            }
            const m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(s.slice(i + 1, i + 40))
            if (!m) {
                i++
                continue
            }
            i += m[0].length
            const word = m[1]
            const n = m[2] === undefined ? null : Number(m[2])
            if (SKIP.test(word)) state.skip = true
            else if (word === 'info') state.dest = 'info'
            else if (word === 'title') state.dest = 'title'
            else if (word === 'author') state.dest = 'author'
            else if (word === 'par' || word === 'sect' || word === 'page') endPara()
            else if (word === 'line') emit('\n')
            else if (word === 'tab') emit(' ')
            else if (word === 'b') state.b = n !== 0
            else if (word === 'i') state.i = n !== 0
            else if (word === 'plain') {
                state.b = false
                state.i = false
            } else if (word === 'uc') state.uc = n ?? 1
            else if (word === 'u' && n !== null) {
                emit(String.fromCharCode(n < 0 ? n + 65536 : n))
                pendingSkip = state.uc
            } else if (word === 'emdash') emit('—')
            else if (word === 'endash') emit('–')
            else if (word === 'lquote') emit('‘')
            else if (word === 'rquote') emit('’')
            else if (word === 'ldblquote') emit('“')
            else if (word === 'rdblquote') emit('”')
            else if (word === 'bullet') emit('•')
            continue
        }
        if (c === '\r' || c === '\n') continue
        if (pendingSkip > 0) {
            pendingSkip--
            continue
        }
        emit(c)
    }
    endPara()
    return { html: out.replace(/\n(?=[^<])/g, '<br/>'), title: title.trim(), author: author.trim() }
}

// ---------- The book ----------

const STYLE = `
body { margin: 0; }
h1, h2, h3 { line-height: 1.25; }
img { max-width: 100%; height: auto; }
table { border-collapse: collapse; margin: 1em 0; }
td { border: 1px solid rgba(128,128,128,0.4); padding: 0.3em 0.5em; vertical-align: top; }
pre { white-space: pre-wrap; font-family: monospace; font-size: 0.9em; }
blockquote { margin: 1em 1.5em; }
.byline { opacity: 0.7; margin-top: -0.3em; }
.lead img { width: 100%; border-radius: 8px; }
h1.title { font-size: 1.6em; line-height: 1.3; }
`

/** Cut a document's HTML into sections at its top headings (h1, else h2), and into parts of a readable size. */
const sectionsOf = (html) => {
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
    const nodes = [...doc.body.childNodes].filter((n) => n.nodeType === 1 || n.textContent.trim())
    // Chapters are the top headings that repeat: one h1 over several h2s is the title, and the h2s are the chapters.
    const h1s = doc.body.querySelectorAll(':scope > h1')
    const top = h1s.length > 1 ? 'H1' : doc.body.querySelectorAll(':scope > h2').length > 1 ? 'H2' : h1s.length ? 'H1' : null
    // That lone h1, first in the file, names the book when the file names nothing else.
    sectionsOf.title = top === 'H2' && h1s.length === 1 && nodes[0] === h1s[0] ? h1s[0].textContent.trim() : ''
    const parts = []
    const ids = new Map()
    let cur = []
    let size = 0
    for (const n of nodes) {
        // A picture carried inside doesn't count: cut at it, a part would end before every picture.
        const len = n.outerHTML?.replace(/src="data:[^"]*"/g, 'src=""').length ?? n.textContent.length
        if (cur.length && ((top && n.nodeName === top) || size + len > 200_000)) {
            parts.push(cur)
            cur = []
            size = 0
        }
        cur.push(n)
        size += len
        if (n.nodeType === 1) for (const el of [n, ...n.querySelectorAll('[id], a[name]')]) {
            const id = el.id || el.getAttribute('name')
            if (id && !ids.has(id)) ids.set(id, parts.length)
        }
    }
    if (cur.length) parts.push(cur)
    sectionsOf.ids = ids
    return parts.map((list) => {
        const head = list.find((n) => /^H[1-3]$/.test(n.nodeName))
        return { html: list.map((n) => (n.nodeType === 1 ? n.outerHTML : esc(n.textContent))).join('\n'), title: head?.textContent?.trim() ?? '' }
    })
}

/** A foliate-js book made from a document file. */
export const makeDocument = async (file) => {
    const ext = /\.([a-z]+)$/i.exec(file.name)?.[1]?.toLowerCase() ?? 'txt'
    const got =
        ext === 'docx' ? await fromDOCX(file)
        : ext === 'odt' ? await fromODT(file)
        : ext === 'rtf' ? fromRTF(decode(await file.arrayBuffer()))
        : /^(html?|xhtml)$/.test(ext) ? fromHTML(decode(await file.arrayBuffer()))
        : /^(md|markdown)$/.test(ext) ? { html: fromMarkdown(decode(await file.arrayBuffer())) }
        : { html: fromText(decode(await file.arrayBuffer())) }
    // Markdown and Word files can carry raw HTML of their own: it goes through the same cleaning as a web page.
    const safe = /^(html?|xhtml)$/.test(ext) ? got.html : clean(new DOMParser().parseFromString(`<body>${got.html}</body>`, 'text/html'))
    const parts = sectionsOf(safe || '<p></p>')
    const ids = sectionsOf.ids
    // Tamil when most of its letters are Tamil: an English file with a Tamil line in it stays English.
    const sample = safe.slice(0, 40000).replace(/<[^>]*>/g, ' ')
    const tamil = (sample.match(/[஀-௿]/g)?.length ?? 0) > (sample.match(/[A-Za-z]/g)?.length ?? 0)
    const lang = got.lang || (tamil ? 'ta' : 'en')
    const urls = []
    const book = {
        // Only a title the file itself names: a text file's first heading is usually a chapter's.
        metadata: { title: got.title || sectionsOf.title || '', author: got.author ?? '', language: lang },
        dir: 'ltr',
        getCover: () => null,
        sections: parts.map((p, index) => {
            const str = `<!DOCTYPE html><html lang="${esc(lang)}"><head><meta charset="utf-8"/><style>${STYLE}</style></head><body>${p.html}</body></html>`
            const blob = new Blob([str], { type: 'text/html' })
            const url = URL.createObjectURL(blob)
            urls.push(url)
            // Its size as text, for progress and time left: a picture carried inside (a saved article's, a Word file's)
            // would otherwise count as pages of reading.
            const size = new Blob([str.replace(/src="data:[^"]*"/g, 'src=""')]).size
            return { id: index, load: () => url, createDocument: () => new DOMParser().parseFromString(str, 'text/html'), size, linear: 'yes' }
        }),
        toc: parts.map((p, index) => (p.title ? { label: p.title, href: String(index) } : null)).filter(Boolean),
        resolveHref: (href) => {
            const [a, b] = href.split('#')
            const index = a ? Number(a) || 0 : (ids.get(b) ?? 0)
            return { index, anchor: (doc) => (b ? (doc.getElementById(b) ?? doc.querySelector(`a[name="${CSS.escape(b)}"]`)) : null) }
        },
        splitTOCHref: (href) => href?.split('#')?.map((x) => Number(x) || 0) ?? [],
        getTOCFragment: (doc) => doc.body,
        isExternal: (uri) => /^\w+:/i.test(uri),
        destroy: () => urls.forEach((u) => URL.revokeObjectURL(u)),
    }
    return book
}
