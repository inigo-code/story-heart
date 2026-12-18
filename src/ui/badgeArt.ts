// Written by tools/badges/pack.py from tools/badges/shield.py: the badges' pictures. Don't edit by hand.
import type { Family } from '@/lib/growth';

export type Metal = 'copper' | 'silver' | 'gold' | 'flame' | 'night';

/** Each badge struck, by family and number. */
export const BADGE_ART: Record<Family, Record<number, number>> = {
  days: { 3: require('../../assets/badges/days-3.webp'), 7: require('../../assets/badges/days-7.webp'), 14: require('../../assets/badges/days-14.webp'), 30: require('../../assets/badges/days-30.webp'), 50: require('../../assets/badges/days-50.webp'), 100: require('../../assets/badges/days-100.webp'), 200: require('../../assets/badges/days-200.webp'), 365: require('../../assets/badges/days-365.webp'), 500: require('../../assets/badges/days-500.webp'), 1000: require('../../assets/badges/days-1000.webp') },
  weeks: { 2: require('../../assets/badges/weeks-2.webp'), 4: require('../../assets/badges/weeks-4.webp'), 8: require('../../assets/badges/weeks-8.webp'), 13: require('../../assets/badges/weeks-13.webp'), 26: require('../../assets/badges/weeks-26.webp'), 52: require('../../assets/badges/weeks-52.webp') },
  books: { 1: require('../../assets/badges/books-1.webp'), 5: require('../../assets/badges/books-5.webp'), 10: require('../../assets/badges/books-10.webp'), 25: require('../../assets/badges/books-25.webp'), 50: require('../../assets/badges/books-50.webp'), 100: require('../../assets/badges/books-100.webp') },
  heard: { 1: require('../../assets/badges/heard-1.webp'), 10: require('../../assets/badges/heard-10.webp'), 25: require('../../assets/badges/heard-25.webp'), 50: require('../../assets/badges/heard-50.webp'), 100: require('../../assets/badges/heard-100.webp') },
  quotes: { 1: require('../../assets/badges/quotes-1.webp'), 10: require('../../assets/badges/quotes-10.webp'), 25: require('../../assets/badges/quotes-25.webp'), 50: require('../../assets/badges/quotes-50.webp'), 100: require('../../assets/badges/quotes-100.webp') },
};

/** Each badge greyed, still to be won. */
export const BADGE_CAST: Record<Family, Record<number, number>> = {
  days: { 3: require('../../assets/badges/days-3-cast.webp'), 7: require('../../assets/badges/days-7-cast.webp'), 14: require('../../assets/badges/days-14-cast.webp'), 30: require('../../assets/badges/days-30-cast.webp'), 50: require('../../assets/badges/days-50-cast.webp'), 100: require('../../assets/badges/days-100-cast.webp'), 200: require('../../assets/badges/days-200-cast.webp'), 365: require('../../assets/badges/days-365-cast.webp'), 500: require('../../assets/badges/days-500-cast.webp'), 1000: require('../../assets/badges/days-1000-cast.webp') },
  weeks: { 2: require('../../assets/badges/weeks-2-cast.webp'), 4: require('../../assets/badges/weeks-4-cast.webp'), 8: require('../../assets/badges/weeks-8-cast.webp'), 13: require('../../assets/badges/weeks-13-cast.webp'), 26: require('../../assets/badges/weeks-26-cast.webp'), 52: require('../../assets/badges/weeks-52-cast.webp') },
  books: { 1: require('../../assets/badges/books-1-cast.webp'), 5: require('../../assets/badges/books-5-cast.webp'), 10: require('../../assets/badges/books-10-cast.webp'), 25: require('../../assets/badges/books-25-cast.webp'), 50: require('../../assets/badges/books-50-cast.webp'), 100: require('../../assets/badges/books-100-cast.webp') },
  heard: { 1: require('../../assets/badges/heard-1-cast.webp'), 10: require('../../assets/badges/heard-10-cast.webp'), 25: require('../../assets/badges/heard-25-cast.webp'), 50: require('../../assets/badges/heard-50-cast.webp'), 100: require('../../assets/badges/heard-100-cast.webp') },
  quotes: { 1: require('../../assets/badges/quotes-1-cast.webp'), 10: require('../../assets/badges/quotes-10-cast.webp'), 25: require('../../assets/badges/quotes-25-cast.webp'), 50: require('../../assets/badges/quotes-50-cast.webp'), 100: require('../../assets/badges/quotes-100-cast.webp') },
};

/** The step each badge stands at. */
export const BADGE_METAL: Record<Family, Record<number, Metal>> = {
  days: { 3: 'copper', 7: 'copper', 14: 'silver', 30: 'silver', 50: 'gold', 100: 'gold', 200: 'flame', 365: 'flame', 500: 'night', 1000: 'night' },
  weeks: { 2: 'copper', 4: 'silver', 8: 'gold', 13: 'gold', 26: 'flame', 52: 'night' },
  books: { 1: 'copper', 5: 'silver', 10: 'gold', 25: 'gold', 50: 'flame', 100: 'night' },
  heard: { 1: 'copper', 10: 'silver', 25: 'gold', 50: 'flame', 100: 'night' },
  quotes: { 1: 'copper', 10: 'silver', 25: 'gold', 50: 'flame', 100: 'night' },
};

/** Each badge's back, seen as it turns. */
export const BADGE_BACK: Record<Family, Record<number, number>> = {
  days: { 3: require('../../assets/badges/back-days-copper.webp'), 7: require('../../assets/badges/back-days-copper.webp'), 14: require('../../assets/badges/back-days-silver.webp'), 30: require('../../assets/badges/back-days-silver.webp'), 50: require('../../assets/badges/back-days-gold.webp'), 100: require('../../assets/badges/back-days-gold.webp'), 200: require('../../assets/badges/back-days-flame.webp'), 365: require('../../assets/badges/back-days-flame.webp'), 500: require('../../assets/badges/back-days-night.webp'), 1000: require('../../assets/badges/back-days-night.webp') },
  weeks: { 2: require('../../assets/badges/back-weeks-copper.webp'), 4: require('../../assets/badges/back-weeks-silver.webp'), 8: require('../../assets/badges/back-weeks-gold.webp'), 13: require('../../assets/badges/back-weeks-gold.webp'), 26: require('../../assets/badges/back-weeks-flame.webp'), 52: require('../../assets/badges/back-weeks-night.webp') },
  books: { 1: require('../../assets/badges/back-books-copper.webp'), 5: require('../../assets/badges/back-books-silver.webp'), 10: require('../../assets/badges/back-books-gold.webp'), 25: require('../../assets/badges/back-books-gold.webp'), 50: require('../../assets/badges/back-books-flame.webp'), 100: require('../../assets/badges/back-books-night.webp') },
  heard: { 1: require('../../assets/badges/back-heard-copper.webp'), 10: require('../../assets/badges/back-heard-silver.webp'), 25: require('../../assets/badges/back-heard-gold.webp'), 50: require('../../assets/badges/back-heard-flame.webp'), 100: require('../../assets/badges/back-heard-night.webp') },
  quotes: { 1: require('../../assets/badges/back-quotes-copper.webp'), 10: require('../../assets/badges/back-quotes-silver.webp'), 25: require('../../assets/badges/back-quotes-gold.webp'), 50: require('../../assets/badges/back-quotes-flame.webp'), 100: require('../../assets/badges/back-quotes-night.webp') },
};

/** A row's small badge: its family's emblem in its step's metal, with no number (too small to read). */
export const BADGE_PLAIN: Record<Family, Record<number, number>> = {
  days: { 3: require('../../assets/badges/plain-days-copper.webp'), 7: require('../../assets/badges/plain-days-copper.webp'), 14: require('../../assets/badges/plain-days-silver.webp'), 30: require('../../assets/badges/plain-days-silver.webp'), 50: require('../../assets/badges/plain-days-gold.webp'), 100: require('../../assets/badges/plain-days-gold.webp'), 200: require('../../assets/badges/plain-days-flame.webp'), 365: require('../../assets/badges/plain-days-flame.webp'), 500: require('../../assets/badges/plain-days-night.webp'), 1000: require('../../assets/badges/plain-days-night.webp') },
  weeks: { 2: require('../../assets/badges/plain-weeks-copper.webp'), 4: require('../../assets/badges/plain-weeks-silver.webp'), 8: require('../../assets/badges/plain-weeks-gold.webp'), 13: require('../../assets/badges/plain-weeks-gold.webp'), 26: require('../../assets/badges/plain-weeks-flame.webp'), 52: require('../../assets/badges/plain-weeks-night.webp') },
  books: { 1: require('../../assets/badges/plain-books-copper.webp'), 5: require('../../assets/badges/plain-books-silver.webp'), 10: require('../../assets/badges/plain-books-gold.webp'), 25: require('../../assets/badges/plain-books-gold.webp'), 50: require('../../assets/badges/plain-books-flame.webp'), 100: require('../../assets/badges/plain-books-night.webp') },
  heard: { 1: require('../../assets/badges/plain-heard-copper.webp'), 10: require('../../assets/badges/plain-heard-silver.webp'), 25: require('../../assets/badges/plain-heard-gold.webp'), 50: require('../../assets/badges/plain-heard-flame.webp'), 100: require('../../assets/badges/plain-heard-night.webp') },
  quotes: { 1: require('../../assets/badges/plain-quotes-copper.webp'), 10: require('../../assets/badges/plain-quotes-silver.webp'), 25: require('../../assets/badges/plain-quotes-gold.webp'), 50: require('../../assets/badges/plain-quotes-flame.webp'), 100: require('../../assets/badges/plain-quotes-night.webp') },
};

/** A row's small badge, greyed. */
export const BADGE_PLAIN_CAST: Record<Family, number> = { days: require('../../assets/badges/plain-days-cast.webp'), weeks: require('../../assets/badges/plain-weeks-cast.webp'), books: require('../../assets/badges/plain-books-cast.webp'), heard: require('../../assets/badges/plain-heard-cast.webp'), quotes: require('../../assets/badges/plain-quotes-cast.webp') };

/** Only the light that moves over a badge as it tilts, in each family's shape. */
export const BADGE_GLINT: Record<Family, number> = { days: require('../../assets/badges/glint-days.webp'), weeks: require('../../assets/badges/glint-weeks.webp'), books: require('../../assets/badges/glint-books.webp'), heard: require('../../assets/badges/glint-heard.webp'), quotes: require('../../assets/badges/glint-quotes.webp') };
