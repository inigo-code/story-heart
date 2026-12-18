import { useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';

import { STORY_SHELVES, findLines, moodLines, shelfCounts } from '@/lib/storyLines';
import type { LineMood, StoryLine, StoryShelf } from '@/lib/storyLines';
import { tick } from '@/ui/motion';
import { Chip, Icon, Page, T } from '@/ui/parts';
import { lineLangs, useSettings } from '@/lib/settings';
import { LineCard, LineOfTheDay, linesAbout, openLine, useLineOfTheDay, useLines, useReaderLines } from '@/ui/storyLines';
import { C, F, GUTTER, R, inputFont } from '@/ui/theme';

// StoryLines: the bank of lines from books, on shelves by what they're about, searchable. It opens on For you: lines
// from the reader's own books and writers, then lines for how their reading stands today. A search looks through every
// shelf. A line opens in a sheet, to keep in Quotes, share as a picture, or read its book when it's in the library.

const MOOD_NOTE: Record<LineMood, string> = {
  out: 'For lighting your flame again',
  met: 'For a day well read',
  waiting: 'For today’s pages',
  new: 'To start you off',
};

export default function StoryLines() {
  const all = useLines();
  const counts = shelfCounts(all);
  const shelves = STORY_SHELVES.filter((s) => counts[s.key] > 0);
  const { mine, mood } = useReaderLines();
  const langs = lineLangs(useSettings());
  const day = useLineOfTheDay();
  const forYou = [...mine, ...moodLines(mood, mine, langs)].filter((l) => l.id !== day?.id).slice(0, 80);
  const [shelf, setShelf] = useState<StoryShelf | 'you'>('you');
  const [find, setFind] = useState('');
  const searching = find.trim().length > 0;
  const shown = searching ? findLines(all, find, null) : shelf === 'you' ? forYou : findLines(all, '', shelf);
  const about = shelf === 'you' ? null : STORY_SHELVES.find((s) => s.key === shelf);
  const youNote = mine.length ? `From your shelves, then ${MOOD_NOTE[mood].charAt(0).toLowerCase()}${MOOD_NOTE[mood].slice(1)}` : MOOD_NOTE[mood];

  // The search, its shelves and the note under them stay under the top bar as the lines scroll (Inigo, 2026-12-18).
  const pinned = (
    <View style={{ paddingTop: 4 }}>
      <View
        style={{
          marginHorizontal: GUTTER,
          marginTop: 4,
          minHeight: 48,
          borderRadius: R.md,
          backgroundColor: C.band,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          gap: 10,
        }}>
        <Icon name="search" size={21} color={C.ink2} />
        <TextInput
          value={find}
          onChangeText={setFind}
          placeholder="Search lines, writers and books"
          placeholderTextColor={C.mute}
          selectionColor={C.flame}
          accessibilityLabel="Search StoryLines"
          returnKeyType="search"
          style={[
            {
              flex: 1,
              ...inputFont(F.sans, 16, find),
              color: C.ink,
              paddingVertical: 0,
            },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          ]}
        />
      </View>

      {searching ? null : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: GUTTER,
            paddingTop: 14,
            gap: 8,
          }}>
          <Chip
            label="For you"
            on={shelf === 'you'}
            onPress={() => {
              tick();
              setShelf('you');
            }}
          />
          {shelves.map((s) => (
            <Chip
              key={s.key}
              label={s.label}
              on={shelf === s.key}
              onPress={() => {
                tick();
                setShelf(s.key);
              }}
            />
          ))}
        </ScrollView>
      )}

      <T v="meta" color={C.ink2} style={{ paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 14 }}>
        {searching
          ? shown.length
            ? `${shown.length} ${shown.length === 1 ? 'line' : 'lines'} with those words`
            : 'No line has those words'
          : about
            ? `${about.note} · ${counts[about.key]} lines`
            : youNote}
      </T>
    </View>
  );

  return (
    <Page<StoryLine>
      toTop
      pinned={pinned}
      title="StoryLines"
      sub={`${linesAbout(all.length, langs)}. Keep the ones that stay with you.`}
      list={{
        data: shown,
        keyOf: (l) => l.id,
        row: (l) => (
          <View style={{ paddingHorizontal: GUTTER, paddingBottom: 14 }}>
            <LineCard l={l} onPress={() => openLine(l)} />
          </View>
        ),
      }}>
      {day ? <LineOfTheDay l={day} /> : null}
    </Page>
  );
}
