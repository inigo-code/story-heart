/** A value nobody can guess, from the browser's own secure randomness. */
export const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
