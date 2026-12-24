// A comic's pages, turned one at a time the way the comic apps turn them: a page follows the finger and the next comes
// in beside it; two fingers zoom in on the picture and one moves about it; two quick taps zoom to a spot and back. It
// can also be read panel by panel (each picture filling the screen in turn), with its plain margins trimmed, filling the
// width, or two pages side by side with the phone turned.

import { LOOK_WIDTH, panelsOf, trimOf } from './comicLook.js'

const GAP = 14
const EASE = 'cubic-bezier(.22,.8,.3,1)'
const MOST = 5
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** How old printing is shown: as it is, with its yellowed paper cleared, soft for the evening, or in black and white. */
export const TONES = {
    clean: 'contrast(1.16) brightness(1.08) saturate(1.12)',
    soft: 'sepia(.22) brightness(.8) contrast(.96)',
    grey: 'grayscale(1) contrast(1.08) brightness(1.04)',
}

export class Pages {
    /** `how`: { dir, fit: 'page' | 'width', trim, panels, two }. */
    constructor({ loader, files, how, inset = 0, onPlace, onTap, onHold, onEnd, onCover, onComing }) {
        Object.assign(this, { loader, files, how, bar: inset, onPlace, onTap, onHold, onEnd, onCover, onComing })
        this.pages = new Map()
        this.wide = new Set()
        this.slots = new Map()
        this.at = 0
        this.panel = -1
        this.box = document.createElement('div')
        this.box.style.cssText = 'position:fixed;inset:0;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none'
        this.track = document.createElement('div')
        this.track.style.cssText = 'position:absolute;inset:0'
        this.box.append(this.track)
        document.body.append(this.box)
        this.onResize = () => this.resized()
        window.addEventListener('resize', this.onResize)
        this.touches()
    }

    get W() {
        return this.box.clientWidth || window.innerWidth
    }
    get H() {
        return this.box.clientHeight || window.innerHeight
    }
    /** Room for the lines at the top and the foot; on a wide screen the page takes the whole height. */
    get inset() {
        return this.W > this.H ? 0 : this.bar
    }
    get sign() {
        return this.how.dir === 'rtl' ? -1 : 1
    }

    /** The pages of each turn: one, or two side by side when the phone is on its side. A cover stands alone, and so does
     * a page that is itself a spread. */
    lay() {
        const two = this.how.two && !this.how.panels && this.W > this.H
        const out = []
        for (let i = 0; i < this.files.length; ) {
            const pair = two && i > 0 && i + 1 < this.files.length && !this.wide.has(i) && !this.wide.has(i + 1)
            out.push(pair ? [i, i + 1] : [i])
            i += pair ? 2 : 1
        }
        this.turns = out
    }
    turnOf(page) {
        return Math.max(0, this.turns.findIndex((t) => t.includes(page)))
    }

    async start(page) {
        this.lay()
        this.at = this.turnOf(clamp(page, 0, this.files.length - 1))
        await this.show(0)
        this.report()
    }

    // ---- The pages themselves

    /** A page: its picture, its size, and what's plain margin and what's panel on it. */
    page(i) {
        let p = this.pages.get(i)
        if (p) return p
        p = (async () => {
            const blob = await this.loader.loadBlob(this.files[i])
            const bmp = await createImageBitmap(blob)
            const { width: w, height: h } = bmp
            const page = { i, url: URL.createObjectURL(blob), w, h, bmp }
            if (w > h * 1.15 && !this.wide.has(i)) this.wide.add(i)
            this.study(page)
            page.bmp = null
            bmp.close?.()
            return page
        })().catch(() => {
            // A page that can't be drawn is left blank, and asked for again when it's next come to.
            this.pages.delete(i)
            return { i, url: '', w: 2, h: 3, trim: { x: 0, y: 0, w: 1, h: 1 }, panels: [] }
        })
        this.pages.set(i, p)
        return p
    }

    study(page) {
        page.trim = { x: 0, y: 0, w: 1, h: 1 }
        page.panels = []
        if (!this.how.trim && !this.how.panels) return
        const w = Math.min(LOOK_WIDTH, page.w)
        const h = Math.max(1, Math.round((w * page.h) / page.w))
        const c = new OffscreenCanvas(w, h)
        const x = c.getContext('2d', { willReadFrequently: true })
        x.drawImage(page.bmp, 0, 0, w, h)
        const d = x.getImageData(0, 0, w, h).data
        const g = new Uint8Array(w * h)
        for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8
        const trim = trimOf(g, w, h)
        if (this.how.trim) page.trim = trim
        // A comic book's cover is one picture, however its title and boxes happen to fall.
        const cover = page.i === 0 && this.files.length > 8
        const known = this.loader.panels?.[this.files[page.i]]
        if (this.how.panels && Array.isArray(known) && known.length > 1) page.panels = known.map(([px, py, pw, ph]) => ({ x: px, y: py, w: pw, h: ph }))
        else if (this.how.panels) page.panels = cover ? [trim] : panelsOf(g, w, h, trim, this.how.dir === 'rtl')
    }

    /** Let go of the pages far from the one in view. */
    tidy(keep) {
        for (const [i, p] of this.pages) {
            if (keep.has(i)) continue
            this.pages.delete(i)
            p.then((x) => x.url && URL.revokeObjectURL(x.url))
        }
    }

    // ---- A turn on the screen

    /** The turn `k` places from the one in view, drawn and put at its place beside it. */
    async slot(turn, back) {
        const old = this.slots.get(turn)
        if (old) return old
        const el = document.createElement('div')
        el.style.cssText = 'position:absolute;inset:0;overflow:hidden'
        const stage = document.createElement('div')
        stage.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0'
        el.append(stage)
        const s = { turn, el, stage, z: 1, x: 0, y: 0, w: 1, h: 1, back, ready: null }
        this.slots.set(turn, s)
        this.place(s)
        this.track.append(el)
        const pages = Promise.all(this.turns[turn].map((i) => this.page(i))).then((pages) => {
            if (this.slots.get(turn) !== s) return
            s.pages = this.how.dir === 'rtl' ? [...pages].reverse() : pages
            this.draw(s)
        })
        // A page still on its way stands empty and can be turned past; it's drawn, and read like any other, once it's here.
        s.coming = this.turns[turn].some((i) => this.loader.coming?.(this.files[i]))
        s.ready = s.coming ? Promise.resolve() : pages
        if (s.coming) {
            s.pages = this.turns[turn].map((i) => ({ i, url: '', w: 2, h: 3, trim: { x: 0, y: 0, w: 1, h: 1 }, panels: [] }))
            this.draw(s)
            void pages.then(() => {
                s.coming = false
                if (this.slots.get(turn) === s && turn === this.at && !this.finish) void this.show(0)
            })
        }
        return s
    }

    place(s) {
        s.el.style.transform = `translate3d(${(s.turn - this.at) * this.sign * (this.W + GAP)}px,0,0)`
    }

    /** Size a turn to the screen and put it at its start: whole, or its top when it fills the width. */
    draw(s) {
        const { W } = this
        const H = this.H - this.inset * 2
        // The pages stand at one height, side by side.
        const parts = s.pages.map((p) => ({ p, r: (p.w * p.trim.w) / (p.h * p.trim.h) }))
        const r = parts.reduce((n, x) => n + x.r, 0)
        const h = this.how.fit === 'width' ? W / r : Math.min(H, W / r)
        s.h = h
        s.w = h * r
        s.stage.style.width = `${s.w}px`
        s.stage.style.height = `${s.h}px`
        s.stage.textContent = ''
        let left = 0
        for (const { p, r: q } of parts) {
            const w = h * q
            const frame = document.createElement('div')
            frame.style.cssText = `position:absolute;overflow:hidden;top:0;height:${h}px;left:${left}px;width:${w + 0.5}px`
            const im = document.createElement('img')
            im.alt = ''
            im.draggable = false
            const iw = w / p.trim.w
            const ih = h / p.trim.h
            im.style.cssText = `position:absolute;max-width:none;width:${iw}px;height:${ih}px;left:${-p.trim.x * iw}px;top:${-p.trim.y * ih}px`
            if (p.url) im.src = p.url
            frame.append(im)
            s.stage.append(frame)
            left += w
        }
        // Panel by panel, the rest of the page dims round the one being read.
        s.shade = null
        s.panels = this.how.panels ? s.pages.flatMap((p) => (p.panels.length > 1 ? p.panels.map((b) => ({ x: ((b.x - p.trim.x) / p.trim.w) * s.w, y: ((b.y - p.trim.y) / p.trim.h) * s.h, w: (b.w / p.trim.w) * s.w, h: (b.h / p.trim.h) * s.h })) : [])) : []
        this.home(s)
    }

    home(s) {
        s.z = 1
        s.x = 0
        s.y = s.back && s.h > this.H ? -1e9 : 0
        this.hold(s)
        this.move(s)
    }

    /** Keep the picture on the screen: centred where it's smaller, edge to edge where it's larger. */
    hold(s) {
        const w = s.w * s.z
        const h = s.h * s.z
        s.x = w <= this.W + 0.5 ? (this.W - w) / 2 : clamp(s.x, this.W - w, 0)
        s.y = h <= this.H + 0.5 ? (this.H - h) / 2 : clamp(s.y, this.H - h, 0)
    }

    move(s, ms = 0) {
        s.anim?.cancel()
        s.anim = null
        const to = `translate(${s.x}px,${s.y}px) scale(${s.z})`
        if (ms && !calm()) s.anim = s.stage.animate([{ transform: getComputedStyle(s.stage).transform }, { transform: to }], { duration: ms, easing: EASE })
        s.stage.style.transform = to
        if (s === this.slots.get(this.at)) this.covered(s)
    }

    /** Tell the app when the picture reaches down to where the page's number stands. */
    covered(s) {
        const on = s.y + s.h * s.z > this.H - this.bar + 1
        if (on !== this.wasCovered) this.onCover((this.wasCovered = on))
    }

    /** Draw the turn in view and the ones beside it. `by`: which way it was come to. */
    async show(by) {
        const s = await this.slot(this.at, by < 0)
        for (const x of this.slots.values()) this.place(x)
        await s.ready
        if (s.coming !== !!this.wasComing && s.turn === this.at) this.onComing?.((this.wasComing = s.coming))
        if (this.how.panels && s.panels?.length) this.toPanel(by < 0 ? s.panels.length - 1 : 0, 0)
        else this.panel = -1
        // A page found to be a spread of its own changes how the rest pair up.
        if (this.how.two) {
            const page = this.turns[this.at]?.[0] ?? 0
            const had = this.turns[this.at]?.length
            this.lay()
            const now = this.turnOf(page)
            if (now !== this.at || this.turns[now].length !== had) {
                this.clear()
                this.at = now
                return this.show(0)
            }
        }
        this.covered(s)
        await this.beside()
    }

    /** The turns beside the one in view, drawn and waiting; those further off let go. */
    async beside() {
        const near = [this.at + 1, this.at - 1].filter((t) => t >= 0 && t < this.turns.length)
        for (const [t, x] of [...this.slots]) {
            if (t === this.at || near.includes(t)) continue
            x.el.remove()
            this.slots.delete(t)
        }
        for (const t of near) {
            const x = await this.slot(t, t < this.at)
            // A neighbour come back to stands at its start again, however it was left.
            x.back = t < this.at
            x.ready.then(() => this.slots.get(t) === x && t !== this.at && x.pages && this.home(x))
        }
        const keep = new Set()
        for (let t = this.at - 2; t <= this.at + 3; t++) for (const i of this.turns[t] ?? []) keep.add(i)
        this.tidy(keep)
    }

    /** What the pages' panels are came after the pages: those not in view are looked at again with it. */
    studyAgain() {
        if (!this.how.panels || !this.turns) return
        this.tidy(new Set(this.turns[this.at]))
        for (const [t, x] of [...this.slots]) {
            if (t === this.at) continue
            x.el.remove()
            this.slots.delete(t)
        }
        void this.beside()
    }

    clear() {
        for (const s of this.slots.values()) s.el.remove()
        this.slots.clear()
    }

    // ---- Panel by panel

    toPanel(k, ms = 340) {
        const s = this.slots.get(this.at)
        const p = s?.panels?.[k]
        if (!p) return
        this.panel = k
        const room = this.H - this.inset * 2
        s.z = Math.min((this.W * 0.97) / p.w, (room * 0.97) / p.h, MOST)
        s.x = this.W / 2 - (p.x + p.w / 2) * s.z
        s.y = this.H / 2 - (p.y + p.h / 2) * s.z
        this.shade(s, p, ms)
        this.move(s, ms)
        this.onCover((this.wasCovered = false))
    }

    /** The page's own colour over all of it but the panel being read. */
    shade(s, p, ms) {
        if (!s.shade) {
            s.shade = document.createElement('div')
            s.shade.style.cssText = `position:absolute;border-radius:2px;pointer-events:none;box-shadow:0 0 0 6000px ${document.body.style.background || '#fff'};opacity:0`
            s.stage.append(s.shade)
        }
        const e = s.shade.style
        e.transition = ms && !calm() && e.opacity !== '0' ? `left ${ms}ms ${EASE},top ${ms}ms ${EASE},width ${ms}ms ${EASE},height ${ms}ms ${EASE},opacity 200ms` : 'none'
        if (p) {
            e.left = `${p.x}px`
            e.top = `${p.y}px`
            e.width = `${p.w}px`
            e.height = `${p.h}px`
        }
        e.opacity = p ? '.94' : '0'
    }

    /** From a panel to the whole page. */
    wholePage(s, ms = 300) {
        this.panel = -1
        if (s.shade) this.shade(s, null, ms)
        s.z = 1
        s.x = s.y = 0
        this.hold(s)
        this.move(s, ms)
    }

    // ---- Turning

    next() {
        if (this.how.panels) {
            const s = this.slots.get(this.at)
            if (this.panel >= 0 && s?.panels?.[this.panel + 1]) return this.toPanel(this.panel + 1)
        }
        // A page that fills the width is read down to its foot before the next.
        else if (this.step(1)) return
        this.turn(1)
    }

    prev() {
        if (this.how.panels) {
            if (this.panel > 0) return this.toPanel(this.panel - 1)
        } else if (this.step(-1)) return
        this.turn(-1)
    }

    /** Move a screen down (or up) a page taller than the screen. */
    step(by) {
        const s = this.slots.get(this.at)
        if (!s || s.z > 1.01 || s.h <= this.H + 1) return false
        const y = clamp(s.y - by * this.H * 0.82, this.H - s.h, 0)
        if (Math.abs(y - s.y) < 2) return false
        s.y = y
        this.move(s, 280)
        return true
    }

    turn(by, ms = 260) {
        // A turn still running ends at once, so quick taps each count.
        this.finish?.()
        const to = this.at + by
        if (to < 0 || to >= this.turns.length) {
            this.settle()
            if (to >= this.turns.length) this.onEnd()
            return
        }
        const from = this.drag ?? 0
        const end = -by * this.sign * (this.W + GAP)
        this.drag = 0
        const done = () => {
            if (this.finish !== done) return
            this.finish = null
            a.cancel()
            this.at = to
            this.panel = -1
            this.track.style.transform = ''
            for (const x of this.slots.values()) this.place(x)
            this.report()
            void this.show(by)
        }
        const a = this.track.animate([{ transform: `translate3d(${from}px,0,0)` }, { transform: `translate3d(${end}px,0,0)` }], { duration: calm() ? 1 : ms, easing: EASE, fill: 'forwards' })
        this.finish = done
        a.onfinish = done
    }

    /** Let a page dragged part of the way fall back. */
    settle() {
        const from = this.drag ?? 0
        this.drag = 0
        this.track.style.transform = ''
        if (from && !calm()) this.track.animate([{ transform: `translate3d(${from}px,0,0)` }, { transform: 'none' }], { duration: 240, easing: EASE })
    }

    /** The page's colour changed: what's round a panel takes it. */
    paint() {
        for (const s of this.slots.values()) if (s.shade) s.shade.style.boxShadow = `0 0 0 6000px ${document.body.style.background || '#fff'}`
    }

    async goTo(page) {
        this.finish?.()
        this.at = this.turnOf(clamp(page, 0, this.files.length - 1))
        this.report()
        await this.show(0)
    }
    goToFraction(f) {
        return this.goTo(Math.ceil(clamp(f, 0, 1) * this.files.length - 0.001) - 1)
    }

    here() {
        return { index: this.turns?.[this.at]?.[0] ?? 0, within: 0 }
    }
    report() {
        const t = this.turns[this.at]
        const total = this.files.length
        this.onPlace({ index: t[0], fraction: (t[t.length - 1] + 1) / total, total })
    }

    /** Read another way (`how` changed): the same page, drawn again. */
    async change(how) {
        const page = this.here().index
        const study = how.trim !== this.how.trim || how.panels !== this.how.panels || how.dir !== this.how.dir
        this.how = how
        if (study) this.tidy(new Set())
        this.clear()
        this.lay()
        this.at = this.turnOf(page)
        this.report()
        await this.show(0)
    }

    resized() {
        if (!this.turns) return
        const page = this.here().index
        this.finish?.()
        this.clear()
        this.lay()
        this.at = this.turnOf(page)
        this.report()
        void this.show(0)
    }

    // ---- Fingers

    touches() {
        let mode = null
        let from = null
        let trail = []
        let hold = 0
        let lastTouch = 0
        const cur = () => this.slots.get(this.at)
        const gap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
        const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 })
        const speed = () => {
            const b = trail[trail.length - 1]
            const a = trail.find((p) => b.t - p.t < 90) ?? b
            const dt = Math.max(1, b.t - a.t)
            return b === a ? { x: 0, y: 0 } : { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt }
        }
        const on = (name, fn) => this.box.addEventListener(name, fn, { passive: false })

        on('touchstart', (e) => {
            e.preventDefault()
            lastTouch = Date.now()
            const s = cur()
            this.finish?.()
            cancelAnimationFrame(this.fling)
            if (!s?.pages) return
            if (e.touches.length === 2) {
                clearTimeout(hold)
                if (mode === 'turn') this.settle()
                // Out of the panel, with the whole page to move about in.
                if (this.panel >= 0) {
                    if (s.shade) this.shade(s, null, 200)
                    this.panel = -1
                    this.loose = true
                }
                mode = 'pinch'
                from = { d: gap(e.touches), m: mid(e.touches), z: s.z, x: s.x, y: s.y }
                return
            }
            if (e.touches.length > 2) return
            const t = e.touches[0]
            mode = null
            from = { x: t.clientX, y: t.clientY, t: Date.now(), sx: s.x, sy: s.y }
            trail = [{ x: from.x, y: from.y, t: from.t }]
            clearTimeout(hold)
            hold = setTimeout(() => {
                if (mode) return
                mode = 'held'
                this.onHold(this.here().index)
            }, 480)
        })

        on('touchmove', (e) => {
            e.preventDefault()
            const s = cur()
            if (!from || !s?.pages) return
            if (mode === 'pinch') {
                if (e.touches.length !== 2) return
                const m = mid(e.touches)
                // Smaller than whole gives way a little under the fingers, and springs back.
                let z = (from.z * gap(e.touches)) / from.d
                if (z < 1) z = 1 - (1 - z) * 0.4
                z = Math.min(MOST * 1.1, z)
                s.x = m.x - ((from.m.x - from.x) / from.z) * z
                s.y = m.y - ((from.m.y - from.y) / from.z) * z
                s.z = z
                return this.move(s)
            }
            if (mode === 'held' || mode === 'still') return
            const t = e.touches[0]
            const dx = t.clientX - from.x
            const dy = t.clientY - from.y
            trail.push({ x: t.clientX, y: t.clientY, t: Date.now() })
            if (trail.length > 12) trail.shift()
            if (!mode) {
                if (Math.hypot(dx, dy) < 8) return
                clearTimeout(hold)
                const w = s.w * s.z
                const h = s.h * s.z
                const across = Math.abs(dx) > Math.abs(dy)
                const room = w > this.W + 1 && (dx > 0 ? s.x < -1 : s.x > this.W - w + 1)
                if (this.panel >= 0) mode = across ? 'turn' : 'still'
                else if (across) mode = room ? 'pan' : 'turn'
                else mode = h > this.H + 1 || w > this.W + 1 ? 'pan' : 'still'
                from.x = t.clientX
                from.y = t.clientY
                return
            }
            if (mode === 'pan') {
                s.x = from.sx + dx
                s.y = from.sy + dy
                this.hold(s)
                return this.move(s)
            }
            if (mode === 'turn') {
                // Between panels the page stays still under the finger: the panel changes when it lifts.
                if (this.panel >= 0 && this.slots.get(this.at)?.panels?.[this.panel + (dx * this.sign < 0 ? 1 : -1)]) return void (this.drag = 0)
                const to = this.at + (dx * this.sign < 0 ? 1 : -1)
                this.drag = to >= 0 && to < this.turns.length ? dx : dx * 0.3
                this.track.style.transform = `translate3d(${this.drag}px,0,0)`
            }
        })

        const lift = (e) => {
            e.preventDefault?.()
            lastTouch = Date.now()
            clearTimeout(hold)
            const s = cur()
            if (!from || !s?.pages) return
            if (mode === 'pinch') {
                if (e.touches.length) {
                    // One finger stays down: it moves the picture on from here.
                    const t = e.touches[0]
                    mode = 'pan'
                    from = { x: t.clientX, y: t.clientY, t: Date.now(), sx: s.x, sy: s.y }
                    trail = [{ x: from.x, y: from.y, t: from.t }]
                    if (s.z < 1.02) mode = 'still'
                }
                if (s.z < 1.02) {
                    if (this.loose && s.panels?.length) this.loose = false
                    s.z = 1
                } else if (s.z > MOST) s.z = MOST
                this.hold(s)
                this.move(s, 220)
                if (!e.touches.length) mode = from = null
                return
            }
            if (e.touches.length) return
            const v = trail.length > 1 ? speed() : { x: 0, y: 0 }
            const last = trail[trail.length - 1]
            const dx = last ? last.x - from.x : 0
            if (mode === 'turn') {
                const fast = Math.abs(v.x) > 0.35 && v.x * dx > 0
                const by = dx * this.sign < 0 ? 1 : -1
                if (Math.abs(dx) > this.W * 0.24 || fast) {
                    if (this.panel >= 0) by > 0 ? this.next() : this.prev()
                    else this.turn(by, clamp((this.W - Math.abs(dx)) / Math.max(1.2, Math.abs(v.x)), 140, 280))
                } else this.settle()
            } else if (mode === 'pan') this.glide(s, v)
            else if (!mode && Date.now() - from.t < 480) this.tap(from.x, from.y)
            mode = from = null
        }
        on('touchend', lift)
        on('touchcancel', () => {
            clearTimeout(hold)
            if (mode === 'turn') this.settle()
            const s = cur()
            if (mode === 'pinch' && s?.pages) {
                s.z = clamp(s.z, 1, MOST)
                this.hold(s)
                this.move(s, 200)
            }
            mode = from = null
        })
        // A mouse, in the web preview.
        this.box.addEventListener('click', (e) => Date.now() - lastTouch > 700 && this.tap(e.clientX, e.clientY))
        this.box.addEventListener('contextmenu', (e) => e.preventDefault())
    }

    /** The picture runs on a little after the finger lifts. */
    glide(s, v) {
        let t = performance.now()
        const run = (now) => {
            const dt = Math.min(32, now - t)
            t = now
            s.x += v.x * dt
            s.y += v.y * dt
            const { x, y } = s
            this.hold(s)
            if (s.x !== x) v.x = 0
            if (s.y !== y) v.y = 0
            const k = Math.exp(-dt / 260)
            v.x *= k
            v.y *= k
            this.move(s)
            if (Math.hypot(v.x, v.y) > 0.02 && this.slots.get(this.at) === s) this.fling = requestAnimationFrame(run)
        }
        if (Math.hypot(v.x, v.y) > 0.08 && !calm()) this.fling = requestAnimationFrame(run)
    }

    /** One tap: the sides turn, the middle shows the controls. Two quick taps zoom to that spot, or back. */
    tap(x, y) {
        const now = Date.now()
        if (this.tapped && now - this.tapped.t < 280 && Math.hypot(x - this.tapped.x, y - this.tapped.y) < 60) {
            clearTimeout(this.single)
            this.tapped = null
            return this.zoomAt(x, y)
        }
        this.tapped = { x, y, t: now }
        this.single = setTimeout(() => {
            const on = x < this.W * 0.3 ? -1 : x > this.W * 0.7 ? 1 : 0
            if (!on) this.onTap()
            else if (on * this.sign > 0) this.next()
            else this.prev()
        }, 240)
    }

    zoomAt(x, y) {
        const s = this.slots.get(this.at)
        if (!s?.pages) return
        if (this.panel >= 0) return this.wholePage(s)
        if (s.panels?.length && s.z < 1.02) {
            // Back to the panel under the finger.
            const px = (x - s.x) / s.z
            const py = (y - s.y) / s.z
            const k = s.panels.findIndex((p) => px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h)
            return this.toPanel(Math.max(0, k))
        }
        if (s.z > 1.02) s.z = 1
        else {
            const z = 2.4
            s.x = x - ((x - s.x) / s.z) * z
            s.y = y - ((y - s.y) / s.z) * z
            s.z = z
        }
        this.hold(s)
        this.move(s, 280)
    }

    close() {
        clearTimeout(this.single)
        cancelAnimationFrame(this.fling)
        window.removeEventListener('resize', this.onResize)
        this.tidy(new Set())
        this.clear()
        this.box.remove()
    }
}
