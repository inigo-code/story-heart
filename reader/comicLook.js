// What a comic's page looks like to the reader: where its picture ends and plain paper begins (to trim the margins), and
// where its panels are (to read it panel by panel). Worked out from a small grey copy of the page, on the phone.

/** The grey copy's width: enough to see a gutter, small enough to read a page in a few milliseconds. */
export const LOOK_WIDTH = 360

const median = (list) => {
    const s = [...list].sort((a, b) => a - b)
    return s[s.length >> 1] ?? 0
}

/** The part of the page that holds the picture: plain edges (white, or a scan's paper) cut away, no more than a sixth of a
 * side. Art that runs to the edge has no plain edge, so nothing of it is cut. */
export function trimOf(g, w, h) {
    const plain = (at, n) => {
        const line = Array.from({ length: n }, (_, i) => at(i))
        const m = median(line)
        let off = 0
        for (const v of line) if (Math.abs(v - m) > 22) off++
        return off / n < 0.02 ? m : null
    }
    const walk = (at, n, most) => {
        const first = plain((i) => at(1, i), n)
        if (first == null) return 0
        let k = 0
        while (k < most) {
            const m = plain((i) => at(k, i), n)
            if (m == null || Math.abs(m - first) > 26) break
            k++
        }
        return Math.max(0, k - 2)
    }
    const top = walk((k, i) => g[k * w + i], w, h / 6)
    const bottom = walk((k, i) => g[(h - 1 - k) * w + i], w, h / 6)
    const left = walk((k, i) => g[i * w + k], h, w / 6)
    const right = walk((k, i) => g[i * w + w - 1 - k], h, w / 6)
    return { x: left / w, y: top / h, w: (w - left - right) / w, h: (h - top - bottom) / h }
}

// How far a gutter may lean across the page, in the small copy's pixels: scans are rarely quite straight.
const LEANS = [0, 2, -2, 4, -4, 6, -6]
// How near a line's end a panel's frame is looked for, as a part of the line.
const FRAME = 0.09

/**
 * The page's panels in reading order (`rtl` for manga), as parts of the page from 0 to 1. The page is cut along its empty
 * gutters, across and then down, again and again until no gutter is left. A page that doesn't cut cleanly (one big
 * picture, art to the edges, panels laid over each other) is one panel: the whole of it.
 */
export function panelsOf(g, w, h, trim, rtl = false) {
    const x0 = Math.round(trim.x * w)
    const y0 = Math.round(trim.y * h)
    const x1 = Math.min(w, Math.round((trim.x + trim.w) * w))
    const y1 = Math.min(h, Math.round((trim.y + trim.h) * h))
    const whole = [{ x: x0 / w, y: y0 / h, w: (x1 - x0) / w, h: (y1 - y0) / h }]
    // The paper: the shade most common in the lightest or darkest part around the edge.
    const ring = []
    for (let x = x0; x < x1; x += 2) for (const y of [y0 + 1, y0 + 3, y1 - 2, y1 - 4]) ring.push(g[y * w + x])
    for (let y = y0; y < y1; y += 2) for (const x of [x0 + 1, x0 + 3, x1 - 2, x1 - 4]) ring.push(g[y * w + x])
    const paper = median(ring)
    if (ring.filter((v) => Math.abs(v - paper) < 30).length / ring.length < 0.5) return whole
    // Paper is light, or black: a shade between is a picture to the edge (a sky, the sea).
    if (paper > 45 && paper < 130) return whole
    // Faint or heavy printing splits better at another strength: the first that gives a page of panels, else the best.
    let best = whole
    for (const strength of [34, 22, 52]) {
        const found = cutPage(g, w, h, { x0, y0, x1, y1 }, paper, strength, rtl)
        if (found.length > best.length) best = found
        if (best.length >= 4) break
    }
    // A piece still a third of the page may hold panels whose gutter something crosses (a balloon, a leaning line):
    // looked at again on its own, less strictly.
    const page = whole[0].w * whole[0].h
    const all = best.flatMap((r) => {
        if (best.length < 2 || r.w * r.h < page * 0.3) return [r]
        const box = { x0: Math.max(x0, Math.round(r.x * w)), y0: Math.max(y0, Math.round(r.y * h)), x1: Math.min(x1, Math.round((r.x + r.w) * w)), y1: Math.min(y1, Math.round((r.y + r.h) * h)) }
        for (const [strength, loose] of [[34, 0.09], [22, 0.09], [52, 0.09], [34, 0.15], [52, 0.15]]) {
            const found = cutPage(g, w, h, box, paper, strength, rtl, loose, page * w * h)
            if (found.length > 1) return found
        }
        // Rows held together by a dark scan's edges, taken for frames: cut after all, when what comes of it is panel sized.
        const rows = r.w * r.h < page * 0.45 ? [] : cutPage(g, w, h, box, paper, 34, rtl, 0.035, page * w * h, false)
        return rows.length > 1 && rows.every((q) => q.w * q.h > page * 0.09) ? rows : [r]
    })
    return inOrder(all, rtl)
}

/** Panels as they're read: the first is one with nothing wholly above it, the leftmost (or rightmost, for manga) of those. */
function inOrder(list, rtl) {
    const left = [...list]
    const out = []
    while (left.length) {
        const free = left.filter((a) => !left.some((b) => b !== a && b.y + b.h <= a.y + 0.04 && b.y < a.y))
        const next = free.reduce((a, b) => ((rtl ? b.x + b.w > a.x + a.w : b.x < a.x) ? b : a), free[0] ?? left[0])
        out.push(next)
        left.splice(left.indexOf(next), 1)
    }
    return out
}

function cutPage(g, w, h, { x0, y0, x1, y1 }, paper, strength, rtl, loose = 0.035, page = (x1 - x0) * (y1 - y0), frames = true) {
    const ink = new Uint8Array(w * h)
    for (let i = 0; i < ink.length; i++) ink[i] = Math.abs(g[i] - paper) > strength ? 1 : 0

    // How much of a line across (or down) a part is ink, along the lean that finds least. A line with ink near both its ends
    // runs through a panel's frame: a white balloon or caption inside it, not a gutter.
    const across = (r, y) => {
        let best = 1
        const n = r.x1 - r.x0
        for (const lean of LEANS) {
            const k = (lean * n) / w
            const end = n * FRAME
            let c = 0
            let ends = 0
            for (let x = r.x0; x < r.x1; x++) {
                const yy = Math.round(y + k * ((x - r.x0) / n - 0.5))
                if (yy < r.y0 || yy >= r.y1 || !ink[yy * w + x]) continue
                if (x - r.x0 < end) ends |= 1
                else if (r.x1 - x <= end) ends |= 2
                if (++c >= best * n) break
            }
            if (frames && ends === 3) continue
            best = Math.min(best, c / n)
            if (!best) break
        }
        return best
    }
    const down = (r, x) => {
        let best = 1
        const n = r.y1 - r.y0
        for (const lean of LEANS) {
            const k = (lean * n) / h
            const end = n * FRAME
            let c = 0
            let ends = 0
            for (let y = r.y0; y < r.y1; y++) {
                const xx = Math.round(x + k * ((y - r.y0) / n - 0.5))
                if (xx < r.x0 || xx >= r.x1 || !ink[y * w + xx]) continue
                if (y - r.y0 < end) ends |= 1
                else if (r.y1 - y <= end) ends |= 2
                if (++c >= best * n) break
            }
            if (frames && ends === 3) continue
            best = Math.min(best, c / n)
            if (!best) break
        }
        return best
    }
    /** The pieces a part falls into along one direction: the runs between its gutters. A piece too small to be a panel
     * (`least`) is a caption: it goes with the picture after it, or the one before when it's last. */
    const pieces = (r, line, a, b, least) => {
        const out = []
        let from = -1
        for (let i = a; i <= b; i++) {
            const empty = i === b || line(r, i) <= loose
            if (!empty && from < 0) from = i
            if (empty && from >= 0) {
                out.push([from, i])
                from = -1
            }
        }
        // A sliver (a rule, a page's heading) is no panel of its own.
        const list = out.filter(([p, q]) => q - p >= 5)
        for (let i = 0; i < list.length && list.length > 1; ) {
            if (list[i][1] - list[i][0] >= least) i++
            else if (i + 1 < list.length) list.splice(i, 2, [list[i][0], list[i + 1][1]])
            else list.splice(i - 1, 2, [list[i - 1][0], list[i][1]])
        }
        // Each reaches to the middle of the gutters round it, so a faint edge or a balloon there is never left out.
        return list.map(([p, q], i) => [i ? (list[i - 1][1] + p) >> 1 : a, i + 1 < list.length ? (q + list[i + 1][0] + 1) >> 1 : b])
    }
    const bare = (a, b, c, d) => {
        let n = 0
        for (let y = c; y < d; y++) for (let x = a; x < b; x++) n += ink[y * w + x]
        return n <= (b - a) * (d - c) * 0.015
    }
    const leaves = []
    const cut = (r, depth, tried) => {
        if (depth < 6) {
            const horizontal = depth % 2 === 0
            const list = horizontal ? pieces(r, across, r.y0, r.y1, (y1 - y0) * 0.12) : pieces(r, down, r.x0, r.x1, (x1 - x0) * 0.13)
            if (list.length > 1) {
                if (!horizontal && rtl) list.reverse()
                for (const [p, q] of list) cut(horizontal ? { ...r, y0: p, y1: q } : { ...r, x0: p, x1: q }, depth + 1, false)
                return
            }
            // Nothing to cut this way: the other, once.
            if (!tried) return cut(r, depth + 1, true)
        }
        // Only what's truly empty round it is let go.
        const e = { ...r }
        while (e.y1 - e.y0 > 9 && bare(e.x0, e.x1, e.y0, e.y0 + 1)) e.y0++
        while (e.y1 - e.y0 > 9 && bare(e.x0, e.x1, e.y1 - 1, e.y1)) e.y1--
        while (e.x1 - e.x0 > 9 && bare(e.x0, e.x0 + 1, e.y0, e.y1)) e.x0++
        while (e.x1 - e.x0 > 9 && bare(e.x1 - 1, e.x1, e.y0, e.y1)) e.x1--
        leaves.push(e)
    }
    cut({ x0, y0, x1, y1 }, 0, false)

    const area = (r) => (r.x1 - r.x0) * (r.y1 - r.y0)
    const mine = (x1 - x0) * (y1 - y0)
    const tall = (y1 - y0) * 0.05
    const wide = (x1 - x0) * 0.08
    const good = leaves.filter((r) => r.y1 - r.y0 > tall && r.x1 - r.x0 > wide && area(r) > page * 0.012)
    const covered = good.reduce((n, r) => n + area(r), 0) / mine
    if (good.length < 2 || good.length > 20 || covered < 0.6) return []
    // A hair of paper round each, so a border is never cut.
    return good.map((r) => {
        const a = Math.max(0, r.x0 - 3)
        const b = Math.max(0, r.y0 - 3)
        return { x: a / w, y: b / h, w: (Math.min(w, r.x1 + 3) - a) / w, h: (Math.min(h, r.y1 + 3) - b) / h }
    })
}
