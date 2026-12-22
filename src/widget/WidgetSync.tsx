// Reads the diary and the day while drawing, which the React Compiler would keep from the first time.
'use no memo';

import { Directory, File } from 'expo-file-system';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { bundledCover, refCoverUri } from '@/lib/covers';
import { onDiary, readingNow, type BookRef } from '@/lib/diary';
import { UA } from '@/lib/net';
import { onProgress, progressNow } from '@/lib/progress';
import { onSettings, settings } from '@/lib/settings';
import { idleFor, whenShown } from '@/lib/start';
import { RefCover } from '@/ui/refCover';
import { Sudar } from '@/ui/sudar';

import { WIDGET_MOODS, coverFile, kept, pictureDir, sudarFile } from './reading';
import { hasWidget, updateWidgets } from './widgets';

// Keeps the home-screen widget in step with the app, and makes its pictures. Android draws a widget itself and knows
// nothing of Sudar's layers or a designed cover, so both are drawn here once, out of sight, and kept as files: Sudar
// again as a tail grows, a cover as the book changes.

type Job = { file: string } & ({ book: BookRef } | { mood: (typeof WIDGET_MOODS)[number]; tails: number });
const COVER = 180;
const FOX = 110;

/** The pictures still to be drawn. A real cover is fetched instead (`fetchCover`). */
function missing(): Job[] {
  const { tails } = progressNow();
  const jobs: Job[] = WIDGET_MOODS.map((mood) => ({ file: sudarFile(mood, tails), mood, tails }));
  const e = settings().lockOn ? undefined : readingNow()[0];
  if (e && !refCoverUri(e.book)) jobs.push({ file: coverFile(e), book: e.book });
  return jobs.filter((j) => !kept(j.file));
}

/** The book's real cover, kept as a file. A plain board stands in while it can't be had (offline), and it's asked for again. */
async function fetchCover(): Promise<void> {
  const e = settings().lockOn ? undefined : readingNow()[0];
  const uri = e && refCoverUri(e.book);
  if (!e || !uri || bundledCover(uri) || kept(coverFile(e))) return;
  try {
    if (uri.startsWith('http')) await File.downloadFileAsync(uri, new File(`${pictureDir()}/${coverFile(e)}`), { headers: UA, idempotent: true });
    else await new File(uri).copy(new File(`${pictureDir()}/${coverFile(e)}`));
  } catch {
    // The next time the diary changes or the app opens.
  }
}

/** Only the pictures in use stay: the last book's cover goes when the next one's comes. */
function tidy() {
  const { tails } = progressNow();
  const e = readingNow()[0];
  const keep = new Set<string>([...WIDGET_MOODS.map((m) => sudarFile(m, tails)), ...(e ? [coverFile(e)] : [])]);
  try {
    for (const f of new Directory(pictureDir()).list()) if (f instanceof File && !keep.has(f.name)) f.delete();
  } catch {
    // Tried again next time.
  }
}

export function WidgetSync() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const views = useRef(new Map<string, ComponentRef<typeof View>>());

  useEffect(() => {
    if (!hasWidget()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let off = false;
    const run = async () => {
      // Never beside a page that's moving or a finger on the screen.
      if (AppState.currentState === 'active' && !idleFor(1200)) return soon(1000);
      try {
        new Directory(pictureDir()).create({ idempotent: true, intermediates: true });
      } catch {
        return;
      }
      await fetchCover();
      if (off) return;
      setJobs(missing());
      await updateWidgets();
      tidy();
    };
    // A burst of changes (pages turned, a sync) draws it once.
    const soon = (ms = 2500) => {
      clearTimeout(timer);
      timer = setTimeout(() => void run(), ms);
    };
    const stops = [whenShown(() => soon(), 4000), onDiary(() => soon()), onProgress(() => soon()), onSettings(() => soon())];
    // Leaving the app is when the widget is seen next.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') void updateWidgets();
      else if (s === 'active') soon();
    });
    return () => {
      off = true;
      clearTimeout(timer);
      stops.forEach((s) => s());
      sub.remove();
    };
  }, []);

  // Drawn, given a moment for their pictures to load, then kept.
  useEffect(() => {
    if (!jobs.length) return;
    const t = setTimeout(async () => {
      for (const j of jobs) {
        const v = views.current.get(j.file);
        if (!v) continue;
        try {
          const uri = await captureRef(v, { format: 'png', result: 'tmpfile' });
          const to = new File(`${pictureDir()}/${j.file}`);
          if (to.exists) to.delete();
          await new File(uri.startsWith('file:') ? uri : `file://${uri}`).move(to);
        } catch {
          // Drawn again the next time the app opens.
        }
      }
      setJobs([]);
      await updateWidgets();
    }, 1500);
    return () => clearTimeout(t);
  }, [jobs]);

  if (!jobs.length) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: -2000, top: 0 }}>
      {jobs.map((j) => (
        <View
          key={j.file}
          collapsable={false}
          ref={(v) => {
            if (v) views.current.set(j.file, v);
            else views.current.delete(j.file);
          }}
          style={{ alignSelf: 'flex-start' }}>
          {'book' in j ? <RefCover b={j.book} width={COVER} flat /> : <Sudar size={FOX} mood={j.mood} tails={j.tails} still />}
        </View>
      ))}
    </View>
  );
}
