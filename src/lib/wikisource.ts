import { UA, fetchIn } from './net';

// A Tamil Wikisource book, put together on the phone from Wikisource's own pages. The library used to download each
// book from Wikisource's EPUB export (ws-export.wmcloud.org), a volunteers' tool that builds the EPUB when asked: a
// long book took minutes, and when the tool was busy every Tamil book failed after twenty seconds ("Service
// Unavailable", 2026-12-10). Wikisource itself answers in about a second. So the app reads the book's page (its
// contents), then each chapter's proofread page, a few at a time, and keeps the whole as one HTML file, a chapter
// under each heading; the reader (reader/documents.js) takes out Wikisource's navigation and page numbers and makes it
// a book. Credits and the licence go at the end, as the export put them.

const API = 'https://ta.wikisource.org/w/api.php';
/** Chapters asked for at once: quick enough for a long book, and gentle on Wikisource (its API asks apps to go easy). */
const AT_ONCE = 3;
/** A runaway (a page linking to hundreds of others) stops here. */
const MOST = 900;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : all;
    }
    return ENTITIES[e.toLowerCase()] ?? all;
  });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** A link's words: no tags, no zero-width marks, single spaces. */
const words = (html: string) =>
  decode(html.replace(/<[^>]*>/g, ''))
    .replace(/[​﻿ \s]+/g, ' ')
    .trim();
/** A link's words that only move along ("001 →", "← 004"): Wikisource's header, not the contents. */
const justArrows = (s: string) => /^[\s\d←→]*$/.test(s);

const wait = (ms: number) => new Promise((go) => setTimeout(go, ms));

/** Wikisource lets an app read a few hundred pages, then answers "too many" (429) with how long to wait. A long novel is
 * more than that (Ponniyin Selvan has 295 chapters), so every page asked for waits until then, and is asked for again. */
let resumeAt = 0;
/** How long to wait when it doesn't say, and at most, in seconds; and how many such waits before giving up. */
const PAUSE = 15;
const LONGEST = 60;
const PAUSES = 8;

/** Chapters already here from a try that didn't finish, so trying again goes on from where it stopped. */
const kept = new Map<string, string>();

/** A chapter's HTML, from a try before this one if it has it. */
async function chapter(page: string): Promise<string> {
  const had = kept.get(page);
  if (had) return had;
  const html = await parse(page);
  kept.set(page, html);
  return html;
}

/** A page's HTML as Wikisource draws it. A busy answer waits as long as Wikisource asks; a failed one is tried again,
 * twice, a little later. */
async function parse(page: string): Promise<string> {
  const q = { action: 'parse', page, prop: 'text', format: 'json', formatversion: '2', disableeditsection: '1', disablelimitreport: '1', redirects: '1', origin: '*' };
  const url = `${API}?${Object.entries(q)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&')}`;
  let pauses = 0;
  for (let tries = 0; ; tries++) {
    while (resumeAt > Date.now()) await wait(resumeAt - Date.now());
    try {
      const r = await fetchIn(url, { headers: UA }, 30_000);
      if (r.status === 429 && pauses < PAUSES) {
        const asked = Number(r.headers.get('retry-after'));
        const s = Math.min(LONGEST, asked > 0 ? asked + 1 : PAUSE);
        resumeAt = Math.max(resumeAt, Date.now() + s * 1000);
        pauses++;
        tries--;
        continue;
      }
      if (r.status >= 500 && tries < 2) {
        await wait(1500 * (tries + 1));
        continue;
      }
      if (!r.ok) throw new Error('not a book');
      const j = (await r.json()) as { parse?: { text?: string }; error?: unknown };
      if (!j.parse?.text) throw new Error('not a book');
      return j.parse.text;
    } catch (e) {
      if (e instanceof Error && e.message === 'not a book') throw e;
      if (tries >= 2) throw e;
      await wait(1500 * (tries + 1));
    }
  }
}

/** The chapters a page lists: its subpages, in the order its contents give them, each with the name it's listed by. */
function chaptersOf(html: string, page: string): { page: string; name: string }[] {
  const named = new Map<string, string>();
  for (const m of html.matchAll(/<a\b[^>]*\btitle="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const to = decode(m[1]!);
    if (!to.startsWith(`${page}/`) || named.has(to)) continue;
    const name = words(m[2]!);
    if (!justArrows(name)) named.set(to, name);
  }
  return [...named].map(([p, name]) => ({ page: p, name }));
}

/** A page that is only a list of its own chapters (a part of a long novel): little text besides the links. */
function isIndex(html: string, page: string) {
  if (!chaptersOf(html, page).length) return false;
  const text = words(html.replace(/<a\b[\s\S]*?<\/a>/g, '').replace(/<div[^>]*class="[^"]*ws-noexport[^"]*"[\s\S]*?<\/div>/g, ''));
  return text.length < 2500;
}

/**
 * Put a Tamil Wikisource book together as one HTML file. `onProgress` gets how far along it is (0 to 1). Rejects with
 * "not a book" when Wikisource has no such page, and like no connection when it can't be reached.
 */
export async function wikisourceBook(page: string, about: { title: string; author: string }, onProgress?: (part: number) => void): Promise<string> {
  const main = await parse(page);
  // Every chapter, in order; a part's chapters take its place, under the part's name.
  const parts: { page: string; name: string; html: string; depth: number }[] = [];
  let asked = 1;
  let done = 1;
  let shown = 0;
  const tell = () => {
    const p = Math.min(0.99, done / Math.max(asked, 1));
    if (p > shown) onProgress?.((shown = p));
  };
  async function gather(list: { page: string; name: string }[], depth: number): Promise<{ page: string; name: string; html: string; depth: number }[]> {
    if (asked + list.length > MOST) list = list.slice(0, Math.max(0, MOST - asked));
    asked += list.length;
    tell();
    const got: string[] = new Array(list.length);
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(AT_ONCE, list.length) }, async () => {
        while (next < list.length) {
          const i = next++;
          got[i] = await chapter(list[i]!.page);
          done++;
          tell();
        }
      }),
    );
    const out: { page: string; name: string; html: string; depth: number }[] = [];
    for (let i = 0; i < list.length; i++) {
      const c = list[i]!;
      const html = got[i]!;
      const name = c.name || c.page.slice(c.page.lastIndexOf('/') + 1);
      if (depth < 2 && isIndex(html, c.page)) {
        // The part's own page is only its contents: its name stands over its chapters.
        out.push({ page: c.page, name, html: '', depth });
        out.push(...(await gather(chaptersOf(html, c.page), depth + 1)));
      } else out.push({ page: c.page, name, html, depth });
    }
    return out;
  }
  parts.push(...(await gather(chaptersOf(main, page), 0)));
  // The book's printed contents link to its chapters here: each chapter's heading gets an id, and a link to its page
  // goes to it (the reader keeps links within the book and drops the rest).
  const ids = new Map<string, string>();
  parts.forEach((p, i) => ids.set(p.page, `ws-${i}`));
  const linked = (html: string) =>
    html.replace(/<a\b([^>]*)\btitle="([^"]+)"([^>]*)>/g, (all, a: string, t: string, b: string) => {
      const id = ids.get(decode(t));
      return id ? `<a href="#${id}">` : all;
    });
  const text = (html: string) => words(html).length;
  if (text(main) + parts.reduce((n, p) => n + text(p.html), 0) < 200) throw new Error('not a book');
  kept.clear();
  onProgress?.(1);
  const credits =
    '<h2>About this edition</h2>' +
    `<p>From Tamil Wikisource (ta.wikisource.org), the page “${esc(page)}”, transcribed and proofread by Wikisource’s volunteers. ` +
    'The text is shared under the Creative Commons Attribution-ShareAlike 4.0 licence; the work itself was nationalised by the Government of Tamil Nadu, free for anyone to use.</p>';
  return [
    '<!DOCTYPE html><html lang="ta"><head><meta charset="utf-8"/>',
    `<title>${esc(about.title)}</title><meta name="author" content="${esc(about.author)}"/>`,
    `<meta name="story-heart-wikisource" content="${esc(page)}"/></head><body>`,
    `<h1>${esc(about.title)}</h1>`,
    // The book's own page first: its title page and printed contents, as the export had them.
    linked(main),
    ...parts.map((p, i) => `<h2 id="ws-${i}">${esc(p.name)}</h2>\n${linked(p.html)}`),
    credits,
    '</body></html>',
  ].join('\n');
}
