// The widget library calls these components as plain functions, outside React. The React Compiler (on for the whole app)
// would give them a hook, which throws there and leaves the widget blank.
'use no memo';

import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import type { ColorProp, ImageWidgetSource } from 'react-native-android-widget';

import { C, F, R, fontFor, hasTamil } from '@/ui/theme';

import type { Picture, Reading } from './reading';

// Home's Continue card on the phone's home screen: the same dark stage by day and at night, the cover, the title in the
// serif, the way through in orange, and Sudar at its foot as he is today. Drawn by Android from this description, so
// only the widget library's own pieces are used. All of it is one button: the book, where it was left.

const c = (hex: string) => hex as ColorProp;
const pic = (p: Picture) => p as ImageWidgetSource;
const PAD = 14;
/** Type grows with the phone's text size only so far, or a widget's fixed height would cut it. */
const MOST = 1.3;

type Size = { width: number; height: number; type?: number };

export function ReadingWidget({ r, width, height, type = 1 }: { r: Reading } & Size) {
  const k = Math.min(type, MOST);
  const small = width < 210;
  const uri = r.book ? 'storyheart://continue' : r.locked ? 'storyheart://' : 'storyheart://library';
  const box = {
    height: 'match_parent',
    width: 'match_parent',
    backgroundColor: c(C.stage),
    borderRadius: R.hero,
    padding: PAD,
  } as const;
  const say = r.book ? `${r.book.title}. ${r.book.line}. ${r.day}` : r.locked ? `Story Heart. ${r.day}` : `Pick your next story. ${r.day}`;

  if (small) {
    const coverH = Math.max(60, Math.min(132, height - PAD * 2 - (r.book ? 44 * k : 24 * k)));
    const foxW = Math.min(76, width - PAD * 2 - (r.book ? (coverH * 2) / 3 + 6 : 0));
    return (
      <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri }} accessibilityLabel={say} style={{ ...box, flexDirection: 'column', justifyContent: 'space-between' }}>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: r.book ? 'space-between' : 'center', alignItems: 'flex-end' }}>
          {r.book ? <Cover p={r.book.cover} height={coverH} /> : null}
          {r.sudar && foxW > 34 ? <ImageWidget image={pic(r.sudar)} imageWidth={r.book ? foxW : coverH} imageHeight={r.book ? foxW : coverH} resizeMode="contain" /> : null}
        </FlexWidget>
        {r.book ? (
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
            <Line text={r.book.title} family={F.title} size={(hasTamil(r.book.title) ? 13 : 15) * k} color={C.cream} />
            <Bar part={r.book.part} />
          </FlexWidget>
        ) : (
          <Line text={r.locked ? r.day : 'Pick your next story'} family={F.sansSemi} size={13 * k} color={C.cream} />
        )}
      </FlexWidget>
    );
  }

  const inner = height - PAD * 2;
  const coverH = Math.min(inner, 210, (width * 0.38 * 3) / 2);
  const tall = inner >= 150 * k;
  const two = inner >= 176 * k;
  // As big as the room between the title and the bar he stands on, with "Day 26, done" on one line beside him.
  const fox = tall ? Math.min(r.book ? 92 : 128, inner - (two ? 100 : 76) * k) : Math.min(64, inner * 0.55);
  // Tamil letters are wider and taller.
  const title = (tall ? 20 : 17) - (r.book && hasTamil(r.book.title) ? 3 : 0);
  return (
    <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri }} accessibilityLabel={say} style={{ ...box, flexDirection: 'row', alignItems: 'center' }}>
      {r.book ? <Cover p={r.book.cover} height={coverH} /> : null}
      <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', justifyContent: 'space-between', marginLeft: r.book ? 14 : 4 }}>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          <Line text={r.book ? r.book.title : r.locked ? 'Story Heart' : 'Pick your next story'} family={F.title} size={title * k} color={C.cream} lines={two ? 2 : 1} />
          {r.book ? (
            inner >= 100 * k ? <Line text={r.book.author} family={F.sans} size={13 * k} color={C.cream2} top={2} /> : null
          ) : (
            <Line text={r.locked ? 'Your book is kept behind App lock' : 'Books, audiobooks and comics, free to read'} family={F.sans} size={13 * k} color={C.cream2} top={2} lines={2} />
          )}
        </FlexWidget>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'flex-end' }}>
            <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
              <Line text={r.day} family={F.sansSemi} size={13 * k} color={C.flame} lines={tall ? 2 : 1} />
              {r.book ? <Line text={r.book.line} family={F.sans} size={13 * k} color={C.cream2} top={2} lines={tall ? 2 : 1} /> : null}
            </FlexWidget>
            {r.sudar ? <ImageWidget image={pic(r.sudar)} imageWidth={fox} imageHeight={fox} resizeMode="contain" style={{ marginLeft: 2 }} /> : null}
          </FlexWidget>
          {r.book ? <Bar part={r.book.part} /> : null}
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}

function Line({ text, family, size, color, lines = 1, top = 0 }: { text: string; family: string; size: number; color: string; lines?: number; top?: number }) {
  return <TextWidget text={text} allowFontScaling={false} maxLines={lines} truncate="END" style={{ fontFamily: fontFor(family, text), fontSize: Math.round(size * 2) / 2, color: c(color), marginTop: top }} />;
}

/** The way through: orange over a quiet track, as on the Continue card. */
function Bar({ part }: { part: number }) {
  // Whole numbers: Android's side cuts a fraction to nothing.
  const p = Math.round(Math.max(0.03, Math.min(1, part)) * 100);
  return (
    <FlexWidget style={{ width: 'match_parent', height: 5, borderRadius: 3, backgroundColor: 'rgba(246, 239, 230, 0.16)', flexDirection: 'row', marginTop: 6 }}>
      <FlexWidget style={{ flex: p, height: 5, borderRadius: 3, backgroundColor: c(C.flame) }} />
      {p < 100 ? <FlexWidget style={{ flex: 100 - p, height: 5 }} /> : null}
    </FlexWidget>
  );
}

/** The cover, with the app's soft crease by the spine. A book whose cover hasn't been kept yet has a plain board. */
function Cover({ p, height }: { p?: Picture; height: number }) {
  const h = Math.round(height);
  const w = Math.round((h * 2) / 3);
  if (!p) return <FlexWidget style={{ width: w, height: h, borderRadius: R.xs, backgroundColor: c(C.stage2) }} />;
  return (
    <OverlapWidget style={{ width: w, height: h }}>
      <ImageWidget image={pic(p)} imageWidth={w} imageHeight={h} radius={R.xs} resizeMode="cover" />
    </OverlapWidget>
  );
}
