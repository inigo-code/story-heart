// The words in a comic's speech balloons: found on the page, and another language's words set in their place.

/** Speech balloons and captions on a grey copy of a page: light, closed shapes with rows of small dark marks in them. */
export function balloonsOf(g, w, h) {
    const hist = new Uint32Array(256)
    for (const v of g) hist[v]++
    let n = 0
    let top = 255
    for (; top > 0 && n < g.length * 0.04; top--) n += hist[top]
    const light = Math.max(150, top - 38)
    const label = new Int32Array(w * h)
    const stack = new Int32Array(w * h)
    const out = []
    let id = 0
    for (let from = 0; from < g.length; from++) {
        if (label[from] || g[from] < light) continue
        id++
        let sp = 0
        let area = 0
        let x0 = w
        let x1 = 0
        let y0 = h
        let y1 = 0
        stack[sp++] = from
        label[from] = id
        while (sp) {
            const i = stack[--sp]
            const x = i % w
            const y = (i / w) | 0
            area++
            if (x < x0) x0 = x
            if (x > x1) x1 = x
            if (y < y0) y0 = y
            if (y > y1) y1 = y
            if (x > 0 && !label[i - 1] && g[i - 1] >= light) label[(stack[sp++] = i - 1)] = id
            if (x < w - 1 && !label[i + 1] && g[i + 1] >= light) label[(stack[sp++] = i + 1)] = id
            if (y > 0 && !label[i - w] && g[i - w] >= light) label[(stack[sp++] = i - w)] = id
            if (y < h - 1 && !label[i + w] && g[i + w] >= light) label[(stack[sp++] = i + w)] = id
        }
        const bw = x1 - x0 + 1
        const bh = y1 - y0 + 1
        if (area < w * h * 0.0018 || (bw > w * 0.94 && bh > h * 0.5) || bw < w * 0.06 || bh < h * 0.018) continue
        const b = lettered(g, w, light, label, id, x0, y0, bw, bh)
        if (b) out.push(b)
    }
    return out
}

/** The shape as a balloon, if what's inside it is lettering. `out` marks what lies outside it, with a border of one. */
function lettered(g, w, light, label, id, x0, y0, bw, bh) {
    // What can't be reached from outside the shape is inside it: its letters too.
    const W = bw + 2
    const H = bh + 2
    const out = new Uint8Array(W * H)
    const q = [0]
    out[0] = 1
    while (q.length) {
        const i = q.pop()
        const x = i % W
        const y = (i / W) | 0
        for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
            if (a < 0 || b < 0 || a >= W || b >= H || out[b * W + a]) continue
            if (a > 0 && b > 0 && a <= bw && b <= bh && label[(y0 + b - 1) * w + x0 + a - 1] === id) continue
            out[b * W + a] = 1
            q.push(b * W + a)
        }
    }
    let fill = 0
    let ink = 0
    const mark = new Uint8Array(bw * bh)
    for (let y = 0; y < bh; y++)
        for (let x = 0; x < bw; x++) {
            if (out[(y + 1) * W + x + 1]) continue
            fill++
            if (g[(y0 + y) * w + x0 + x] < light - 30) {
                ink++
                mark[y * bw + x] = 1
            }
        }
    if (fill / (bw * bh) < 0.42 || ink / fill < 0.05 || ink / fill > 0.5) return null
    // Letters: small dark marks, most of about one height.
    const tall = []
    for (let from = 0; from < mark.length; from++) {
        if (mark[from] !== 1) continue
        const st = [from]
        mark[from] = 2
        let a = bh
        let b = 0
        let n = 0
        while (st.length) {
            const i = st.pop()
            const x = i % bw
            const y = (i / bw) | 0
            n++
            a = Math.min(a, y)
            b = Math.max(b, y)
            for (const j of [x > 0 ? i - 1 : -1, x < bw - 1 ? i + 1 : -1, i - bw, i + bw])
                if (j >= 0 && j < mark.length && mark[j] === 1) {
                    mark[j] = 2
                    st.push(j)
                }
        }
        if (n > 5 && b - a > 3) tall.push(b - a + 1)
    }
    tall.sort((a, b) => a - b)
    const letter = tall[tall.length >> 1] ?? 0
    const alike = tall.filter((v) => Math.abs(v - letter) <= Math.max(2, letter * 0.35)).length
    if (alike < 5 || alike < tall.length * 0.45 || letter > bh * 0.7 || letter < 5) return null
    return { x: x0, y: y0, w: bw, h: bh, letter, out, W }
}

/** The balloon's free width in each of its rows, `pad` in from its edge: the run through the balloon's middle. */
function widths(b, pad) {
    const rows = []
    const mid = Math.round(b.w / 2)
    for (let y = 0; y < b.h; y++) {
        const at = (y + 1) * b.W + 1
        let best = null
        for (let x = 0; x < b.w; ) {
            if (b.out[at + x]) {
                x++
                continue
            }
            let e = x
            while (e < b.w && !b.out[at + e]) e++
            const run = { l: x + pad, r: e - pad }
            if (run.r - run.l > 4 && (!best || run.r - run.l > best.r - best.l + (best.l <= mid && best.r >= mid ? b.w * 0.2 : 0))) best = run
            x = e
        }
        rows.push(best)
    }
    return rows
}

/** `words` set in the balloon at `size`: its lines and where each goes, or null if they don't fit. */
function set(rows, words, size, lead, width) {
    const lh = size * lead
    const pad = Math.round(size * 0.25)
    const room = (y) => {
        let l = 0
        let r = 1e9
        for (let k = Math.max(0, Math.floor(y)); k < Math.ceil(y + lh); k++) {
            const row = rows[k]
            if (!row) return null
            l = Math.max(l, row.l)
            r = Math.min(r, row.r)
        }
        return r > l ? { l, r } : null
    }
    // The body of the shape, without a tail hanging from it.
    const widest = Math.max(...rows.map((r) => (r ? r.r - r.l : 0)))
    let first = rows.findIndex((r) => r && r.r - r.l > widest * 0.3)
    let last = rows.length - 1
    while (last > first && !(rows[last] && rows[last].r - rows[last].l > widest * 0.3)) last--
    first += pad
    last -= pad
    for (let n = 1; n * lh <= last - first; n++) {
        let y = (first + last - n * lh) / 2
        const lines = []
        let i = 0
        for (let k = 0; k < n && i < words.length; k++, y += lh) {
            const at = room(y)
            if (!at) break
            let line = ''
            while (i < words.length && width((line ? line + ' ' : '') + words[i], size) <= at.r - at.l) line += (line ? ' ' : '') + words[i++]
            if (!line) break
            lines.push({ text: line, x: (at.l + at.r) / 2, y: y + lh / 2 })
        }
        if (i === words.length && lines.length === n) return lines
    }
    return null
}

/**
 * Another language's words in a balloon: its lettering painted out in its own paper colour, and `text` set in its shape as
 * large as fits. `k`: the canvas's pixels to one of the balloon's. Returns the size used (0: too small to read, nothing drawn).
 */
export function letter(ctx, k, b, text, { font, paper, ink, least, lead = 1.42 }) {
    const words = text.split(/\s+/).filter(Boolean)
    const width = (s, size) => ((ctx.font = `${size}px ${font}`), ctx.measureText(s).width)
    const rows = widths(b, Math.max(1.5, b.letter * 0.18))
    let lines = null
    let size = b.letter * 1.7
    for (; size * k >= least; size *= 0.95) if ((lines = set(rows, words, size, lead, width))) break
    if (!lines) return 0
    ctx.save()
    ctx.setTransform(k, 0, 0, k, b.x * k, b.y * k)
    ctx.fillStyle = paper
    // A row at a time, a little inside the outline so the outline stays.
    const edge = Math.max(1, b.letter * 0.08)
    for (let y = 1; y < b.h - 1; y++) {
        const at = (y + 1) * b.W + 1
        for (let x = 0; x < b.w; ) {
            if (b.out[at + x]) {
                x++
                continue
            }
            let e = x
            while (e < b.w && !b.out[at + e]) e++
            if (e - x > edge * 2) ctx.fillRect(x + edge, y - 0.1, e - x - edge * 2, 1.2)
            x = e
        }
    }
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `${size}px ${font}`
    for (const l of lines) ctx.fillText(l.text, l.x, l.y)
    ctx.restore()
    return size * k
}
