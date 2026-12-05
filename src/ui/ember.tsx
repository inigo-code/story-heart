import { useEffect } from 'react';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';

import { DARK } from './theme';

// Ember: the story flame with a face, Story Heart's companion (Inigo, 2026-12-05: "unique elements like Duolingo or
// Libby"). It is the streak's own flame, so it keeps the flame's colours (the only colour the interface has of its own):
// glad when today's reading is done, waiting while it isn't, cheering at a milestone, asleep when the streak is out.
// It sways a little when it appears and blinks now and then (still under reduce motion), and is drawn only where it speaks:
// Home's line, the streak page, the celebration and empty pages; never in a list.

export type Mood = 'glad' | 'waiting' | 'cheer' | 'asleep' | 'curious';

const BODY =
  'M512 692 C412 688 338 612 338 500 C338 420 376 362 418 312 C420 360 440 392 470 404 C452 316 476 226 540 140 C560 230 650 290 680 400 C704 486 690 600 616 656 C586 678 552 690 512 692 Z';
const GLOW = 'M512 676 C446 672 400 622 400 552 C400 476 452 430 488 378 C504 354 516 326 526 296 C540 360 604 408 620 478 C640 566 596 668 512 676 Z';

const INK = '#3A1C0C';
const MOUTH: Record<Mood, string> = {
  glad: 'M482 590 Q512 622 542 590',
  cheer: 'M478 584 Q512 640 546 584 Z',
  waiting: 'M492 600 Q512 594 532 600',
  asleep: 'M500 600 Q512 608 524 600',
  curious: 'M500 598 Q512 588 524 598 Q512 612 500 598 Z',
};

let ids = 0;

/** Ember at `size` (its height), in a `mood`. Grey and asleep when `lit` is false. */
export function Ember({ size = 64, mood = 'glad', lit = true, still = false }: { size?: number; mood?: Mood; lit?: boolean; still?: boolean }) {
  const id = `em${++ids}`;
  const sleeping = !lit || mood === 'asleep';
  const sway = useSharedValue(0);
  const blink = useSharedValue(1);
  // It sways for a few breaths when it appears, then rests; a blink now and then is one short animation from a timer.
  // Nothing runs between them, so a still Home draws no frames (a loop forever kept the phone drawing all the time).
  useEffect(() => {
    if (still) return;
    sway.set(
      withRepeat(
        withSequence(withTiming(1, { duration: sleeping ? 1800 : 1000, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: sleeping ? 2000 : 1200, easing: Easing.inOut(Easing.sin) })),
        3,
        true,
        () => {
          'worklet';
          sway.set(withTiming(0, { duration: 600 }));
        },
        ReduceMotion.System,
      ),
    );
    if (sleeping) return;
    const t = setInterval(() => blink.set(withSequence(withTiming(0.1, { duration: 80, reduceMotion: ReduceMotion.System }), withTiming(1, { duration: 120, reduceMotion: ReduceMotion.System }))), 4200);
    return () => clearInterval(t);
  }, [still, sleeping, sway, blink]);
  const body = useAnimatedStyle(() => ({
    transform: [{ translateY: size * 0.5 }, { rotate: `${sway.get() * (mood === 'cheer' ? 5 : 2.5)}deg` }, { scaleY: 1 + sway.get() * 0.03 }, { translateY: -size * 0.5 }],
  }));
  // The eyes are their own layer, squeezed at their line for a blink.
  const eyes = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.get() }] }));
  const w = size * (400 / 590);
  const top = lit ? '#FFD66E' : DARK ? '#4A4A4E' : '#D9D7D3';
  const foot = lit ? '#F2843A' : DARK ? '#38383C' : '#BDBAB5';
  const glow = lit ? '#FFE7A3' : DARK ? '#55555A' : '#E8E6E2';
  const ink = lit ? INK : DARK ? '#1C1C1E' : '#8E8A84';
  const box = '320 120 400 590';
  return (
    <Animated.View style={[{ width: w, height: size }, body]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={w} height={size} viewBox={box}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={foot} />
          </LinearGradient>
        </Defs>
        <Path d={BODY} fill={`url(#${id})`} />
        <Path d={GLOW} fill={glow} />
        {/* Cheeks: the heart of the first flame, as a blush. */}
        {lit ? (
          <>
            <Ellipse cx={440} cy={578} rx={22} ry={13} fill="#FF4D6D" opacity={0.45} />
            <Ellipse cx={584} cy={578} rx={22} ry={13} fill="#FF4D6D" opacity={0.45} />
          </>
        ) : null}
        <Path d={MOUTH[sleeping ? 'asleep' : mood]} fill={mood === 'cheer' || mood === 'curious' ? ink : 'none'} stroke={ink} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
        {sleeping ? (
          <>
            <Path d="M450 528 Q466 540 482 528" stroke={ink} strokeWidth={10} strokeLinecap="round" fill="none" />
            <Path d="M542 528 Q558 540 574 528" stroke={ink} strokeWidth={10} strokeLinecap="round" fill="none" />
          </>
        ) : null}
      </Svg>
      {sleeping ? null : (
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: size, transformOrigin: `50% ${((528 - 120) / 590) * 100}%` }, eyes]}>
          <Svg width={w} height={size} viewBox={box}>
            {mood === 'cheer' ? (
              <>
                <Path d="M448 536 Q466 506 484 536" stroke={ink} strokeWidth={11} strokeLinecap="round" fill="none" />
                <Path d="M540 536 Q558 506 576 536" stroke={ink} strokeWidth={11} strokeLinecap="round" fill="none" />
              </>
            ) : (
              <>
                <Ellipse cx={466} cy={528} rx={17} ry={mood === 'curious' ? 26 : 23} fill={ink} />
                <Ellipse cx={558} cy={528} rx={17} ry={mood === 'curious' ? 26 : 23} fill={ink} />
                <Circle cx={472} cy={518} r={6} fill="#FFFFFF" />
                <Circle cx={564} cy={518} r={6} fill="#FFFFFF" />
              </>
            )}
          </Svg>
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** What Ember says on Home, by the day's reading and the streak (which counts today once its goal is met). */
export function emberLine(streak: number, minutes: number, goal: number, name?: string): { mood: Mood; line: string } {
  const first = name?.trim().split(/\s+/)[0];
  const you = first ? `, ${first}` : '';
  if (minutes >= goal) return { mood: 'glad', line: streak > 1 ? `Day ${streak}, done. See you tomorrow${you}.` : `Lit for today. See you tomorrow${you}.` };
  if (minutes > 0) {
    const left = Math.max(1, Math.ceil(goal - minutes));
    return { mood: 'curious', line: `${left} more ${left === 1 ? 'minute' : 'minutes'} and today counts.` };
  }
  if (streak <= 0) return { mood: 'asleep', line: 'Read or listen for a while, and I’ll light up.' };
  const h = new Date().getHours();
  if (h >= 20) return { mood: 'waiting', line: `${streak} ${streak === 1 ? 'day' : 'days'} lit so far. A few pages before bed?` };
  return { mood: 'waiting', line: `${streak} ${streak === 1 ? 'day' : 'days'} lit. Today is one page away${you}.` };
}
