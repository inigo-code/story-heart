// Comics in the reader: CBZ (ZIP) and CBT (TAR) archives of page images, read the way the comic apps read them.
// - Pages, one at a time, left to right or right to left (manga), or panel by panel (comicPages.js).
// - A strip: every page one under the next with no gaps, scrolled down, for webtoons and manhwa (their "pages" are
//   tall slices of one long strip). Pinch or double-tap to zoom.
// Which one a comic opens in is guessed from the file (ComicInfo.xml, the pages' shape) until the reader chooses.

import { configure, ZipReader, BlobReader, BlobWriter, TextWriter } from '../vendor/foliate-js/vendor/zip.js'
import { makeComicBook } from '../vendor/foliate-js/comic-book.js'

export const isComicName = (name) => /\.(cbz|cbt)$/i.test(name)

const IMAGE = /\.(jpe?g|png|gif|bmp|webp|svg|jxl|avif)$/i
const pageNames = (names) =>
    names
        .filter((n) => IMAGE.test(n) && !/(^|\/)(__MACOSX\/|\.)/.test(n))
        .sort(new Intl.Collator([], { numeric: true }).compare)

/** A TAR archive's files, read straight from its 512-byte blocks. */
const tarLoader = async (file) => {
    const buf = new Uint8Array(await file.arrayBuffer())
    const td = new TextDecoder()
    const str = (a, b) => td.decode(buf.subarray(a, b)).replace(/\x00.*$/s, '')
    const files = new Map()
    for (let at = 0; at + 512 <= buf.length; ) {
        const name = str(at, at + 100)
        if (!name) break
        const size = parseInt(str(at + 124, at + 136).trim() || '0', 8) || 0
        const type = String.fromCharCode(buf[at + 156] || 48)
        const prefix = str(at + 345, at + 500)
        const start = at + 512
        if (type === '0' || type === '\x00') files.set(prefix ? `${prefix}/${name}` : name, [start, size])
        at = start + Math.ceil(size / 512) * 512
    }
    const bytes = (n) => {
        const [a, size] = files.get(n)
        return buf.subarray(a, a + size)
    }
    return {
        entries: [...files.keys()].map((filename) => ({ filename })),
        loadBlob: async (n) => new Blob([bytes(n)]),
        loadText: async (n) => (files.has(n) ? td.decode(bytes(n)) : null),
        getSize: (n) => files.get(n)?.[1] ?? 0,
    }
}

const zipLoader = async (file) => {
    configure({ useWebWorkers: false })
    const reader = new ZipReader(new BlobReader(file))
    const entries = await reader.getEntries()
    const map = new Map(entries.map((e) => [e.filename, e]))
    return {
        entries,
        loadBlob: (n) => map.get(n)?.getData(new BlobWriter()) ?? null,
        loadText: (n) => map.get(n)?.getData(new TextWriter()) ?? null,
        getSize: (n) => map.get(n)?.uncompressedSize ?? 0,
    }
}

/**
 * A comic still on its way: `count` pages, each handed over as it arrives (`put`), so the first can be read while the rest
 * come. Asking for one that isn't here yet waits for it; `coming` says so beforehand.
 */
export const liveComic = (count, chosen) => {
    const files = Array.from({ length: count }, (_, i) => `${String(i + 1).padStart(4, '0')}.jpg`)
    const here = new Map()
    const waiting = new Map()
    const loader = {
        entries: files.map((filename) => ({ filename })),
        coming: (n) => !here.has(n),
        loadBlob: (n) => here.get(n) ?? new Promise((r) => waiting.set(n, [...(waiting.get(n) ?? []), r])),
        loadText: async () => null,
        getSize: () => 0,
    }
    const put = (i, blob) => {
        const n = files[i]
        if (!n || here.has(n)) return
        here.set(n, blob)
        for (const r of waiting.get(n) ?? []) r(blob)
        waiting.delete(n)
    }
    // Its panels are listed under the names the pages have in the file: their numbers.
    const putPanels = (known) => {
        loader.panels = Object.fromEntries(Object.entries(known).map(([name, boxes]) => [files[parseInt(name, 10) - 1], boxes]))
    }
    const comic = { loader, files, put, putPanels, dir: chosen?.dir === 'rtl' ? 'rtl' : 'ltr', strip: chosen?.strip === true }
    comic.makeBook = (d) => ({ metadata: {}, dir: d, sections: [], toc: [] })
    return comic
}

/** Whether the pages are a webtoon's slices, from a few pages in the middle (a cover is often a different shape): tall
 * for their width, or of uneven heights (a strip cut wherever the artist chose), where a comic's pages are all one shape. */
const sliced = async (loader, files) => {
    const pick = [...new Set([0.25, 0.4, 0.5, 0.6, 0.75].map((f) => files[Math.floor(f * (files.length - 1))]))]
    const ratios = []
    for (const name of pick) {
        try {
            const bmp = await createImageBitmap(await loader.loadBlob(name))
            ratios.push(bmp.height / bmp.width)
            bmp.close?.()
        } catch {
            // A page that can't be measured says nothing.
        }
    }
    if (!ratios.length) return false
    ratios.sort((a, b) => a - b)
    const middle = ratios[Math.floor(ratios.length / 2)]
    return middle >= 1.75 || (ratios.length >= 3 && ratios[ratios.length - 1] - ratios[0] >= 0.7 && middle >= 1.3)
}

/**
 * Open a comic: its pages, foliate's book of them, and the way it reads best. `chosen` is the reader's own choice for
 * this book ({ dir, strip }), when they made one.
 */
export async function openComic(file, name, chosen) {
    // Told by its first bytes: a comic of the library comes as either, under one name.
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer())
    const loader = head[0] === 0x50 && head[1] === 0x4b ? await zipLoader(file) : await tarLoader(file)
    const files = pageNames(loader.entries.map((e) => e.filename))
    if (!files.length) throw new Error('No pages in this comic')
    const infoName = loader.entries.map((e) => e.filename).find((n) => /(^|\/)comicinfo\.xml$/i.test(n))
    const info = infoName ? String((await loader.loadText(infoName)) ?? '') : ''
    // A comic of the library may carry its panels, found and looked over beforehand (tools/library/comics-work/nemo_panels.py):
    // a page's file name, and each panel's left, top, width and height as parts of the page.
    if (loader.entries.some((e) => e.filename === 'panels.json')) {
        try {
            loader.panels = JSON.parse(await loader.loadText('panels.json'))
        } catch {
            // Found on the phone, then.
        }
    }
    // ComicInfo.xml says a manga reads right to left, and sometimes that it's a webtoon.
    const manga = /<Manga>\s*YesAndRightToLeft\s*<\/Manga>/i.test(info)
    // So do a webtoon's genre and file name; else its pages show it. Read the way its kind reads: a webtoon scrolled down.
    const named = /web\s*-?toon|manhwa|manhua/i
    const webtoon = /<Format>[^<]*(web\s*-?toon|manhwa|manhua)/i.test(info) || /<Genre>[^<]*(web\s*-?toon|manhwa)/i.test(info) || named.test(name)
    const guess = { dir: manga ? 'rtl' : 'ltr', strip: webtoon || (await sliced(loader, files)) }
    const dir = chosen?.dir === 'rtl' || chosen?.dir === 'ltr' ? chosen.dir : guess.dir
    const strip = typeof chosen?.strip === 'boolean' ? chosen.strip : guess.strip
    const title = infoName ? (info.match(/<Series>([^<]+)<\/Series>/i)?.[1] ?? info.match(/<Title>([^<]+)<\/Title>/i)?.[1] ?? '').trim() : ''
    const author = (info.match(/<Writer>([^<]+)<\/Writer>/i)?.[1] ?? '').trim()
    // A fresh book of the pages each time it's shown as pages: closing foliate's view lets the last one's images go.
    const makeBook = (d) => {
        const book = makeComicBook(loader, file)
        book.dir = d
        if (title) book.metadata.title = title
        if (author) book.metadata.author = author
        return book
    }
    return { makeBook, loader, files, dir, strip }
}

/** A place in a comic is its page: foliate's own CFI for the page's index, which both ways of reading understand. */
export const pageCFI = (i) => `epubcfi(/6/${(i + 1) * 2})`
export const pageOfCFI = (cfi) => {
    const m = /^epubcfi\(\/6\/(\d+)/.exec(String(cfi ?? ''))
    return m ? Math.max(0, Number(m[1]) / 2 - 1) : null
}

/**
 * Every page one under the next, scrolled down, as the webtoon apps show them. Pages load as they come near and let
 * go when far, so a chapter of a hundred tall images stays light. Pinch, or double-tap, zooms.
 */
export class Strip {
    constructor({ loader, files, onPlace, onTap, onHold, onEnd }) {
        this.loader = loader
        this.files = files
        this.onPlace = onPlace
        this.onTap = onTap
        this.onHold = onHold
        this.onEnd = onEnd
        this.zoom = 1
        this.urls = new Map()
        this.box = document.createElement('div')
        this.box.style.cssText = 'position:fixed;inset:0;overflow:auto;overscroll-behavior:contain;-webkit-user-select:none;user-select:none'
        this.inner = document.createElement('div')
        this.box.append(this.inner)
        document.body.append(this.box)
        this.layout()
    }

    async start(index) {
        // The placeholders take the first page's shape until each page has its own, so the strip starts about right
        // and settles as pages come in (the browser keeps the page in view where it is while ones above it change).
        let aspect = '2/3'
        try {
            const bmp = await createImageBitmap(await this.loader.loadBlob(this.files[Math.min(index, this.files.length - 1)]))
            aspect = `${bmp.width}/${bmp.height}`
            bmp.close?.()
        } catch {
            // The guess stands.
        }
        this.imgs = this.files.map((_, i) => {
            const im = document.createElement('img')
            im.alt = ''
            im.draggable = false
            im.dataset.i = String(i)
            im.style.cssText = `display:block;width:100%;height:auto;aspect-ratio:${aspect}`
            this.inner.append(im)
            return im
        })
        this.near = new IntersectionObserver((list) => list.forEach((e) => e.isIntersecting && this.load(Number(e.target.dataset.i))), { root: this.box, rootMargin: '150% 0px' })
        this.far = new IntersectionObserver((list) => list.forEach((e) => !e.isIntersecting && this.unload(Number(e.target.dataset.i))), { root: this.box, rootMargin: '800% 0px' })
        this.imgs.forEach((im) => {
            this.near.observe(im)
            this.far.observe(im)
        })
        await this.load(index)
        this.box.scrollTop = this.imgs[index]?.offsetTop ?? 0
        this.box.addEventListener('scroll', () => this.moved(), { passive: true })
        this.touches()
        this.taps()
        this.report()
    }

    async load(i) {
        const im = this.imgs?.[i]
        if (!im || this.urls.has(i)) return
        this.urls.set(i, '')
        try {
            const url = URL.createObjectURL(await this.loader.loadBlob(this.files[i]))
            if (!this.urls.has(i)) return URL.revokeObjectURL(url)
            this.urls.set(i, url)
            im.onload = () => (im.style.aspectRatio = `${im.naturalWidth}/${im.naturalHeight}`)
            im.src = url
        } catch {
            this.urls.delete(i)
        }
    }

    unload(i) {
        const url = this.urls.get(i)
        if (url === undefined) return
        this.urls.delete(i)
        // The page keeps its height (its aspect ratio stays), so nothing below it moves.
        this.imgs[i].removeAttribute('src')
        if (url) URL.revokeObjectURL(url)
    }

    /** The page at a third of the way down the screen, and how far into it. */
    here() {
        const y = this.box.scrollTop + this.box.clientHeight * 0.3
        let lo = 0
        let hi = this.imgs.length - 1
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1
            if (this.imgs[mid].offsetTop <= y) lo = mid
            else hi = mid - 1
        }
        const im = this.imgs[lo]
        const within = im.offsetHeight ? Math.min(1, Math.max(0, (y - im.offsetTop) / im.offsetHeight)) : 0
        return { index: lo, within }
    }

    moved() {
        if (this.timer) return
        this.timer = setTimeout(() => {
            this.timer = 0
            this.report()
        }, 120)
    }

    report() {
        if (!this.imgs) return
        const { index, within } = this.here()
        const n = this.imgs.length
        // The strip's last screen is its last page, though a short last page never reaches a third of the way down.
        const end = this.box.scrollTop + this.box.clientHeight >= this.box.scrollHeight - 2
        this.onPlace({ index: end ? n - 1 : index, fraction: end ? 1 : Math.min(1, (index + within) / n), total: n })
    }

    goTo(index, within = 0) {
        const i = Math.max(0, Math.min(this.imgs.length - 1, index))
        this.load(i)
        const im = this.imgs[i]
        this.box.scrollTop = im.offsetTop + within * im.offsetHeight - (within ? this.box.clientHeight * 0.3 : 0)
        this.report()
    }

    goToFraction(f) {
        const x = Math.max(0, Math.min(1, f)) * this.imgs.length
        this.goTo(Math.floor(x), x - Math.floor(x))
    }

    next() {
        if (this.box.scrollTop + this.box.clientHeight >= this.box.scrollHeight - 2) return this.onEnd()
        this.box.scrollBy({ top: this.box.clientHeight * 0.85, behavior: 'smooth' })
    }

    prev() {
        this.box.scrollBy({ top: -this.box.clientHeight * 0.85, behavior: 'smooth' })
    }

    /** The strip's width: the screen's, up to a readable column on a tablet, times the zoom. */
    layout() {
        const base = Math.min(this.box.clientWidth || window.innerWidth, 820)
        this.inner.style.width = `${base * this.zoom}px`
        this.inner.style.margin = this.zoom > 1 ? '0' : '0 auto'
    }

    /** Zoom to `z`, keeping the point under (cx, cy) on the screen where it is. */
    setZoom(z, cx, cy) {
        const old = this.zoom
        z = Math.max(1, Math.min(4, z))
        if (Math.abs(z - old) < 0.001) return
        const left = this.inner.offsetLeft
        const px = (this.box.scrollLeft + cx - left) / old
        const py = (this.box.scrollTop + cy) / old
        this.zoom = z
        this.layout()
        this.box.scrollLeft = px * z + this.inner.offsetLeft - cx
        this.box.scrollTop = py * z - cy
    }

    touches() {
        let pinch = null
        const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
        this.box.addEventListener(
            'touchstart',
            (e) => {
                if (e.touches.length === 2) {
                    pinch = { d: dist(e.touches), z: this.zoom }
                    e.preventDefault()
                }
            },
            { passive: false },
        )
        this.box.addEventListener(
            'touchmove',
            (e) => {
                if (!pinch || e.touches.length !== 2) return
                e.preventDefault()
                const t = e.touches
                this.setZoom((pinch.z * dist(t)) / pinch.d, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2)
                this.pinched = Date.now()
            },
            { passive: false },
        )
        this.box.addEventListener('touchend', (e) => {
            if (e.touches.length < 2) pinch = null
        })
        this.onResize = () => {
            const { index, within } = this.here()
            this.layout()
            this.goTo(index, within)
        }
        window.addEventListener('resize', this.onResize)
    }

    /** One tap: the side thirds scroll a screen, the middle shows the controls. Two quick taps zoom in or back out. */
    taps() {
        let last = 0
        let single = 0
        // A finger held on a page: Android says so with its own long press.
        this.box.addEventListener('contextmenu', (e) => {
            e.preventDefault()
            const i = Number(e.target?.dataset?.i)
            if (Number.isFinite(i)) this.onHold(i)
        })
        this.box.addEventListener('click', (e) => {
            if (Date.now() - (this.pinched ?? 0) < 400) return
            const now = Date.now()
            const { clientX: x, clientY: y } = e
            if (now - last < 300) {
                clearTimeout(single)
                last = 0
                return this.setZoom(this.zoom > 1 ? 1 : 2.2, x, y)
            }
            last = now
            single = setTimeout(() => {
                const w = window.innerWidth
                if (x < w * 0.3) this.prev()
                else if (x > w * 0.7) this.next()
                else this.onTap()
            }, 300)
        })
    }

    close() {
        window.removeEventListener('resize', this.onResize)
        this.near?.disconnect()
        this.far?.disconnect()
        for (const url of this.urls.values()) if (url) URL.revokeObjectURL(url)
        this.urls.clear()
        this.box.remove()
    }
}

/** A page as a small picture, for the grid of pages and the place bar; or a large one, to share. */
export const pictureOf = async (loader, name, most, quality, credit) => {
    const bmp = await createImageBitmap(await loader.loadBlob(name))
    const k = Math.min(1, most / bmp.width)
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(bmp.width * k))
    const h = Math.max(1, Math.round(bmp.height * k))
    // A page that's shared says what it's from, on a line of its own under the picture.
    const line = credit ? Math.round(c.width * 0.055) : 0
    c.height = h + line
    const x = c.getContext('2d')
    x.imageSmoothingQuality = 'high'
    x.drawImage(bmp, 0, 0, c.width, h)
    if (line) {
        x.fillStyle = '#fff'
        x.fillRect(0, h, c.width, line)
        x.fillStyle = '#1a1a1a'
        x.font = `${Math.round(line * 0.46)}px sans-serif`
        x.textAlign = 'center'
        x.textBaseline = 'middle'
        x.fillText(credit, c.width / 2, h + line / 2, c.width * 0.94)
    }
    bmp.close?.()
    return { uri: c.toDataURL('image/jpeg', quality), ratio: c.width / c.height }
}
