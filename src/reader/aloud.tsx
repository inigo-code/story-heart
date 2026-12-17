import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { setSettings, useSettings } from '@/lib/settings';
import { Tap, tick } from '@/ui/motion';
import { Icon, T } from '@/ui/parts';
import { toast } from '@/ui/toast';
import { R } from '@/ui/theme';

import type { ReaderHandle } from './bridge';
import type { ReaderTheme } from './look';

// Read aloud: the phone's own voice reads the book from the page in view, a sentence at a time, each sentence lit on
// the page as it is said and the pages turning with it (reader/main.js finds the sentences). Pausing stops the voice
// and keeps the sentence; playing goes on from it. Tamil books use a Tamil voice when the phone has one.

export const ALOUD_SPEEDS = [0.8, 1, 1.2, 1.5, 2];

type Sentence = { mark: string | null; text: string };

export function useAloud(view: React.RefObject<ReaderHandle | null>, bookLang: string, onSentence: () => void) {
  const look = useSettings().reader;
  const rate = look.aloudRate ?? 1;
  const [on, setOn] = useState(false);
  const [speaking, setSpeaking_] = useState(false);
  // Read by the page's late messages: a block that arrives after a pause isn't said.
  const speakingNow = useRef(false);
  const setSpeaking = (v: boolean) => {
    speakingNow.current = v;
    setSpeaking_(v);
  };
  // Each start or stop gets a number; the voice's late callbacks from an earlier one are ignored.
  const turn = useRef(0);
  const rateNow = useRef(rate);
  const send = (cmd: { cmd: string } & Record<string, unknown>) => view.current?.send(cmd);

  useEffect(
    () => () => {
      turn.current++;
      Speech.stop().catch(() => {});
    },
    [],
  );

  const language = (lang: string) => (/^ta/i.test(lang || bookLang) ? 'ta' : 'en');

  /** The page sent a block's sentences: say them one after another, then ask for the next block. */
  const speak = (items: Sentence[], lang: string) => {
    const mine = turn.current;
    items.forEach((s, i) => {
      Speech.speak(s.text, {
        language: language(lang),
        rate: rateNow.current,
        onStart: () => {
          if (mine !== turn.current) return;
          onSentence();
          if (s.mark) send({ cmd: 'aloud-mark', mark: s.mark });
        },
        onDone:
          i === items.length - 1
            ? () => {
                if (mine === turn.current) send({ cmd: 'aloud-next' });
              }
            : undefined,
        onError: () => {
          if (mine !== turn.current) return;
          stop();
          toast('Your phone’s voice stopped. Try again in a moment.', undefined, 'record-voice-over');
        },
      });
    });
  };

  const hasVoice = async () => {
    if (!/^ta/i.test(bookLang)) return true;
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      // An empty list means the phone hasn't said yet; try anyway.
      return !voices.length || voices.some((v) => /^ta/i.test(v.language));
    } catch {
      return true;
    }
  };

  const start = async (how: 'here' | 'resume' = 'here') => {
    if (!(await hasVoice())) {
      toast('Your phone has no Tamil voice yet. Add one in its settings, under Text-to-speech.', undefined, 'record-voice-over');
      return;
    }
    turn.current++;
    await Speech.stop().catch(() => {});
    setOn(true);
    setSpeaking(true);
    send({ cmd: 'aloud', how });
  };

  const pause = () => {
    turn.current++;
    Speech.stop().catch(() => {});
    setSpeaking(false);
  };

  const stop = () => {
    turn.current++;
    Speech.stop().catch(() => {});
    send({ cmd: 'aloud-stop' });
    setOn(false);
    setSpeaking(false);
  };

  /** A paragraph back or on, said from its start (and playing, if it was paused). */
  const jump = async (cmd: 'aloud-back' | 'aloud-skip') => {
    turn.current++;
    await Speech.stop().catch(() => {});
    setSpeaking(true);
    send({ cmd });
  };
  const back = () => void jump('aloud-back');
  const skip = () => void jump('aloud-skip');

  const toggle = () => (speaking ? pause() : start(on ? 'resume' : 'here'));

  /** The next speed; said from the sentence it's on. */
  const faster = () => {
    const i = ALOUD_SPEEDS.indexOf(rate);
    const next = ALOUD_SPEEDS[(i + 1) % ALOUD_SPEEDS.length]!;
    setSettings({ reader: { ...look, aloudRate: next } });
    rateNow.current = next;
    if (speaking) void start('resume');
  };

  /** What the page said about read aloud. */
  const onPage = (m: { type: 'aloud'; items: Sentence[]; lang: string } | { type: 'aloud-end' }) => {
    if (m.type === 'aloud-end') {
      setOn(false);
      setSpeaking(false);
      return;
    }
    if (speakingNow.current) speak(m.items, m.lang);
  };

  return { on, speaking, rate, start, pause, stop, toggle, back, skip, faster, onPage };
}

export type AloudControl = ReturnType<typeof useAloud>;

/** The bar at the foot of the page while it reads aloud: a paragraph back, play or pause, a paragraph on, the speed,
 * and stop. It stays while it reads; nothing on the page covers it. */
export function AloudBar({ aloud, theme }: { aloud: AloudControl; theme: ReaderTheme }) {
  const button = { width: 44, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const };
  const speed = `${String(aloud.rate).replace(/^0\./, '.')}×`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 52, paddingHorizontal: 6, borderRadius: R.pill, backgroundColor: theme.bar, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.line }}>
      <Tap onPress={aloud.back} accessibilityRole="button" accessibilityLabel="Back a paragraph" scale={0.9} style={button}>
        <Icon name="fast-rewind" size={24} color={theme.fg} filled />
      </Tap>
      <Tap
        onPress={() => {
          tick();
          aloud.toggle();
        }}
        accessibilityRole="button"
        accessibilityLabel={aloud.speaking ? 'Pause reading aloud' : 'Go on reading aloud'}
        scale={0.9}
        style={button}>
        <Icon name={aloud.speaking ? 'pause' : 'play-arrow'} size={28} color={theme.fg} filled />
      </Tap>
      <Tap onPress={aloud.skip} accessibilityRole="button" accessibilityLabel="On a paragraph" scale={0.9} style={button}>
        <Icon name="fast-forward" size={24} color={theme.fg} filled />
      </Tap>
      <Tap onPress={aloud.faster} accessibilityRole="button" accessibilityLabel={`Speed ${aloud.rate} times. Change it`} scale={0.94} style={{ minHeight: 44, minWidth: 50, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }}>
        <T v="numeral" color={theme.fg} style={{ fontSize: 16 }}>
          {speed}
        </T>
      </Tap>
      <View style={{ width: StyleSheet.hairlineWidth * 2, height: 26, backgroundColor: theme.line, marginHorizontal: 4 }} />
      <Tap onPress={aloud.stop} accessibilityRole="button" accessibilityLabel="Stop reading aloud" scale={0.9} style={button}>
        <Icon name="stop" size={24} color={theme.fg} filled />
      </Tap>
    </View>
  );
}
