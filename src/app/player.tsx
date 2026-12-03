// Plain React in this file: it reads the app's stores while drawing (heardOf, entry, placeOf and the like), and the
// React Compiler would keep their first answers, so a shelf, a mark or a place would change and the page wouldn't.
'use no memo';

import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { book as findBook } from '@/lib/catalog';
import { SPEEDS, fractionOf, seekBy, seekTo, setRate, setSleep, skipTo, stop, toggle, usePlayer } from '@/lib/player';
import { BookCover } from '@/ui/books';
import { artFor, tintOf } from '@/ui/cover';
import { Tap, tick } from '@/ui/motion';
import { Icon, RoundButton, T } from '@/ui/parts';
import { Track } from '@/ui/track';
import { C, GUTTER, R } from '@/ui/theme';

// The player: what's playing, large, on its book's own colour (the cover's tint, as on its page). The part's place
// with a slider; back 10 seconds, play, on 30; the part before and after; speed, a sleep timer and the parts
// (chapters) to jump to; who read it. The lock screen and notification carry the same controls.

const clock = (secs: number) => {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};

/** "7 h 20 min", "45 min". */
const leftLabel = (secs: number) => {
  const m = Math.round(secs / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.max(1, m)} min`;
};

const SLEEPS: { label: string; v: number | 'part' | null }[] = [
  { label: 'Off', v: null },
  { label: '15 minutes', v: 15 },
  { label: '30 minutes', v: 30 },
  { label: '45 minutes', v: 45 },
  { label: '1 hour', v: 60 },
  { label: 'End of this part', v: 'part' },
];

export default function PlayerPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const s = usePlayer();
  const [scrub, setScrub] = useState<number | null>(null);
  const [sheet, setSheet] = useState<null | 'parts' | 'sleep'>(null);
  const item = s.item;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!item) {
    return (
      <View style={{ flex: 1, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <T v="body" color={C.white}>
          Nothing is playing.
        </T>
        <RoundButton name="close" label="Close" glass onPress={close} />
      </View>
    );
  }
  const b = item.bookId ? findBook(item.bookId) : undefined;
  // A book's page colour, or a show's (as on its page).
  const bg = tintOf(b ? b.art : artFor(item.by));
  const part = item.tracks[s.index];
  const dur = s.duration || part?.secs || 0;
  const time = scrub != null ? scrub * dur : s.time;
  const many = item.tracks.length > 1;
  // Time left in the whole book, at the chosen speed, as the audiobook apps show it.
  const bookLeft = (item.tracks.slice(s.index + 1).reduce((a, t) => a + t.secs, 0) + Math.max(0, dur - time)) / (s.rate || 1);
  const cover = Math.min(width * 0.62, 260);
  const dim = 'rgba(255,255,255,0.66)';
  const sleepOn = s.sleep !== null;
  const sleepLeft = s.sleepLeft;
  const button = { width: 56, height: 56, alignItems: 'center' as const, justifyContent: 'center' as const };

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 }}>
          <RoundButton name="keyboard-arrow-down" label="Close the player" glass onPress={close} />
          <RoundButton
            name="stop"
            label="Stop and put it away"
            glass
            onPress={() => {
              tick();
              stop();
              close();
            }}
          />
        </View>

        <View style={{ alignItems: 'center', marginTop: 18 }}>
          {b ? (
            <BookCover b={b} width={cover} />
          ) : item.art ? (
            <Image source={{ uri: item.art }} style={{ width: cover, height: cover, borderRadius: R.card }} contentFit="cover" />
          ) : (
            <View style={{ width: cover, height: cover, borderRadius: R.card, backgroundColor: 'rgba(255,255,255,0.1)' }} />
          )}
        </View>

        <View style={{ paddingHorizontal: GUTTER, marginTop: 26, gap: 4 }}>
          <T v="title" color={C.white} numberOfLines={2} accessibilityRole="header">
            {item.title}
          </T>
          <T v="bodyM" color={dim} numberOfLines={1}>
            {item.by}
          </T>
          {many && part ? (
            <T v="meta" color={dim} numberOfLines={2} style={{ marginTop: 6 }}>
              {`${part.title} · ${s.index + 1} of ${item.tracks.length}`}
            </T>
          ) : null}
          {many && bookLeft > 60 ? (
            <T v="meta" color={dim} numberOfLines={1}>
              {`${leftLabel(bookLeft)} left in the book${s.rate !== 1 ? ` at ${s.rate}×` : ''}`}
            </T>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: GUTTER, marginTop: 18 }}>
          <Track
            value={dur ? time / dur : 0}
            label="Place in this part"
            step={0.01}
            look={{ rail: 'rgba(255,255,255,0.22)', fill: C.white, ring: bg, thick: 4, knob: 18 }}
            onMove={setScrub}
            onDone={(v) => {
              setScrub(null);
              seekTo(v * dur);
            }}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="small" color={dim}>
              {clock(time)}
            </T>
            <T v="small" color={dim}>
              {`−${clock(dur - time)}`}
            </T>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14 }}>
          {many ? (
            <Tap onPress={() => skipTo(s.index - 1)} disabled={s.index === 0} accessibilityRole="button" accessibilityLabel="The part before" scale={0.88} style={[button, { opacity: s.index === 0 ? 0.35 : 1 }]}>
              <Icon name="skip-previous" size={32} color={C.white} filled />
            </Tap>
          ) : null}
          <Tap onPress={() => seekBy(-10)} accessibilityRole="button" accessibilityLabel="Back 10 seconds" scale={0.88} style={button}>
            <Icon name="replay-10" size={34} color={C.white} />
          </Tap>
          <Tap
            onPress={() => {
              tick();
              toggle();
            }}
            accessibilityRole="button"
            accessibilityLabel={s.buffering ? 'Loading. Pause' : s.playing ? 'Pause' : s.failed ? 'Try again' : 'Play'}
            scale={0.92}
            style={{ width: 78, height: 78, borderRadius: 39, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', marginHorizontal: 8 }}>
            {s.buffering ? <ActivityIndicator size={74} color={bg} style={StyleSheet.absoluteFill} /> : null}
            <Icon name={s.failed ? 'refresh' : s.playing ? 'pause' : 'play-arrow'} size={s.buffering ? 34 : 44} color={bg} filled />
          </Tap>
          <Tap onPress={() => seekBy(30)} accessibilityRole="button" accessibilityLabel="On 30 seconds" scale={0.88} style={button}>
            <Icon name="forward-30" size={34} color={C.white} />
          </Tap>
          {many ? (
            <Tap onPress={() => skipTo(s.index + 1)} disabled={s.index >= item.tracks.length - 1} accessibilityRole="button" accessibilityLabel="The next part" scale={0.88} style={[button, { opacity: s.index >= item.tracks.length - 1 ? 0.35 : 1 }]}>
              <Icon name="skip-next" size={32} color={C.white} filled />
            </Tap>
          ) : null}
        </View>
        {/* Always there, so the buttons under it don't jump when it comes and goes. */}
        <T v="small" color={dim} style={{ textAlign: 'center', marginTop: 6 }} accessibilityLiveRegion="polite">
          {s.failed ? 'This part didn’t come. Tap play to try again.' : s.buffering ? 'Loading…' : ' '}
        </T>

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 22, paddingHorizontal: GUTTER, flexWrap: 'wrap' }}>
          <Chip
            icon="speed"
            label={`${s.rate}×`}
            a11y={`Speed ${s.rate} times. Change it`}
            onPress={() => {
              tick();
              setRate(SPEEDS[(SPEEDS.indexOf(s.rate) + 1) % SPEEDS.length] ?? 1);
            }}
          />
          <Chip icon="bedtime" label={sleepOn ? (sleepLeft ? `${sleepLeft} min` : item.kind === 'episode' ? 'End' : 'End of part') : 'Sleep'} on={sleepOn} a11y="Sleep timer" onPress={() => setSheet('sleep')} />
          {many ? <Chip icon="format-list-bulleted" label="Parts" a11y="All the parts" onPress={() => setSheet('parts')} /> : null}
        </View>

        <View style={{ paddingHorizontal: GUTTER, marginTop: 28, gap: 4 }}>
          {item.credit ? (
            <T v="meta" color={dim} style={{ textAlign: 'center' }}>
              {item.credit}
            </T>
          ) : null}
          {item.kind === 'audiobook' ? (
            <T v="small" color="rgba(255,255,255,0.5)" style={{ textAlign: 'center' }}>
              {`${item.key.startsWith('abs:') ? 'From your library' : 'Public domain'} · ${Math.round(fractionOf(s) * 100)}% heard`}
            </T>
          ) : null}
        </View>
      </ScrollView>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: bg }} />

      <Modal visible={!!sheet} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setSheet(null)}>
        <Pressable onPress={() => setSheet(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.38)', justifyContent: 'flex-end' }} accessibilityLabel="Close">
          <Pressable style={{ backgroundColor: C.page, borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: '78%', paddingBottom: insets.bottom + 16 }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginTop: 10, marginBottom: 10 }} />
            <T v="section" style={{ paddingHorizontal: GUTTER, marginBottom: 6 }}>
              {sheet === 'sleep' ? 'Sleep timer' : 'Parts'}
            </T>
            <ScrollView>
              {sheet === 'sleep'
                ? SLEEPS.map((o) => {
                    const on = o.v === null ? !sleepOn : o.v === 'part' ? s.sleep === 'part' : false;
                    return (
                      <Tap
                        key={o.label}
                        onPress={() => {
                          tick();
                          setSleep(o.v);
                          setSheet(null);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        scale={0.99}
                        style={styles.row}>
                        <T v={on ? 'label' : 'body'} style={{ flex: 1 }}>
                          {o.v === 'part' && !many ? (item.kind === 'episode' ? 'End of this episode' : 'At the end') : o.label}
                        </T>
                        {on ? <Icon name="check" size={20} color={C.ink} /> : null}
                      </Tap>
                    );
                  })
                : item.tracks.map((t, i) => {
                    const on = i === s.index;
                    return (
                      <Tap
                        key={`${i}`}
                        onPress={() => {
                          tick();
                          skipTo(i);
                          setSheet(null);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        scale={0.99}
                        style={styles.row}>
                        <T v="small" color={C.mute} style={{ width: 28 }}>
                          {String(i + 1)}
                        </T>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <T v={on ? 'label' : 'body'} numberOfLines={2}>
                            {t.title}
                          </T>
                          {t.by ? (
                            <T v="small" color={C.mute} numberOfLines={1}>
                              {t.by}
                            </T>
                          ) : null}
                        </View>
                        <T v="small" color={C.mute}>
                          {t.secs ? clock(t.secs) : ''}
                        </T>
                      </Tap>
                    );
                  })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function Chip({ icon, label, a11y, on, onPress }: { icon: 'speed' | 'bedtime' | 'format-list-bulleted'; label: string; a11y: string; on?: boolean; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} scale={0.95} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: R.pill, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: on ? C.white : 'rgba(255,255,255,0.14)' }}>
      <Icon name={icon} size={19} color={on ? C.ink : C.white} />
      <T v="label" color={on ? C.ink : C.white} style={{ fontSize: 14 }}>
        {label}
      </T>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: GUTTER, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
});
