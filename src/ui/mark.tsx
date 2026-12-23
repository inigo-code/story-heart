import Svg, { G, Path, Rect } from 'react-native-svg';

// Story Heart's own mark as its small tile, wherever the app signs its name inside itself (a Recap, the lock screen, a
// shared picture): an open book with a heart of sound bars rising from it, as scripts/make-icons.mjs draws the launcher
// icon. The flame (flame.tsx) is the streak's, never the logo.

/** Each bar of the heart: left, top, height, in the mark's 512 box. */
const BARS = [[131.4, 89.5, 93.3], [148.4, 75.1, 128.2], [165.3, 67.6, 152.0], [182.3, 64.9, 169.4], [199.2, 66.6, 182.2], [216.1, 73.3, 190.8], [233.1, 87.1, 195.1], [250.0, 123.0, 190.8], [267.0, 87.1, 195.1], [283.9, 73.3, 190.8], [300.9, 66.6, 182.2], [317.8, 64.9, 169.4], [334.7, 67.6, 152.0], [351.7, 75.1, 128.2], [368.6, 89.5, 93.3]] as const;

export function Mark({ size = 24 }: { size?: number }) {
  // Small, the gaps between the bars close up a little, so the heart keeps its orange.
  const more = size > 40 ? 0 : 2.6;
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512">
      <Rect width={512} height={512} rx={118} fill="#1C1712" />
      <G transform="translate(256 256) scale(1.06) translate(-256 -255)">
        {BARS.map(([x, y, h]) => (
          <Rect key={x} x={x - more / 2} y={y} width={11.9 + more} height={h} rx={6} fill="#FF6B2C" />
        ))}
        <Path d="M256 330C204 302 140 296 88 308V420C140 408 204 414 256 442C308 414 372 408 424 420V308C372 296 308 302 256 330Z" fill="#9E3A12" />
        <Path d="M256 316C208 290 150 284 102 294V402C150 392 208 398 256 424Z" fill="#FBF3E2" />
        <Path d="M256 316C304 290 362 284 410 294V402C362 392 304 398 256 424Z" fill="#EADCC3" />
        {size > 40 ? (
          <Path d="M132 328C168 320 204 324 234 338M132 360C168 352 204 356 234 370M278 338C308 324 344 320 380 328M278 370C308 356 344 352 380 360" fill="none" stroke="#CDB998" strokeWidth={9} strokeLinecap="round" />
        ) : null}
      </G>
    </Svg>
  );
}
