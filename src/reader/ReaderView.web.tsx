import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { READER_HTML } from './page';
import type { ReaderHandle, ReaderMessage } from './bridge';

// The reader's page in the web preview: the same page as on a phone, in an iframe, spoken to with postMessage.

export function ReaderView({ ref, onMessage, background }: { ref: Ref<ReaderHandle>; onMessage: (m: ReaderMessage) => void; background: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const handler = useRef(onMessage);
  useEffect(() => {
    handler.current = onMessage;
  }, [onMessage]);
  useImperativeHandle(ref, () => ({
    send: (cmd) => frame.current?.contentWindow?.postMessage({ storyHeartCmd: cmd }, '*'),
    part: (s) => frame.current?.contentWindow?.postMessage({ storyHeartCmd: { cmd: 'part', s } }, '*'),
  }));
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data?.storyHeart !== 'string') return;
      try {
        handler.current(JSON.parse(e.data.storyHeart) as ReaderMessage);
      } catch {
        // Not ours.
      }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: background }]}>
      <iframe ref={frame} title="Book" srcDoc={READER_HTML} style={{ border: 0, width: '100%', height: '100%', background }} />
    </View>
  );
}
