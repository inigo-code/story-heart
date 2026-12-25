// What to call a person in a line of words: their first name, and never half of a stand-in.

/** Someone who hasn't given a name yet: the app's word for a friend, and the server's for anyone (`name_of`). */
export const NAMELESS = 'A friend';
const STANDINS = [NAMELESS, 'A reader'];

/** The first name. A name that opens with an initial ("S. Meera", "K Rajan") is kept whole, and so is a stand-in. */
export function firstOf(name: string): string {
  const [first = ''] = name.trim().split(/\s+/);
  return !first || STANDINS.includes(name) || [...first].length < 2 || first.endsWith('.') ? name : first;
}

/** The first letters of a name, for a face with no photo. None for someone who hasn't given one: a quiet figure stands there. */
export function initials(name: string) {
  if (STANDINS.includes(name)) return '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return [...(parts[0] ?? '')][0]!.toUpperCase() + (parts.length > 1 ? [...(parts[parts.length - 1] ?? '')][0]!.toUpperCase() : '');
}
