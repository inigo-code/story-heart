import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import type { Book } from '@/lib/catalog';

import { BookCover } from './books';
import { artFor, tintOf, toneOf } from './cover';
import { tick } from './motion';

// A book's cover on its page as the book itself: a real thickness of pages on one side and its spine on the other. It
// comes in turned, showing its pages, and settles face on; drag it sideways and it turns in the hand, and springs back
// when let go.
//
// Android turns a view only about an axis in the screen's plane, and can't move it towards the eye, so each face turns
// about the edge it shares with the cover: the cover about its right edge while the pages show, about its left while
// the spine does (at face on the two are the same, so the change is never seen), the pages and the spine about the
// same edge. The faces meet exactly at any angle, and the book is slid back so it stays where it was.

const PERSPECTIVE = 900;
/** How far it turns, at most, in degrees. */
const MOST = 62;

export function Book3D({ b, width, behind }: { b: Book; width: number; behind?: ReactNode }) {
  const height = Math.round(width * 1.5);
  const deep = Math.round(width * 0.15);
  const turn = useSharedValue(0);
  const reduced = useReducedMotion();
  const spine = tintOf(toneOf(b.art ?? artFor(b.id), b.cover));

  // It arrives turned to show its pages, and settles.
  useEffect(() => {
    if (reduced) return;
    turn.set(38);
    turn.set(withDelay(140, withSpring(0, { duration: 1100, dampingRatio: 0.62 })));
  }, [turn, reduced]);

  // A sideways drag turns it (a drag up or down is the page's scroll); let go, it springs back with the finger's speed.
  const drag = useRef({ x: 0, y: 0, from: 0, at: 0, v: 0, last: 0 });
  const responder = reduced
    ? {}
    : {
        onMoveShouldSetResponderCapture: (e: { nativeEvent: { pageX: number; pageY: number } }) => {
          const d = drag.current;
          const dx = Math.abs(e.nativeEvent.pageX - d.x);
          return dx > 8 && dx > Math.abs(e.nativeEvent.pageY - d.y) * 1.4;
        },
        onStartShouldSetResponder: (e: { nativeEvent: { pageX: number; pageY: number } }) => {
          drag.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, from: turn.get(), at: Date.now(), v: 0, last: e.nativeEvent.pageX };
          return false;
        },
        onResponderGrant: () => tick(),
        onResponderMove: (e: { nativeEvent: { pageX: number } }) => {
          const d = drag.current;
          const now = Date.now();
          d.v = ((e.nativeEvent.pageX - d.last) / Math.max(1, now - d.at)) * 1000;
          d.last = e.nativeEvent.pageX;
          d.at = now;
          const raw = d.from + (e.nativeEvent.pageX - d.x) * 0.45;
          // Past its turn it gives less and less, as a held book does.
          const s = Math.sign(raw);
          turn.set(s * MOST * (1 - Math.exp(-Math.abs(raw) / MOST)));
        },
        onResponderRelease: () => turn.set(withSpring(0, { duration: 700, dampingRatio: 0.55, velocity: drag.current.v * 0.45 })),
        onResponderTerminate: () => turn.set(withSpring(0, { duration: 600, dampingRatio: 0.7 })),
        onResponderTerminationRequest: () => false,
      };

  return (
    <View style={{ width, height }} {...responder} accessible={false}>
      <Faces turn={turn} width={width} height={height} deep={deep} spine={spine}>
        {behind}
        <BookCover b={b} width={width} />
      </Faces>
    </View>
  );
}

function Faces({ turn, width, height, deep, spine, children }: { turn: SharedValue<number>; width: number; height: number; deep: number; spine: string; children: ReactNode }) {
  // The whole book slides back so its middle stays put while it turns.
  const slide = useAnimatedStyle(() => {
    const t = turn.get();
    const r = (Math.abs(t) * Math.PI) / 180;
    const shift = (width - width * Math.cos(r) + deep * Math.sin(r)) / 2;
    return { transform: [{ translateX: t > 0 ? -shift : shift }] };
  });
  const front = useAnimatedStyle(() => {
    const t = turn.get();
    return { transformOrigin: t >= 0 ? 'right center' : 'left center', transform: [{ perspective: PERSPECTIVE }, { rotateY: `${-t}deg` }] };
  });
  // The cover darkens a little as it turns from the light.
  const dim = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs(turn.get()), [0, MOST], [0, 0.28]) }));
  const pages = useAnimatedStyle(() => {
    const t = Math.max(0, turn.get());
    return { opacity: t > 0.5 ? 1 : 0, transform: [{ perspective: PERSPECTIVE }, { rotateY: `${90 - t}deg` }] };
  });
  const back = useAnimatedStyle(() => {
    const t = Math.min(0, turn.get());
    return { opacity: t < -0.5 ? 1 : 0, transform: [{ perspective: PERSPECTIVE }, { rotateY: `${-90 - t}deg` }] };
  });
  return (
    <Animated.View style={[{ width, height }, slide]}>
      {/* The pages: paper edges, a little shaded towards the back. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: width, top: height * 0.012, width: deep, height: height * 0.976, transformOrigin: 'left center' }, pages]}>
        <Svg width={deep} height={height * 0.976}>
          <Defs>
            <LinearGradient id="pagesLight" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#F4EBDA" />
              <Stop offset="1" stopColor="#D9CBB2" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={deep} height={height * 0.976} fill="url(#pagesLight)" />
          {Array.from({ length: Math.floor(height / 5) }, (_, i) => (
            <Rect key={i} x={0} y={i * 5 + 2} width={deep} height={0.7} fill="#BFAE91" opacity={0.35 + (i % 3) * 0.12} />
          ))}
        </Svg>
      </Animated.View>
      {/* The spine, in the cover's own deep colour. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -deep, top: 0, width: deep, height, transformOrigin: 'right center', backgroundColor: spine, borderTopLeftRadius: 3, borderBottomLeftRadius: 3 }, back]}>
        <View style={{ position: 'absolute', left: deep * 0.18, top: 0, bottom: 0, width: 1.5, backgroundColor: 'rgba(255,255,255,0.18)' }} />
        <View style={{ position: 'absolute', right: deep * 0.18, top: 0, bottom: 0, width: 1.5, backgroundColor: 'rgba(0,0,0,0.18)' }} />
      </Animated.View>
      <Animated.View style={[{ width, height }, front]}>
        {children}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width, height, backgroundColor: '#000', borderRadius: 4 }, dim]} />
      </Animated.View>
    </Animated.View>
  );
}
