import { useSyncExternalStore } from 'react';

import calm from './keyideas/calm.json';
import classics from './keyideas/classics.json';
import growth from './keyideas/growth.json';
import habits from './keyideas/habits.json';
import learning from './keyideas/learning.json';
import meaning from './keyideas/meaning.json';
import mind from './keyideas/mind.json';
import money from './keyideas/money.json';
import people from './keyideas/people.json';
import work from './keyideas/work.json';
import world from './keyideas/world.json';
import { dayKey } from './progress';
import { storage } from './storage';
import { syncable, touch } from './sync';

// Key ideas: popular books in a few minutes, as Headway and Blinkist give them, each a short introduction, a handful
// of key ideas and what to take away. Written for Story Heart, in its own words, from the books themselves: no openly
// licensed collection of such summaries exists, and Headway's and Blinkist's are their own work. Public-domain classics
// lead to their free copies in the library.

/** An idea: its title, its paragraphs, the idea in one line, set apart at the foot of its page, and something to try. */
export type Idea = { t: string; p: string[]; key?: string; try?: string };
export type KeyIdeas = {
  id: string;
  title: string;
  /** Other ways its title is written, so its page finds the summary. */
  aka?: string[];
  author: string;
  year: number;
  cat: CatId;
  lang?: 'en' | 'ta';
  /** In the public domain, with a free copy in the library. */
  free?: boolean;
  hook: string;
  about: string;
  forWho: string[];
  ideas: Idea[];
  takeaways: string[];
};

export type CatId = 'habits' | 'mind' | 'money' | 'history' | 'meaning' | 'people' | 'science';

export const CATS: { id: CatId; label: string; icon: string }[] = [
  { id: 'habits', label: 'Habits and focus', icon: 'bolt' },
  { id: 'mind', label: 'Mind and psychology', icon: 'psychology' },
  { id: 'money', label: 'Money and work', icon: 'trending-up' },
  { id: 'meaning', label: 'Meaning and calm', icon: 'spa' },
  { id: 'people', label: 'People', icon: 'forum' },
  { id: 'history', label: 'History and society', icon: 'public' },
  { id: 'science', label: 'Science and health', icon: 'science' },
];

export const KEY_IDEAS: KeyIdeas[] = [habits, mind, learning, work, money, people, meaning, calm, growth, world, classics].flatMap((f) => f as KeyIdeas[]);

export const keyIdeas = (id: string) => KEY_IDEAS.find((k) => k.id === id);

const WPM = 200;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Minutes to read it all (Tamil reads slower). */
export function minutesOf(k: KeyIdeas): number {
  const n = words(k.about) + k.ideas.reduce((m, i) => m + words(i.t) + words(i.key ?? '') + words(i.try ?? '') + i.p.reduce((a, p) => a + words(p), 0), 0) + k.takeaways.reduce((m, t) => m + words(t), 0);
  return Math.max(3, Math.round(n / (k.lang === 'ta' ? WPM * 0.6 : WPM)));
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[’']/g, '')
    .split(':')[0]!
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const surname = (a: string) => norm(a.split(/[,;&]| and /)[0] ?? '').split(' ').pop() ?? '';

/** The key ideas of a book, by its title and author, when Story Heart has them. */
export function findKeyIdeas(title: string, author: string): KeyIdeas | undefined {
  const t = norm(title);
  const who = surname(author);
  return KEY_IDEAS.find((k) => [k.title, ...(k.aka ?? [])].some((x) => norm(x) === t) && (!who || norm(k.author).includes(who)));
}

/** The summary of the day: the same for everyone on a day, a new one each day, in the reader's languages. */
export function ofTheDay(langs: ('en' | 'ta')[] = ['en', 'ta'], d = new Date()): KeyIdeas {
  const pool = KEY_IDEAS.filter((k) => langs.includes(k.lang ?? 'en'));
  const list = pool.length ? pool : KEY_IDEAS;
  const n = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);
  return list[n % list.length]!;
}

// ---------- The reader's progress ----------

export type KeyProgress = {
  /** The page reached: 0 the introduction, 1..n the ideas, n + 1 the takeaways. */
  at: number;
  /** The furthest page reached. */
  most: number;
  startedAt: number;
  finishedAt?: number;
  saved?: boolean;
  updatedAt: number;
};

type State = Record<string, KeyProgress>;
const KEY = 'keyideas';
let state: State = load();
const listeners = new Set<() => void>();

function load(): State {
  try {
    return JSON.parse(storage.getItemSync(KEY) ?? '{}') as State;
  } catch {
    return {};
  }
}

function save(next: State, changed?: string) {
  state = next;
  // Where each summary was left goes to the reader's other phones (nothing happens while signed out).
  if (changed) touch('ideas', changed);
  try {
    storage.setItemSync(KEY, JSON.stringify(state));
  } catch {
    // Kept for this session.
  }
  listeners.forEach((l) => l());
}

export function useKeyProgress(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export const keyProgress = (id: string): KeyProgress | undefined => state[id];

syncable('ideas', {
  read: (id) => state[id],
  apply: (id, data) => {
    const r = data as KeyProgress | null;
    const p = state[id];
    if (!r) {
      const { [id]: _gone, ...rest } = state;
      return save(rest);
    }
    // The newer copy, never losing how far either phone got or when it was first finished.
    const finishedAt = p?.finishedAt && r.finishedAt ? Math.min(p.finishedAt, r.finishedAt) : (p?.finishedAt ?? r.finishedAt);
    save({ ...state, [id]: { ...r, most: Math.max(p?.most ?? 0, r.most ?? 0), startedAt: Math.min(p?.startedAt ?? r.startedAt, r.startedAt), finishedAt } });
  },
  all: () => Object.fromEntries(Object.entries(state).map(([id, p]) => [id, p.updatedAt])),
});

/** The reader is on page `at` of a summary. */
export function reachPage(id: string, at: number) {
  const now = Date.now();
  const p = state[id];
  save({ ...state, [id]: { ...p, at, most: Math.max(p?.most ?? 0, at), startedAt: p?.startedAt ?? now, updatedAt: now } }, id);
}

/** The whole summary read. True the first time. */
export function finishKeyIdeas(id: string): boolean {
  const now = Date.now();
  const p = state[id];
  const first = !p?.finishedAt;
  save({ ...state, [id]: { at: p?.at ?? 0, most: p?.most ?? 0, startedAt: p?.startedAt ?? now, saved: p?.saved, finishedAt: p?.finishedAt ?? now, updatedAt: now } }, id);
  return first;
}

export function toggleSaved(id: string): boolean {
  const now = Date.now();
  const p = state[id];
  const saved = !p?.saved;
  save({ ...state, [id]: { at: p?.at ?? 0, most: p?.most ?? 0, startedAt: p?.startedAt ?? now, finishedAt: p?.finishedAt, saved, updatedAt: now } }, id);
  return saved;
}

/** Started and not finished, the latest first. */
export function inProgress(s: State = state): KeyIdeas[] {
  return Object.entries(s)
    .filter(([, p]) => p.most > 0 && !p.finishedAt)
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
    .map(([id]) => keyIdeas(id))
    .filter((k): k is KeyIdeas => !!k);
}

/** How many summaries were finished today, for the summaries page's small goal. */
export function finishedToday(s: State = state): number {
  const today = dayKey();
  return Object.values(s).filter((p) => p.finishedAt && dayKey(new Date(p.finishedAt)) === today).length;
}
