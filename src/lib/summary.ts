import { useEffect, useState } from 'react';

import { fetchIn, UA } from './net';
import { storage } from './storage';

// Book summaries, as Headway and Blinkist give them, from Wikipedia: a book's article, its Plot, Synopsis or Summary
// section, or for a book of ideas its sections on those ideas (Thinking, Fast and Slow: "Two systems", "Heuristics and
// biases"...), up to where the article turns to the book's reception. Wikipedia's text is CC BY-SA 4.0; the summary
// page names the article, its writers and the licence. Story Heart writes no summaries of its own and takes none from
// Headway or Blinkist (theirs are their own work). Only a book's title and author are sent, when its page opens; what
// comes back is kept on the phone for a month (a book with no summary, a week).

export type SummaryRef = {
  lang: 'en' | 'ta';
  /** The article's title on Wikipedia. */
  page: string;
  /** The sections the summary is made of, by their number in the article. */
  sections: { index: string; line: string }[];
  /** A novel's plot (it tells the ending) or a book's ideas. */
  kind: 'plot' | 'ideas';
};
export type SummaryPart = { title: string; paras: { text: string; head?: boolean }[] };
export type Summary = { ref: SummaryRef; parts: SummaryPart[]; words: number };

const MONTH = 30 * 24 * 3600 * 1000;

const PLOT = /^(plot|plot summary|plot synopsis|plot overview|narrative|synopsis|summary|story|premise|outline|overview|contents?|கதைச்சுருக்கம்|கதைச் சுருக்கம்|கதை|கதைக்கரு|சுருக்கம்|உள்ளடக்கம்)$/i;
// A section that ends the summary: the article turns to how the book was made or received. Matched at its start, so
// "Influences" and "Critical analysis" end it too.
const STOP =
  /^(reception|critical|response|translations?|publication|publication history|awards?|adaptations?|see also|references|notes|bibliography|external links|legacy|background|development|writing|release|sales|criticism|film|television|editions|sequels?|translations|impact|influence|controversy|style|composition|history|origins?|inspiration|title|author|further reading|sources|citations|footnotes|reviews?|accolades|commercial performance|marketing|cover|in popular culture|characters?|themes?|genre|creation|conception|concept and|analysis|மேற்கோள்கள்|வெளி இணைப்புகள்|இவற்றையும் பார்க்கவும்|உசாத்துணை|ஆதாரங்கள்)/i;
const BOOKISH = /book|novel|novella|memoir|autobiograph|treatise|non-?fiction|essay|self-help|poem|epic|play\b|text|work of/i;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const surname = (a: string) => norm(a.split(/[,;&]| and /)[0] ?? '').split(' ').pop() ?? '';

async function api<T>(lang: string, params: Record<string, string | number>): Promise<T> {
  const q = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), format: 'json', formatversion: '2' });
  const res = await fetchIn(`https://${lang}.wikipedia.org/w/api.php?${q}`, { headers: UA }, 15_000);
  if (!res.ok) throw new Error(`wiki ${res.status}`);
  return (await res.json()) as T;
}

type Section = { toclevel: number; line: string; index: string };

/** The sections that sum the book up: a Plot or Synopsis, else the sections before the article turns to the book's
 * reception (a book of ideas, an idea a section). None when the article has neither. */
function summaryOf(sections: Section[], novel: boolean): Pick<SummaryRef, 'sections' | 'kind'> | null {
  const top = sections.filter((s) => s.toclevel === 1).map((s) => ({ index: s.index, line: s.line.replace(/<[^>]+>/g, '') }));
  const named = top.filter((s) => PLOT.test(s.line));
  if (named.length) return { sections: named.slice(0, 2), kind: novel || /plot|story|கதை/i.test(named[0]!.line) ? 'plot' : 'ideas' };
  if (novel) return null;
  const ideas: { index: string; line: string }[] = [];
  for (const s of top) {
    if (STOP.test(s.line)) break;
    ideas.push(s);
  }
  return ideas.length ? { sections: ideas.slice(0, 8), kind: 'ideas' } : null;
}

const refKey = (title: string, author: string, lang: string) => `sum:${lang}:${norm(title.split(':')[0]!)}|${surname(author)}`;

function kept<T>(k: string): { at: number; data: T } | null {
  try {
    const raw = storage.getItemSync(k);
    return raw ? (JSON.parse(raw) as { at: number; data: T }) : null;
  } catch {
    return null;
  }
}

function keep(k: string, data: unknown) {
  try {
    storage.setItemSync(k, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // Asked again next time.
  }
}

/** What the phone already knows about a book's summary: a summary, null (none), or undefined (not asked yet). */
export function keptSummary(title: string, author: string, lang: 'en' | 'ta' = 'en'): SummaryRef | null | undefined {
  return kept<SummaryRef | null>(refKey(title, author, lang))?.data;
}

/** Find a book's summary on Wikipedia, by its title and author. Null when there is none. */
export async function findSummary(title: string, author: string, lang: 'en' | 'ta' = 'en'): Promise<SummaryRef | null> {
  const k = refKey(title, author, lang);
  const old = kept<SummaryRef | null>(k);
  if (old && Date.now() - old.at < (old.data ? MONTH : MONTH / 4)) return old.data;
  const want = norm(title.split(':')[0]!);
  if (want.length < 2) return null;
  const who = surname(author);
  const r = await api<{ query?: { pages?: { title: string; index?: number; description?: string }[] } }>(lang, {
    action: 'query',
    generator: 'search',
    gsrsearch: `${title.split(':')[0]} ${author.split(/[,;&]/)[0] ?? ''}`.trim(),
    gsrlimit: 6,
    prop: 'description',
    redirects: 1,
  });
  const pages = [...(r.query?.pages ?? [])].sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  // The article about the book itself: its title (without "(novel)") the book's, and (in English) described as a book,
  // by this author when the description names one.
  const page = pages.find((p) => {
    if (norm(p.title.replace(/\s*\(.*?\)$/, '').split(':')[0]!) !== want) return false;
    if (lang === 'ta') return true;
    const d = p.description ?? '';
    return BOOKISH.test(d) && (!who || !/\bby\b/i.test(d) || norm(d).includes(who));
  });
  let found: SummaryRef | null = null;
  if (page) {
    const p = await api<{ parse?: { sections?: Section[] } }>(lang, { action: 'parse', page: page.title, prop: 'sections', redirects: 1 });
    const s = summaryOf(p.parse?.sections ?? [], /novel|novella|story|fiction|நாவல்|புதினம்/i.test(page.description ?? ''));
    if (s) found = { lang, page: page.title, ...s };
  }
  keep(k, found);
  return found;
}

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: '’', lt: '<', gt: '>', nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };

/** A section's HTML as plain paragraphs: no tables, pictures, footnote marks or edit links. */
function paragraphs(html: string): { text: string; head?: boolean }[] {
  let h = html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<figure[\s\S]*?<\/figure>/gi, '')
    .replace(/<sup[^>]*class="[^"]*reference[^"]*"[\s\S]*?<\/sup>/gi, '')
    .replace(/<span[^>]*class="[^"]*mw-editsection[^"]*"[\s\S]*?<\/span>\s*<\/span>/gi, '')
    .replace(/<div[^>]*class="[^"]*(hatnote|thumb|navbox|reflist|mw-references)[^"]*"[\s\S]*?<\/div>/gi, '');
  // Tables can hold tables: the innermost go first.
  for (let n = 0; n < 6 && /<table/i.test(h); n++) h = h.replace(/<table(?:(?!<table)[\s\S])*?<\/table>/gi, '');
  const out: { text: string; head?: boolean }[] = [];
  for (const m of h.matchAll(/<(p|h3|h4|li|dd)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const text = m[2]!
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
      .replace(/&#x([0-9a-f]+);/gi, (_, x: string) => String.fromCodePoint(parseInt(x, 16)))
      .replace(/&([a-z]+);/gi, (all, e: string) => ENTITIES[e.toLowerCase()] ?? all)
      .replace(/\[(\d+|[a-z]|citation needed|note \d+|clarification needed)\]/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    const tag = m[1]!.toLowerCase();
    out.push(tag === 'h3' || tag === 'h4' ? { text, head: true } : { text: tag === 'li' ? `• ${text}` : text });
  }
  return out;
}

/** The summary's text, section by section. Kept on the phone once read. */
export async function summaryText(ref: SummaryRef): Promise<Summary> {
  const k = `sumtext:${ref.lang}:${ref.page}`;
  const old = kept<Summary>(k);
  if (old && Date.now() - old.at < MONTH) return old.data;
  try {
    const parts = await Promise.all(
      ref.sections.map(async (s) => {
        const r = await api<{ parse?: { text?: string } }>(ref.lang, { action: 'parse', page: ref.page, section: s.index, prop: 'text', disableeditsection: 1, disabletoc: 1, redirects: 1 });
        // The section's own heading is the part's title; drop it from the text.
        const paras = paragraphs(r.parse?.text ?? '').filter((p, i) => !(i === 0 && p.head));
        return { title: s.line, paras };
      }),
    );
    const kept = parts.filter((p) => p.paras.length);
    const data: Summary = { ref, parts: kept, words: kept.reduce((n, p) => n + p.paras.reduce((m, x) => m + x.text.split(/\s+/).length, 0), 0) };
    if (data.words > 0) keep(k, data);
    return data;
  } catch (e) {
    if (old) return old.data;
    throw e;
  }
}

/** A book's summary as its page shows the link: what the phone knows at once, then what Wikipedia says (undefined
 * while asking, null when there is none). */
export function useSummary(title: string, author: string, lang: 'en' | 'ta' = 'en'): SummaryRef | null | undefined {
  const [ref, setRef] = useState<SummaryRef | null | undefined>(() => keptSummary(title, author, lang));
  useEffect(() => {
    let live = true;
    findSummary(title, author, lang)
      .then((r) => live && setRef(r))
      .catch(() => live && setRef((x) => x ?? null));
    return () => {
      live = false;
    };
  }, [title, author, lang]);
  return ref;
}

/** The address of the article, as the licence asks it be named. */
export const articleOf = (ref: SummaryRef) => `${ref.lang}.wikipedia.org/wiki/${ref.page.replace(/ /g, '_')}`;
