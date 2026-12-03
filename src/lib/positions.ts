import { storage } from './storage';
import { syncable, touch } from './sync';

// Where the reader left each book: foliate's CFI (a place that survives a change of type size), how far through, and
// whether the end-of-book question was already asked. Synced between the reader's phones once they sign in.

export type Position = { cfi: string; fraction: number; chapter?: string; at: number; askedEnd?: boolean };

const KEY = 'positions';
let all: Record<string, Position> = load();

function load(): Record<string, Position> {
  try {
    const raw = storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Record<string, Position>) : {};
  } catch {
    return {};
  }
}

export const positionOf = (id: string): Position | undefined => all[id];

export function savePosition(id: string, p: Partial<Position>) {
  const old = all[id];
  all = { ...all, [id]: { ...(old ?? { cfi: '', fraction: 0 }), ...p, at: Date.now() } };
  write();
  touch('position', id);
}

function write() {
  try {
    storage.setItemSync(KEY, JSON.stringify(all));
  } catch {
    // Kept for this session.
  }
}

syncable('position', {
  read: (id) => all[id],
  apply: (id, data) => {
    const rest = { ...all };
    if (data) rest[id] = data as Position;
    else delete rest[id];
    all = rest;
    write();
  },
  all: () => Object.fromEntries(Object.entries(all).map(([id, p]) => [id, p.at])),
});
