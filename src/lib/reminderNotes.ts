import { readingNow, type Entry } from './diary';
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

/** Day `i`'s note for a book being read: how far along, and a nudge to the end that changes with how near it is. */
export function noteFor(e: Entry, i: number, streak: number): Note {
  const t = short(e.book.title);
  const p = Math.max(0, Math.min(99, Math.round(e.percent)));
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
      { title: `Where were you in ${t}?`, body: `More than half behind you. ${go} for ten minutes and see what happens next.` },
    ]);
  else if (p >= 5)
    n = pick([
      { title: `${t}, ${p}% done`, body: `${heard ? 'An hour of listening' : 'A chapter a day'} gets you to the end sooner than you think.` },
      { title: `Back to ${t}?`, body: `Pick up where you stopped${keep}.` },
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
  const note = book ? noteFor(book, day, !tomorrow || done ? streak : 0) : PLAIN[day % PLAIN.length]!;
  return { ...note, tomorrow };
}
