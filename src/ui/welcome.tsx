import { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOOKS, INTEREST_GROUPS } from '@/lib/catalog';
import { setSettings } from '@/lib/settings';

import { BookCover } from './books';
import { Rise, Tap, tick } from './motion';
import { Button, Chip, Icon, RoundButton, T } from './parts';
import type { IconName } from './parts';
import { C, GUTTER, R } from './theme';

// The welcome, as Headway opens: one question a screen, big answers, nothing to sign up for. What the reader picks
// shapes the home's first picks and the daily ring; all of it can be changed later from You. It never asks for a
// language: Story Heart is for readers anywhere, and the library has a language filter.

const ICONS: Record<string, IconName> = {
  'Literary fiction': 'auto-stories',
  'Mystery & thriller': 'search',
  Romance: 'favorite-border',
  'Science fiction': 'rocket-launch',
  Fantasy: 'castle',
  Horror: 'dark-mode',
  'Historical fiction': 'history-edu',
  Adventure: 'sailing',
  Classics: 'menu-book',
  'Short stories': 'short-text',
  Poetry: 'edit-note',
  'Young adult': 'school',
  'Children’s': 'child-care',
  'Comics & graphic novels': 'photo-library',
  'Self-help': 'self-improvement',
  'Business & money': 'trending-up',
  'Biography & memoir': 'person-outline',
  History: 'account-balance',
  'Science & nature': 'eco',
  Psychology: 'psychology',
  Philosophy: 'lightbulb',
  'Spirituality & religion': 'spa',
  'Health & wellness': 'favorite',
  'True crime': 'gavel',
  Travel: 'travel-explore',
  'Politics & society': 'groups',
  'Tamil literature': 'translate',
  Audiobooks: 'headphones',
  Podcasts: 'podcasts',
};

const GOALS: { min: number; line: string; icon: IconName }[] = [
  { min: 5, line: 'A page or two', icon: 'coffee' },
  { min: 15, line: 'A chapter on the bus', icon: 'directions-bus' },
  { min: 30, line: 'A proper sitting', icon: 'weekend' },
  { min: 60, line: 'Lost in a book', icon: 'nights-stay' },
];

const FAN = ['sherlock-holmes', 'meditations', 'pride-and-prejudice', 'ponniyin-selvan', 'frankenstein'];

export function Welcome() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [likes, setLikes] = useState<string[]>([]);
  const [minutes, setMinutes] = useState(15);
  const finish = (skip = false) => setSettings(skip ? { onboarded: true } : { onboarded: true, interests: likes, dailyMinutes: minutes });

  if (step === 0) return <Hello onStart={() => setStep(1)} onSkip={() => finish(true)} />;

  return (
    <View style={{ flex: 1, backgroundColor: C.page, paddingTop: insets.top + 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 12, height: 52 }}>
        <RoundButton name="arrow-back" label="Back" onPress={() => setStep(step - 1)} />
        <View style={{ flex: 1, flexDirection: 'row', gap: 6 }} accessible accessibilityLabel={`Step ${step} of 2`}>
          {[1, 2].map((n) => (
            <View key={n} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: n <= step ? C.ink : C.line }} />
          ))}
        </View>
        <Pressable onPress={() => finish(true)} accessibilityRole="button" hitSlop={10} style={{ paddingHorizontal: 6 }}>
          <T v="label" color={C.ink2} style={{ fontSize: 14 }}>
            Skip
          </T>
        </Pressable>
      </View>
      <Animated.View key={step} entering={FadeIn.duration(260).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(120)} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 20, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          {step === 1 ? (
            <>
              <Rise i={0}>
                <T v="display" accessibilityRole="header" style={{ fontSize: 33, lineHeight: 37 }}>
                  What do you like to read and hear?
                </T>
                <T v="body" color={C.ink2} style={{ marginTop: 10, fontSize: 16 }}>
                  Pick a few. We’ll fill your first shelf with them.
                </T>
              </Rise>
              {INTEREST_GROUPS.map((g, gi) => (
                <Rise key={g.title} i={gi + 1} style={{ marginTop: 22 }}>
                  <T v="metaM" color={C.mute} accessibilityRole="header">
                    {g.title}
                  </T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                    {g.items.map((x) => {
                      const on = likes.includes(x);
                      return (
                        <Chip
                          key={x}
                          label={x}
                          icon={ICONS[x]}
                          on={on}
                          onPress={() => {
                            tick();
                            setLikes(on ? likes.filter((y) => y !== x) : [...likes, x]);
                          }}
                        />
                      );
                    })}
                  </View>
                </Rise>
              ))}
            </>
          ) : (
            <>
              <Rise i={0}>
                <T v="display" accessibilityRole="header" style={{ fontSize: 33, lineHeight: 37 }}>
                  How long a day?
                </T>
                <T v="body" color={C.ink2} style={{ marginTop: 10, fontSize: 16 }}>
                  Reading and listening both count. A missed day is fine: the ring just starts again.
                </T>
              </Rise>
              <View style={{ gap: 10, marginTop: 24 }}>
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
                        scale={0.98}
                        style={{
                          height: 76,
                          borderRadius: R.card,
                          paddingHorizontal: 18,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 14,
                          backgroundColor: on ? C.band : C.white,
                          borderWidth: on ? 2 : 1,
                          borderColor: on ? C.ink : C.outline,
                        }}>
                        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: on ? C.ink : C.band, alignItems: 'center', justifyContent: 'center' }}>
                          <Icon name={g.icon} size={22} color={on ? C.white : C.ink} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <T v="label" style={{ fontSize: 16 }}>{`${g.min} minutes`}</T>
                          <T v="meta" color={C.ink2}>
                            {g.line}
                          </T>
                        </View>
                        <Icon name={on ? 'check-circle' : 'radio-button-unchecked'} filled={on} color={on ? C.ink : C.outline} />
                      </Tap>
                    </Rise>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>
      </Animated.View>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 10, paddingBottom: insets.bottom + 14 }}>
        {step === 1 ? (
          <Button label={likes.length ? `Continue with ${likes.length}` : 'Continue'} onPress={() => setStep(2)} />
        ) : (
          <Button label="Start reading" onPress={() => finish()} />
        )}
      </View>
    </View>
  );
}

/** The first screen: a fan of free books on the soft band, and one sentence. */
function Hello({ onStart, onSkip }: { onStart: () => void; onSkip: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const cw = Math.min(124, width * 0.29);
  const books = FAN.map((id) => BOOKS.find((b) => b.id === id)!).filter(Boolean);
  const turns = [-14, -7, 0, 7, 14];
  const shifts = [-0.8, -0.42, 0, 0.42, 0.8];
  const lifts = [0, 14, 26, 14, 0];
  const stage = Math.min(430, height * 0.52);
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <View style={{ height: insets.top + stage, backgroundColor: C.band, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 34 }} importantForAccessibility="no-hide-descendants">
          {books.map((b, i) => (
            <Rise
              key={b.id}
              i={Math.abs(2 - i)}
              style={{
                position: 'absolute',
                bottom: 34 + (lifts[i] ?? 0),
                transform: [{ translateX: (shifts[i] ?? 0) * cw }, { rotate: `${turns[i] ?? 0}deg` }],
                zIndex: 10 - Math.abs(2 - i),
              }}>
              <BookCover b={b} width={i === 2 ? cw * 1.1 : cw} />
            </Rise>
          ))}
        </View>
      </View>
      <View style={{ flex: 1, paddingHorizontal: GUTTER + 2, paddingTop: 26, justifyContent: 'space-between', paddingBottom: insets.bottom + 14 }}>
        <Rise i={4} style={{ gap: 12 }}>
          <T v="display" accessibilityRole="header" style={{ fontSize: 35, lineHeight: 39 }}>
            Every story you read and hear, in one place
          </T>
          <T v="body" color={C.ink2} style={{ fontSize: 16, lineHeight: 24 }}>
            Books, comics, audiobooks and podcasts: free ones, your own files and your own servers, with a diary that keeps
            itself. No ads, and no account needed.
          </T>
        </Rise>
        <Rise i={5} style={{ gap: 6 }}>
          <Button label="Get started" onPress={onStart} />
          <Button label="Skip for now" kind="quiet" onPress={onSkip} />
        </Rise>
      </View>
    </View>
  );
}
