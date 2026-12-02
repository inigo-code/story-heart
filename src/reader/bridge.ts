// What the app and the reader's page say to each other (reader/main.js is the other side).

export type ReaderHandle = {
  /** A command: fonts, look, open, go, fraction, next, prev, deselect. */
  send: (cmd: { cmd: string } & Record<string, unknown>) => void;
  /** A part of a large string (the book or the fonts), sent before the command that uses it. */
  part: (s: string) => void;
};

export type TocItem = { label: string; href: string; depth: number };

export type Place = {
  cfi: string;
  fraction: number;
  chapter: string;
  location: { current: number; next: number; total: number } | null;
  section: { current: number; total: number } | null;
  left: { section: number; total: number } | null;
};

export type ReaderMessage =
  | { type: 'ready' }
  | { type: 'opened'; title: string; dir: string; toc: TocItem[]; marks: number[] }
  | ({ type: 'relocate' } & Place)
  | { type: 'tap' }
  | { type: 'selection'; text: string; cfi: string }
  | { type: 'error'; what: string; detail: string };
