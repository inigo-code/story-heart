import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { articleOf, findSummary, keptSummary, summaryText, type Summary } from '@/lib/summary';
import { Cover, artFor } from '@/ui/cover';
import { Rise, tick } from '@/ui/motion';
import { Button, Page, T } from '@/ui/parts';
import { C, GUTTER, R, hasTamil } from '@/ui/theme';
import { toast } from '@/ui/toast';

// A book's summary (from its page's Summary card, or the Summaries shelf): its cover, how long it takes to read, then
// the summary part by part (a novel's plot, or a book's ideas one by one, as Headway sets them), to read or hear in the
// phone's own voice, and at the foot the Wikipedia article it comes from, its writers and its licence.

const WPM = 220;

export default function SummaryPage() {
  const { title = '', author = '', lang: l, cover, free } = useLocalSearchParams<{ title: string; author?: string; lang?: string; cover?: string; free?: string }>();
  const lang = l === 'ta' ? 'ta' : 'en';
  const router = useRouter();
  const [sum, setSum] = useState<Summary | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const turn = useRef(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const ref = keptSummary(title, author, lang) ?? (await findSummary(title, author, lang));
      if (!ref) return live && setSum(null);
      const s = await summaryText(ref);
      if (live) setSum(s.parts.length ? s : null);
    })().catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [title, author, lang, round]);

  useEffect(
    () => () => {
      turn.current++;
      Speech.stop().catch(() => {});
    },
    [],
  );

  const listen = () => {
    tick();
    turn.current++;
    if (speaking || !sum) {
      Speech.stop().catch(() => {});
      return setSpeaking(false);
    }
    const mine = turn.current;
    // Android's voice takes a few thousand characters at a time: a part's title, then each paragraph.
    const lines = sum.parts.flatMap((p) => [p.title, ...p.paras.map((x) => x.text.replace(/^• /, ''))]);
    setSpeaking(true);
    lines.forEach((text, i) =>
      Speech.speak(text, {
        language: lang,
        onDone:
          i === lines.length - 1
            ? () => {
                if (mine === turn.current) setSpeaking(false);
              }
            : undefined,
        onError: () => {
          if (mine !== turn.current) return;
          setSpeaking(false);
          toast('Your phone’s voice stopped. Try again in a moment.', undefined, 'record-voice-over');
        },
      }),
    );
  };

  const minutes = sum ? Math.max(1, Math.round(sum.words / WPM)) : 0;
  const ta = lang === 'ta' || hasTamil(title);

  return (
    <Page>
      <Rise i={0} style={{ alignItems: 'center', paddingHorizontal: GUTTER, marginTop: 4 }}>
        <Cover width={120} title={title} author={author} uri={cover || undefined} art={artFor(title)} />
        <T v="title" accessibilityRole="header" style={{ textAlign: 'center', marginTop: 18 }}>
          {title}
        </T>
        {author ? (
          <T v="bodyM" color={C.ink2} style={{ textAlign: 'center', marginTop: 2 }}>
            {author}
          </T>
        ) : null}
        <T v="meta" color={C.mute} style={{ marginTop: 6 }}>
          {sum ? `From Wikipedia · ${minutes} min read` : 'From Wikipedia'}
        </T>
      </Rise>

      {sum ? (
        <>
          <Rise i={1} style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 18, paddingHorizontal: GUTTER }}>
            <Button kind="fill" small icon={speaking ? 'stop' : 'headphones'} label={speaking ? 'Stop' : 'Listen'} onPress={listen} />
            {free ? <Button kind="quiet" small icon="menu-book" label="Read the book" onPress={() => router.push(`/book/${free}`)} /> : null}
          </Rise>
          {sum.ref.kind === 'plot' ? (
            <T v="meta" color={C.ink2} style={{ textAlign: 'center', marginTop: 14, paddingHorizontal: GUTTER }}>
              The whole story, ending included.
            </T>
          ) : null}

          <View style={{ marginTop: 26, paddingHorizontal: GUTTER, gap: 28 }}>
            {sum.parts.map((p, i) => (
              <View key={`${i}-${p.title}`}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 8 }}>
                  {sum.ref.kind === 'ideas' && sum.parts.length > 1 ? (
                    <View style={{ minWidth: 28, height: 28, borderRadius: 14, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
                      <T v="small" color={C.onInk} allowFontScaling={false}>
                        {String(i + 1)}
                      </T>
                    </View>
                  ) : null}
                  <T v="section" style={{ flex: 1 }}>
                    {p.title}
                  </T>
                </View>
                {p.paras.map((x, k) =>
                  x.head ? (
                    <T key={k} v="label" style={{ marginTop: 12, marginBottom: 4 }}>
                      {x.text}
                    </T>
                  ) : (
                    <T key={k} v="read" color={C.ink} style={{ marginTop: k ? 12 : 0, fontSize: 17, lineHeight: ta ? 34 : 28 }}>
                      {x.text}
                    </T>
                  ),
                )}
              </View>
            ))}
          </View>

          <View style={{ marginHorizontal: GUTTER, marginTop: 32, padding: 16, borderRadius: R.card, backgroundColor: C.band, gap: 4 }}>
            <T v="metaM">{`From Wikipedia’s article “${sum.ref.page}”`}</T>
            <T v="meta" color={C.ink2}>
              {`By its writers, under CC BY-SA 4.0: ${articleOf(sum.ref)}. Only the summary is shown, as it was written.`}
            </T>
          </View>
        </>
      ) : sum === null ? (
        <T v="body" color={C.ink2} style={{ textAlign: 'center', marginTop: 28, paddingHorizontal: GUTTER * 2 }}>
          There’s no summary of this book yet.
        </T>
      ) : failed ? (
        <View style={{ alignItems: 'center', marginTop: 28, gap: 12, paddingHorizontal: GUTTER * 2 }}>
          <T v="body" color={C.ink2} style={{ textAlign: 'center' }}>
            The summary didn’t come. Check your connection and try again.
          </T>
          <Button kind="quiet" small icon="refresh" label="Try again" onPress={() => {
              setFailed(false);
              setRound((n) => n + 1);
            }} />
        </View>
      ) : (
        <View style={{ paddingHorizontal: GUTTER, marginTop: 32, gap: 10 }}>
          {[60, 100, 92, 96, 70].map((w, i) => (
            <View key={i} style={{ width: `${w}%`, height: i ? 13 : 20, borderRadius: 6, backgroundColor: C.band, marginBottom: i ? 0 : 8 }} />
          ))}
        </View>
      )}
    </Page>
  );
}
