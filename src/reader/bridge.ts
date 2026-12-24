// What the app and the reader's page say to each other (reader/main.js is the other side).

export type ReaderHandle = {
  /**
   * A command: fonts, look, open, go, fraction, next, prev, marks, highlights, search, clear-search, aloud (how:
   * 'here' or 'resume'), aloud-mark, aloud-next, aloud-stop, deselect; for a comic: comic (how it reads), thumbs (small
   * pictures of `pages`), picture (`page`, to share); one still coming is opened with its `count` of pages, and gets page
   * (`page`, `data`) and panels (`data`) as they land.
   */
  send: (cmd: { cmd: string } & Record<string, unknown>) => void;
  /** A part of a large string (the book or the fonts), sent before the command that uses it. */
  part: (s: string) => void;
  /** A fresh page (after Android's web view went away, or to try a book again): it says `ready` again. */
  reload: () => void;
};

/** `full`: the name the page gives a story's numbered part ("A Scandal in Bohemia · II"), where the contents say "Part II". */
export type TocItem = { label: string; full?: string; href: string; depth: number };

export type Place = {
  cfi: string;
  fraction: number;
  chapter: string;
  location: { current: number; next: number; total: number } | null;
  section: { current: number; total: number } | null;
  left: { section: number; total: number } | null;
  /** The page's first words (for a bookmark). */
  excerpt?: string;
  /** The bookmark on this page, if the app sent the book's bookmarks ('marks'). */
  marked?: string | null;
};

export type ReaderMessage =
  | { type: 'ready' }
  // Android stopped the page's process (low memory, or the web view crashed): a fresh page is on its way.
  | { type: 'gone' }
  | { type: 'opened'; title: string; dir: string; toc: TocItem[]; marks: number[]; comic?: boolean; comicDir?: string; comicStrip?: boolean }
  // A comic now reads this way (after the app asked with `comic`).
  | { type: 'comic'; dir: 'ltr' | 'rtl'; strip: boolean }
  // What one of the reader's own books says about itself (asked for with `meta` on open).
  | { type: 'meta'; title: string; author: string; lang: string; cover: string | null }
  // `jumped`: reached from Contents, the place bar, a search result or a note's link, not by turning a page.
  | ({ type: 'relocate'; jumped?: boolean } & Place)
  // A comic's small picture of a page, and a large one to share (data: addresses).
  | { type: 'thumb'; page: number; uri: string; ratio: number }
  | { type: 'picture'; page: number; uri: string; ratio: number }
  // A comic's page held; a turn past its last page; its picture reaching over the lines at the top and the foot.
  | { type: 'hold'; page: number }
  | { type: 'end' }
  | { type: 'covered'; on: boolean }
  // The page of a comic come to hasn't arrived yet; or now it has.
  | { type: 'coming'; on: boolean }
  | { type: 'marked'; cfi: string | null }
  | { type: 'tap' }
  /** Two fingers spreading or pinching on the page: how far, and whether they have lifted. */
  | { type: 'pinch'; scale: number; done: boolean }
  | { type: 'selection'; text: string; cfi: string }
  // A tap on one of the book's highlights.
  | { type: 'highlight'; cfi: string }
  // Search in the book (`id` says which search): how far it got, a chapter's places, and the end (`more`: it stopped
  // at 500 places).
  | { type: 'searching'; id: number; progress: number }
  | { type: 'found'; id: number; label: string; items: { cfi: string; pre: string; match: string; post: string }[] }
  | { type: 'searched'; id: number; more: boolean }
  // Read aloud: a block's sentences, each with its mark (said back as it is spoken), and the book's end.
  | { type: 'aloud'; items: { mark: string | null; text: string }[]; lang: string }
  | { type: 'aloud-end' }
  | { type: 'error'; what: string; detail: string };

/** Book order for two CFIs (a place or a range), by their steps: enough to list highlights as the book runs. */
export function compareCfi(a: string, b: string): number {
  const steps = (c: string) => (c.replace(/\[[^\]]*\]/g, '').match(/\d+/g) ?? []).map(Number);
  const x = steps(a);
  const y = steps(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i]! - y[i]!;
  return x.length - y.length;
}
