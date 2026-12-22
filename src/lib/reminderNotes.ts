import { percentOf, readingNow, type Entry } from './diary';
import { nowPlaying } from './player';
import { progressNow } from './progress';
import { settings } from './settings';

// What the reading reminder says (reminder.ts sets it on the phone; the Reminder page shows the next as a preview).

/** Whether the notes may name the book: the reader's choice, and never while App lock is on (PLAN.md). */
export const namesBook = () => settings().reminderBook && !settings().lockOn;

export type Note = { title: string; body: string; book?: string };

export const PLAIN: Note[] = [
  { title: 'A few pages?', body: 'Ten minutes with a story keeps the flame lit.' },
  { title: 'Story time', body: 'Pick up where you left off, or listen for a while.' },
  { title: 'Your story is waiting', body: 'A chapter, an episode, a few pages. All of it counts.' },
];

const short = (t: string) => (t.length > 42 ? `${t.slice(0, 40).trimEnd()}…` : t);
/** A title that ends with a mark of its own takes no question mark after it. */
const asks = (t: string) => (/[!?.…]$/.test(t) ? t : `${t}?`);

/** Sudar's own notes, for days the reader has been away: in his words, never a scolding. */
const SUDAR: Note[] = [
  { title: 'Sudar kept your place', body: 'It’s been a few days. One page is enough to begin again.' },
  { title: 'A small flame is waiting', body: 'Read or listen for a minute, and Sudar lights up.' },
  { title: 'Sudar is listening for pages', body: 'Your story is right where you left it.' },
];
/** Tonight, with a run to keep and nothing read yet. */
const LOW: ((n: number) => Note)[] = [
  (n) => ({ title: 'Sudar’s flame is getting low', body: `${n} days in a row so far. A few pages keep it lit.` }),
  (n) => ({ title: `Day ${n + 1} is a page away`, body: 'Sudar is up and waiting. Read a little tonight.' }),
];

/** The note for `ahead` days from now, or none: a book's own notes at first, Sudar's every third evening and when a run
 * is at stake, and after a week away only every third day, so a phone left alone isn't pestered. */
export function planned(ahead: number, day: number, run: number, book: Entry | undefined): Note | null {
  const note = noteOf(ahead, day, run, book);
  // A reminder set for the morning or the afternoon speaks of today, not tonight.
  return note && settings().reminderMinutes < 17 * 60 ? { ...note, body: note.body.replace(/\btonight\b/g, 'today') } : note;
}
function noteOf(ahead: number, day: number, run: number, book: Entry | undefined): Note | null {
  if (ahead > 6 && ahead % 3 !== 0) return null;
  const with_ = (n: Note): Note => (book ? { ...n, book: book.id } : n);
  if (ahead >= 3 && ahead % 3 === 0) return with_(SUDAR[(ahead / 3 - 1) % SUDAR.length]!);
  if (run >= 3 && day % 3 === 0) return with_(LOW[(day / 3) % LOW.length]!(run));
  return book ? noteFor(book, day, run) : PLAIN[day % PLAIN.length]!;
}

/** Day `i`'s note for a book being read: how far along, and a nudge to the end that changes with how near it is. */
export function noteFor(e: Entry, i: number, streak: number): Note {
  const t = short(e.book.title);
  const p = Math.min(99, percentOf(e.percent));
  const np = nowPlaying();
  const heard = !!np && np.kind === 'audiobook' && np.book?.key === e.book.key;
  const go = heard ? 'Listen' : 'Read';
  const keep = streak >= 3 ? ` and keep your ${streak}-day streak` : '';
  const pick = <T,>(xs: T[]) => xs[i % xs.length]!;
  let n: Omit<Note, 'book'>;
  if (p >= 85)
    n = pick([
      { title: `${t}: almost there`, body: `Only ${100 - p}% to go. You could finish it tonight${keep}.` },
      { title: `The end of ${t} is close`, body: `${p}% done. ${go} the last part and see how it ends.` },
      { title: `${100 - p}% left of ${t}`, body: 'So close to the last page. Finish it, then tell your diary how it was.' },
    ]);
  else if (p >= 50)
    n = pick([
      { title: `Past halfway in ${t}`, body: `${p}% done. ${go} a little tonight${keep}.` },
      { title: `${t}, ${p}% done`, body: 'The best of a story is often in its second half. Keep going.' },
      { title: `Where were you in ${asks(t)}`, body: `More than half behind you. ${go} for ten minutes and see what happens next.` },
    ]);
  else if (p >= 5)
    n = pick([
      { title: `${t}, ${p}% done`, body: `${heard ? 'An hour of listening' : 'A chapter a day'} gets you to the end sooner than you think.` },
      { title: `Back to ${asks(t)}`, body: `Pick up where you stopped${keep}.` },
      { title: `${t} is waiting`, body: `${go} for ten minutes tonight. Every page brings the end nearer.` },
    ]);
  else
    n = pick([
      { title: `You’ve started ${t}`, body: 'The first chapters are the hardest. Ten minutes tonight?' },
      { title: `${t} is waiting`, body: `${go} a little and let the story take hold${keep}.` },
    ]);
  return { ...n, book: e.id };
}

/** The next note as the reader will see it, for the Reminder page: tonight's, or tomorrow's when today is already
 * read (or its time has gone). */
export function nextNote(minutes: number): Note & { tomorrow: boolean } {
  const { streak, done } = progressNow();
  const now = new Date();
  const tomorrow = done || now.getHours() * 60 + now.getMinutes() >= minutes;
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (tomorrow ? 1 : 0)).getDate();
  const book = namesBook() ? readingNow()[0] : undefined;
  return { ...planned(tomorrow ? 1 : 0, day, !tomorrow || done ? streak : 0, book)!, tomorrow };
}
