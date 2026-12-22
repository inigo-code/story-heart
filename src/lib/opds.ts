import { XMLParser } from 'fast-xml-parser';

import { fetchIn, UA } from './net';
import { hashOf } from './podcasts';
import { KEYED, basicAuth, keepList, keptList, type Server } from './servers';
import { ENTITIES } from './xml';

// OPDS catalogues (version 1, Atom): what Kavita, Calibre-Web, Calibre's content server, Komga, COPS and Ubooquity
// offer. A feed is either a list of places to go (navigation) or a list of books (acquisition); a book is downloaded
// in the best kind of file it comes in that Story Heart reads, then reads like any other. Kavita also takes the place
// back: its OPDS links carry the series, volume and chapter, and its API takes the page reached.

export type OpdsLink = { href: string; type: string; rel: string; title?: string };

export type OpdsEntry = {
  id: string;
  title: string;
  author: string;
  summary: string;
  cover?: string;
  /** A feed to open (a shelf, an author, a series). */
  feed?: string;
  /** The book's files, best first: only kinds Story Heart reads. */
  files: { href: string; type: string; ext: string }[];
  /** It's a book, but in no kind Story Heart reads yet (a PDF, a CBR). */
  notYet?: string;
};

export type OpdsFeed = { title: string; entries: OpdsEntry[]; next?: string; search?: string; /** The books are on this subject, as its search by title didn't answer. */ subject?: string };

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text', removeNSPrefix: true, processEntities: ENTITIES, isArray: (n) => n === 'entry' || n === 'link' || n === 'author' || n === 'Url' });

/** The kinds of file Story Heart reads, best first, by their MIME type. */
const KINDS: { type: RegExp; ext: string }[] = [
  { type: /application\/epub\+zip/i, ext: 'epub' },
  { type: /application\/kepub\+zip/i, ext: 'kepub.epub' },
  { type: /application\/(x-mobi8-ebook|vnd\.amazon\.ebook)/i, ext: 'azw3' },
  { type: /application\/x-mobipocket-ebook/i, ext: 'mobi' },
  { type: /application\/x-fictionbook(\+xml)?/i, ext: 'fb2' },
  { type: /application\/(x-cbz|vnd\.comicbook\+zip)/i, ext: 'cbz' },
  { type: /application\/x-cbt/i, ext: 'cbt' },
  { type: /application\/pdf/i, ext: 'pdf' },
  { type: /application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document/i, ext: 'docx' },
  { type: /application\/vnd\.oasis\.opendocument\.text/i, ext: 'odt' },
  { type: /(application|text)\/rtf/i, ext: 'rtf' },
  { type: /text\/plain/i, ext: 'txt' },
  // Some servers send comics and books as plain ZIPs.
  { type: /application\/zip/i, ext: 'cbz' },
];

const NOT_YET: { type: RegExp; why: string }[] = [
  { type: /(x-cbr|vnd\.comicbook-rar|x-rar)/i, why: 'A comic in a RAR archive: those open in a later update.' },
  { type: /(x-cb7|x-7z)/i, why: 'A comic in a 7z archive: those open in a later update.' },
];

const text = (v: unknown): string => {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'object' && '#text' in (v as object)) return String((v as { '#text': unknown })['#text']);
  return '';
};

const NAMED: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…', laquo: '«', raquo: '»', copy: '©', eacute: 'é', egrave: 'è', aacute: 'á', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', ouml: 'ö', auml: 'ä', ccedil: 'ç' };

/** A summary's HTML as plain text, its entities (named, as catalogues write them twice-escaped, and numbered) read. */
const strip = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (m, n: string) => (Number(n) > 0 && Number(n) < 0x110000 ? String.fromCodePoint(Number(n)) : m))
    .replace(/&#x([0-9a-f]+);/gi, (m, n: string) => (parseInt(n, 16) > 0 && parseInt(n, 16) < 0x110000 ? String.fromCodePoint(parseInt(n, 16)) : m))
    .replace(/&([a-z]+);/gi, (m, n: string) => NAMED[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();

const abs = (href: string, base: string) => {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
};

const linksOf = (node: Record<string, unknown>, base: string): OpdsLink[] =>
  ((node.link as Record<string, string>[] | undefined) ?? []).map((l) => ({ href: abs(l['@href'] ?? '', base), type: l['@type'] ?? '', rel: l['@rel'] ?? '', title: l['@title'] }));

/** A page of the catalogue, and the address it came from (after any redirect, as its links are relative to that). */
async function fetchPage(server: Server, url: string): Promise<{ body: string; at: string }> {
  const init = { headers: { ...UA, Accept: 'application/atom+xml, application/xml, text/xml, */*', ...(await basicAuth(server, url)) } };
  let res = await fetchIn(url, init);
  // Kept without its last slash, which a few servers insist on.
  if (res.status === 404 && url === server.url && !/[/?#]$|\?/.test(url)) res = await fetchIn(`${url}/`, init);
  // "Forbidden" from a library with no name to it is a site turning the app away, not one that wants a password.
  if (res.status === 401 || (res.status === 403 && server.user)) throw new SignIn();
  if (!res.ok) throw new Error(`opds ${res.status}`);
  return { body: await res.text(), at: res.url || url };
}

async function get(server: Server, url: string): Promise<string> {
  return (await fetchPage(server, url)).body;
}

/** The server wants a name and password (or other ones). */
export class SignIn extends Error {}

/** Read one page of a catalogue. */
export async function feed(server: Server, url = server.url): Promise<OpdsFeed> {
  // Addresses are kept without their last slash, but "https://…/opds" and "https://…/opds/" are different bases for
  // a relative link: the address the server answered from is the one that counts.
  const { page, subject } = await searched(server, url);
  const base = page.at;
  const doc = xml.parse(page.body) as { feed?: Record<string, unknown> };
  const f = doc.feed;
  if (!f) throw new Error('not opds');
  const links = linksOf(f, base);
  const entries = ((f.entry as Record<string, unknown>[] | undefined) ?? []).map((e) => entryOf(e, base));
  const next = links.find((l) => l.rel === 'next')?.href;
  const searchLink = links.find((l) => l.rel === 'search');
  let search: string | undefined;
  if (searchLink) {
    if (searchLink.href.includes('{searchTerms}')) search = searchLink.href;
    // The description is read once a catalogue, not with every page: it would double each page's wait.
    else if ((search = templateOf(server))) {
      // Known.
    } else {
      // An OpenSearch description, which holds the address to search with.
      try {
        const d = xml.parse(await get(server, searchLink.href)) as { OpenSearchDescription?: { Url?: Record<string, string>[] } };
        const u = d.OpenSearchDescription?.Url?.find((x) => /atom/i.test(x['@type'] ?? '')) ?? d.OpenSearchDescription?.Url?.[0];
        if (u?.['@template']) search = abs(u['@template'], searchLink.href);
      } catch {
        // No search on this server.
      }
    }
  }
  if (!search && slowSearch(server)) search = UNGLUE_SEARCH;
  if (search && search !== templates.get(server.id)) {
    templates.set(server.id, search);
    keepList(`${server.id}:search`, search);
  }
  if (subject && !entries.length) throw new Busy();
  const got: OpdsFeed = { title: text(f.title).trim(), entries, next, search, subject };
  keepList(`${server.id}:${hashOf(url)}`, got);
  return got;
}

// Unglue.it can be searched, but its catalogue doesn't say so: by title and author at /s.<words>/ (which often gives up,
// "taking too long right now"), and by subject at /kw.<words>/ (which answers). Found by trying, 2026-12-22.
const UNGLUE = /^https:\/\/(www\.)?unglue\.it\/api\/opds(\/|$)/i;
const UNGLUE_SEARCH = 'https://unglue.it/api/opds/s.{searchTerms}/';

/** A library whose search takes too long to ask at every pause in typing. */
export const slowSearch = (server: Server) => server.kind === 'opds' && UNGLUE.test(server.url);

/** Its search didn't answer, and nothing is filed under those words. */
export class Busy extends Error {}

/** A page of a catalogue; for a search of Unglue.it that gives up, its books on that subject instead. */
async function searched(server: Server, url: string): Promise<{ page: { body: string; at: string }; subject?: string }> {
  const words = UNGLUE.test(url) ? /\/api\/opds\/s\.([^/?]+)\//.exec(url)?.[1] : undefined;
  if (!words) return { page: await fetchPage(server, url) };
  const gaveUp = (e: unknown) => /^opds 5/.test((e as Error).message) || (e as Error).name === 'AbortError';
  try {
    return { page: await fetchPage(server, url) };
  } catch (e) {
    if (!gaveUp(e)) throw e;
  }
  try {
    return { page: await fetchPage(server, `https://unglue.it/api/opds/kw.${words}/`), subject: decodeURIComponent(words) };
  } catch (e) {
    throw gaveUp(e) ? new Busy() : e;
  }
}

/** How many books a catalogue holds, when it says so: its first page's count (OpenSearch's totalResults), else that of
 * its list of all books (or of everything new, which most servers count in full). A first page of books with no next
 * page counts its own. Undefined when the catalogue doesn't tell; nothing is walked page by page. */
export async function bookCount(server: Server): Promise<number | undefined> {
  const total = (body: string) => {
    const m = /<(?:[\w-]+:)?totalResults>\s*(\d+)\s*</i.exec(body);
    return m ? Number(m[1]) : undefined;
  };
  const pageOf = async (url: string) => {
    const p = await fetchPage(server, url);
    const f = (xml.parse(p.body) as { feed?: Record<string, unknown> }).feed;
    const entries = ((f?.entry as Record<string, unknown>[] | undefined) ?? []).map((e) => entryOf(e, p.at));
    return { n: total(p.body), entries, next: f ? linksOf(f, p.at).some((l) => l.rel === 'next') : false };
  };
  const root = await pageOf(server.url);
  if (root.n) return root.n;
  const books = root.entries.filter((e) => !e.feed);
  if (books.length && !root.next) return books.length;
  const all = root.entries.find((e) => e.feed && /^(all|all books|books|every|by title|titles?|alphabetical)/i.test(e.title.trim()));
  const newest = root.entries.find((e) => e.feed && /(new|newest|recent|latest|recently added)/i.test(e.title));
  for (const e of [all, newest]) {
    if (!e?.feed) continue;
    const p = await pageOf(e.feed);
    if (p.n) return p.n;
    if (!p.next && p.entries.length && p.entries.every((x) => !x.feed)) return p.entries.length;
  }
  return undefined;
}

/** A page of a catalogue as last seen, to show at once while it is asked for again. */
export const keptFeed = (server: Server, url = server.url) => keptList<OpdsFeed>(`${server.id}:${hashOf(url)}`);

/** Each catalogue's search address, as its first page gives it: most offer search only there, but it searches all. */
const templates = new Map<string, string>();
const templateOf = (server: Server) => (slowSearch(server) ? UNGLUE_SEARCH : undefined) ?? templates.get(server.id) ?? keptList<string>(`${server.id}:search`);

/** The address to search a catalogue with, from any of its pages (its first page is read once, if need be). */
export async function searchTemplate(server: Server): Promise<string | undefined> {
  const had = templateOf(server);
  if (had) return had;
  return (await feed(server, server.url).catch(() => null))?.search;
}

function entryOf(e: Record<string, unknown>, base: string): OpdsEntry {
  const links = linksOf(e, base);
  const files: OpdsEntry['files'] = [];
  let notYet: string | undefined;
  const offers = links.filter((x) => x.rel.startsWith('http://opds-spec.org/acquisition'));
  // Books here are free to open and keep: one its library sells, lends or gives a sample of isn't offered as one.
  const free = offers.filter((x) => !/\/(buy|borrow|subscribe|sample|preview)$/.test(x.rel));
  if (offers.length && !free.length) notYet = 'Its library lends or sells this one, so it doesn’t open here.';
  for (const l of free) {
    const k = KINDS.findIndex((x) => x.type.test(l.type));
    if (k >= 0) files.push({ href: l.href, type: l.type, ext: KINDS[k]!.ext });
    else notYet = notYet ?? NOT_YET.find((x) => x.type.test(l.type))?.why;
  }
  files.sort((a, b) => KINDS.findIndex((x) => x.ext === a.ext) - KINDS.findIndex((x) => x.ext === b.ext));
  const nav = links.find((l) => /atom\+xml/i.test(l.type) && !l.rel.startsWith('http://opds-spec.org/acquisition') && !/image|thumbnail/.test(l.rel));
  const cover = links.find((l) => /image\/thumbnail|thumbnail/.test(l.rel)) ?? links.find((l) => l.rel === 'http://opds-spec.org/image' || /cover/.test(l.rel));
  const authors = ((e.author as Record<string, unknown>[] | undefined) ?? []).map((a) => text(a.name)).filter(Boolean);
  return {
    id: text(e.id) || nav?.href || files[0]?.href || text(e.title),
    title: text(e.title).trim(),
    author: authors.join(', '),
    summary: strip(text(e.summary) || text(e.content)).slice(0, 600),
    cover: cover?.href,
    // A book in no kind of file read here is still a book: its other links (its author, its page) aren't a shelf.
    feed: offers.length ? undefined : nav?.href,
    files,
    notYet: files.length ? undefined : notYet,
  };
}

/** The address to search a catalogue for some words. */
export const searchUrl = (template: string, q: string) => template.replace('{searchTerms}', () => encodeURIComponent(/\?.*\{searchTerms/.test(template) ? q : q.replace(/[/\\?#]+/g, ' ').trim())).replace(/\{[^}]+\?\}/g, '');

// ---------- Kavita: the place goes back ----------

/** Kavita's OPDS address holds its API key: https://host/api/opds/<key>. */
const KAVITA = /^(https?:\/\/.+?)\/api\/opds\/([^/]+)/i;

export const isKavita = (url: string) => KEYED.test(url);

/** The series, volume and chapter in one of Kavita's download links. */
export function kavitaRef(href: string): string | undefined {
  const m = /\/series\/(\d+)\/volume\/(\d+)\/chapter\/(\d+)\/download/i.exec(href);
  return m ? `${m[1]}/${m[2]}/${m[3]}` : undefined;
}

const kavitaTokens = new Map<string, string>();

async function kavitaToken(url: string) {
  const m = KAVITA.exec(url);
  if (!m) return null;
  const [, base, key] = m;
  const had = kavitaTokens.get(base!);
  if (had) return { base: base!, token: had };
  const res = await fetchIn(`${base}/api/Plugin/authenticate?apiKey=${encodeURIComponent(key!)}&pluginName=StoryHeart`, { method: 'POST', headers: UA });
  if (!res.ok) return null;
  const token = ((await res.json()) as { token?: string }).token;
  if (!token) return null;
  kavitaTokens.set(base!, token);
  return { base: base!, token };
}

const libraryOf = new Map<string, number>();

/** Tell Kavita how far the reader got: its pages of an EPUB are the book's sections, as foliate's are. */
export async function kavitaProgress(server: Server, ref: string, page: number) {
  try {
    const t = await kavitaToken(server.url);
    if (!t) return;
    const [seriesId, volumeId, chapterId] = ref.split('/').map(Number);
    const auth = { ...UA, Authorization: `Bearer ${t.token}`, 'Content-Type': 'application/json' };
    let libraryId = libraryOf.get(`${t.base}/${seriesId}`);
    if (libraryId == null) {
      const s = await fetchIn(`${t.base}/api/Series/${seriesId}`, { headers: auth });
      if (s.status === 401) kavitaTokens.delete(t.base);
      if (!s.ok) return;
      libraryId = ((await s.json()) as { libraryId?: number }).libraryId ?? 0;
      libraryOf.set(`${t.base}/${seriesId}`, libraryId);
    }
    const sent = await fetchIn(`${t.base}/api/Reader/progress`, { method: 'POST', headers: auth, body: JSON.stringify({ seriesId, volumeId, chapterId, libraryId, pageNum: page }) });
    // Its sign-in runs out after some days: a new one is asked for with the next page.
    if (sent.status === 401) kavitaTokens.delete(t.base);
  } catch {
    // Kept on the phone; sent again with the next page turned.
  }
}
