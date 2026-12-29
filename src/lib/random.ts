import { uuid } from 'expo';

/** A value nobody can guess, from the phone's own secure randomness. (random.web.ts is the browser's.) */
export const secret = () => (uuid.v4() + uuid.v4()).replace(/-/g, '');
