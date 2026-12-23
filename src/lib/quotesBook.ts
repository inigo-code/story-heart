import type { Quote } from './diary';
import { highlightColor } from '@/reader/look';

// The kept quotes as a small book (Premium): a Markdown file for a notes app, or the pages of an A5 PDF. Only the words
// are made here; quotesBookFile.ts hands them over.

type Group = { title: string; authors: string; quotes: Quote[] };

/** By book, the book of the newest quote first; in a book, by page where every line has one, else as they were kept. */
function byBook(quotes: Quote[]): Group[] {
  const m = new Map<string, Group>();
  for (const q of quotes) {
    const g = m.get(q.bookKey) ?? { title: q.book.title, authors: q.book.authors, quotes: [] };
    g.quotes.push(q);
    m.set(q.bookKey, g);
  }
  const page = (q: Quote) => (/^\d+$/.test(q.page?.trim() ?? '') ? Number(q.page) : NaN);
  return [...m.values()].map((g) => ({
    ...g,
    quotes: [...g.quotes].sort((a, b) => (g.quotes.every((q) => !isNaN(page(q))) ? page(a) - page(b) : a.createdAt - b.createdAt)),
  }));
}

const dateOf = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const pageOf = (q: Quote) => {
  const p = q.page?.trim();
  if (!p) return '';
  if (/^\d+$/.test(p)) return `Page ${p}`;
  return /^[IVXLC]+$/.test(p) ? `Chapter ${p}` : p;
};
const under = (q: Quote) => [pageOf(q), dateOf(q.createdAt)].filter(Boolean).join(' · ');

const md = (s: string) =>
  s
    .replace(/[\\`*_[\]<>]/g, '\\$&')
    .replace(/^(\s*)([#+-])/gm, '$1\\$2')
    .replace(/^(\s*\d+)([.)])/gm, '$1\\$2');
const quoted = (s: string) => md(s.trim()).split(/\r?\n/).map((l) => (l.trim() ? `> ${l}` : '>')).join('\n');

export function quotesMarkdown(quotes: Quote[], name?: string): string {
  const parts = [`# Lines ${name ? `${md(name)} kept` : 'I kept'}`];
  for (const g of byBook(quotes)) {
    parts.push(`## ${md(g.title)}`);
    if (g.authors) parts.push(`*${md(g.authors)}*`);
    for (const q of g.quotes) {
      parts.push(quoted(q.text), under(q));
      if (q.note?.trim()) parts.push(`**Note:** ${md(q.note.trim())}`);
    }
  }
  return parts.join('\n\n') + '\n';
}

const html = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const lines = (s: string) => html(s.trim()).replace(/\r?\n/g, '<br>');

/** A5 in points, as the PDF is asked for. */
export const PDF_PAGE = { width: 420, height: 595 };

/** `fonts`: the reader's own @font-face rules (Story Serif and its Tamil partner). */
export function quotesHtml(quotes: Quote[], fonts: string, name?: string): string {
  const groups = byBook(quotes);
  const years = quotes.map((q) => new Date(q.createdAt).getFullYear());
  const from = Math.min(...years);
  const to = Math.max(...years);
  const n = `${quotes.length} ${quotes.length === 1 ? 'line' : 'lines'} from ${groups.length} ${groups.length === 1 ? 'book' : 'books'}`;
  const body = groups
    .map(
      (g) => `<section><header><h2>${html(g.title)}</h2>${g.authors ? `<p class="by">${html(g.authors)}</p>` : ''}</header>${g.quotes
        .map((q) => `<article><blockquote style="border-color:${q.color ? highlightColor(q.color) : '#E3D6BF'}">${lines(q.text)}</blockquote>${q.note?.trim() ? `<p class="note">${lines(q.note)}</p>` : ''}<p class="at">${html(under(q))}</p></article>`)
        .join('')}</section>`,
    )
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lines kept</title><style>${fonts}
@page{size:${PDF_PAGE.width}pt ${PDF_PAGE.height}pt;margin:44pt 42pt 46pt}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:'Story Serif','Story Tamil Serif',serif;color:#1C1712;font-size:11.5pt;line-height:1.55;overflow-wrap:break-word;font-synthesis:none}
.front{height:${PDF_PAGE.height - 92}pt;display:flex;flex-direction:column;justify-content:space-between;break-after:page}
.front h1{font-size:44pt;line-height:1.08;letter-spacing:-.02em;font-weight:700;margin-top:92pt}
.front h1 i{color:#C2410C;font-weight:400}
.front .who{font-size:14pt;margin-top:16pt;color:#6E6153}
.front .foot{border-top:1pt solid #1C1712;padding-top:9pt;font-size:10pt;color:#6E6153;display:flex;justify-content:space-between}
section{margin-bottom:30pt}
header{break-after:avoid;break-inside:avoid;margin-bottom:15pt}
h2{font-size:20pt;line-height:1.35;font-weight:700;letter-spacing:-.01em}
.by{color:#6E6153;font-style:italic;font-size:11.5pt}
article{margin-bottom:17pt}
blockquote{border-left:3pt solid;padding-left:12pt;orphans:3;widows:3;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.note{margin:6pt 0 0 15pt;font-style:italic;color:#4A4038;font-size:10.5pt}
.at{margin:4pt 0 0 15pt;color:#6E6153;font-size:9pt;break-before:avoid}
</style></head><body><div class="front"><div><h1>Lines ${name ? '' : 'I '}<i>kept</i></h1>${name ? `<p class="who">${html(name)}</p>` : ''}</div><p class="foot"><span>${n}</span><span>${from === to ? from : `${from} to ${to}`}</span></p></div>${body}</body></html>`;
}
