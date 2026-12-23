// Written by tools/badges/studio/pack_celebrate.py: what a purchase is celebrated with. Don't edit by hand.

export const THANKS = {
  moon: require('../../assets/thanks/moon.webp') as number,
  'tree-bare': require('../../assets/thanks/tree-bare.webp') as number,
  'tree-bloom': require('../../assets/thanks/tree-bloom.webp') as number,
  'tree-green': require('../../assets/thanks/tree-green.webp') as number,
  'tree-gold': require('../../assets/thanks/tree-gold.webp') as number,
  book: require('../../assets/thanks/book.webp') as number,
  seal: require('../../assets/thanks/seal.webp') as number,
  stamp: require('../../assets/thanks/stamp.webp') as number,
  clay: require('../../assets/thanks/clay.webp') as number,
  'clay-lit': require('../../assets/thanks/clay-lit.webp') as number,
  five: require('../../assets/thanks/five.webp') as number,
  'five-lit': require('../../assets/thanks/five-lit.webp') as number,
  great: require('../../assets/thanks/great.webp') as number,
  'great-lit': require('../../assets/thanks/great-lit.webp') as number,
  saucer: require('../../assets/thanks/saucer.webp') as number,
  'chai-empty': require('../../assets/thanks/chai-empty.webp') as number,
  'chai-full': require('../../assets/thanks/chai-full.webp') as number,
  'chai-top': require('../../assets/thanks/chai-top.webp') as number,
  flame: require('../../assets/thanks/flame.webp') as number,
  puff: require('../../assets/thanks/puff.webp') as number,
  'steam-heart': require('../../assets/thanks/steam-heart.webp') as number,
  leaf: require('../../assets/thanks/leaf.webp') as number,
};

/** Each lamp's flames: the foot of each on the lamp's square (0 to 1), its height there, and whether it stands behind. */
export type Wick = { x: number; y: number; s: number; back: boolean };
export const WICKS: Record<'clay' | 'five' | 'great', Wick[]> = {
  clay: [
    { x: 0.7736, y: 0.3985, s: 0.3773, back: true },
  ],
  five: [
    { x: 0.5501, y: 0.3502, s: 0.2391, back: false },
    { x: 0.2981, y: 0.3317, s: 0.2316, back: false },
    { x: 0.3391, y: 0.2911, s: 0.215, back: true },
    { x: 0.5868, y: 0.2834, s: 0.2118, back: true },
    { x: 0.726, y: 0.3173, s: 0.2257, back: false },
  ],
  great: [
    { x: 0.5417, y: 0.5965, s: 0.1737, back: false },
    { x: 0.2986, y: 0.5809, s: 0.1699, back: false },
    { x: 0.2266, y: 0.5371, s: 0.1592, back: true },
    { x: 0.3561, y: 0.5014, s: 0.1504, back: true },
    { x: 0.5782, y: 0.496, s: 0.1491, back: true },
    { x: 0.7511, y: 0.5237, s: 0.1559, back: true },
    { x: 0.7477, y: 0.5686, s: 0.1669, back: false },
    { x: 0.4057, y: 0.3761, s: 0.1646, back: false },
    { x: 0.3024, y: 0.3473, s: 0.1549, back: false },
    { x: 0.4681, y: 0.3264, s: 0.1478, back: true },
    { x: 0.6739, y: 0.3392, s: 0.1521, back: true },
    { x: 0.65, y: 0.3704, s: 0.1627, back: false },
    { x: 0.5174, y: 0.211, s: 0.1455, back: false },
    { x: 0.3892, y: 0.1961, s: 0.1387, back: false },
    { x: 0.5934, y: 0.1936, s: 0.1376, back: true },
  ],
};
