import { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOOKS, INTERESTS } from '@/lib/catalog';
import type { Lang } from '@/lib/catalog';
import { setSettings } from '@/lib/settings';

import { BookCover } from './books';
import { BlockPrint, Fade } from './cover';
import { Rise, Tap, tick } from './motion';
import { Button, Icon, IconButton, T } from './parts';
import { GUTTER, K, R, TONES } from './theme';

// The welcome: three short steps, as Headway and Blinkist open, but nothing to sign up for. What the reader picks
// shapes the home's first picks and the daily ring; all of it can be changed later in You.

const GOALS = [
  { min: 5, line: 'A page or two' },
  { min: 15, line: 'A chapter on the bus' },
  { min: 30, line: 'A proper sitting' },
  { min: 60, line: 'Lost in a book' },
];

const FAN = ['sherlock-holmes', 'ponniyin-selvan', 'pride-and-prejudice', 'frankenstein', 'jungle-book'];

export function Welcome() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [langs, setLangs] = useState<Lang[]>(['en', 'ta']);
  const [likes, setLikes] = useState<string[]>([]);
  const [minutes, setMinutes] = useState(15);
  const finish = (skip = false) =>
    setSettings(skip ? { onboarded: true } : { onboarded: true, langs: langs.length ? langs : ['ta', 'en'], interests: likes, dailyMinutes: minutes });

  if (step === 0) return <Hello onStart={() => setStep(1)} onSkip={() => finish(true)} />;

  return (
    <View style={{ flex: 1, backgroundColor: K.ground, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 8, height: 56 }}>
        <IconButton name="arrow-back" label="Back" onPress={() => setStep(step - 1)} />
        <View style={{ flex: 1, flexDirection: 'row', gap: 6 }} accessible accessibilityLabel={`Step ${step} of 2`}>
          {[1, 2].map((n) => (
            <View key={n} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: n <= step ? K.indigo : K.hair }} />
          ))}
        </View>
        <Pressable onPress={() => finish(true)} accessibilityRole="button" hitSlop={8} style={{ paddingHorizontal: 12 }}>
          <T v="label" color={K.mute} style={{ fontSize: 14 }}>
            Skip
          </T>
        </Pressable>
      </View>
      <Animated.View key={step} entering={FadeIn.duration(260).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(120)} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER + 4, paddingTop: 18, paddingBottom: 24, gap: 14 }}>
          {step === 1 ? (
            <>
              <Rise i={0}>
                <T v="title" accessibilityRole="header" style={{ fontSize: 28, lineHeight: 34 }}>
                  What do you like?
                </T>
                <T v="body" color={K.ink2} style={{ marginTop: 6 }}>
                  Books, audiobooks or podcasts: we&apos;ll start your shelf with these. Pick as many as you like.
                </T>
              </Rise>
              <Rise i={1} style={{ flexDirection: 'row', gap: 12, marginTop: 6 }}>
                {(['en', 'ta'] as Lang[]).map((l) => {
                  const on = langs.includes(l);
                  return (
                    <Tap
                      key={l}
                      onPress={() => {
                        tick();
                        setLangs(on ? langs.filter((x) => x !== l) : [...langs, l]);
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      style={{
                        flex: 1,
                        height: 96,
                        borderRadius: R.card,
                        padding: 14,
                        justifyContent: 'space-between',
                        backgroundColor: on ? K.indigoSoft : K.card,
                        borderWidth: 1.5,
                        borderColor: on ? K.indigo : K.hair,
                      }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <T v="title" color={on ? K.indigo : K.ink} style={{ fontSize: 22 }}>
                          {l === 'ta' ? 'தமிழ்' : 'English'}
                        </T>
                        <Icon name={on ? 'check-circle' : 'radio-button-unchecked'} filled={on} color={on ? K.indigo : K.ring} />
                      </View>
                      <T v="meta" color={K.ink2}>
                        {l === 'ta' ? 'Tamil books' : 'English books'}
                      </T>
                    </Tap>
                  );
                })}
              </Rise>
              <Rise i={2} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
                {INTERESTS.map((x) => {
                  const on = likes.includes(x);
                  return (
                    <Tap
                      key={x}
                      onPress={() => {
                        tick();
                        setLikes(on ? likes.filter((y) => y !== x) : [...likes, x]);
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      style={{
                        height: 42,
                        paddingHorizontal: 16,
                        borderRadius: R.pill,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: on ? K.indigo : K.card,
                        borderWidth: 1,
                        borderColor: on ? K.indigo : K.outline,
                      }}>
                      {on ? <Icon name="check" size={17} color="#FFFFFF" /> : null}
                      <T v="label" color={on ? '#FFFFFF' : K.ink} style={{ fontSize: 14 }}>
                        {x}
                      </T>
                    </Tap>
                  );
                })}
              </Rise>
            </>
          ) : (
            <>
              <Rise i={0}>
                <T v="title" accessibilityRole="header" style={{ fontSize: 28, lineHeight: 34 }}>
                  How long a day?
                </T>
                <T v="body" color={K.ink2} style={{ marginTop: 6 }}>
                  Reading and listening both count. A missed day is fine: the ring just starts again.
                </T>
              </Rise>
              {GOALS.map((g, i) => {
                const on = g.min === minutes;
                return (
                  <Rise key={g.min} i={i + 1}>
                    <Tap
                      onPress={() => {
                        tick();
                        setMinutes(g.min);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      style={{
                        height: 76,
                        borderRadius: R.card,
                        paddingHorizontal: 18,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 16,
                        backgroundColor: on ? K.indigoSoft : K.card,
                        borderWidth: 1.5,
                        borderColor: on ? K.indigo : K.hair,
                      }}>
                      <View style={{ width: 54 }}>
                        <T v="numeral" color={on ? K.indigo : K.ink} style={{ fontSize: 26 }}>
                          {g.min}
                        </T>
                        <T v="small" color={K.ink2} style={{ marginTop: -2 }}>
                          min
                        </T>
                      </View>
                      <T v="bodyM" style={{ flex: 1 }}>
                        {g.line}
                      </T>
                      <Icon name={on ? 'radio-button-checked' : 'radio-button-unchecked'} filled={on} color={on ? K.indigo : K.ring} />
                    </Tap>
                  </Rise>
                );
              })}
            </>
          )}
        </ScrollView>
      </Animated.View>
      <View style={{ paddingHorizontal: GUTTER + 4, paddingTop: 10, paddingBottom: insets.bottom + 16, borderTopWidth: 1, borderTopColor: K.hair }}>
        {step === 1 ? (
          <Button label="Continue" onPress={() => setStep(2)} disabled={!langs.length} />
        ) : (
          <Button label="Start reading" icon="auto-stories" onPress={() => finish()} />
        )}
      </View>
    </View>
  );
}

/** The first screen: the endpaper, a fan of free books, and one sentence. */
function Hello({ onStart, onSkip }: { onStart: () => void; onSkip: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cw = Math.min(124, width * 0.3);
  const books = FAN.map((id) => BOOKS.find((b) => b.id === id)!).filter(Boolean);
  const turns = [-16, -8, 0, 8, 16];
  const shifts = [-0.82, -0.44, 0, 0.44, 0.82];
  const top = insets.top + 380;
  return (
    <View style={{ flex: 1, backgroundColor: K.ground }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: top }}>
        <BlockPrint width={width} height={top} tone={{ ...TONES.indigo, ink: '#3A4790' }} scale={0.9} />
        {/* The endpaper fades into the page, as on a book's page. */}
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
          <Fade width={width} height={top * 0.5} color={K.ground} />
        </View>
      </View>
      <View style={{ height: top, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 30 }} importantForAccessibility="no-hide-descendants">
        {books.map((b, i) => (
          <Rise
            key={b.id}
            i={i}
            style={{
              position: 'absolute',
              bottom: 30 + (i === 2 ? 22 : i % 2 ? 10 : 0),
              transform: [{ translateX: (shifts[i] ?? 0) * cw }, { rotate: `${turns[i] ?? 0}deg` }],
              zIndex: 10 - Math.abs(2 - i),
            }}>
            <BookCover b={b} width={i === 2 ? cw * 1.12 : cw} />
          </Rise>
        ))}
      </View>
      <View style={{ flex: 1, paddingHorizontal: GUTTER + 6, paddingTop: 10, justifyContent: 'space-between', paddingBottom: insets.bottom + 16 }}>
        <Rise i={5} style={{ gap: 10 }}>
          <T v="display" accessibilityRole="header" style={{ fontSize: 33, lineHeight: 39 }}>
            Every story you read and hear, in one place
          </T>
          <T v="body" color={K.ink2} style={{ fontSize: 16, lineHeight: 24 }}>
            Free books and audiobooks, podcasts, and a diary that keeps itself, for whatever you read and listen to. In
            English and Tamil, with no ads and no account needed.
          </T>
        </Rise>
        <Rise i={6} style={{ gap: 4 }}>
          <Button label="Get started" onPress={onStart} />
          <Button label="Skip for now" kind="quiet" onPress={onSkip} />
        </Rise>
      </View>
    </View>
  );
}
