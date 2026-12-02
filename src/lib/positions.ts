import { storage } from './storage';

// Where the reader left each book: foliate's CFI (a place that survives a change of type size), how far through, and
// whether the end-of-book question was already asked. Kept on the phone; milestone 9 moves it to `positions`.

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
  try {
    storage.setItemSync(KEY, JSON.stringify(all));
  } catch {
    // Kept for this session.
  }
}
